/* Plateau des pizzas signatures (page d'accueil, section #carte).
   Un plateau de marbre tourne d'une pizza à l'autre : flèches, traits sous le compteur, glisser, clavier, clic sur une voisine.
   Version 2 (2026-12-02, retours de Jules) : sans ingrédients autour, pizzas presque de même taille (celle du premier plan
   est seulement un peu soulevée), plateau plus marbré avec relief, reflet fixe et ombres réalistes.
   La page est rendue par support.js (React) : on attend que #pz3d existe, puis on construit le plateau dedans. */
(function () {
  'use strict';

  var PIZZAS = [
    { id: 'pizzaiole', nom: 'Pizzaiole', prix: '15 €', tag: 'La signature', desc: 'Oignon, parmesan, jambon de Parme, roquette, burrata, olives noires.' },
    { id: 'capra-miele', nom: 'Capra-Miele', prix: '14,50 €', desc: 'Chèvre affiné, jambon italien, oignons, miel, olives noires.' },
    { id: 'pistacchio', nom: 'Pistacchio', prix: '15,50 €', desc: 'Pesto pistache, mortadelle à la pistache, roquette, éclats de pistache, zeste de citron.' },
    { id: 'diavola', nom: 'Diavola', prix: '13,50 €', desc: 'Spianatta piccante (chorizo italien), oignons, olives noires.' },
    { id: 'salmone', nom: 'Salmone', prix: '15 €', desc: 'Crème fraîche, saumon fumé, roquette, aneth, zeste de citron.' },
    { id: 'montagna', nom: 'Montagna', prix: '15 €', desc: 'Base crème, jambon italien, Fontina D.O.P., rondelles de pommes de terre, oignons.' }
  ];
  var N = PIZZAS.length, STEP = 360 / N, FRONT = 225; // angle (écran) où se tient la pizza du moment
  var RETRAIT = 0.92;  // taille des autres pizzas par rapport à celle du premier plan
  var ORBITE = 1.12;   // rayon de l'orbite, en diamètres de pizza (au-dessus de 1, les pizzas ne se touchent pas)
  var IMG = 'images/pizzas/';
  var reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function wrap(a) { return mod(a + 180, 360) - 180; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var FLECHE_G = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var FLECHE_D = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function build(root) {
    root.className = 'pz3d';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', 'carrousel');
    root.setAttribute('aria-label', 'Nos pizzas signatures');

    var stage = el('div', 'pz-stage');
    var plate = el('div', 'pz-plate');
    // plateau : épaisseur (fixe), dessus en marbre (tourne), lumière et biseau (fixes)
    var edge = el('div', 'pz-edge');
    var disc = el('div', 'pz-disc');
    var light = el('div', 'pz-light');
    plate.appendChild(edge); plate.appendChild(disc); plate.appendChild(light);
    var items = PIZZAS.map(function (p, i) {
      var it = el('div', 'pz-p');
      it.innerHTML = '<div class="pz-sh"></div><img class="pz-img" src="' + IMG + p.id + '.webp" alt="" width="800" height="800" draggable="false" decoding="async">';
      it.dataset.i = i;
      plate.appendChild(it);
      return { root: it, img: it.querySelector('.pz-img') };
    });
    stage.appendChild(plate);

    var inner = el('div', 'pz-in');
    var info = el('div', 'pz-info');
    info.innerHTML =
      '<div class="pz-count"><span class="pz-num">01</span><span class="pz-bar"></span><span class="pz-tot">' + pad(N) + '</span></div>' +
      '<div class="pz-text" aria-live="polite">' +
      '<p class="pz-tag"></p><h3 class="pz-name"></h3><p class="pz-desc"></p><p class="pz-price"></p>' +
      '</div>' +
      '<div class="pz-ctrl">' +
      '<button type="button" class="pz-btn pz-prev" aria-label="Pizza précédente">' + FLECHE_G + '</button>' +
      '<button type="button" class="pz-btn pz-next" aria-label="Pizza suivante">' + FLECHE_D + '</button>' +
      '<div class="pz-segs">' + PIZZAS.map(function (p, i) { return '<button type="button" class="pz-seg" data-i="' + i + '" aria-label="Voir la ' + p.nom + '"></button>'; }).join('') + '</div>' +
      '</div>' +
      '<p class="pz-hint">Faites glisser le plateau pour découvrir les autres pizzas.</p>';
    inner.appendChild(info);
    root.appendChild(stage);
    root.appendChild(inner);

    var tx = {
      num: info.querySelector('.pz-num'), text: info.querySelector('.pz-text'), tag: info.querySelector('.pz-tag'),
      name: info.querySelector('.pz-name'), desc: info.querySelector('.pz-desc'), price: info.querySelector('.pz-price')
    };
    var segs = [].slice.call(info.querySelectorAll('.pz-seg'));

    // ---------- géométrie ----------
    var G = {};
    function layout() {
      var W = root.clientWidth, mobile = W < 900;
      if (!mobile) {
        var H = root.clientHeight, box = Math.min(1180, W), cw = box - 48, left = (W - box) / 2 + 24;
        G.A = 0.56 * H;
        G.ax = left + cw * 0.40 + 0.40 * H; G.ay = 0.50 * H;
      } else {
        var sh = stage.clientHeight;
        G.A = Math.min(0.60 * sh, 0.60 * W);
        G.ax = 0.47 * W; G.ay = 0.48 * sh;
      }
      G.r = ORBITE * G.A;
      var k = Math.SQRT1_2 * G.r;
      G.cx = G.ax + k; G.cy = G.ay + k;
      G.R = G.r + G.A / 2 + 0.09 * G.A;
      [edge, disc, light].forEach(function (d) {
        d.style.width = d.style.height = (2 * G.R) + 'px';
        d.style.left = (G.cx - G.R) + 'px';
        d.style.top = (G.cy - G.R) + 'px';
      });
      items.forEach(function (it) { it.root.style.width = it.root.style.height = G.A + 'px'; });
      render();
    }

    // ---------- rendu ----------
    var cur = 0, tgt = 0, raf = 0, pos = 0, anim = null;
    function render() {
      disc.style.transform = 'rotate(' + cur + 'deg)';
      items.forEach(function (it, i) {
        var a = FRONT + i * STEP + cur, rad = a * Math.PI / 180;
        var x = G.cx + G.r * Math.cos(rad), y = G.cy + G.r * Math.sin(rad);
        var d = Math.abs(wrap(a - FRONT)), t = Math.max(0, 1 - d / STEP), e = t * t * (3 - 2 * t);
        var s = RETRAIT + (1 - RETRAIT) * e;
        it.root.style.transform = 'translate(' + (x - G.A / 2) + 'px,' + (y - G.A / 2) + 'px) scale(' + s + ')';
        it.root.style.zIndex = 10 + Math.round(e * 10);
        it.root.style.setProperty('--lift', e.toFixed(3)); // la pizza du premier plan est un peu soulevée (ombre plus longue)
        it.img.style.transform = 'rotate(' + (a - FRONT) + 'deg)';
        it.root.classList.toggle('is-front', e > 0.5);
      });
    }
    // rotation douce au départ et à l'arrivée, comme un plateau lourd
    function ease(t) { return (1 - Math.cos(Math.PI * t)) / 2; }
    function tick(now) {
      raf = 0;
      if (!anim) return;
      var t = Math.min(1, (now - anim.t0) / anim.dur);
      cur = anim.from + (anim.to - anim.from) * ease(t);
      render();
      if (t < 1) raf = requestAnimationFrame(tick); else anim = null;
    }
    function animate() {
      if (reduit) { cur = tgt; render(); return; }
      var dist = Math.abs(tgt - cur);
      if (dist < 0.01) { render(); return; }
      anim = { from: cur, to: tgt, t0: performance.now(), dur: Math.min(1700, 780 + dist * 7.5) };
      if (!raf) raf = requestAnimationFrame(tick);
    }

    // ---------- texte ----------
    var shown = -1;
    function setText(p, i, instant) {
      var apply = function () {
        tx.num.textContent = pad(i + 1);
        tx.tag.textContent = p.tag || '';
        tx.name.textContent = p.nom;
        tx.desc.textContent = p.desc;
        tx.price.textContent = p.prix;
      };
      if (instant || reduit) { apply(); return; }
      tx.text.classList.add('is-out');
      setTimeout(function () { apply(); tx.text.classList.remove('is-out'); }, 280);
    }

    function go(k, opts) {
      opts = opts || {};
      pos = k; tgt = -k * STEP;
      var i = mod(k, N);
      if (i !== shown) {
        shown = i;
        setText(PIZZAS[i], i, opts.instant);
        segs.forEach(function (b, j) { b.classList.toggle('is-on', j === i); b.setAttribute('aria-current', j === i ? 'true' : 'false'); });
        items.forEach(function (it, j) { it.img.alt = j === i ? 'Pizza ' + PIZZAS[j].nom + ' vue du dessus' : ''; });
      }
      animate();
    }
    function goIndex(j) { go(pos + wrap((j - mod(pos, N)) * STEP) / STEP); }

    // ---------- interactions ----------
    var touched = false;
    function stopAuto() { touched = true; }
    info.querySelector('.pz-prev').addEventListener('click', function () { stopAuto(); go(pos - 1); });
    info.querySelector('.pz-next').addEventListener('click', function () { stopAuto(); go(pos + 1); });
    segs.forEach(function (b) { b.addEventListener('click', function () { stopAuto(); goIndex(+b.dataset.i); }); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { stopAuto(); go(pos - 1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { stopAuto(); go(pos + 1); e.preventDefault(); }
    });

    var drag = null;
    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, start: cur, moved: false, id: e.pointerId };
    });
    stage.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        drag.moved = true; stopAuto(); root.classList.add('is-drag');
        try { stage.setPointerCapture(drag.id); } catch (err) { /* rien */ }
      }
      cancelAnimationFrame(raf); raf = 0; anim = null;
      cur = drag.start + dx * STEP / (G.r * 0.95);
      render();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null; root.classList.remove('is-drag');
      if (!d.moved) {
        var hit = e.target.closest && e.target.closest('.pz-p');
        if (hit && +hit.dataset.i !== mod(pos, N)) { stopAuto(); goIndex(+hit.dataset.i); }
        return;
      }
      var k = Math.round(-cur / STEP), dx = e.clientX - d.x;
      if (k === pos && Math.abs(dx) > 40) k = pos + (dx < 0 ? 1 : -1);
      go(k);
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // ---------- arrivée à l'écran et rotation automatique ----------
    var revealed = false, visible = false;
    go(0, { instant: true });
    if (!reduit) { cur = 1.15 * STEP; }
    window.addEventListener('resize', layout);
    layout();
    // rotation automatique toutes les 5,6 s, comptées depuis l'arrivée du plateau à l'écran (et non depuis le
    // chargement de la page) : la première ne tombe jamais pendant la rotation d'arrivée ; elle s'arrête dès que
    // le visiteur touche au plateau
    function planifier() {
      setTimeout(function () {
        if (touched) return;
        if (visible && !document.hidden && !drag) go(pos + 1);
        planifier();
      }, 5600);
    }
    function reveal() {
      if (revealed) return;
      revealed = true; root.classList.add('is-revealed');
      setTimeout(function () { root.classList.add('is-shown'); }, 1500);
      animate();
      if (!reduit) planifier();
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible = en.isIntersecting; if (visible) reveal(); });
      }, { threshold: 0.35 }).observe(root);
    } else { reveal(); }
  }

  function attendre() {
    var root = document.getElementById('pz3d');
    if (root && !root.dataset.pret) { root.dataset.pret = '1'; build(root); }
  }
  new MutationObserver(attendre).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') attendre(); else document.addEventListener('DOMContentLoaded', attendre);
})();
