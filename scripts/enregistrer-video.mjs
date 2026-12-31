// Vidéo de présentation pour YouTube (méthode reprise des démos Vanuxeem, Simon Bardyn et Lille) : lance un Chrome en
// plein écran (profil vierge), affiche la maquette dans un cadre de 1920 × 1080 (écran d'ordinateur Full HD) centré
// sur l'écran, puis filme ce cadre avec ffmpeg (capture DXGI) pendant que la page défile toute seule : pause sur
// l'accueil, départ en douceur, vitesse constante, arrivée en douceur, pause en bas.
// Le site est chargé une première fois pour remplir les caches, puis rechargé pour la prise.
// La maquette est un export Claude Design : support.js remplace <x-dc> par #dc-root et y affiche la page avec React
// (chargé depuis unpkg, donc connexion internet nécessaire).
//
// Usage : servir la racine du dépôt (python -m http.server 5261 --bind 127.0.0.1), npm install --no-save playwright-core,
//   puis node scripts/enregistrer-video.mjs [--url=http://localhost:5261/] [--nom=le-pizzaiole] [--essai]
//   [--sans-montage] [--echelle=1.3333333] [--capture=cpu] [--vitesse=270]
//   --essai        : défile sans filmer et affiche la régularité des images (pour régler les vitesses)
//   --sans-montage : filme et mesure les images perdues, sans produire le MP4
//   --echelle      : pixels d'écran par pixel CSS. 1.3333333 donne une vidéo 2560 × 1440
//   --capture      : cpu (encodage par le processeur, le plus régulier) ou qsv (encodage par la puce graphique)
// À lancer sans toucher à la souris ni au clavier, notifications Windows coupées : l'écran est filmé tel quel.
// Écrit exports/video/<nom>-brut-<date>.mkv (capture) et exports/video/<nom>-youtube-<date>.mp4 (à publier)
import { chromium } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// Propre à cette démo
const TITRE = 'Le Pizzaiole'
const URL_PAR_DEFAUT = 'http://localhost:5261/'
const NOM_PAR_DEFAUT = 'le-pizzaiole'
const PAGE_AFFICHEE = '#dc-root #contact' // dernière section, présente quand support.js a affiché la page

const args = process.argv.slice(2)
const option = (nom, defaut) => args.find((a) => a.startsWith(`--${nom}=`))?.split('=')[1] ?? defaut
const ESSAI = args.includes('--essai')
const SANS_MONTAGE = args.includes('--sans-montage')
const CAPTURE = option('capture', 'cpu')
const URL_SITE = new URL(option('url', URL_PAR_DEFAUT))
const NOM = option('nom', NOM_PAR_DEFAUT)
const ECHELLE = Number(option('echelle', 1.3333333))

// Taille du site filmé, en pixels CSS
const LARGEUR = 1920
const HAUTEUR = 1080
// Défilement, en pixels CSS par seconde, et durées en secondes
const VITESSE = Number(option('vitesse', 270))
const VITESSE_3D = VITESSE // pas de séquence 3D sur cette maquette
const RAMPE = 500
const DEPART = 1.6 // montée en vitesse au départ
const ARRIVEE = 700 // distance de freinage avant le bas de la page (px)
const PAUSE_HAUT = 3
const PAUSE_BAS = 3
const FONDU = 0.6

const DOSSIER = 'exports/video'
const maintenant = new Date()
const deux = (n) => String(n).padStart(2, '0')
const horodatage = `${maintenant.getFullYear()}${deux(maintenant.getMonth() + 1)}${deux(maintenant.getDate())}-${deux(maintenant.getHours())}${deux(maintenant.getMinutes())}`
const BRUT = join(DOSSIER, `${NOM}-brut-${horodatage}.mkv`)
const FINAL = join(DOSSIER, `${NOM}-youtube-${horodatage}.mp4`)
const CONTROLE = join(DOSSIER, `${NOM}-controle.png`)

/** ffmpeg installé par winget (Gyan.FFmpeg), ou celui du PATH */
function trouverFfmpeg() {
  const paquets = join(process.env.LOCALAPPDATA ?? '', 'Microsoft/WinGet/Packages')
  if (existsSync(paquets)) {
    for (const paquet of readdirSync(paquets).filter((p) => p.startsWith('Gyan.FFmpeg'))) {
      for (const build of readdirSync(join(paquets, paquet))) {
        const bin = join(paquets, paquet, build, 'bin')
        if (existsSync(join(bin, 'ffmpeg.exe'))) return { ffmpeg: join(bin, 'ffmpeg.exe'), ffprobe: join(bin, 'ffprobe.exe') }
      }
    }
  }
  return { ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' }
}
const { ffmpeg, ffprobe } = trouverFfmpeg()

/** Page d'accueil du cadre, servie sur l'origine du site pour pouvoir piloter la page affichée dedans */
const enveloppe = () => `<!doctype html>
<html lang="fr"><meta charset="utf-8"><title>${TITRE}</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden;cursor:none}#cadre{position:fixed;border:0;display:block;background:#000}</style>
<iframe id="cadre"></iframe>
<script>
  const cadre = document.getElementById('cadre')
  // Position en multiples de 3 px CSS : tombe sur des pixels entiers de l'écran aux échelles 2 et 4/3
  Object.assign(cadre.style, {
    width: '${LARGEUR}px', height: '${HAUTEUR}px',
    left: 3 * Math.floor((innerWidth - ${LARGEUR}) / 6) + 'px', top: 3 * Math.floor((innerHeight - ${HAUTEUR}) / 6) + 'px',
  })
  cadre.src = ${JSON.stringify(URL_SITE.pathname + URL_SITE.search)}
</script>`

/** Injecté dans chaque document : barre de défilement et curseur masqués */
function preparerDocument() {
  const poser = () => {
    if (!document.head) return false
    const style = document.createElement('style')
    style.textContent = 'html{scrollbar-width:none}html::-webkit-scrollbar{display:none}*{cursor:none!important}'
    document.head.append(style)
    return true
  }
  if (!poser()) {
    const observateur = new MutationObserver(() => poser() && observateur.disconnect())
    observateur.observe(document, { childList: true, subtree: true })
  }
}

/** Attend la page affichée par support.js, puis charge d'avance les images, le plan et les polices */
async function attendrePret(cadre) {
  await cadre.waitForSelector(PAGE_AFFICHEE, { state: 'attached', timeout: 60000 })
  await cadre.evaluate(async () => {
    const delai = (ms) => new Promise((r) => setTimeout(r, ms))
    const auPlusTard = (promesse, ms) => Promise.race([promesse.catch(() => {}), delai(ms)])
    const images = Array.from(document.images).map((image) => {
      image.loading = 'eager'
      return auPlusTard(image.decode(), 20000)
    })
    const plans = Array.from(document.querySelectorAll('iframe[loading="lazy"]')).map((plan) => {
      const charge = new Promise((r) => plan.addEventListener('load', r, { once: true }))
      plan.loading = 'eager'
      return auPlusTard(charge, 10000)
    })
    await Promise.all([...images, ...plans, auPlusTard(document.fonts.ready, 8000)])
  })
  // Animations d'arrivée de l'accueil terminées
  await cadre.waitForTimeout(2000)
}

/** Exécuté dans la page : défile jusqu'en bas en suivant le rythme de l'affichage et relève la durée des images */
function defiler({ vitesse, vitesse3d, rampe, depart, arrivee }) {
  return new Promise((resoudre) => {
    const fin = document.documentElement.scrollHeight - innerHeight
    // Plages épinglées par ScrollTrigger (séquence 3D) : du début de l'épinglage à sa fin
    const plages = Array.from(document.querySelectorAll('.pin-spacer')).map((espace) => {
      const haut = espace.getBoundingClientRect().top + scrollY
      return [haut, haut + espace.offsetHeight - (espace.firstElementChild?.offsetHeight ?? innerHeight)]
    })
    const lisse = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
    const vitesseEn = (y) => {
      let part3d = 0
      for (const [a, b] of plages) part3d = Math.max(part3d, Math.min(lisse((y - a + rampe) / rampe), lisse((b + rampe - y) / rampe)))
      return vitesse + (vitesse3d - vitesse) * part3d
    }
    const durees = []
    const lentes = {} // images en retard par tranche de 1000 px
    let y = scrollY
    let debut
    let avant
    const pas = (t) => {
      if (debut === undefined) {
        debut = avant = t
        return requestAnimationFrame(pas)
      }
      const duree = t - avant
      durees.push(duree)
      if (duree > 25) {
        const tranche = `${Math.floor(y / 1000)}k`
        lentes[tranche] = (lentes[tranche] ?? 0) + 1
      }
      avant = t
      const elan = Math.min(lisse((t - debut) / 1000 / depart), Math.max(0.05, Math.sqrt(Math.min(1, (fin - y) / arrivee))))
      y = Math.min(fin, y + (vitesseEn(y) * elan * Math.min(duree, 100)) / 1000)
      window.scrollTo({ top: y, behavior: 'instant' })
      if (fin - y > 0.25) return requestAnimationFrame(pas)
      const triees = [...durees].sort((a, b) => a - b)
      resoudre({
        hauteur: fin + innerHeight,
        plages: plages.map(([a, b]) => [Math.round(a), Math.round(b)]),
        secondes: +((t - debut) / 1000).toFixed(1),
        images: durees.length,
        mediane: +triees[Math.floor(triees.length / 2)].toFixed(1),
        p99: +triees[Math.floor(triees.length * 0.99)].toFixed(1),
        pire: +triees[triees.length - 1].toFixed(1),
        sautees: durees.filter((d) => d > 25).length,
        lentes,
      })
    }
    requestAnimationFrame(pas)
  })
}

const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000))

/** Échoue si la promesse n'aboutit pas à temps (fenêtre cachée : le navigateur cesse d'afficher et le défilement s'arrête) */
const auPlusTard = (promesse, secondes, message) =>
  Promise.race([promesse, new Promise((_, rejeter) => setTimeout(() => rejeter(new Error(message)), secondes * 1000))])

/**
 * ffmpeg ne capture que les changements de l'écran et ne lit la touche « q » qu'à l'image suivante : en bas de page,
 * rien ne bouge et il attendrait sans fin. Un point de 2 px presque transparent clignote dans un coin du cadre.
 */
const provoquerImages = (cadre) =>
  cadre.evaluate(async () => {
    const point = document.createElement('div')
    point.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;z-index:2147483647;pointer-events:none;background:rgba(0,0,0,.004)'
    document.body.append(point)
    for (let i = 0; i < 30; i++) {
      point.style.opacity = String(i % 2)
      await new Promise((r) => requestAnimationFrame(r))
    }
    point.remove()
  })

const instantsDesImages = () =>
  execFileSync(ffprobe, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', BRUT])
    .toString().trim().split(/\s+/).map(Number).sort((a, b) => a - b)

mkdirSync(DOSSIER, { recursive: true })
const navigateur = await chromium.launch({
  channel: 'chrome',
  headless: false,
  ignoreDefaultArgs: ['--enable-automation'],
  // Le navigateur continue d'afficher même si une autre fenêtre passe devant (sinon le défilement se fige)
  args: ['--kiosk', `--force-device-scale-factor=${ECHELLE}`, '--hide-scrollbars', '--lang=fr-FR',
    '--disable-features=Translate,CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling'],
})
let capture
try {
  const contexte = await navigateur.newContext({ viewport: null, locale: 'fr-FR', reducedMotion: 'no-preference' })
  await contexte.addInitScript(preparerDocument)
  await contexte.route(`${URL_SITE.origin}/__enregistrement`, (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: enveloppe() }),
  )
  const page = await contexte.newPage()
  // Plein écran comme avec F11 (--kiosk ne s'applique pas aux fenêtres ouvertes par Playwright)
  const cdp = await contexte.newCDPSession(page)
  const { windowId } = await cdp.send('Browser.getWindowForTarget')
  await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } })
  await page.waitForTimeout(800)
  await page.goto(`${URL_SITE.origin}/__enregistrement`)
  await page.bringToFront()
  const cadre = await (await page.$('#cadre')).contentFrame()

  console.log('Premier chargement (remplit les caches)…')
  await attendrePret(cadre)
  console.log('Rechargement pour la prise…')
  await cadre.goto(URL_SITE.href)
  await attendrePret(cadre)

  // Souris hors du cadre (sinon les survols s'allument au passage) : bande noire sous le site
  const zone = await page.evaluate(() => {
    const r = document.getElementById('cadre').getBoundingClientRect()
    const d = devicePixelRatio
    return { x: Math.round(r.left * d), y: Math.round(r.top * d), l: Math.round(r.width * d), h: Math.round(r.height * d), d, bas: innerHeight - 2, milieu: innerWidth / 2, fenetre: `${innerWidth} × ${innerHeight}` }
  })
  if (zone.x < 0 || zone.y < 0) throw new Error(`Fenêtre trop petite pour le cadre (${zone.fenetre} px CSS), le plein écran n'a pas pris`)
  await page.mouse.move(zone.milieu, zone.bas)
  try {
    execFileSync('powershell.exe', ['-NoProfile', '-Command',
      'Add-Type -AssemblyName System.Windows.Forms; $e=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point([int]($e.Width/2), ($e.Height-1))'])
  } catch {}
  console.log(`Cadre filmé : ${zone.l} × ${zone.h} px à (${zone.x}, ${zone.y}), échelle ${zone.d}`)

  const reglages = { vitesse: VITESSE, vitesse3d: VITESSE_3D, rampe: RAMPE, depart: DEPART, arrivee: ARRIVEE }
  // Chaque image réellement affichée par l'écran est prise avec son horodatage (pas de doublons) : la cadence de 60 i/s
  // est rétablie au montage, sans décalage entre l'horloge de capture et celle de l'écran
  const zoneCapture = `video_size=${zone.l}x${zone.h}:offset_x=${zone.x}:offset_y=${zone.y}`
  const source = `ddagrab=output_idx=0:framerate=120:dup_frames=0:draw_mouse=0:${zoneCapture}`
  // Image de contrôle : vérifie que c'est bien le site qui est à l'écran, à la bonne place
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `ddagrab=output_idx=0:framerate=10:draw_mouse=0:${zoneCapture}`,
    '-frames:v', '8', '-vf', 'hwdownload,format=bgra', '-update', '1', CONTROLE])
  if (ESSAI) {
    console.log(await cadre.evaluate(defiler, reglages))
  } else {
    // qsv : conversion et encodage sur la puce graphique ; cpu : encodage par le processeur, pour la soulager
    const encodage = {
      qsv: ['-vf', 'hwmap=derive_device=qsv,format=qsv,vpp_qsv=format=nv12', '-c:v', 'h264_qsv', '-preset', 'medium', '-bf', '0', '-global_quality', '16'],
      cpu: ['-vf', 'hwdownload,format=bgra,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12'],
    }[CAPTURE]
    capture = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', source, ...encodage, '-fps_mode', 'passthrough',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', BRUT],
      { stdio: ['pipe', 'inherit', 'inherit'] })
    const lancement = Date.now()
    // L'encodeur perd environ une seconde au démarrage : la pause sur l'accueil la couvre, le début est coupé au montage
    await attendre(1.5 + PAUSE_HAUT)
    const debutDefilement = (Date.now() - lancement) / 1000
    const hauteurPage = await cadre.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    const mesures = await auPlusTard(cadre.evaluate(defiler, reglages), hauteurPage / Math.min(VITESSE, VITESSE_3D) + 30,
      "Le défilement s'est figé : la fenêtre du navigateur a sans doute été cachée pendant la prise")
    await attendre(PAUSE_BAS)
    capture.stdin.write('q')
    const fermee = new Promise((r) => capture.on('close', r))
    await provoquerImages(cadre)
    await auPlusTard(fermee, 15, "ffmpeg ne s'est pas arrêté").catch((erreur) => {
      console.log(erreur.message)
      capture.kill()
    })
    capture = undefined
    console.log(mesures)

    // Images perdues par la capture pendant le défilement : écarts de plus de 25 ms entre deux images
    const instants = instantsDesImages()
    const pendant = instants.filter((t) => t > debutDefilement - 0.5 && t < debutDefilement + mesures.secondes)
    const ecarts = pendant.slice(1).map((t, i) => (t - pendant[i]) * 1000)
    console.log(`Capture pendant le défilement : ${pendant.length} images, ${ecarts.filter((e) => e > 25).length} écarts > 25 ms, pire ${Math.max(...ecarts).toFixed(0)} ms`)
    // Accueil animé pendant la pause du haut (néon, bandeau défilant…) : on garde alors ces vraies images au lieu de
    // figer la première
    const avantDefilement = instants.filter((t) => t < debutDefilement - 0.3).length
    const accueilAnime = avantDefilement > 3 * 30
    console.log(`Images pendant la pause du haut : ${avantDefilement}${accueilAnime ? ' (accueil animé, gardées)' : ''}`)

    if (!SANS_MONTAGE) {
      // Montage : une image capturée = une image affichée par l'écran, recalée sur 60 i/s (gomme le flottement des
      // horodatages) ; rien n'est capturé tant que l'écran ne change pas, donc la pause du bas (et celle du haut si
      // l'accueil est immobile) est refaite en prolongeant l'image ; fondus d'entrée et de sortie ; MP4 H.264 pour YouTube
      let filtres
      let duree
      if (accueilAnime) {
        const debut = Math.max(instants[0], debutDefilement - PAUSE_HAUT)
        const gardees = instants.filter((t) => t >= debut).length
        duree = gardees / 60 + PAUSE_BAS - 0.5
        filtres = [`trim=start=${debut.toFixed(3)}`, 'setpts=N/60/TB', `tpad=stop_duration=${PAUSE_BAS - 0.5}:stop_mode=clone`]
      } else {
        duree = PAUSE_HAUT + instants.length / 60 + PAUSE_BAS - 0.5
        filtres = ['setpts=N/60/TB', `tpad=start_duration=${PAUSE_HAUT}:start_mode=clone:stop_duration=${PAUSE_BAS - 0.5}:stop_mode=clone`]
      }
      execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', BRUT,
        '-vf', [...filtres, 'fps=60', `fade=t=in:st=0:d=${FONDU}`, `fade=t=out:st=${(duree - FONDU).toFixed(2)}:d=${FONDU}`, 'format=yuv420p'].join(','),
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-profile:v', 'high', '-g', '30', '-bf', '2',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-movflags', '+faststart', FINAL], { stdio: 'inherit' })
      console.log(`Vidéo : ${FINAL} (${duree.toFixed(1)} s)`)
    }
  }
} finally {
  capture?.kill()
  await navigateur.close()
}
