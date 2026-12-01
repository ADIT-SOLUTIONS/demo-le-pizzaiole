/* Traiteur 24 : produits du distributeur du Bizet.
   Relevé du 2026-11-26 : écrans de la machine (photos Facebook du 27/03 et du 14/04/2026),
   publications Facebook du Pizzaiole (mars à juin 2026), L'Avenir du 18/05/2026.
   Détail des sources : Drive, 03-clients/le-pizzaiole/03-web/2026-11-26_distributeur/.
   Prix du printemps 2026, à confirmer par le gérant. Aucun prix déduit d'une promotion. */
window.T24 = (function(){
  const CATS = [
    {id:'pates', nom:'Pâtes et lasagnes'},
    {id:'plats', nom:'Plats traiteur'},
    {id:'burgers', nom:'Burgers'},
    {id:'desserts', nom:'Desserts'}
  ];
  const P = [
    {id:'carbonara', nom:'Spaghetti carbonara', cat:'pates', prix:'11,90 €', img:'carbonara', forme:'bol', top:true},
    {id:'bolognaise', nom:'Spaghetti bolognaise', cat:'pates', prix:'10,90 €', img:'bolognaise', forme:'barquette', top:true},
    {id:'pesto', nom:'Penne pesto burrata', cat:'pates', prix:'12,90 €', detail:'Pesto, burrata, tomates séchées et pignons.', img:'pesto', forme:'barquette', top:true},
    {id:'diablo', nom:'Penne Diablo', cat:'pates', prix:null, detail:'Poulet croustillant, chorizo piquant, sauce crémeuse piquante, parmesan.', badge:'Épicé', img:'diablo', forme:'barquette', top:true},
    {id:'cremosa', nom:'Penne Cremosa', cat:'pates', prix:null, detail:'Poulet croustillant, sauce crémeuse, parmesan.', img:'cremosa', forme:'barquette'},
    {id:'raviolis', nom:'Raviolis au saumon', cat:'pates', prix:'12,90 €', detail:'Raviolis frais au saumon fumé et crème.', img:'raviolis', forme:'bol', top:true},
    {id:'scampi-curry', nom:'Spaghetti scampi curry', cat:'pates', prix:'12,90 €', img:null, forme:'bol'},
    {id:'scampi-piquant', nom:'Spaghetti scampi piquant', cat:'pates', prix:'12,90 €', img:null, forme:'bol'},
    {id:'macaroni', nom:'Macaroni jambon fromage', cat:'pates', prix:'10,90 €', img:null, forme:'noir'},
    {id:'lasagne', nom:'Lasagne maison, cuite', cat:'pates', prix:'10,90 €', img:'lasagne', forme:'barquette', top:true},
    {id:'lasagne-cuire', nom:'Lasagne maison, à cuire', cat:'pates', prix:'12,70 €', img:'lasagne-cuire', forme:'alu'},
    {id:'cassolette', nom:'Cassolette de poisson', cat:'plats', prix:'13,90 €', img:null, forme:'noir'},
    {id:'langue', nom:'Langue de bœuf, purée', cat:'plats', prix:'12,90 €', img:null, forme:'noir'},
    {id:'chicons', nom:'Endives au gratin, purée', cat:'plats', prix:'12,90 €', img:null, forme:'noir'},
    {id:'froids', nom:'Plats froids', cat:'plats', prix:null, detail:'Prêts à déguster.', detailPh:'lesquels', img:null, forme:'barquette'},
    {id:'chickencheese', nom:'Chickencheese', cat:'burgers', prix:null, img:null, forme:'boite'},
    {id:'bicky', nom:'Bicky poulet', cat:'burgers', prix:'5,60 €', img:null, forme:'boite'},
    {id:'tira-cafe', nom:'Tiramisu café', cat:'desserts', prix:'6,50 €', img:null, forme:'dessert'},
    {id:'tira-bueno', nom:'Tiramisu Kinder Bueno', cat:'desserts', prix:'6,90 €', img:'tira-bueno', forme:'dessert', top:true},
    {id:'tira-oreo', nom:'Tiramisu Oreo', cat:'desserts', prix:null, img:'tira-oreo', forme:'dessert', top:true},
    {id:'tira-speculoos', nom:'Tiramisu spéculoos', cat:'desserts', prix:null, img:'tira-speculoos', forme:'dessert'},
    {id:'cookies', nom:'Cookies maison, par deux', cat:'desserts', prix:null, img:null, forme:'boite'},
    {id:'mousse', nom:'Mousse au chocolat', cat:'desserts', prix:null, img:'mousse', forme:'pot'},
    {id:'fraises', nom:'Ravier de fraises', cat:'desserts', prix:null, detail:'En saison.', img:null, forme:'pot'}
  ];
  /* Stock d'exemple pour la maquette (2026-11-30, option B) : quantité dans la machine, 0 = épuisé,
     produit absent de la liste = pas dans la machine en ce moment (il n'est pas affiché).
     Sur le vrai site, le stock viendrait de la machine (réseau Traiteur 24, BV Vobis) [À CONFIRMER avec Anthony]. */
  const STOCK = {
    carbonara:4, bolognaise:0, pesto:2, diablo:3, cremosa:4, raviolis:1, 'scampi-curry':3,
    macaroni:2, lasagne:3, 'lasagne-cuire':3,
    cassolette:2, chicons:3,
    chickencheese:4, bicky:5,
    'tira-cafe':3, 'tira-bueno':5, 'tira-oreo':0, 'tira-speculoos':2, cookies:0, mousse:0
  }; // 16 disponibles et 4 épuisés : des rangées pleines sur ordinateur (4 colonnes)
  const MAJ_AVANT = 2; // minutes : « Mis à jour à » = l'heure d'ouverture de la page moins 2 minutes
  // Heure figée au chargement : le bandeau et les fiches affichent toujours la même heure de mise à jour
  const MAJ = new Date(Date.now() - MAJ_AVANT*60000);
  P.forEach(p=>{ p.stock = (p.id in STOCK) ? STOCK[p.id] : null; });
  const dispo = () => P.filter(p=>p.stock>0);
  const epuises = () => P.filter(p=>p.stock===0);
  function majTexte(){ return 'Mis à jour à '+fmtH(MAJ.getHours()*60+MAJ.getMinutes()); }
  const stockPill = p => p.stock>2 ? `<span class="t24-stock">${p.stock} en stock</span>` : `<span class="t24-stock low">Plus que ${p.stock}</span>`;
  function stockBox(p){
    if(p.stock>0) return `<div class="t24-instock"><span class="t24-dot pulse"></span><span><b>Encore ${p.stock} au distributeur</b>${majTexte()}</span></div>`;
    return `<div class="t24-instock out"><span class="t24-dot off"></span><span><b>${p.stock===0?'Épuisé pour l’instant':'Pas au distributeur en ce moment'}</b>${majTexte()}</span></div>`;
  }

  const byId = Object.fromEntries(P.map(p=>[p.id,p]));
  const catName = id => (CATS.find(c=>c.id===id)||{}).nom || id;
  const esc = s => String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ph = t => `<span class="t24-ph">[À COMPLÉTER : ${esc(t)}]</span>`;
  const IMG = 'images/traiteur24/';
  const imgSrc = p => p.img ? IMG + p.img + '.webp' : null;
  const noImg = (txt) => `<div class="t24-noimg"><div><div class="t24-stk">LE<br>PIZZAIOLE</div>${txt||''}</div></div>`;
  const prix = p => p.prix ? esc(p.prix) : ph('prix');

  /* Horaires du Bizet repris du pied de page du site. */
  function bizetSlots(day){ // 0 = dimanche
    const soir = (day===5||day===6) ? [18*60+30, 22*60+30] : [18*60+30, 22*60];
    return [[12*60, 14*60], soir];
  }
  function fmtH(min){ const h=Math.floor(min/60)%24, m=min%60; return h+' h'+(m?' '+String(m).padStart(2,'0'):''); }
  function nowStatus(d){
    d = d || new Date();
    const min = d.getHours()*60+d.getMinutes(), slots = bizetSlots(d.getDay());
    const cur = slots.find(([a,b])=>min>=a&&min<b);
    const n = dispo().length;
    const debut = 'Il est '+fmtH(min)+'. La liste ci-dessous suit le stock de la machine. ';
    if(cur) return {open:true, title:'Distributeur ouvert, '+n+' produits disponibles', text:debut+'La pizzeria, juste en face, est ouverte jusqu’à '+fmtH(cur[1])+'.'};
    const next = slots.find(([a])=>min<a);
    return {open:false, title:'Distributeur ouvert, '+n+' produits disponibles', text:debut+(next?'La pizzeria rouvre à '+fmtH(next[0]):'La pizzeria rouvre demain à 12 h')+'.'};
  }
  function renderNow(el){ if(!el) return; const s = nowStatus(); el.innerHTML = `<span class="t24-dot"></span><span><b>${esc(s.title)}</b>${esc(s.text)}</span>`; }

  /* Fiche produit */
  let modal, lastFocus;
  function ensureModal(){
    if(modal) return modal;
    modal = document.createElement('div'); modal.className='t24-modal'; modal.hidden = true;
    modal.innerHTML = '<div class="t24-fiche" role="dialog" aria-modal="true" aria-labelledby="t24-fiche-t"></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', e=>{ if(e.target===modal || e.target.closest('.t24-x')) closeFiche(); });
    document.addEventListener('keydown', e=>{ if(e.key==='Escape' && !modal.hidden) closeFiche(); });
    return modal;
  }
  function openFiche(id, push){
    const p = byId[id]; if(!p) return;
    ensureModal(); lastFocus = document.activeElement;
    const froid = p.cat==='desserts' || p.id==='froids';
    modal.firstElementChild.innerHTML = `
      <button class="t24-x" type="button" aria-label="Fermer">×</button>
      <div class="t24-fiche-im">${p.img?`<img src="${imgSrc(p)}" alt="${esc(p.nom)}">`:noImg('Photo à venir')}</div>
      <div class="t24-fiche-bd">
        <p class="t24-eyebrow">${catName(p.cat)} · Distributeur</p>
        <h3 id="t24-fiche-t">${esc(p.nom)}${p.badge?` <span class="t24-badge">${p.badge}</span>`:''}</h3>
        <div class="t24-fiche-pz">${prix(p)}</div>
        ${p.detail||p.detailPh?`<p class="t24-fiche-dt">${p.detail?esc(p.detail):''}${p.detailPh?' '+ph(p.detailPh):''}</p>`:''}
        ${stockBox(p)}
        <dl>
          <dt>${froid?'À déguster':'Réchauffage'}</dt><dd>${froid?'Frais, tel quel.':'Au micro-ondes, quelques minutes. '+ph('durée')}</dd>
          <dt>Conservation</dt><dd>Date limite indiquée sur l'étiquette.</dd>
          <dt>Allergènes</dt><dd>${ph('allergènes')}</dd>
          <dt>Où</dt><dd>Distributeur Traiteur 24, 38 Place du Marché, Le Bizet. Ouvert 24h/24, 7j/7.</dd>
        </dl>
        <a class="t24-btn t24-btn-sm" href="https://www.google.com/maps/search/?api=1&amp;query=38%20Place%20du%20March%C3%A9%207783%20Le%20Bizet" target="_blank" rel="noopener">Itinéraire</a>
      </div>`;
    modal.hidden = false; document.documentElement.style.overflow='hidden';
    if(push!==false){ try{ history.replaceState(null,'','#'+id); }catch(e){} }
    modal.querySelector('.t24-x').focus();
  }
  function closeFiche(){
    modal.hidden = true; document.documentElement.style.overflow='';
    try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
    if(lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('click', e=>{ const t = e.target.closest('[data-pid]'); if(t && !t.closest('.t24-modal')){ e.preventDefault(); openFiche(t.dataset.pid); } });
  window.addEventListener('load', ()=>{ const id = decodeURIComponent(location.hash.slice(1)); if(byId[id]) openFiche(id,false); });

  function card(p){
    return `<button type="button" class="t24-card" data-pid="${p.id}">
      <div class="t24-card-im">${p.img?`<img src="${imgSrc(p)}" alt="" loading="lazy">`:noImg('Photo à venir')}${p.stock>0?stockPill(p):''}</div>
      <div class="t24-card-bd"><span class="t24-card-nm">${esc(p.nom)}${p.badge?` <span class="t24-badge">${p.badge}</span>`:''}</span>${p.detail?`<span class="t24-card-dt">${esc(p.detail)}</span>`:''}<span class="t24-card-pz">${prix(p)}</span></div>
    </button>`;
  }
  /* Produit épuisé : carte compacte grisée, sous la grille */
  function outCard(p){
    return `<button type="button" class="t24-out" data-pid="${p.id}">
      <span class="t24-out-im">${p.img?`<img src="${imgSrc(p)}" alt="" loading="lazy">`:''}</span>
      <span class="t24-out-tx"><span class="t24-out-nm">${esc(p.nom)}</span><span class="t24-out-st">Épuisé</span></span>
    </button>`;
  }

  /* Menu téléphone des pages Traiteur 24 */
  document.addEventListener('DOMContentLoaded', ()=>{
    const b = document.getElementById('t24-burger'), m = document.getElementById('t24-mobile');
    if(b && m){ b.addEventListener('click', ()=>{ const o = m.hidden; m.hidden = !o; b.setAttribute('aria-expanded', String(o)); }); m.addEventListener('click', e=>{ if(e.target.closest('a')) { m.hidden = true; b.setAttribute('aria-expanded','false'); } }); }
    document.querySelectorAll('[data-t24-now]').forEach(el=>{ renderNow(el); setInterval(()=>renderNow(el), 60000); });
  });

  return {CATS, P, byId, catName, esc, ph, imgSrc, noImg, prix, openFiche, card, outCard, dispo, epuises, majTexte, nowStatus};
})();
