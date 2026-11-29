/* The Wave Fence: ridge gap waveguides from scratch.
   Plain JavaScript, no dependencies. Every diagram is drawn here with SVG or canvas.
   Numbers quoted from the thesis are kept in the data tables below so they are easy to audit. */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ helpers */
  var SVGNS = "http://www.w3.org/2000/svg";
  var MINUS = "−";
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(v, d) { return Number(v).toFixed(d === undefined ? 1 : d).replace("-", MINUS); }
  function trim(v, d) { return String(parseFloat(Number(v).toFixed(d === undefined ? 2 : d))).replace("-", MINUS); }
  function svg(tag, attrs, parent) {
    var el = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") el.textContent = attrs[k]; else el.setAttribute(k, attrs[k]);
    });
    if (parent) parent.appendChild(el);
    return el;
  }
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") el.textContent = attrs[k];
      else if (k === "html") el.innerHTML = attrs[k];
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})/i.exec(hex || "");
    if (!m) return [128, 128, 128];
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mq(q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; }
  var motionQuery = mq("(prefers-reduced-motion: reduce)");
  function reducedMotion() { return !!motionQuery.matches; }
  var wideQuery = mq("(min-width: 900px)");
  function safe(name, fn) {
    try { fn(); } catch (err) { if (window.console) console.error("[" + name + "]", err); }
  }

  // (Re)build a figure in a compact layout when its own drawing area is narrow, not just the screen.
  function onNarrow(build, el, limit) {
    var stage = el.closest(".ix-stage") || el.parentElement, state = null;
    limit = limit || 600;
    function check() {
      var w = stage.clientWidth || window.innerWidth;
      var narrow = w < limit;
      if (narrow !== state) { state = narrow; safe("rebuild", function () { build(narrow); }); fitSoon(); }
    }
    check();
    window.addEventListener("resize", check);
  }

  /* ------------------------------------------------------------------ fit each interactive to the screen */
  // Wide screens: diagram, controls and readout fit within about 85% of the viewport height.
  // Narrow screens: the diagram is capped at 55% of the viewport, controls sit directly underneath,
  // and the whole card still fits on screen below the top bar.
  var fitTimer = 0;
  function fitSoon() { clearTimeout(fitTimer); fitTimer = setTimeout(fitAll, 30); }
  function fitIx(ix) {
    var g = $(".ix-graphic", ix);
    if (!g) return;
    var stage = g.closest(".ix-stage"), panel = $(".ix-panel", ix), predict = $(".predict", ix);
    var vh = window.innerHeight, wide = !!wideQuery.matches;
    var top = ($("#topbar") || { offsetHeight: 52 }).offsetHeight;
    var avail = wide ? Math.min(vh * 0.85, vh - top - 16) : vh - top - 14;
    if (!wide && panel) {
      // keep the panel from changing height as readout text changes while you drag
      var w = window.innerWidth;
      if (panel._w !== w) { panel._w = w; panel._max = 0; panel.style.minHeight = ""; }
      panel._max = Math.max(panel._max || 0, panel.offsetHeight);
      panel.style.minHeight = panel._max + "px";
    } else if (panel) { panel.style.minHeight = ""; panel._max = 0; }
    for (var pass = 0; pass < 2; pass++) {
      var gh = g.getBoundingClientRect().height;
      var ph = predict && predict.offsetParent ? predict.offsetHeight : 0;
      var other = stage.offsetHeight - gh;
      var max = avail - ph - other - 2 - (wide ? 0 : (panel ? panel.offsetHeight : 0));
      if (!wide) max = Math.min(max, vh * 0.55);
      max = Math.floor(Math.max(max, 140));
      if (String(max) === ix.getAttribute("data-stage-h")) break;
      ix.style.setProperty("--stage-h", max + "px");
      ix.setAttribute("data-stage-h", max);
      ix.dispatchEvent(new CustomEvent("ixfit"));
    }
  }
  function fitAll() { $$(".ix").forEach(function (ix) { safe("fit", function () { fitIx(ix); }); }); }
  function initFit() {
    window.addEventListener("resize", fitSoon);
    if (wideQuery.addEventListener) wideQuery.addEventListener("change", fitSoon);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
    window.addEventListener("load", fitAll);
    fitAll();
  }

  /* ------------------------------------------------------------------ predict, then play */
  // Each prompt: the index of the right guess and a one-line explanation shown after the reader tries the figure.
  var PREDICT = {
    hero:    { answer: 1, text: "At 5 GHz one wave is 60 mm long, far too long for these short pins to fence in, so it leaks sideways." },
    ruler:   { answer: 1, text: "Divide the speed of light, 300,000 km per second, by 30 billion wiggles per second, and you get 1 cm." },
    problem: { answer: 0, text: "The microstrip has no seam, and the third design's lid was never meant to touch anything." },
    fence:   { answer: 0, text: "A taller pin is a quarter of a longer wave, and a longer wave means a lower frequency." },
    ch2:     { answer: 2, text: "Two new connectors back to back reflected less than −18 dB across the band. The pins, not the connector, became the limit." },
    ripple:  { answer: 1, text: "Inside the band gap no wave can travel among the pins, so almost nothing reaches the far end." },
    disp:    { answer: 1, text: "Unwanted waves creep in at both edges. For Chapter 3's square pin the ratio drops from 2.39 to 1.82." },
    shapes:  { answer: 1, text: "It keeps 97.5% of its band, but it is almost impossible to make. The printed cones come next, and they are cheap." },
    circ:    { answer: 1, text: "With the magnet on, every signal leaves by the next port round: 1 to 2, 2 to 3, 3 to 1." },
    fabric:  { answer: 0, text: "Pure cotton measured 1.53, against 1.38 for the blend. A higher value means a slower wave." },
    ant:     { answer: 0, text: "A lower frequency changes the timing between slots, so the beam tips away from straight up. No moving parts." }
  };
  var predictState = {};
  function initPredict() {
    $$(".predict").forEach(function (box) {
      var id = box.getAttribute("data-predict"), cfg = PREDICT[id];
      if (!cfg) return;
      var st = predictState[id] = { box: box, guess: null, done: false, cfg: cfg };
      var buttons = $$("[data-guess]", box);
      var label = $(".predict-label", box);
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", function () {
          if (st.done) return;
          st.guess = parseInt(b.getAttribute("data-guess"), 10);
          buttons.forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
          label.textContent = "Now try it"; fitSoon();
        });
      });
      st.labels = buttons.map(function (b) { return b.textContent; });
    });
  }
  // Called by each figure when the reader interacts with it. `ok` says whether the interaction shows the answer.
  function tried(id, ok) {
    var st = predictState[id];
    if (!st || st.done || st.guess === null || ok === false) return;
    st.done = true;
    var right = st.guess === st.cfg.answer;
    var p = $(".predict-reveal", st.box);
    p.innerHTML = (right ? "<strong>Right.</strong> " : "<strong>Not quite: it’s “" + esc(st.labels[st.cfg.answer]) + "”.</strong> ") + esc(st.cfg.text);
    p.classList.toggle("is-off", !right);
    p.hidden = false;
    $(".predict-label", st.box).textContent = "Predict, then play";
    st.box.classList.add("is-revealed");
    fitSoon();
  }

  /* ------------------------------------------------------------------ glossary tooltips */
  var tip = { el: null, owner: null, timer: 0 };
  function showTip(owner, html) {
    var el = tip.el;
    clearTimeout(tip.timer);
    if (tip.owner && tip.owner !== owner) tip.owner.removeAttribute("aria-describedby");
    tip.owner = owner;
    el.innerHTML = html;
    el.hidden = false;
    owner.setAttribute("aria-describedby", "tip");
    var r = owner.getBoundingClientRect();
    var tw = el.offsetWidth, th = el.offsetHeight;
    var vw = document.documentElement.clientWidth;
    var left = clamp(r.left + r.width / 2 - tw / 2, 10, vw - tw - 10);
    var topY = r.bottom + 8;
    if (topY + th > window.innerHeight - 8 && r.top - th - 8 > 0) topY = r.top - th - 8;
    el.style.left = (left + window.scrollX) + "px";
    el.style.top = (topY + window.scrollY) + "px";
  }
  function hideTip(delay) {
    clearTimeout(tip.timer);
    function close() {
      if (tip.owner) tip.owner.removeAttribute("aria-describedby");
      tip.owner = null;
      tip.el.hidden = true;
    }
    if (delay) tip.timer = setTimeout(close, delay); else close();
  }
  function initTips() {
    tip.el = $("#tip");
    tip.el.addEventListener("mouseenter", function () { clearTimeout(tip.timer); });
    tip.el.addEventListener("mouseleave", function () { hideTip(150); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hideTip(); });
    document.addEventListener("click", function (e) {
      if (tip.owner && !tip.el.contains(e.target) && !tip.owner.contains(e.target)) hideTip();
    });
    window.addEventListener("resize", function () { hideTip(); });
    window.addEventListener("scroll", function () { if (tip.owner && !tip.owner.matches(":focus")) hideTip(250); }, { passive: true });

    $$(".term").forEach(function (a) {
      var id = (a.getAttribute("href") || "").slice(1);
      var entry = document.getElementById(id);
      if (!entry) return;
      var title = $("dt", entry).textContent;
      var short = entry.getAttribute("data-short") || $("dd", entry).textContent;
      var html = "<strong>" + esc(title) + "</strong><p>" + esc(short) + "</p>" +
        '<a href="#' + id + '">More in the glossary</a>';
      a.addEventListener("mouseenter", function () { showTip(a, html); });
      a.addEventListener("mouseleave", function () { hideTip(200); });
      a.addEventListener("focus", function () { showTip(a, html); });
      a.addEventListener("blur", function () { hideTip(200); });
      a.addEventListener("click", function (e) {
        // A tap or Enter shows the definition; the link inside it goes to the glossary.
        e.preventDefault();
        if (tip.owner === a && !tip.el.hidden && e.detail === 0) { hideTip(); return; }
        showTip(a, html);
      });
    });
  }

  /* ------------------------------------------------------------------ footnotes into closed "Go deeper" boxes */
  function initNotes() {
    function reveal(hash) {
      if (!hash || hash.length < 2) return;
      var el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (!el) return;
      var d = el.closest("details");
      while (d) { d.open = true; d = d.parentElement && d.parentElement.closest("details"); }
    }
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (a) reveal(a.getAttribute("href"));
    }, true);
    window.addEventListener("hashchange", function () { reveal(location.hash); });
    reveal(location.hash);
  }

  /* ------------------------------------------------------------------ progress bar and current section */
  function initScroll() {
    var bar = $("#progress-bar");
    var navLinks = $$(".topnav a");
    var stations = $$(".journey a");
    var NAV = { start: "start", problem: "start", whatif: "start", idea: "idea", thesis: "thesis", ch2: "thesis", ch3: "thesis",
      ch4: "thesis", ch5: "thesis", ch6: "thesis", results: "results", critique: "results", glossary: "glossary", quiz: "quiz" };
    var sections = Object.keys(NAV).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    var ticking = false;
    function update() {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? clamp(window.scrollY / max, 0, 1) * 100 : 0) + "%";
      var cur = "";
      sections.forEach(function (s) { if (s.getBoundingClientRect().top <= 140) cur = s.id; });
      var navId = NAV[cur] || "";
      navLinks.forEach(function (a) {
        var on = a.getAttribute("href") === "#" + navId;
        if (on !== a.classList.contains("is-current")) {
          a.classList.toggle("is-current", on);
          if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        }
      });
      stations.forEach(function (a) { a.classList.toggle("is-current", a.getAttribute("href") === "#" + cur); });
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ------------------------------------------------------------------ HERO: wave on the ridge (toy physics) */
  function initHero() {
    var canvas = $("#hero-canvas");
    var ix = $("#hero-fig");
    var ctx = canvas.getContext("2d");
    var fIn = $("#hero-freq"), gIn = $("#hero-gap");
    var playBtn = $("#hero-play");
    var staticCv = document.createElement("canvas");
    var fieldCv = document.createElement("canvas");
    var fctx = fieldCv.getContext("2d");
    var img = null;
    var W = 0, H = 0, dpr = 1, scale = 1, cols = 0, rows = 0;
    var VIEW_MM = 50;            // picture height in millimetres
    var RIDGE_HALF = 2.5;        // ridge 5 mm wide (thesis Ch. 2)
    var PERIOD = 6.5, PIN = 3;   // pin spacing and width in mm (thesis Ch. 2)
    var FIRST_ROW = 7.5;         // centre of the first pin row: 2.5 + 3.5 + 1.5 mm
    var BAND_LO = 10;            // GHz, example stop band lower edge (thesis)
    var col = {};
    var phase = 0, last = 0, raf = 0, visible = true;
    var playing = !reducedMotion();

    function bandHi(gap) { return 138 / (5 + gap); } // toy: equals 23 GHz at the thesis's 1 mm gap
    function state() {
      var f = parseFloat(fIn.value), gap = parseFloat(gIn.value);
      var hi = bandHi(gap), hasBand = hi > BAND_LO + 0.5;
      var dist = 0, side = "in";
      if (!hasBand) { dist = 9; side = "none"; }
      else if (f < BAND_LO) { dist = BAND_LO - f; side = "below"; }
      else if (f > hi) { dist = f - hi; side = "above"; }
      var L = clamp(dist / 2.5, 0, 1);
      L = 1 - (1 - L) * (1 - L);
      return { f: f, gap: gap, hi: hi, hasBand: hasBand, side: side, L: L, lambda: 300 / f };
    }

    function readColors() {
      col.floor = cssVar("--cv-floor"); col.pin = cssVar("--cv-pin"); col.pinTop = cssVar("--cv-pin-top");
      col.ridge = cssVar("--cv-ridge"); col.ridgeTop = cssVar("--cv-ridge-top"); col.ink = cssVar("--cv-ink");
      col.crest = hexToRgb(cssVar("--signal")); col.trough = hexToRgb(cssVar("--trough"));
    }

    function resize() {
      var cssW = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
      var cap = parseFloat(ix.getAttribute("data-stage-h")) || 360;
      var cssH = Math.round(clamp(Math.min(cssW * 0.56, cap), wideQuery.matches ? 150 : 120, 460));
      if (Math.abs(cssH - H) < 1 && cssW === W) return;
      canvas.style.height = cssH + "px";
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cssW; H = cssH; scale = H / VIEW_MM;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      staticCv.width = canvas.width; staticCv.height = canvas.height;
      cols = Math.max(40, Math.ceil(W / 2)); rows = Math.max(30, Math.ceil(H / 2));
      fieldCv.width = cols; fieldCv.height = rows;
      img = fctx.createImageData(cols, rows);
      drawStatic();
      draw();
    }

    function drawStatic() {
      var s = staticCv.getContext("2d");
      s.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.fillStyle = col.floor; s.fillRect(0, 0, W, H);
      var wmm = W / scale, half = VIEW_MM / 2;
      for (var k = 0; FIRST_ROW + k * PERIOD - PIN / 2 < half; k++) {
        for (var sgn = -1; sgn <= 1; sgn += 2) {
          var yc = sgn * (FIRST_ROW + k * PERIOD);
          for (var x = PERIOD / 2; x < wmm + PIN; x += PERIOD) {
            var px = (x - PIN / 2) * scale, py = H / 2 + (yc - PIN / 2) * scale, sz = PIN * scale;
            s.fillStyle = col.pin; s.fillRect(px, py, sz, sz);
            s.fillStyle = col.pinTop; s.fillRect(px + 1.5, py + 1.5, sz - 3, sz - 3);
          }
        }
      }
      var ry = H / 2 - RIDGE_HALF * scale, rh = 2 * RIDGE_HALF * scale;
      s.fillStyle = col.ridge; s.fillRect(0, ry, W, rh);
      s.fillStyle = col.ridgeTop; s.fillRect(0, ry + 2, W, rh - 4);
    }

    function label(text, x, y, align) {
      ctx.font = "600 12.5px " + (cssVar("--sans") || "sans-serif");
      var w = ctx.measureText(text).width + 12;
      var bx = align === "right" ? x - w : x;
      ctx.globalAlpha = 0.88; ctx.fillStyle = col.floor;
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, y - 10, w, 20, 5); ctx.fill(); } else ctx.fillRect(bx, y - 10, w, 20);
      ctx.globalAlpha = 1; ctx.fillStyle = col.ink; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillText(text, bx + 6, y + 0.5);
      return w;
    }

    function draw() {
      if (!img) return;
      var st = state();
      var k = 2 * Math.PI / st.lambda, L = st.L;
      var data = img.data, cs = W / cols, rs = H / rows;
      var sig0 = 1.7, x0 = 14;
      var cr = col.crest, tr = col.trough;
      var p = 0;
      for (var j = 0; j < rows; j++) {
        var y = ((j + 0.5) * rs - H / 2) / scale, ay = Math.abs(y);
        var dyBase = Math.max(ay - RIDGE_HALF * (1 - L), 0);
        for (var i = 0; i < cols; i++) {
          var x = (i + 0.5) * cs / scale;
          var sig = sig0 + 0.5 * L * x;
          var amp = Math.sqrt(sig0 / sig) * Math.exp(-(dyBase * dyBase) / (2 * sig * sig) - 0.006 * L * x);
          var r = L > 0 ? Math.sqrt((x + x0) * (x + x0) + L * y * y) - x0 : x;
          var v = amp * Math.cos(k * r - phase);
          var a = Math.min(1, Math.pow(Math.abs(v), 0.85)) * 225;
          var c = v >= 0 ? cr : tr;
          data[p++] = c[0]; data[p++] = c[1]; data[p++] = c[2]; data[p++] = a;
        }
      }
      fctx.putImageData(img, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(staticCv, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fieldCv, 0, 0, cols, rows, 0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var lpx = st.lambda * scale;
      var wlText = "one wavelength: " + trim(st.lambda, 1) + " mm";
      if (lpx < W - 30) {
        var bx = 12, by = 30;
        ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.beginPath();
        ctx.moveTo(bx, by - 5); ctx.lineTo(bx, by + 5); ctx.moveTo(bx, by); ctx.lineTo(bx + lpx, by);
        ctx.moveTo(bx + lpx, by - 5); ctx.lineTo(bx + lpx, by + 5); ctx.stroke();
        label(wlText, 12, 14);
      } else {
        label(wlText + (W > 420 ? " (longer than this picture)" : ""), 12, 14);
      }
      label("signal in →", 10, H / 2 - RIDGE_HALF * scale - 14);
      label("ridge", W - 10, H / 2, "right");
      label("pins", W - 10, H - 16, "right");
    }

    function loop(ts) {
      raf = 0;
      if (!playing || !visible) { last = 0; return; }
      if (last) {
        var dt = Math.min(0.05, (ts - last) / 1000);
        var st = state();
        phase = (phase + dt * 2 * Math.PI * (30 / st.lambda)) % (2 * Math.PI * 1000);
      }
      last = ts;
      draw();
      raf = requestAnimationFrame(loop);
    }
    function kick() { if (playing && visible && !raf) { last = 0; raf = requestAnimationFrame(loop); } }

    function updateUI() {
      var st = state();
      $("#hero-freq-out").textContent = trim(st.f, 1) + " GHz";
      $("#hero-gap-out").textContent = trim(st.gap, 2) + " mm";
      var band = $("#hero-band"), bl = $("#hero-band-label");
      if (st.hasBand) {
        var a = (BAND_LO - 2) / 33 * 100, b = (Math.min(st.hi, 35) - 2) / 33 * 100;
        band.style.display = ""; band.style.left = a + "%"; band.style.width = (b - a) + "%";
        bl.textContent = "stop band"; bl.style.left = (a + b) / 2 + "%";
      } else {
        band.style.display = "none"; bl.textContent = "no stop band"; bl.style.left = "50%";
      }
      var box = $("#hero-status"), verdict = $("#hero-verdict"), text = $("#hero-text");
      var hiTxt = st.gap === 1 ? "23" : trim(st.hi, 0);
      var lam = trim(st.lambda, 1);
      var leakWord = st.L < 1 ? "Starting to leak" : "Leaking";
      var msg;
      if (st.side === "in") {
        verdict.textContent = "Trapped";
        msg = trim(st.f, 1) + " GHz is inside the stop band (about 10 to " + hiTxt + " GHz" + (st.gap === 1 ? "" : ", toy estimate") +
          "). The gap above the pins is too thin for the wave to enter, so it stays on the ridge.";
      } else if (st.side === "none") {
        verdict.textContent = "Leaking";
        msg = "With a gap this large there is no stop band at any frequency. The wave spreads out between the plates.";
      } else if (st.side === "below") {
        verdict.textContent = leakWord;
        msg = trim(st.f, 1) + " GHz is below the stop band. One wave is " + lam +
          " mm long, so the pins are far shorter than a quarter of it. To this wave they are just bumps, and it spreads sideways.";
      } else if (st.f < 23) {
        verdict.textContent = leakWord;
        msg = "A " + trim(st.gap, 2) + " mm gap only holds the fence up to about " + hiTxt +
          " GHz (toy estimate). The bigger gap gives the wave room to slip over the pins.";
      } else {
        verdict.textContent = leakWord;
        msg = trim(st.f, 1) + " GHz is above the stop band, which ends near " + hiTxt + " GHz" + (st.gap === 1 ? "" : " (toy estimate)") +
          ". The wave is now short enough (" + lam + " mm) for new patterns to fit between the pins, and they carry energy away.";
      }
      text.textContent = msg;
      box.classList.toggle("is-bad", st.side !== "in");
      box.classList.toggle("is-good", st.side === "in");
      var wmm = W / scale || 100;
      var power = (1.7 / (1.7 + 0.5 * st.L * wmm)) * Math.exp(-0.012 * st.L * wmm);
      var meter = $("#hero-meter");
      meter.style.width = clamp(Math.sqrt(power) * 100, 4, 100) + "%";
      meter.style.backgroundColor = st.side === "in" ? "var(--good)" : "var(--bad)";
      $$("[data-hero-preset]").forEach(function (b) {
        b.classList.toggle("is-on", parseFloat(b.getAttribute("data-hero-preset")) === st.f && st.gap === 1);
      });
      if (!playing || !visible) draw();
      return st;
    }
    function interacted() { var st = updateUI(); tried("hero", st.side === "below"); }

    fIn.addEventListener("input", interacted);
    gIn.addEventListener("input", interacted);
    $$("[data-hero-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        fIn.value = b.getAttribute("data-hero-preset"); gIn.value = 1; interacted();
      });
    });
    function setPlaying(on) {
      playing = on;
      playBtn.textContent = on ? "Pause" : "Play";
      playBtn.setAttribute("aria-pressed", on ? "true" : "false");
      playBtn.setAttribute("aria-label", on ? "Pause the animation" : "Play the animation");
      kick();
    }
    playBtn.addEventListener("click", function () { setPlaying(!playing); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting; kick();
      }, { threshold: 0.05 }).observe(canvas);
    }
    ix.addEventListener("ixfit", function () { resize(); updateUI(); });
    var rt = 0;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { resize(); updateUI(); }, 90); });
    readColors(); resize(); setPlaying(playing); updateUI();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(); });
  }

  /* ------------------------------------------------------------------ wavelength ruler */
  function initRuler() {
    var root = $("#ruler-svg"), input = $("#ruler-freq");
    var X0, PX_CM, BASE = 78, AMP = 30, wave, bracket, bl;
    function build(narrow) {
      root.textContent = "";
      X0 = narrow ? 18 : 30; PX_CM = narrow ? 32 : 58;
      root.setAttribute("viewBox", "0 0 " + (X0 * 2 + PX_CM * 10) + " 170");
      var gRuler = svg("g", {}, root);
      svg("rect", { x: X0 - 8, y: 118, width: PX_CM * 10 + 16, height: 34, rx: 4, class: "s-metal", opacity: 0.22 }, gRuler);
      for (var mm = 0; mm <= 100; mm++) {
        var x = X0 + mm * PX_CM / 10, big = mm % 10 === 0, mid = mm % 5 === 0;
        svg("line", { x1: x, x2: x, y1: 118, y2: 118 + (big ? 14 : mid ? 10 : 6), class: "s-axis", "stroke-width": big ? 1.4 : 0.8 }, gRuler);
        if (big) svg("text", { x: x, y: 146, "text-anchor": "middle", class: "s-num", text: String(mm / 10) }, gRuler);
      }
      svg("text", { x: X0 + PX_CM * 10 + 4, y: 166, "text-anchor": "end", class: "s-lbl", text: "centimetres" }, gRuler);
      wave = svg("path", { class: "s-wave" }, root);
      bracket = svg("path", { class: "s-dim" }, root);
      bl = svg("text", { class: "s-lbl-strong", y: 20 }, root);
      update();
    }
    function update() {
      var f = parseFloat(input.value);
      var cm = 30 / f, lpx = cm * PX_CM;
      var d = "", x1 = X0 + PX_CM * 10;
      for (var x = X0; x <= x1 + 0.5; x += 1) {
        var y = BASE - AMP * Math.sin((x - X0) / lpx * 2 * Math.PI);
        d += (d ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      }
      wave.setAttribute("d", d);
      bracket.setAttribute("d", "M" + X0 + " 30v10M" + X0 + " 35h" + lpx.toFixed(1) + "M" + (X0 + lpx).toFixed(1) + " 30v10");
      bl.setAttribute("x", X0); bl.textContent = "one wave: " + trim(cm, 2) + " cm";
      $("#ruler-freq-out").textContent = trim(f, 1) + " GHz";
      $("#ruler-text").textContent = "At " + trim(f, 1) + " GHz one wave is " + trim(cm, 2) + " cm long. A quarter of that is " +
        trim(75 / f, 1) + " mm: roughly how tall a pin must be to fence in this frequency.";
    }
    input.addEventListener("input", function () { update(); tried("ruler"); });
    onNarrow(build, root, 560);
  }

  /* ------------------------------------------------------------------ problem: imperfect joint toggle */
  function initProblem() {
    var fig = $("#problem-fig"), toggle = $("#crack-toggle");
    var intro = $("#problem-text").textContent;
    function update() {
      var on = toggle.checked;
      fig.classList.toggle("is-cracked", on);
      $("#hollow-state-text").textContent = on ? "Leaking through the seam" : "Efficient, if the seam is perfect";
      $("#rgw-state-text").textContent = on ? "Unaffected: no seam to fail" : "Efficient, no contact needed";
      $("#problem-text").textContent = on
        ? "The pipe's lower half has dropped by a hair, and energy now escapes through the seam on both sides."
        : intro;
    }
    toggle.addEventListener("change", function () { update(); tried("problem", toggle.checked); });
    update();
  }

  /* ------------------------------------------------------------------ horizontal band chart (HTML bars) */
  var KIND_TEXT = { meas: "measured", sim: "simulated", rule: "rule of thumb" };
  function detailHtml(row) {
    var ev = row.kind === "rule" ? "" : ' <span class="ev ev-' + row.kind + '">' + KIND_TEXT[row.kind] + "</span>";
    return '<p class="detail-title">' + esc(row.label) + "</p>" +
      "<p>" + trim(row.a, 2) + "–" + trim(row.b, 2) + " GHz" + ev + "</p>" +
      (row.note ? "<p>" + esc(row.note) + "</p>" : "") +
      (row.page ? '<p class="detail-meta">Thesis ' + esc(row.page) + "</p>" : "");
  }
  function bandChart(container, cfg) {
    container.textContent = "";
    var span = cfg.max - cfg.min, bars = [];
    function pct(v) { return (clamp(v, cfg.min, cfg.max) - cfg.min) / span * 100; }
    var root = h("div", { class: "bc" + (cfg.tight ? " bc-tight" : "") + (cfg.onSelect ? "" : " bc-static") });
    var axisTrack = h("div", { class: "bc-track" });
    cfg.ticks.forEach(function (t, i) {
      axisTrack.appendChild(h("span", { class: "bc-tick", style: "left:" + pct(t) + "%", text: t + (i === cfg.ticks.length - 1 ? " GHz" : "") }));
    });
    root.appendChild(h("div", { class: "bc-axis", "aria-hidden": "true" }, [h("div", { class: "bc-label bc-axis-title", text: cfg.axisTitle || "" }), axisTrack]));
    cfg.rows.forEach(function (row, ri) {
      var track = h("div", { class: "bc-track" });
      cfg.ticks.forEach(function (t) { track.appendChild(h("span", { class: "bc-gl", style: "left:" + pct(t) + "%" })); });
      (cfg.refs || []).forEach(function (r) {
        track.appendChild(h("span", { class: "bc-ref", style: "left:" + pct(r[0]) + "%;width:" + (pct(r[1]) - pct(r[0])) + "%" }));
      });
      if (row.a !== null && row.b > row.a) {
        var a = pct(row.a), b = pct(row.b);
        var valText = trim(row.a, cfg.digits || 2) + "–" + trim(row.b, cfg.digits || 2);
        var label = row.label + ": " + trim(row.a, 2) + " to " + trim(row.b, 2) + " gigahertz, " + KIND_TEXT[row.kind] + ".";
        var bar;
        if (cfg.onSelect) {
          bar = h("button", { type: "button", class: "bc-bar is-" + row.kind, style: "left:" + a + "%;width:" + (b - a) + "%",
            "aria-label": label, "aria-pressed": "false" });
          bar.addEventListener("click", function () { select(ri, true); });
        } else {
          bar = h("span", { class: "bc-bar is-" + row.kind, role: "img", style: "left:" + a + "%;width:" + (b - a) + "%", "aria-label": label });
        }
        bars[ri] = bar;
        track.appendChild(bar);
        var val = h("span", { class: "bc-val", "aria-hidden": "true", text: valText });
        if (b > 78) val.style.right = (100 - a) + "%"; else val.style.left = b + "%";
        track.appendChild(val);
      } else if (row.empty) {
        track.appendChild(h("span", { class: "bc-val", style: "left:0", text: row.empty }));
      }
      var lab = h("div", { class: "bc-label", text: row.label });
      if (row.sub) lab.appendChild(h("small", { text: row.sub }));
      root.appendChild(h("div", { class: "bc-row" }, [lab, track]));
    });
    container.appendChild(root);
    function select(i, byUser) {
      bars.forEach(function (b, j) { if (b) { b.classList.toggle("is-sel", j === i); b.setAttribute("aria-pressed", j === i ? "true" : "false"); } });
      cfg.onSelect(cfg.rows[i], byUser);
    }
    return { select: select };
  }

  /* ------------------------------------------------------------------ the pin fence: rule-of-thumb calculator */
  // Pin fences used in the thesis: pin height d and gap h (mm), and the stop band its simulations report (GHz).
  // "main" uses Table 3.2's dimensions; its 10-23 GHz band is Chapter 2's result for pins with the same
  // spacing, width and gap. The thesis does not state the Chapter 2 pin height, so the two are not called identical.
  var FENCES = {
    main:    { d: 5,   h: 1,     sim: [10, 23],   what: "Chapter 2’s pins", sub: "Ch. 2 pins", page: "Ch. 2, p. 32" },
    test:    { d: 3,   h: 0.5,   sim: [17, 39],   what: "a waveguide built from these pins", sub: "with the ridge", page: "Ch. 3, pp. 63, 70" },
    coupler: { d: 4.7, h: 1,     sim: [11, 25],   what: "these pins alone", sub: "pins alone", page: "Ch. 4, pp. 100–102" },
    divider: { d: 6,   h: 0.625, sim: [10, 20.5], what: "these pins with the ridge", sub: "with the ridge", page: "Ch. 4, pp. 92–93" }
  };
  function initFence() {
    var root = $("#fence-svg"), dIn = $("#fence-d"), hIn = $("#fence-h");
    var active = "main";
    var S = 11, FLOOR = 226, CX = 150;
    svg("rect", { x: 20, y: FLOOR, width: 260, height: 12, rx: 2, class: "s-metal-dark" }, root);
    var pins = [-1, 0, 1].map(function (i) {
      return svg("rect", { x: CX + i * 6.5 * S - 1.5 * S, width: 3 * S, class: "s-metal", opacity: i === 0 ? 1 : 0.45 }, root);
    });
    var lid = svg("rect", { x: 20, width: 260, height: 10, rx: 2, class: "s-metal-dark" }, root);
    var gapGlow = svg("rect", { x: 20, width: 260, class: "s-band", "stroke-width": 0 }, root);
    var dimD = svg("path", { class: "s-dim" }, root), dimH = svg("path", { class: "s-dim" }, root);
    var txtD = svg("text", { class: "s-lbl-strong s-lbl-lg", "text-anchor": "end" }, root);
    var txtH = svg("text", { class: "s-lbl-strong s-lbl-lg" }, root);
    svg("text", { x: 24, y: 248, class: "s-lbl", text: "floor" }, root);
    var txtLid = svg("text", { x: 24, class: "s-lbl", text: "lid" }, root);

    function update() {
      var d = parseFloat(dIn.value), g = parseFloat(hIn.value);
      var top = FLOOR - d * S, lidY = top - g * S;
      pins.forEach(function (p) { p.setAttribute("y", top); p.setAttribute("height", d * S); });
      lid.setAttribute("y", lidY - 10);
      gapGlow.setAttribute("y", lidY); gapGlow.setAttribute("height", Math.max(g * S, 0.5));
      txtLid.setAttribute("y", lidY - 14);
      var xd = CX - 1.5 * S - 9, xh = CX + 1.5 * S + 10;
      dimD.setAttribute("d", "M" + (xd - 4) + " " + top + "h8M" + xd + " " + top + "V" + FLOOR + "M" + (xd - 4) + " " + FLOOR + "h8");
      dimH.setAttribute("d", "M" + (xh - 4) + " " + lidY + "h8M" + xh + " " + lidY + "V" + top + "M" + (xh - 4) + " " + top + "h8");
      txtD.setAttribute("x", xd - 7); txtD.setAttribute("y", (top + FLOOR) / 2 + 5); txtD.textContent = "d";
      txtH.setAttribute("x", xh + 7); txtH.setAttribute("y", (top + lidY) / 2 + 5); txtH.textContent = "h";

      var f1 = 75 / d, f2 = 150 / (d + g), ratio = f2 / f1, ok = ratio > 1.001;
      $("#fence-d-out").textContent = fmt(d, 1) + " mm";
      $("#fence-h-out").textContent = trim(g, 3) + " mm";
      $("#fence-f1").textContent = fmt(f1, 1) + " GHz";
      $("#fence-f2").textContent = fmt(f2, 1) + " GHz";
      $("#fence-ratio").textContent = ok ? fmt(ratio, 2) + " : 1" : "no band";
      $("#fence-ratio-box").classList.toggle("is-bad", !ok);

      var preset = active ? FENCES[active] : null;
      var rows = [{ label: "Rule of thumb", a: ok ? f1 : null, b: f2, kind: "rule", empty: "no stop band" }];
      if (preset) rows.push({ label: "Thesis simulation", sub: preset.sub, a: preset.sim[0], b: preset.sim[1], kind: "sim" });
      bandChart($("#fence-axis"), { min: 0, max: 75, ticks: [0, 15, 30, 45, 60, 75], rows: rows, tight: true, digits: 1 });

      var msg;
      if (!ok) {
        msg = "No stop band. With the gap as tall as the pin, the fence fails before it starts. Shrink the gap or lengthen the pin.";
      } else {
        msg = "Rule of thumb: about " + fmt(f1, 1) + " to " + fmt(f2, 1) + " GHz, a ratio of " + fmt(ratio, 2) + " : 1.";
        if (preset) msg += " Thesis simulation of " + preset.what + ": about " + trim(preset.sim[0], 1) + " to " +
          trim(preset.sim[1], 1) + " GHz (" + preset.page + ").";
        else if (g > d * 0.5) msg += " The gap is more than half the pin height, so the band is narrow.";
        else msg += " Taller pins move the band down; a thinner gap widens it.";
      }
      $("#fence-text").textContent = msg;
      $$("[data-fence-preset]").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-fence-preset") === active); });
    }
    dIn.addEventListener("input", function () { active = null; update(); tried("fence"); });
    hIn.addEventListener("input", function () { active = null; update(); });
    $$("[data-fence-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var prevD = parseFloat(dIn.value);
        active = b.getAttribute("data-fence-preset");
        dIn.value = FENCES[active].d; hIn.value = FENCES[active].h; update();
        tried("fence", FENCES[active].d !== prevD);
      });
    });
    update();
  }

  /* ------------------------------------------------------------------ chapter 2: connector chart and decibel slider */
  var RADAR = [[13.25, 14.2], [15.5, 17.5]]; // airborne radar bands, Ch. 2 p. 16
  var CH2_ROWS = [
    { label: "What the pins allow", sub: "the band on offer", a: 10, b: 23, kind: "sim", note: "Stop band of the pins used in this chapter, about 2.3 : 1.", page: "Ch. 2, p. 32" },
    { label: "Old probe, open end", sub: "judged at −10 dB", a: 12.5, b: 17, kind: "sim", note: "The classic probe-in-a-hole design, judged at −10 dB. About a third of the band.", page: "Ch. 2, p. 17" },
    { label: "Old probe, shorted end", sub: "judged at −10 dB", a: 11.5, b: 19, kind: "sim", note: "An improved version of the probe, judged at −10 dB. About half of the band.", page: "Ch. 2, p. 18" },
    { label: "New connector, two back to back", sub: "below −18 dB", a: 10, b: 23, kind: "meas", note: "Designed for 10 to 25 GHz (2.5 : 1). The measurement, plotted from 10 to 23 GHz, stays below −18 dB.", page: "Ch. 2, pp. 23, 33–35" },
    { label: "Waveguide with new connectors", sub: "limited by the pins", a: 12.5, b: 23, kind: "meas", note: "Measured and simulated curves agree closely. The 12.5 GHz lower edge comes from the finite rows of pins, not the connector.", page: "Ch. 2, pp. 20–21, 33–35" }
  ];
  function initCh2() {
    var detail = $("#ch2-detail");
    bandChart($("#ch2-chart"), {
      min: 8, max: 27, ticks: [10, 15, 20, 25], refs: RADAR, rows: CH2_ROWS,
      onSelect: function (row, byUser) { detail.innerHTML = detailHtml(row); if (byUser) tried("ch2"); }
    });
    var db = $("#db-in");
    function update() {
      var v = parseFloat(db.value), frac = Math.pow(10, v / 10), pc = frac * 100;
      var pcTxt = pc >= 10 ? fmt(pc, 0) : pc >= 1 ? fmt(pc, 1) : fmt(pc, 2);
      var rest = 100 - pc;
      $("#db-out").textContent = MINUS + Math.abs(v) + " dB";
      $("#db-refl").style.width = pc + "%";
      $("#db-text").textContent = "At " + MINUS + Math.abs(v) + " dB, about " + pcTxt + "% of the power bounces back (orange) and " +
        (rest >= 99 ? fmt(rest, 1) : fmt(rest, 0)) + "% carries on (blue).";
    }
    db.addEventListener("input", update);
    update();
  }

  /* ------------------------------------------------------------------ chapter 3a: counting ripples (toy test piece) */
  function initRipple() {
    var root = $("#ripple-svg"), input = $("#ripple-f");
    var U0 = 0.06, U1 = 0.40, U2 = 0.60, NA = 5.5, NB = 6.5, G = 0.5;
    var TA = 34, BA = 150;          // transmission plot top / bottom
    var SY = 190, SH = 44;          // strip (inside the test piece)
    var TB = 278, BB = 398;         // dispersion plot
    var X0, X1, SX, SW, update = function () {};
    function ux(u) { return X0 + (X1 - X0) * u; }
    function halves(u) {            // how many half-waves fit along the piece (toy dispersion)
      if (u < U0) return null;
      if (u <= U1) return NA * (2 / Math.PI) * Math.asin(clamp((u - U0) / (U1 - U0), 0, 1));
      if (u < U2) return null;
      return NB * Math.sqrt(1 - (U2 / u) * (U2 / u)) / Math.sqrt(1 - U2 * U2);
    }
    function edge(u) {              // soft band edges
      var w = 0.014;
      function ss(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
      if (u < U0 || (u > U1 && u < U2)) return 0;
      if (u <= U1) return Math.min(ss((u - U0) / w), ss((U1 - u) / w));
      return ss((u - U2) / w);
    }
    function trans(u) {
      var n = halves(u);
      if (n === null) return 0;
      return (1 - G * G) / Math.sqrt(1 + Math.pow(G, 4) - 2 * G * G * Math.cos(2 * Math.PI * n)) * edge(u);
    }
    var peaks = [], n;
    for (n = 1; n <= 5; n++) peaks.push({ u: U0 + (U1 - U0) * Math.sin(n * Math.PI / (2 * NA)), n: n, band: "A" });
    for (n = 1; n <= 6; n++) peaks.push({ u: U2 / Math.sqrt(1 - Math.pow(n / NB, 2) * (1 - U2 * U2)), n: n, band: "B" });
    function ny(nv) { return BB - nv * (BB - TB) / 7; }

    function build(narrow) {
      root.textContent = "";
      var VW = narrow ? 390 : 720;
      root.setAttribute("viewBox", "0 0 " + VW + " 430");
      X0 = narrow ? 40 : 70; X1 = VW - (narrow ? 10 : 20);
      SX = narrow ? X0 : 170; SW = narrow ? X1 - X0 : 430;
      var mid = (ux(U1) + ux(U2)) / 2, k;
      [[TA - 8, BA], [TB - 4, BB]].forEach(function (yy) {
        svg("rect", { x: ux(U1), y: yy[0], width: ux(U2) - ux(U1), height: yy[1] - yy[0], class: "s-band" }, root);
        svg("rect", { x: ux(0), y: yy[0], width: ux(U0) - ux(0), height: yy[1] - yy[0], class: "s-dead" }, root);
      });
      var labels = svg("g", {}, null);
      svg("text", { x: mid, y: TA + 8, "text-anchor": "middle", class: "s-lbl-strong s-halo-soft", text: narrow ? "band" : "band gap" }, labels);
      svg("text", { x: mid, y: TA + 24, "text-anchor": "middle", class: (narrow ? "s-lbl-strong" : "s-lbl") + " s-halo-soft", text: narrow ? "gap" : "nothing gets through" }, labels);
      svg("text", { x: mid, y: (TB + BB) / 2 + 4, "text-anchor": "middle", class: "s-lbl s-halo-soft", text: narrow ? "no dots" : "no dots here" }, labels);
      svg("text", { x: X0, y: 14, class: "s-lbl-strong", text: narrow ? "1. Signal that gets through" : "1. Signal that gets through the test piece" }, root);
      svg("path", { d: "M" + X0 + " " + TA + "V" + BA + "H" + X1, class: "s-axis" }, root);
      svg("text", { x: X0 - 6, y: TA + 4, "text-anchor": "end", class: "s-num", text: "all" }, root);
      svg("text", { x: X0 - 6, y: BA + 4, "text-anchor": "end", class: "s-num", text: "none" }, root);
      var d = "";
      for (k = 0; k <= 900; k++) { var u = k / 900; d += (k ? "L" : "M") + ux(u).toFixed(1) + " " + (BA - (BA - TA - 6) * trans(u)).toFixed(1); }
      svg("path", { d: d, class: "s-wave", "stroke-width": narrow ? 2 : 2.4 }, root);

      svg("text", { x: X0, y: SY - 10, class: "s-lbl-strong", text: narrow ? "2. Wave inside the piece" : "2. Wave pattern inside the test piece right now" }, root);
      svg("rect", { x: SX, y: SY, width: SW, height: SH, rx: 6, class: "s-metal", opacity: 0.22 }, root);
      var strip = svg("path", { class: "s-fill-crest", opacity: 0.75 }, root);
      var stripTxt = narrow
        ? svg("text", { x: X1, y: SY - 10, "text-anchor": "end", class: "s-lbl" }, root)
        : svg("text", { x: SX + SW + 10, y: SY + SH / 2 + 4, class: "s-lbl" }, root);
      if (!narrow) svg("text", { x: SX - 10, y: SY + SH / 2 + 4, "text-anchor": "end", class: "s-lbl", text: "signal in →" }, root);

      svg("text", { x: X0, y: TB - 14, class: "s-lbl-strong", text: narrow ? "3. Dispersion curve, one dot per peak" : "3. The dispersion curve, one dot per peak" }, root);
      svg("path", { d: "M" + X0 + " " + TB + "V" + BB + "H" + X1, class: "s-axis" }, root);
      for (k = 1; k <= 6; k++) {
        svg("line", { x1: X0, x2: X1, y1: ny(k), y2: ny(k), class: "s-grid" }, root);
        svg("text", { x: X0 - 6, y: ny(k) + 4, "text-anchor": "end", class: "s-num", text: String(k) }, root);
      }
      svg("text", { class: "s-lbl", "text-anchor": "middle", transform: "translate(" + (narrow ? 11 : 18) + " " + (TB + BB) / 2 + ") rotate(-90)", text: "half-waves that fit" }, root);
      svg("text", { x: X1, y: BB + 22, "text-anchor": "end", class: "s-lbl", text: "frequency →" }, root);
      var lineA = svg("path", { class: "s-mode" }, root), lineB = svg("path", { class: "s-mode" }, root);
      var dots = peaks.map(function (p) { return svg("circle", { cx: ux(p.u), cy: ny(p.n), r: narrow ? 4.5 : 5.5, class: "s-dot-pending" }, root); });
      var marker = svg("line", { y1: TA - 8, y2: BA, class: "s-marker" }, root);
      var marker2 = svg("line", { y1: TB - 4, y2: BB, class: "s-marker" }, root);
      root.appendChild(labels);
      var knob = svg("circle", { r: 6, class: "s-fill-accent" }, root);

      update = function () {
        var u = parseFloat(input.value) / 1000;
        var x = ux(u), nNow = halves(u);
        marker.setAttribute("x1", x); marker.setAttribute("x2", x);
        marker2.setAttribute("x1", x); marker2.setAttribute("x2", x);
        knob.setAttribute("cx", x); knob.setAttribute("cy", BA - (BA - TA - 6) * trans(u));
        var da = "", dbp = "", countA = 0, countB = 0, onPeak = null;
        peaks.forEach(function (p, idx) {
          var seen = u >= p.u - 0.0005;
          dots[idx].setAttribute("class", seen ? "s-dot" : "s-dot-pending");
          dots[idx].setAttribute("opacity", seen ? 1 : 0.35);
          if (seen) {
            if (p.band === "A") { da += (da ? "L" : "M") + ux(p.u).toFixed(1) + " " + ny(p.n).toFixed(1); countA++; }
            else { dbp += (dbp ? "L" : "M") + ux(p.u).toFixed(1) + " " + ny(p.n).toFixed(1); countB++; }
          }
          if (Math.abs(u - p.u) < 0.004) onPeak = p;
        });
        lineA.setAttribute("d", da); lineB.setAttribute("d", dbp);
        var sd = "M" + SX + " " + (SY + SH), steps = 160, j;
        for (j = 0; j <= steps; j++) {
          var s = j / steps, amp;
          if (nNow === null) amp = u < U0 ? 0 : Math.exp(-7 * s);
          else amp = Math.abs(Math.sin(Math.PI * Math.max(nNow, 0.15) * s)) * 0.92 + 0.04;
          sd += "L" + (SX + SW * s).toFixed(1) + " " + (SY + SH - amp * (SH - 4)).toFixed(1);
        }
        strip.setAttribute("d", sd + "L" + (SX + SW) + " " + (SY + SH) + "Z");
        var msg, out;
        if (u < U0) {
          out = "below the setup’s range";
          stripTxt.textContent = "no signal";
          msg = "The test setup doesn’t work this low, so there’s nothing to learn here. Real labs have limits too: the thesis’s adapters covered only 12.4 to 18 GHz.";
        } else if (nNow === null) {
          out = "in the band gap";
          stripTxt.textContent = "dies away";
          msg = "Nothing gets through. No wave can travel among the pins at this frequency, so it fades out a short way in. This empty stretch is the band gap.";
        } else {
          var inA = u <= U1, c = inA ? countA : countB;
          out = inA ? "lower pass band" : "upper pass band";
          stripTxt.textContent = fmt(nNow, 1) + " half-waves";
          if (onPeak) msg = "Peak " + onPeak.n + ". Exactly " + onPeak.n + " half-wave" + (onPeak.n > 1 ? "s fit" : " fits") + " along the piece, the echoes line up, and a new dot lands on the curve.";
          else msg = "The signal gets through, more at some frequencies than others. You have passed " + c + " peak" + (c === 1 ? "" : "s") +
            " in this band so far. Each one means one more half-wave fits.";
        }
        $("#ripple-out").textContent = out;
        $("#ripple-text").textContent = msg;
        return { inGap: u >= U0 && nNow === null };
      };
      update();
    }
    input.addEventListener("input", function () { var r = update(); tried("ripple", r.inGap); });
    onNarrow(build, root);
  }

  /* ------------------------------------------------------------------ chapter 3b: schematic dispersion diagram */
  function initDispersion() {
    var root = $("#disp-svg");
    var mode = "cell", gCell, gRidge;
    function build(narrow) {
      root.textContent = "";
      var VW = narrow ? 390 : 720, VH = narrow ? 452 : 380;
      root.setAttribute("viewBox", "0 0 " + VW + " " + VH);
      var X0 = narrow ? 44 : 78, X1 = narrow ? 378 : 470, Y0 = narrow ? 312 : 336, PX = narrow ? 9.2 : 10; // px per GHz, 0 to 30 GHz
      function fx(p) { return X0 + (X1 - X0) * p; }
      function fy(f) { return Y0 - f * PX; }
      function curve(fn, cls, parent) {
        var d = "";
        for (var i = 0; i <= 60; i++) { var p = i / 60; d += (i ? "L" : "M") + fx(p).toFixed(1) + " " + fy(fn(p)).toFixed(1); }
        return svg("path", { d: d, class: cls }, parent);
      }
      [0, 10, 20, 30].forEach(function (f) {
        svg("line", { x1: X0, x2: X1, y1: fy(f), y2: fy(f), class: "s-grid" }, root);
        svg("text", { x: X0 - 8, y: fy(f) + 4, "text-anchor": "end", class: "s-num", text: String(f) }, root);
      });
      svg("path", { d: "M" + X0 + " " + fy(30) + "V" + Y0 + "H" + X1, class: "s-axis" }, root);
      svg("text", { class: "s-lbl", "text-anchor": "middle", transform: "translate(" + (narrow ? 12 : 22) + " " + fy(15) + ") rotate(-90)", text: "Frequency (GHz)" }, root);
      svg("text", { x: X0, y: Y0 + 18, class: "s-num", text: "0°" }, root);
      svg("text", { x: X1, y: Y0 + 18, "text-anchor": "end", class: "s-num", text: "180°" }, root);
      svg("text", { x: (X0 + X1) / 2, y: Y0 + (narrow ? 20 : 34), "text-anchor": "middle", class: "s-lbl",
        text: narrow ? "Phase turn from one pin to the next" : "How far the wave’s phase turns from one pin to the next" }, root);

      gCell = svg("g", {}, root); gRidge = svg("g", {}, root);
      svg("rect", { x: X0, y: fy(23), width: X1 - X0, height: 13 * PX, class: "s-band" }, gCell);
      svg("rect", { x: X0, y: fy(23), width: X1 - X0, height: 3.5 * PX, class: "s-band-lost" }, gRidge);
      svg("rect", { x: X0, y: fy(10.7), width: X1 - X0, height: 0.7 * PX, class: "s-band-lost" }, gRidge);
      svg("rect", { x: X0, y: fy(19.5), width: X1 - X0, height: 8.8 * PX, class: "s-band" }, gRidge);
      curve(function (p) { return 9.8 * Math.sin(p * Math.PI / 2); }, "s-mode", root);
      curve(function (p) { return 23.1 + 4.4 * p * p; }, "s-mode", root);
      curve(function (p) { return 23.8 + 5.4 * Math.pow(p, 1.5); }, "s-mode", root);
      curve(function (p) { return 10.7 * Math.pow(Math.sin(p * Math.PI / 2), 0.7); }, "s-mode-extra", gRidge);
      curve(function (p) { return 19.5 + 3.2 * Math.pow(p, 1.4); }, "s-mode-extra", gRidge);
      svg("line", { x1: fx(0), y1: fy(0), x2: fx(1), y2: fy(23), class: "s-ghost" }, gRidge);
      svg("line", { x1: fx(10.7 / 23), y1: fy(10.7), x2: fx(19.5 / 23), y2: fy(19.5), class: "s-wave", "stroke-width": 4 }, gRidge);

      var AX = narrow ? X0 : X1 + 18;
      function note(parent, y, strong, lines) {
        svg("text", { x: AX, y: y, class: "s-lbl-strong", text: strong }, parent);
        lines.forEach(function (t, i) { svg("text", { x: AX, y: y + 17 * (i + 1), class: "s-lbl", text: t }, parent); });
      }
      if (narrow) {
        note(gCell, Y0 + 58, "Stop band of the pins alone", ["about 10 to 23 GHz, about 2.3 : 1 (Chapter 2 pins)", "no curve crosses it: nothing can travel"]);
        note(gRidge, Y0 + 58, "Usable band with the ridge", ["10.7 to 19.5 GHz, ratio 1.82 : 1 (Chapter 3 square pin)", "the tinted slices are lost to unwanted waves"]);
      } else {
        note(gCell, fy(18), "Stop band of the pins alone", ["about 10 to 23 GHz", "about 2.3 : 1 (Chapter 2 pins)", "no curve crosses it:", "nothing can travel"]);
        note(gRidge, fy(17), "Usable band with the ridge", ["10.7 to 19.5 GHz", "ratio 1.82 : 1", "(Chapter 3 square pin)"]);
        svg("text", { x: AX, y: fy(21), class: "s-lbl", text: "lost to new unwanted waves" }, gRidge);
        svg("text", { x: AX, y: fy(9.2), class: "s-lbl", text: "lost here too" }, gRidge);
      }
      svg("text", { x: fx(0.50), y: fy(15.6), class: "s-lbl-strong s-halo-soft", "text-anchor": "end", text: "the wanted wave" }, gRidge);
      svg("text", { x: fx(0.50), y: fy(15.6) + 15, class: "s-lbl s-halo-soft", "text-anchor": "end", text: "riding the ridge" }, gRidge);
      svg("text", { x: fx(0.98), y: fy(7.4), class: "s-lbl", "text-anchor": "end", text: "waves among the pins" }, root);
      svg("text", { x: fx(0.02), y: fy(27.6), class: "s-lbl", text: "more waves among the pins" }, root);
      set(mode);
    }
    function set(m) {
      mode = m;
      gCell.style.display = mode === "cell" ? "" : "none";
      gRidge.style.display = mode === "ridge" ? "" : "none";
      $$("[data-disp]").forEach(function (b) {
        var on = b.getAttribute("data-disp") === mode;
        b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      $("#disp-text").textContent = mode === "cell"
        ? "Pins alone: between about 10 and 23 GHz no curve exists, so no wave can travel through the pins. That is the stop band, and it looks generous."
        : "With the ridge, the wanted wave is the nearly straight line. Unwanted waves (dashed) creep in at both edges, so the usable band shrinks to 10.7–19.5 GHz.";
    }
    $$("[data-disp]").forEach(function (b) {
      b.addEventListener("click", function () { set(b.getAttribute("data-disp")); tried("disp", mode === "ridge"); });
    });
    onNarrow(build, root);
  }

  /* ------------------------------------------------------------------ chapter 3c: pin shapes */
  // Bandwidth ratios from thesis Ch. 3, pp. 73-74 (simulated): pins alone, then with the ridge.
  var SHAPES = [
    { id: "square", name: "Square pin", sub: "the standard choice", alone: 2.39, ridge: 1.82,
      text: "The standard, and easy to machine. Adding the ridge cuts its ratio from 2.39 to 1.82, so it keeps 76.2% of what the pins alone promised." },
    { id: "cone", name: "Cone", sub: "narrower at the base", alone: 2.63, ridge: 2.04,
      text: "3 mm wide at the top and half that at the base. Better than the square pin (2.63 alone, 2.04 with the ridge, keeping 77.6%), but much harder to machine." },
    { id: "zcone", name: "Cone on its point", sub: "base shrunk to nothing", alone: 2.75, ridge: 2.68,
      text: "The best of all: it barely notices the ridge (2.75 to 2.68, keeping 97.5%). The thesis studies it as an extreme case and calls it almost impossible to manufacture." },
    { id: "printed", name: "Printed cone", sub: "copper on circuit board", alone: 2.12, ridge: 2.04,
      text: "The same outline printed flat in copper on a thin board standing on edge. Lower alone (2.12), but it loses little to the ridge (2.04). The catch: making sure its tip really connects to the floor." },
    { id: "gprinted", name: "Grounded printed cone", sub: "the thesis’s proposal", alone: 2.2, ridge: 2.02,
      text: "The printed cone plus a 1 mm copper strip along the bottom that guarantees the connection. 2.2 alone and 2.02 with the ridge: nearly as good as the solid cone, and cheap to make." }
  ];
  function shapeIcon(id) {
    var s = svg("svg", { viewBox: "0 0 44 44", "aria-hidden": "true" });
    svg("rect", { x: 4, y: 3, width: 36, height: 3.5, rx: 1, class: "ic-plate" }, s);
    svg("rect", { x: 4, y: 38, width: 36, height: 3.5, rx: 1, class: "ic-plate" }, s);
    if (id === "square") svg("rect", { x: 15, y: 11, width: 14, height: 27, class: "ic-metal" }, s);
    if (id === "cone") svg("path", { d: "M14 11h16l-4 27h-8z", class: "ic-metal" }, s);
    if (id === "zcone") svg("path", { d: "M14 11h16l-8 27z", class: "ic-metal" }, s);
    if (id === "printed" || id === "gprinted") {
      svg("rect", { x: 9, y: 11, width: 26, height: 27, class: "ic-board" }, s);
      svg("path", { d: id === "printed" ? "M11 11h22l-11 27z" : "M11 11h22l-11 21z", class: "ic-copper" }, s);
      if (id === "gprinted") svg("rect", { x: 9, y: 32, width: 26, height: 6, class: "ic-copper" }, s);
    }
    return s;
  }
  function initShapes() {
    var box = $("#shapes-chart");
    function w(v) { return (v - 1) / 2 * 100; }
    var axisBars = h("span", { class: "sc-bars" });
    [1, 1.5, 2, 2.5, 3].forEach(function (t) {
      axisBars.appendChild(h("span", { class: "sc-tick", style: "left:" + w(t) + "%", text: t === 1 ? "1 : 1" : t === 3 ? "3 : 1" : String(t) }));
    });
    box.appendChild(h("div", { class: "sc-axis", "aria-hidden": "true" }, [h("span", { class: "sc-icon" }), h("span", { class: "sc-name" }), axisBars]));
    var rows = SHAPES.map(function (sp) {
      var icon = h("span", { class: "sc-icon" }); icon.appendChild(shapeIcon(sp.id));
      var name = h("span", { class: "sc-name", text: sp.name }); name.appendChild(h("small", { text: sp.sub }));
      function line(cls, v) {
        return h("span", { class: "sc-line" }, [
          h("span", { class: "sc-bar " + cls, style: "width:" + w(v) + "%" }),
          h("span", { class: "sc-num", style: "left:" + w(v) + "%", text: fmt(v, 2) })
        ]);
      }
      var btn = h("button", { type: "button", class: "sc-row", "aria-pressed": "false",
        "aria-label": sp.name + ": bandwidth ratio " + sp.alone + " for the pins alone, " + sp.ridge + " with the ridge" },
        [icon, name, h("span", { class: "sc-bars" }, [line("sc-alone", sp.alone), line("sc-ridge", sp.ridge)])]);
      btn.addEventListener("click", function () { select(sp.id); tried("shapes"); });
      box.appendChild(btn);
      return btn;
    });
    function select(id) {
      SHAPES.forEach(function (sp, i) {
        var on = sp.id === id;
        rows[i].classList.toggle("is-on", on); rows[i].setAttribute("aria-pressed", on ? "true" : "false");
        if (on) $("#shapes-text").innerHTML = '<span class="detail-title">' + esc(sp.name) + ".</span> " + esc(sp.text);
      });
    }
  }

  /* ------------------------------------------------------------------ chapter 4: background pins for the device sketches */
  function initDevices() {
    ["divider-pins", "coupler-pins"].forEach(function (id) {
      var g = document.getElementById(id);
      if (!g) return;
      for (var y = 9; y < 190; y += 18) for (var x = 9; x < 320; x += 18) svg("rect", { x: x - 4, y: y - 4, width: 8, height: 8, rx: 1 }, g);
    });
  }

  /* ------------------------------------------------------------------ chapter 5: circulator */
  function initCirculator() {
    var root = $("#circ-svg");
    var C = { x: 210, y: 192 }, R = 40, ARM = 124;
    var ANG = { 1: -90, 2: 30, 3: 150 };
    var ROLE = { 1: "transmitter", 2: "antenna", 3: "receiver" };
    function pt(deg, r) { var a = deg * Math.PI / 180; return { x: C.x + r * Math.cos(a), y: C.y + r * Math.sin(a) }; }
    function distToArm(x, y) {
      var best = 1e9;
      [1, 2, 3].forEach(function (p) {
        var e = pt(ANG[p], ARM + 30), dx = e.x - C.x, dy = e.y - C.y;
        var t = clamp(((x - C.x) * dx + (y - C.y) * dy) / (dx * dx + dy * dy), 0, 1);
        best = Math.min(best, Math.hypot(x - (C.x + t * dx), y - (C.y + t * dy)));
      });
      return best;
    }
    var gp = svg("g", {}, root);
    for (var y = 20; y < 350; y += 20) for (var x = 20; x < 410; x += 20) {
      if (Math.hypot(x - C.x, y - C.y) < 166 && distToArm(x, y) > 24) svg("rect", { x: x - 5, y: y - 5, width: 10, height: 10, rx: 1.5, class: "s-metal", opacity: 0.4 }, gp);
    }
    [1, 2, 3].forEach(function (p) {
      var e = pt(ANG[p], ARM);
      svg("line", { x1: C.x, y1: C.y, x2: e.x, y2: e.y, stroke: "var(--metal-dark)", "stroke-width": 24, "stroke-linecap": "butt" }, root);
    });
    var trails = svg("g", {}, root);
    svg("circle", { cx: C.x, cy: C.y, r: R, class: "s-ferrite" }, root);
    var spin = svg("g", { fill: "none", stroke: "#fff", "stroke-width": 2.5, "stroke-linecap": "round", opacity: 0.9 }, root);
    var spinArc = svg("path", {}, spin), spinHead = svg("path", { fill: "#fff", stroke: "none" }, spin);
    svg("text", { x: C.x, y: C.y + 4, "text-anchor": "middle", fill: "#fff", "font-size": 12, "font-weight": 600, text: "ferrite" }, root);
    var ports = {};
    [1, 2, 3].forEach(function (p) {
      var e = pt(ANG[p], ARM + 14);
      var g = svg("g", { class: "s-port", role: "button", tabindex: "0", "aria-label": "Send a signal into port " + p + " (" + ROLE[p] + ")" }, root);
      svg("circle", { cx: e.x, cy: e.y, r: 19 }, g);
      svg("text", { x: e.x, y: e.y + 5, text: String(p) }, g);
      var lx = p === 1 ? e.x + 28 : e.x, ly = p === 1 ? e.y + 5 : e.y + 38;
      svg("text", { x: lx, y: ly, class: "s-lbl s-halo", "text-anchor": p === 1 ? "start" : "middle", text: "e.g. " + ROLE[p] }, root);
      g.addEventListener("click", function () { send(p); });
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); send(p); } });
      ports[p] = g;
    });
    var pulseLayer = svg("g", {}, root);
    var mag = 1, anim = 0, lastPort = 0;

    function drawSpin() {
      if (mag === 0) { spin.style.display = "none"; return; }
      spin.style.display = "";
      var r = R - 11, a0 = mag > 0 ? -150 : -30, a1 = mag > 0 ? -30 : -150;
      var s = pt(a0, r), e = pt(a1, r);
      spinArc.setAttribute("d", "M" + s.x + " " + s.y + "A" + r + " " + r + " 0 0 " + (mag > 0 ? 1 : 0) + " " + e.x + " " + e.y);
      var dir = mag > 0 ? 1 : -1, ar = a1 * Math.PI / 180;
      var tx = -Math.sin(ar) * dir, ty = Math.cos(ar) * dir, nx = Math.cos(ar), nyv = Math.sin(ar);
      spinHead.setAttribute("d", "M" + (e.x + tx * 8) + " " + (e.y + ty * 8) + "L" + (e.x - tx * 2 + nx * 6) + " " + (e.y - ty * 2 + nyv * 6) +
        "L" + (e.x - tx * 2 - nx * 6) + " " + (e.y - ty * 2 - nyv * 6) + "Z");
    }
    function route(from, to) {
      var a = pt(ANG[from], ARM - 4), ea = pt(ANG[from], R + 5), eb = pt(ANG[to], R + 5), b = pt(ANG[to], ARM - 4);
      var delta = ((ANG[to] - ANG[from]) % 360 + 360) % 360;      // 120 = next port clockwise on screen
      var sweep = delta === 120 ? 1 : 0;
      return "M" + a.x + " " + a.y + "L" + ea.x + " " + ea.y + "A" + (R + 5) + " " + (R + 5) + " 0 0 " + sweep + " " + eb.x + " " + eb.y + "L" + b.x + " " + b.y;
    }
    function next(p, dir) { return ((p - 1 + dir + 3) % 3) + 1; }
    function clearState() {
      cancelAnimationFrame(anim);
      trails.textContent = ""; pulseLayer.textContent = "";
      [1, 2, 3].forEach(function (p) { ports[p].setAttribute("class", "s-port"); });
    }
    function send(p, quietly) {
      clearState();
      lastPort = p;
      if (!quietly) tried("circ", mag === 1);
      ports[p].classList.add("is-in");
      var outs = mag === 0 ? [next(p, 1), next(p, -1)] : [next(p, mag)];
      var quiet = mag === 0 ? [] : [next(p, -mag)];
      var paths = outs.map(function (o) {
        var pe = svg("path", { d: route(p, o), class: "s-trail" }, trails);
        if (mag === 0) { pe.setAttribute("stroke-width", 3); pe.setAttribute("opacity", 0.6); }
        var len = pe.getTotalLength();
        pe.setAttribute("stroke-dasharray", "0 " + (len + 10));
        return { el: pe, len: len, dot: svg("circle", { r: mag === 0 ? 5 : 7, class: "s-pulse" }, pulseLayer) };
      });
      var text = $("#circ-text");
      var o1 = outs[0], msg;
      if (mag === 0) {
        msg = "Magnet removed: the ferrite treats both directions alike. The signal from port " + p + " splits between ports " + outs[0] + " and " + outs[1] +
          ", and part bounces back. No one-way behaviour.";
      } else {
        msg = "In at port " + p + ", out at port " + o1 + ". Port " + quiet[0] + " stays quiet.";
        if (mag === 1) {
          if (p === 1) msg += " The transmitter reaches the antenna, and none of it hits the delicate receiver.";
          if (p === 2) msg += " An echo at the antenna goes to the receiver, not back into the transmitter.";
          if (p === 3) msg += " Each signal takes the next exit, so port 3 leads on to port 1.";
        } else {
          msg += " With the magnet flipped, the roundabout runs the other way.";
        }
      }
      function finish() {
        paths.forEach(function (pp) { pp.el.setAttribute("stroke-dasharray", "none"); pp.dot.remove(); });
        outs.forEach(function (o) { ports[o].classList.add("is-out"); });
        quiet.forEach(function (q) { ports[q].classList.add("is-quiet"); });
        text.textContent = msg;
      }
      if (reducedMotion()) { finish(); return; }
      text.textContent = "Signal entering port " + p + "…";
      var t0 = 0, DUR = 1300;
      function step(ts) {
        if (!t0) t0 = ts;
        var k = clamp((ts - t0) / DUR, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        paths.forEach(function (pp) {
          var l = pp.len * e, q = pp.el.getPointAtLength(l);
          pp.el.setAttribute("stroke-dasharray", l + " " + (pp.len + 10));
          pp.dot.setAttribute("cx", q.x); pp.dot.setAttribute("cy", q.y);
        });
        if (k < 1) anim = requestAnimationFrame(step); else finish();
      }
      anim = requestAnimationFrame(step);
    }
    $$("[data-circ-port]").forEach(function (b) { b.addEventListener("click", function () { send(parseInt(b.getAttribute("data-circ-port"), 10)); }); });
    $$("[data-circ-mag]").forEach(function (b) {
      b.addEventListener("click", function () {
        mag = parseInt(b.getAttribute("data-circ-mag"), 10);
        $$("[data-circ-mag]").forEach(function (o) { var on = o === b; o.classList.toggle("is-on", on); o.setAttribute("aria-pressed", on ? "true" : "false"); });
        drawSpin();
        if (lastPort) send(lastPort, true); else clearState();
      });
    });
    drawSpin();
  }

  /* ------------------------------------------------------------------ chapter 6a: fabric permittivity */
  // Thesis Ch. 6, pp. 146 and 151: effective permittivity in the gap, and the material's own value.
  var SAMPLES = [
    { id: "lz", name: "Circuit-board check piece", phrase: "the check piece", sub: "known value 1.96", eff: 1.65, er: 1.92,
      extra: "The maker’s value is 1.96, so the method is off by about 2%." },
    { id: "s1", name: "Fabric 1", phrase: "fabric 1", sub: "65% cotton, 35% polyester", eff: 1.33, er: 1.38,
      extra: "A resonance measurement from another study gave 1.41." },
    { id: "s2", name: "Fabric 2", phrase: "fabric 2", sub: "100% cotton", eff: 1.425, er: 1.53,
      extra: "Pure cotton slows the wave a little more than the blend." }
  ];
  function initFabric() {
    var list = $("#fabric-opts"), root = $("#fabric-svg");
    var X0 = 56, X1 = 330, Y0 = 244, F0 = 13, F1 = 20, K = 15.5; // px per GHz of "air" phase
    function fx(f) { return X0 + (f - F0) / (F1 - F0) * (X1 - X0); }
    function fy(f, s) { return Y0 - (f * s - F0) * K - 14; }
    svg("path", { d: "M" + X0 + " 22V" + Y0 + "H" + (X1 + 16), class: "s-axis" }, root);
    svg("text", { x: X0, y: Y0 + 20, "text-anchor": "middle", class: "s-num", text: "13" }, root);
    svg("text", { x: X1, y: Y0 + 20, "text-anchor": "middle", class: "s-num", text: "20 GHz" }, root);
    svg("text", { class: "s-lbl", "text-anchor": "middle", transform: "translate(26 133) rotate(-90)", text: "how fast the phase turns" }, root);
    svg("line", { x1: fx(F0), y1: fy(F0, 1), x2: fx(F1), y2: fy(F1, 1), class: "s-wave-2" }, root);
    svg("text", { x: fx(15), y: Y0 - 9, class: "s-lbl", text: "empty (air)" }, root);
    var line = svg("line", { class: "s-wave" }, root);
    var lab = svg("text", { class: "s-lbl-strong", "text-anchor": "end" }, root);
    var btns = SAMPLES.map(function (s) {
      var b = h("button", { type: "button", class: "opt", "aria-pressed": "false",
        "aria-label": s.name + ", " + s.sub + ": measured value " + fmt(s.er, 2) }, [
        h("span", { class: "opt-name", text: s.name }),
        h("span", { class: "opt-sub", text: s.sub }),
        h("span", { class: "opt-val", text: fmt(s.er, 2) })
      ]);
      b.addEventListener("click", function () { select(s.id); tried("fabric", s.id !== "lz"); });
      list.appendChild(b);
      return b;
    });
    function select(id) {
      SAMPLES.forEach(function (s, i) {
        var on = s.id === id;
        btns[i].setAttribute("aria-pressed", on ? "true" : "false");
        if (!on) return;
        var k = Math.sqrt(s.eff);
        line.setAttribute("x1", fx(F0)); line.setAttribute("y1", fy(F0, k));
        line.setAttribute("x2", fx(F1)); line.setAttribute("y2", fy(F1, k));
        lab.setAttribute("x", fx(F1) - 10); lab.setAttribute("y", fy(F1, k) - 4);
        lab.textContent = "with " + s.phrase;
        $("#fabric-text").textContent = "With " + s.phrase + " in the gap, the phase turns " + fmt(k, 3) +
          " times faster than in air. Squared, that is the effective value " + trim(s.eff, 3) +
          ", which converts to " + fmt(s.er, 2) + " for the material. " + s.extra;
      });
    }
    select("lz");
  }

  /* ------------------------------------------------------------------ chapter 6b: leaky-wave antenna (illustrative tilt) */
  function initAntenna() {
    var root = $("#ant-svg"), input = $("#ant-f");
    var OX = 260, OY = 262, beam, arc;
    function build(narrow) {
      root.textContent = "";
      root.setAttribute("viewBox", narrow ? "60 0 400 330" : "0 0 520 330");
      var lg = narrow ? " s-lbl-xl" : "";
      svg("line", { x1: OX, y1: OY, x2: OX, y2: 34, class: "s-ghost" }, root);
      svg("text", { x: OX, y: 24, "text-anchor": "middle", class: "s-lbl s-lbl-lg" + lg, text: "straight up" }, root);
      beam = svg("path", { d: "M" + OX + " " + OY + "C" + (OX - 46) + " " + (OY - 90) + " " + (OX - 30) + " " + (OY - 214) + " " + OX + " " + (OY - 214) +
        "C" + (OX + 30) + " " + (OY - 214) + " " + (OX + 46) + " " + (OY - 90) + " " + OX + " " + OY + "Z", class: "s-beam" }, root);
      arc = svg("path", { class: "s-dim" }, root);
      svg("rect", { x: 70, y: OY, width: 380, height: 16, rx: 3, class: "s-metal-dark" }, root);
      for (var i = 0; i < 12; i++) svg("rect", { x: 92 + i * 30, y: OY - 1, width: 12, height: 5, fill: "var(--card)" }, root);
      svg("rect", { x: 70, y: OY + 16, width: 380, height: 22, rx: 3, class: "s-metal", opacity: 0.5 }, root);
      svg("text", { x: 260, y: OY + 60, "text-anchor": "middle", class: "s-lbl s-lbl-lg" + lg, text: narrow ? "slotted lid (side view)" : "slotted lid above the waveguide (side view)" }, root);
      update();
    }
    function update() {
      var f = parseFloat(input.value);
      var theta = (13.8 - f) / 0.6 * 14;      // illustrative only
      beam.setAttribute("transform", "rotate(" + theta.toFixed(2) + " " + OX + " " + OY + ")");
      if (theta > 0.5) {
        var r = 120, a = (theta - 90) * Math.PI / 180;
        arc.setAttribute("d", "M" + OX + " " + (OY - r) + "A" + r + " " + r + " 0 0 1 " + (OX + r * Math.cos(a)).toFixed(1) + " " + (OY + r * Math.sin(a)).toFixed(1));
      } else arc.setAttribute("d", "");
      $("#ant-out").textContent = fmt(f, 2).replace(/0$/, "") + " GHz";
      var d = 13.8 - f, msg;
      if (d < 0.025) msg = "13.8 GHz: every slot is in step, so the beam points straight up. The thesis notes this is also the hardest point to match.";
      else msg = trim(f, 2) + " GHz: the slots are slightly out of step, so the beam " +
        (d <= 0.2 ? "leans a little" : d <= 0.4 ? "leans further" : "leans the furthest of the patterns shown") + " away from straight up.";
      $("#ant-text").textContent = msg;
      return f;
    }
    input.addEventListener("input", function () { var f = update(); tried("ant", f <= 13.6 + 1e-9); });
    onNarrow(build, root, 480);
  }

  /* ------------------------------------------------------------------ all results */
  var RESULTS = [
    { label: "Chapter 2 pins", sub: "what the pins allow", a: 10, b: 23, kind: "sim", note: "Stop band of the pins alone.", page: "Ch. 2, p. 32" },
    { label: "Old probe, open end", sub: "at −10 dB", a: 12.5, b: 17, kind: "sim", note: "Earlier design, shown for comparison.", page: "Ch. 2, p. 17" },
    { label: "Old probe, shorted end", sub: "at −10 dB", a: 11.5, b: 19, kind: "sim", note: "Earlier design, improved.", page: "Ch. 2, p. 18" },
    { label: "New connector", sub: "two back to back", a: 10, b: 23, kind: "meas", note: "Designed for 10 to 25 GHz. The back-to-back measurement, plotted from 10 to 23 GHz, stays below −18 dB.", page: "Ch. 2, pp. 23, 33–35" },
    { label: "Waveguide with new connectors", sub: "Ch. 2", a: 12.5, b: 23, kind: "meas", note: "Measured and simulated agree closely. The lower edge is set by the finite rows of pins.", page: "Ch. 2, pp. 20–21, 33–35" },
    { label: "Band-gap test: lab window", sub: "Ch. 3", a: 12.4, b: 18, kind: "meas", note: "The range the lab’s adapters allowed. The dispersion curve was extracted only here.", page: "Ch. 3, p. 67" },
    { label: "Band-gap test: the pins’ band", sub: "Ch. 3", a: 17, b: 39, kind: "sim", note: "Guiding band of a waveguide built from the test pins. Mostly above the lab window.", page: "Ch. 3, p. 70" },
    { label: "Square-pin line", sub: "with ridge", a: 10.7, b: 19.5, kind: "sim", note: "From the dispersion diagram. The line was also built.", page: "Ch. 3, p. 87" },
    { label: "Grounded printed-cone line", sub: "with ridge", a: 9.3, b: 18.7, kind: "sim", note: "From the dispersion diagram. The line was also built.", page: "Ch. 3, pp. 86–87" },
    { label: "Power divider", sub: "Ch. 4", a: 10.3, b: 20.3, kind: "sim", note: "Reflection below −17 dB over 95% of the pins’ band.", page: "Ch. 4, pp. 93–94" },
    { label: "3-dB hybrid coupler", sub: "Ch. 4", a: 14, b: 16.5, kind: "meas", note: "16.6% bandwidth. Built and measured; agrees with simulation.", page: "Ch. 4, pp. 102–108" },
    { label: "Circulator, 15 GHz", sub: "Ch. 5", a: 12, b: 18, kind: "sim", note: "Almost 40% bandwidth around 15 GHz at −15 dB. The bar spans the plotted range. Not built.", page: "Ch. 5, pp. 122–126" },
    { label: "Circulator, 30 GHz", sub: "Ch. 5", a: 24, b: 36, kind: "sim", note: "Almost 40% bandwidth around 30 GHz at −15 dB. The bar spans the plotted range. Not built.", page: "Ch. 5, pp. 122–126" },
    { label: "Fabric measurement", sub: "plotted range", a: 13, b: 18, kind: "meas", note: "Range of the plotted fabric measurements. The empty waveguide’s own band is 11 to 23 GHz.", page: "Ch. 6, pp. 142, 151–154" },
    { label: "Leaky-wave antenna", sub: "beam patterns shown", a: 13.2, b: 13.8, kind: "sim", note: "The beam scans with frequency, straight up at 13.8 GHz.", page: "Ch. 6, pp. 159–162" }
  ];
  function initResults() {
    var detail = $("#results-detail");
    bandChart($("#results-chart"), {
      min: 8, max: 40, ticks: [10, 15, 20, 25, 30, 35, 40], refs: [[12.4, 18]], rows: RESULTS, tight: true,
      onSelect: function (row) { detail.innerHTML = detailHtml(row); }
    });
    var tb = $("#results-table tbody");
    RESULTS.forEach(function (r) {
      tb.appendChild(h("tr", {}, [
        h("th", { scope: "row", text: r.label + (r.sub ? " (" + r.sub + ")" : "") }),
        h("td", { class: "num", text: trim(r.a, 2) + "–" + trim(r.b, 2) }),
        h("td", {}, [h("span", { class: "ev ev-" + r.kind, text: KIND_TEXT[r.kind] })]),
        h("td", { text: r.note }),
        h("td", { class: "num", text: r.page })
      ]));
    });
  }

  /* ------------------------------------------------------------------ quiz */
  var QUIZ = [
    { q: "Why does the wave stay on the ridge instead of spreading out between the two metal plates?",
      opts: ["The pins form a solid wall with no openings", "Between the lid and the pin tops, the gap is too thin for any wave in the stop band to fit", "The ridge is magnetised and attracts the wave", "Waves always follow the widest piece of metal"],
      right: 1, why: "The lid flips a reflected wave and the pin tops don’t. Between two such surfaces a wave needs at least a quarter wavelength of room, and the gap is thinner than that." },
    { q: "What is a band gap (stop band)?",
      opts: ["The physical air gap between the ridge and the lid", "The range of frequencies a connector reflects", "A range of frequencies that cannot travel through the field of pins", "The distance between two neighbouring pins"],
      right: 2, why: "It is a range of frequencies, not a distance. Inside it the pins act as a fence, so it is also the working band of the waveguide." },
    { q: "For a 5 mm pin under a 1 mm gap, the quick formulas predict a bandwidth ratio of 1.67 to 1. What does the thesis’s full simulation of that pin give?",
      opts: ["Exactly the same ratio", "A much wider ratio, 2.39 to 1", "A narrower ratio than the formula", "No stop band at all"],
      right: 1, why: "The simulated ratio is 2.39 to 1, far wider than the formula’s 1.67. The formulas show which way to move, but they aren’t accurate enough to design with." },
    { q: "A connector has a reflection of −20 dB. How much of the power bounces back?",
      opts: ["20%", "10%", "2%", "1%"],
      right: 3, why: "Every 10 dB is a factor of ten: −10 dB is a tenth, −20 dB is a hundredth, which is 1%." },
    { q: "Why does the thesis insist on including the ridge when working out the band?",
      opts: ["The ridge adds unwanted waves near the band edges, so the usable band is smaller than the pins alone suggest", "The ridge doubles the band", "Simulations cannot run without a ridge", "The ridge changes the colour of the dispersion diagram"],
      right: 0, why: "For square pins the ratio falls from 2.39 (pins alone) to 1.82 (with the ridge). Quoting the first number overstates what you can use." },
    { q: "In the circulator with the magnet on, a signal goes in at port 2. Where does it come out?",
      opts: ["Port 1", "Port 3", "Ports 1 and 3 equally", "It is absorbed in the ferrite"],
      right: 1, why: "A circulator passes each signal to the next port round: 1 to 2, 2 to 3, 3 to 1." },
    { q: "Which of these devices was actually built and measured in the thesis?",
      opts: ["The power divider", "The 30 GHz circulator", "The 3-dB hybrid coupler", "The leaky-wave antenna"],
      right: 2, why: "The coupler was fabricated and its measurements agree with simulation. The other three are reported from simulation only." }
  ];
  function initQuiz() {
    var list = $("#quiz-list"), score = $("#quiz-score");
    var answered = 0, correct = 0;
    function render() {
      list.textContent = ""; answered = 0; correct = 0; score.textContent = "";
      QUIZ.forEach(function (item, qi) {
        var fb = h("p", { class: "q-fb", id: "q-fb-" + qi });
        var opts = h("div", { class: "q-opts" });
        var buttons = item.opts.map(function (text, oi) {
          var b = h("button", { type: "button", class: "q-opt", text: text });
          b.addEventListener("click", function () {
            if (b.disabled) return;
            buttons.forEach(function (o) { o.disabled = true; });
            var ok = oi === item.right;
            b.classList.add(ok ? "is-right" : "is-wrong");
            if (!ok) buttons[item.right].classList.add("is-right");
            fb.textContent = (ok ? "Correct. " : "Not quite. ") + item.why;
            answered++; if (ok) correct++;
            score.textContent = "Answered " + answered + " of " + QUIZ.length + " · " + correct + " correct" + (answered === QUIZ.length ? "." : "");
            if (answered === QUIZ.length) {
              var again = h("button", { type: "button", class: "btn", text: "Try again", style: "margin-left:0.8rem" });
              again.addEventListener("click", function () { render(); list.scrollIntoView({ block: "start" }); });
              score.appendChild(again);
            }
          });
          opts.appendChild(b);
          return b;
        });
        list.appendChild(h("fieldset", { class: "q" }, [h("legend", { text: (qi + 1) + ". " + item.q }), opts, fb]));
      });
    }
    render();
  }

  /* ------------------------------------------------------------------ start */
  function start() {
    safe("predict", initPredict);
    safe("notes", initNotes);
    safe("tips", initTips);
    safe("ruler", initRuler);
    safe("problem", initProblem);
    safe("fence", initFence);
    safe("ch2", initCh2);
    safe("ripple", initRipple);
    safe("dispersion", initDispersion);
    safe("shapes", initShapes);
    safe("devices", initDevices);
    safe("circulator", initCirculator);
    safe("fabric", initFabric);
    safe("antenna", initAntenna);
    safe("results", initResults);
    safe("quiz", initQuiz);
    safe("fit", initFit);
    safe("hero", initHero);
    safe("scroll", initScroll);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
