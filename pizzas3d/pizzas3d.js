/* Plateau des pizzas signatures (page d'accueil, section #carte).
   Un plateau de marbre tourne d'une pizza à l'autre : flèches, traits sous le compteur, glisser, clavier.
   La page est rendue par support.js (React) : on attend que #pz3d existe, puis on construit le plateau dedans. */
(function () {
  'use strict';

  var PIZZAS = [
    { id: 'pizzaiole', nom: 'Pizzaiole', prix: '15 €', tag: 'La signature', desc: 'Oignon, parmesan, jambon de Parme, roquette, burrata, olives noires.', ingr: ['roquette', 'burrata', 'olive'] },
    { id: 'capra-miele', nom: 'Capra-Miele', prix: '14,50 €', desc: 'Chèvre affiné, jambon italien, oignons, miel, olives noires.', ingr: ['chevre', 'miel', 'olive', 'oignon'] },
    { id: 'pistacchio', nom: 'Pistacchio', prix: '15,50 €', desc: 'Pesto pistache, mortadelle à la pistache, roquette, éclats de pistache, zeste de citron.', ingr: ['pistaches', 'roquette', 'citron'] },
    { id: 'diavola', nom: 'Diavola', prix: '13,50 €', desc: 'Spianatta piccante (chorizo italien), oignons, olives noires.', ingr: ['salami', 'oignon', 'olive'] },
    { id: 'salmone', nom: 'Salmone', prix: '15 €', desc: 'Crème fraîche, saumon fumé, roquette, aneth, zeste de citron.', ingr: ['saumon', 'aneth', 'citron', 'roquette'] },
    { id: 'montagna', nom: 'Montagna', prix: '15 €', desc: 'Base crème, jambon italien, Fontina D.O.P., rondelles de pommes de terre, oignons.', ingr: ['pomme-de-terre', 'oignon'] }
  ];
  var N = PIZZAS.length, STEP = 360 / N, FRONT = 225; // angle (écran) où se tient la pizza du moment
  // Emplacements des ingrédients autour de la pizza du moment (en fraction de son diamètre)
  var SLOTS = [
    { x: 0.52, y: -0.40, s: 0.25, r: -16 },
    { x: -0.58, y: -0.10, s: 0.21, r: 22 },
    { x: 0.49, y: 0.44, s: 0.22, r: 10 },
    { x: -0.29, y: 0.56, s: 0.18, r: -28 }
  ];
  var IMG = 'images/pizzas/';
  var reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function wrap(a) { return mod(a + 180, 360) - 180; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var FLECHE_G = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var FLECHE_D = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function build(root) {
    root.className = 'pz3d';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', 'carrousel');
    root.setAttribute('aria-label', 'Nos pizzas signatures');

    var stage = el('div', 'pz-stage');
    var plate = el('div', 'pz-plate');
    var disc = el('div', 'pz-disc');
    plate.appendChild(disc);
    var items = PIZZAS.map(function (p, i) {
      var it = el('div', 'pz-p');
      it.innerHTML = '<div class="pz-sh"></div><img class="pz-img" src="' + IMG + p.id + '.webp" alt="" width="800" height="800" draggable="false" decoding="async">';
      it.dataset.i = i;
      plate.appendChild(it);
      return { root: it, img: it.querySelector('.pz-img'), sh: it.querySelector('.pz-sh') };
    });
    var floats = el('div', 'pz-floats');
    stage.appendChild(plate);
    stage.appendChild(floats);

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
        G.A = 0.60 * H; G.small = 0.34 * H;
        G.ax = left + cw * 0.40 + 0.37 * H; G.ay = 0.49 * H;
      } else {
        var sh = stage.clientHeight;
        G.A = Math.min(0.66 * sh, 0.66 * W); G.small = 0.56 * G.A;
        G.ax = 0.47 * W; G.ay = 0.49 * sh;
      }
      G.r = G.A; // rayon de l'orbite des pizzas
      var k = Math.SQRT1_2 * G.r;
      G.cx = G.ax + k; G.cy = G.ay + k;
      G.R = G.r + G.small / 2 + 0.07 * G.A;
      disc.style.width = disc.style.height = (2 * G.R) + 'px';
      disc.style.left = (G.cx - G.R) + 'px';
      disc.style.top = (G.cy - G.R) + 'px';
      items.forEach(function (it) { it.root.style.width = it.root.style.height = G.A + 'px'; });
      placeFloats();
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
        var s = (G.small + (G.A - G.small) * e) / G.A;
        it.root.style.transform = 'translate(' + (x - G.A / 2) + 'px,' + (y - G.A / 2) + 'px) scale(' + s + ')';
        it.root.style.zIndex = 10 + Math.round(e * 10);
        it.img.style.transform = 'rotate(' + (a - FRONT) + 'deg)';
        // ombre portée : la pizza du moment se soulève du plateau
        it.sh.style.transform = 'translate(' + (2 + 10 * e) + '%,' + (4 + 12 * e) + '%) scale(' + (0.96 + 0.04 * e) + ')';
        it.sh.style.opacity = 0.55 + 0.45 * e;
        it.root.classList.toggle('is-front', e > 0.5);
      });
    }
    // rotation lente au départ et à l'arrivée, comme un plateau lourd (environ une seconde par pizza)
    function ease(t) { return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; }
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
      anim = { from: cur, to: tgt, t0: performance.now(), dur: Math.min(1500, 650 + dist * 7) };
      if (!raf) raf = requestAnimationFrame(tick);
    }

    // ---------- texte et ingrédients ----------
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
      setTimeout(function () { apply(); tx.text.classList.remove('is-out'); }, 230);
    }
    function placeFloats() {
      [].forEach.call(floats.children, function (f) {
        var s = SLOTS[+f.dataset.slot], size = s.s * G.A;
        f.style.width = size + 'px';
        f.style.left = (G.ax + s.x * G.A - size / 2) + 'px';
        f.style.top = (G.ay + s.y * G.A - size / 2) + 'px';
        f.style.setProperty('--fx', (-s.x * G.A * 0.75) + 'px');
        f.style.setProperty('--fy', (-s.y * G.A * 0.75) + 'px');
      });
    }
    // retard : les ingrédients arrivent en même temps que la pizza (plus tard à l'arrivée du plateau à l'écran)
    function setFloats(p, retard) {
      retard = reduit ? 0 : (retard == null ? 0.42 : retard);
      [].slice.call(floats.children).forEach(function (f) {
        if (f.classList.contains('is-out')) return;
        f.classList.remove('is-in'); f.classList.add('is-out');
        setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 500);
      });
      p.ingr.slice(0, SLOTS.length).forEach(function (n, j) {
        var s = SLOTS[j], f = el('div', 'pz-float');
        f.dataset.slot = j;
        f.style.setProperty('--r', s.r + 'deg');
        f.style.setProperty('--d', (retard + j * 0.09) + 's');
        f.style.setProperty('--bob', (3.4 + j * 0.65) + 's');
        f.innerHTML = '<img src="' + IMG + 'ingredients/' + n + '.webp" alt="" draggable="false">';
        floats.appendChild(f);
      });
      placeFloats();
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        [].forEach.call(floats.children, function (f) { if (!f.classList.contains('is-out')) f.classList.add('is-in'); });
      }); });
    }

    function go(k, opts) {
      opts = opts || {};
      pos = k; tgt = -k * STEP;
      var i = mod(k, N);
      if (i !== shown) {
        shown = i;
        setText(PIZZAS[i], i, opts.instant);
        if (revealed) setFloats(PIZZAS[i]);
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
      drag = { x: e.clientX, y: e.clientY, start: cur, moved: false, id: e.pointerId, t: Date.now() };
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

    // léger relief au survol de la souris : ingrédients et plateau ne bougent pas à la même vitesse
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches && !reduit) {
      root.addEventListener('pointermove', function (e) {
        var r = root.getBoundingClientRect();
        root.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
        root.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
      });
      root.addEventListener('pointerleave', function () { root.style.setProperty('--mx', 0); root.style.setProperty('--my', 0); });
    }

    // ---------- arrivée à l'écran et rotation automatique ----------
    var revealed = false, visible = false;
    go(0, { instant: true });
    if (!reduit) { cur = 1.15 * STEP; }
    window.addEventListener('resize', layout);
    layout();
    function reveal() {
      if (revealed) return;
      revealed = true; root.classList.add('is-revealed');
      setTimeout(function () { root.classList.add('is-shown'); }, 1400);
      setFloats(PIZZAS[mod(pos, N)], 0.8);
      animate();
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible = en.isIntersecting; if (visible) reveal(); });
      }, { threshold: 0.35 }).observe(root);
    } else { reveal(); }
    if (!reduit) {
      setInterval(function () { if (!touched && visible && !document.hidden && !drag) go(pos + 1); }, 5200);
    }
  }

  function attendre() {
    var root = document.getElementById('pz3d');
    if (root && !root.dataset.pret) { root.dataset.pret = '1'; build(root); }
  }
  new MutationObserver(attendre).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') attendre(); else document.addEventListener('DOMContentLoaded', attendre);
})();
