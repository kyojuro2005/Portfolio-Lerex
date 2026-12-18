/* ═══════════════════════════════════════════════════════════════
   LeRex Elike — Portfolio Artiste Visuel Togolais
   JavaScript: 3D (Three.js), Scroll animations, Lightbox, Vidéos, Interactions
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var body = document.body;
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isTouch = window.matchMedia('(pointer: coarse)').matches;
  var isMobile = window.innerWidth < 760;

  /* ═══════════════════ 1. THEME TOGGLE ═══════════════════ */
  var themeBtn = document.querySelector('.theme-btn');
  var onThemeChangeCallbacks = [];
  if (localStorage.getItem('lerex-theme') === 'dark') {
    body.classList.add('dark');
  }
  document.documentElement.classList.remove('dark-init');

  function syncTheme() {
    var dark = body.classList.contains('dark');
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(dark));
      themeBtn.setAttribute('aria-label', dark ? 'Passer en thème clair' : 'Passer en thème sombre');
    }
    onThemeChangeCallbacks.forEach(function (fn) {
      fn(dark ? 'dark' : 'light');
    });
  }
  syncTheme();

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      body.classList.toggle('dark');
      localStorage.setItem('lerex-theme', body.classList.contains('dark') ? 'dark' : 'light');
      syncTheme();
    });
  }

  /* ═══════════════════ 1b. HERO MOTION DESIGN SCROLL SEQUENCE ═══════════════════ */
  (function initHeroScrollSequence() {
    var TOTAL_FRAMES = 88;
    var runway = document.getElementById('home');
    var morphBox = document.getElementById('heroMorphBox');
    var canvas = document.getElementById('heroSeqCanvas');
    var finalPhoto = document.getElementById('heroFinalPhoto');
    var staticImg = document.getElementById('heroStaticImg');
    var scrollUI = document.getElementById('heroScrollUI');
    var phaseEl = document.getElementById('heroDrawPhase');
    var progressFill = document.getElementById('heroProgressFill');
    var scrollCue = document.getElementById('heroScrollCue');

    if (!runway || !morphBox || !canvas) return;

    var ctx = canvas.getContext('2d');
    var writeEls = {
      label: document.querySelector('[data-write-stage="label"]'),
      r1: document.querySelector('[data-write-stage="r1"]'),
      r2: document.querySelector('[data-write-stage="r2"]'),
      r3: document.querySelector('[data-write-stage="r3"]'),
      desc: document.querySelector('[data-write-stage="desc"]'),
      actions: document.querySelector('[data-write-stage="actions"]')
    };

    var currentTheme = body.classList.contains('dark') ? 'dark' : 'light';
    if (prefersReduced) {
      if (finalPhoto) finalPhoto.style.opacity = '1';
      return;
    }

    function clamp(v, min, max) {
      return v < min ? min : (v > max ? max : v);
    }

    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function rangeProgress(p, start, end) {
      return clamp((p - start) / (end - start), 0, 1);
    }

    // Dual-theme cached image pools
    var pools = { light: new Array(TOTAL_FRAMES), dark: new Array(TOTAL_FRAMES) };
    var startedPool = { light: false, dark: false };

    function preloadThemePool(theme) {
      if (startedPool[theme]) return;
      startedPool[theme] = true;
      var pool = pools[theme];

      // Build smart load order: endpoints (0, last), quartiles, stride 4, then fill
      var order = [0, TOTAL_FRAMES - 1];
      var added = { 0: true };
      added[TOTAL_FRAMES - 1] = true;
      (isMobile ? [4, 2] : [4, 2, 1]).forEach(function (step) {
        for (var i = 0; i < TOTAL_FRAMES; i += step) {
          if (!added[i]) {
            added[i] = true;
            order.push(i);
          }
        }
      });

      var cursorIdx = 0;
      var inFlight = 0;
      var MAX_CONCURRENT = 8;

      function loadNext() {
        while (inFlight < MAX_CONCURRENT && cursorIdx < order.length) {
          (function (frameIdx) {
            inFlight++;
            var img = new Image();
            var numStr = String(frameIdx).padStart(3, '0');
            img.onload = function () {
              pool[frameIdx] = img;
              inFlight--;
              if (theme === currentTheme) {
                if (frameIdx === 0) {
                  document.documentElement.classList.add('hero-seq-ready');
                }
                if (Math.abs(frameIdx - lastDrawnIdx) <= 4 || lastDrawnIdx === -1) {
                  lastDrawnIdx = -1;
                  scheduleRender();
                }
              }
              loadNext();
            };
            img.onerror = function () {
              inFlight--;
              loadNext();
            };
            img.src = 'video/frames/' + theme + '/f_' + numStr + '.webp';
          })(order[cursorIdx++]);
        }
      }
      loadNext();
    }

    preloadThemePool(currentTheme);

    function findBestLoadedImage(theme, targetIdx) {
      var pool = pools[theme];
      if (pool[targetIdx]) return { img: pool[targetIdx], idx: targetIdx };
      for (var d = 1; d < TOTAL_FRAMES; d++) {
        if (targetIdx - d >= 0 && pool[targetIdx - d]) {
          return { img: pool[targetIdx - d], idx: targetIdx - d };
        }
        if (targetIdx + d < TOTAL_FRAMES && pool[targetIdx + d]) {
          return { img: pool[targetIdx + d], idx: targetIdx + d };
        }
      }
      return null;
    }

    // FLIP geometric targets between viewport center and final resting .hero-visual slot
    var flipDx = 0;
    var flipDy = 0;
    var flipScale = 1;

    function measureFlip() {
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var headerEl = document.querySelector('.header');
      var headerH = headerEl ? headerEl.offsetHeight : (vw < 760 ? 56 : (vw < 980 ? 58 : 68));
      var availH = Math.max(280, vh - headerH);

      var prevTransform = morphBox.style.transform;
      morphBox.style.transform = 'none';
      var rect = morphBox.getBoundingClientRect();
      morphBox.style.transform = prevTransform;

      if (!rect.width || !rect.height) return;

      var targetCX = rect.left + rect.width * 0.5;
      var targetCY = rect.top + rect.height * 0.5;
      var stageCX = vw * 0.5;
      var stageCY = headerH + (availH - 28) * 0.5;

      flipDx = stageCX - targetCX;
      flipDy = stageCY - targetCY;

      var desiredCenterH = (vw < 760)
        ? Math.min(availH * 0.66, vw * 1.12)
        : Math.min(availH * 0.86, vw * 0.75, 720);
      flipScale = Math.max(1.04, desiredCenterH / rect.height);
    }

    function getScrollProgress() {
      var headerEl = document.querySelector('.header');
      var stickyTop = headerEl ? headerEl.offsetHeight : (window.innerWidth < 760 ? 56 : (window.innerWidth < 980 ? 58 : 68));
      var viewH = Math.max(200, window.innerHeight - stickyTop);
      var maxTravel = Math.max(1, runway.offsetHeight - viewH);
      var r = runway.getBoundingClientRect();
      return clamp((stickyTop - r.top) / maxTravel, 0, 1);
    }

    var targetP = getScrollProgress();
    var smoothP = targetP;
    var springM = rangeProgress(targetP, 0.56, window.innerWidth < 980 ? 0.78 : 0.85);
    var velM = 0;
    var lastDrawnIdx = -1;
    var lastDrawnTheme = '';
    var rafId = 0;

    function applyRevealStyles(p, mVal, mVel) {
      // Phase 1: Drawing strokes -> 0.00 to 0.56
      var drawRatio = clamp(p / 0.56, 0, 1);
      var frameIdx = Math.round(drawRatio * (TOTAL_FRAMES - 1));

      if (frameIdx !== lastDrawnIdx || currentTheme !== lastDrawnTheme) {
        var found = findBestLoadedImage(currentTheme, frameIdx);
        if (found && ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(found.img, 0, 0, canvas.width, canvas.height);
          lastDrawnIdx = frameIdx;
          lastDrawnTheme = currentTheme;
          morphBox.classList.add('hero-seq-canvas-ready');
          document.documentElement.classList.add('hero-seq-ready');
        }
      }

      // Cross-dissolve cleanly under peak morph blur directly into authentic photo/lerexwb.webp
      var photoBlend = easeInOutCubic(rangeProgress(mVal, 0.08, 0.58));
      if (canvas) {
        canvas.style.opacity = String(1 - photoBlend);
      }
      if (finalPhoto) {
        finalPhoto.style.opacity = String(photoBlend);
      }

      // Update drawing UI prompt & bar
      if (progressFill) {
        progressFill.style.width = (drawRatio * 100).toFixed(1) + '%';
      }
      if (phaseEl) {
        if (drawRatio < 0.25) phaseEl.textContent = 'Esquisse';
        else if (drawRatio < 0.62) phaseEl.textContent = 'Trait & détails';
        else if (drawRatio < 0.96) phaseEl.textContent = 'Mise en couleur';
        else phaseEl.textContent = 'Portrait achevé';
      }
      if (scrollUI) {
        scrollUI.classList.toggle('is-done', p > 0.55);
      }

      // Phase 2: Organic Spring Morphose (search & settle into equilibrium with optical perimeter blur)
      var isStackedMobile = window.innerWidth < 980;
      var clampedM = clamp(mVal, 0, 1);
      var arcLiftY = -Math.sin(clampedM * Math.PI) * (isStackedMobile ? 16 : 32);
      var curX = flipDx * (1 - mVal);
      var curY = flipDy * (1 - mVal) + arcLiftY;
      var breathScale = 1 - Math.sin(clampedM * Math.PI) * 0.045;
      var curScale = (flipScale + (1 - flipScale) * mVal) * breathScale;

      if (Math.abs(1 - mVal) < 0.0008 && Math.abs(mVel) < 0.0004) {
        morphBox.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
      } else {
        morphBox.style.transform = 'translate3d(' + curX.toFixed(2) + 'px, ' + curY.toFixed(2) + 'px, 0) scale(' + curScale.toFixed(4) + ')';
      }

      // Subtle optical depth-of-field blur + soft perimeter feather while moving/seeking equilibrium
      var morphBell = Math.sin(clampedM * Math.PI);
      var speedFactor = clamp(Math.abs(mVel) * 16, 0, 1);
      var isSettled = (Math.abs(1 - mVal) < 0.002 || mVal <= 0.002) && Math.abs(mVel) < 0.0008;
      var blurPx = isSettled ? 0 : Math.min(3.4, morphBell * 2.2 + speedFactor * 1.6);

      if (blurPx > 0.06) {
        morphBox.style.filter = 'blur(' + blurPx.toFixed(2) + 'px)';
        var edgeFeather = clamp(morphBell * 0.92 + speedFactor * 0.5, 0, 1);
        var innerStop = (100 - edgeFeather * 44).toFixed(1);
        var outerStop = (102 - edgeFeather * 5).toFixed(1);
        var maskGrad = 'radial-gradient(ellipse closest-side at 50% 48%, #000 ' + innerStop + '%, transparent ' + outerStop + '%)';
        morphBox.style.webkitMaskImage = maskGrad;
        morphBox.style.maskImage = maskGrad;
      } else {
        morphBox.style.filter = 'none';
        morphBox.style.webkitMaskImage = 'none';
        morphBox.style.maskImage = 'none';
      }

      // Phase 2B: Progressive Ink-Write Reveal of Hero Texts (zero overlap on desktop or mobile)
      function writeHorizontal(el, t) {
        if (!el) return;
        var e = easeInOutCubic(t);
        el.style.opacity = e <= 0.005 ? '0' : String(Math.min(1, e * 1.35));
        el.style.clipPath = 'inset(0 ' + ((1 - e) * 100).toFixed(2) + '% 0 0)';
      }

      if (isStackedMobile) {
        writeHorizontal(writeEls.label, rangeProgress(p, 0.58, 0.72));
        writeHorizontal(writeEls.r1, rangeProgress(p, 0.77, 0.85));
        writeHorizontal(writeEls.r2, rangeProgress(p, 0.80, 0.88));
        writeHorizontal(writeEls.r3, rangeProgress(p, 0.83, 0.90));
      } else {
        writeHorizontal(writeEls.label, rangeProgress(p, 0.60, 0.72));
        writeHorizontal(writeEls.r1, rangeProgress(p, 0.64, 0.76));
        writeHorizontal(writeEls.r2, rangeProgress(p, 0.69, 0.81));
        writeHorizontal(writeEls.r3, rangeProgress(p, 0.74, 0.86));
      }

      if (writeEls.desc) {
        var tdStart = isStackedMobile ? 0.85 : 0.78;
        var tdEnd = isStackedMobile ? 0.93 : 0.89;
        var td = easeInOutCubic(rangeProgress(p, tdStart, tdEnd));
        writeEls.desc.style.opacity = td <= 0.005 ? '0' : String(td);
        writeEls.desc.style.clipPath = 'inset(0 0 ' + ((1 - td) * 100).toFixed(2) + '% 0)';
        writeEls.desc.style.transform = 'translateY(' + ((1 - td) * 10).toFixed(2) + 'px)';
      }

      if (writeEls.actions) {
        var taStart = isStackedMobile ? 0.88 : 0.82;
        var taEnd = isStackedMobile ? 0.96 : 0.92;
        var ta = easeInOutCubic(rangeProgress(p, taStart, taEnd));
        writeEls.actions.style.opacity = String(ta);
        writeEls.actions.style.transform = 'translateY(' + ((1 - ta) * 18).toFixed(2) + 'px)';
        writeEls.actions.style.pointerEvents = ta > 0.65 ? 'auto' : 'none';
      }
    }

    var lastRafTs = 0;
    function renderLoop(ts) {
      rafId = 0;
      var dtScale = lastRafTs && ts ? clamp((ts - lastRafTs) / 16.667, 0.5, 2.2) : 1;
      lastRafTs = ts || 0;

      var diff = targetP - smoothP;
      var drawDirty = Math.abs(diff) >= 0.0005;
      if (!drawDirty || Math.abs(diff) > 0.45) {
        smoothP = targetP;
        drawDirty = false;
      } else {
        smoothP += diff * clamp(0.24 * dtScale, 0.1, 0.55);
      }

      var morphEnd = window.innerWidth < 980 ? 0.78 : 0.85;
      var targetMorphRaw = rangeProgress(targetP, 0.56, morphEnd);
      var runwayBottom = runway.getBoundingClientRect().bottom;
      var springDirty = Math.abs(targetMorphRaw - springM) >= 0.0008 || Math.abs(velM) >= 0.0006;

      if (runwayBottom < -200) {
        smoothP = targetP;
        springM = targetMorphRaw;
        velM = 0;
        drawDirty = false;
        springDirty = false;
      } else if (springDirty) {
        // Underdamped harmonic spring: gentle overshoot searching for equilibrium (~0.45s settle)
        var stepCount = dtScale > 1.5 ? 2 : 1;
        for (var s = 0; s < stepCount; s++) {
          velM = (velM + (targetMorphRaw - springM) * 0.13) * 0.72;
          springM += velM;
        }
      } else {
        springM = targetMorphRaw;
        velM = 0;
      }

      applyRevealStyles(smoothP, springM, velM);

      if (drawDirty || springDirty) {
        rafId = requestAnimationFrame(renderLoop);
      } else {
        lastRafTs = 0;
      }
    }

    function scheduleRender() {
      if (!rafId) {
        rafId = requestAnimationFrame(renderLoop);
      }
    }

    // Measure immediately and apply first frame
    measureFlip();
    applyRevealStyles(smoothP, springM, velM);
    document.documentElement.classList.add('hero-seq-ready');

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measureFlip();
        applyRevealStyles(smoothP, springM, velM);
      });
    }

    window.addEventListener('scroll', function () {
      targetP = getScrollProgress();
      scheduleRender();
    }, { passive: true });

    window.addEventListener('resize', function () {
      measureFlip();
      targetP = getScrollProgress();
      smoothP = targetP;
      var morphEnd = window.innerWidth < 980 ? 0.78 : 0.85;
      springM = rangeProgress(targetP, 0.56, morphEnd);
      velM = 0;
      lastDrawnIdx = -1;
      applyRevealStyles(smoothP, springM, velM);
    });

    if (scrollCue) {
      scrollCue.addEventListener('click', function () {
        var headerEl = document.querySelector('.header');
        var stickyTop = headerEl ? headerEl.offsetHeight : 68;
        var viewH = Math.max(200, window.innerHeight - stickyTop);
        var maxTravel = Math.max(1, runway.offsetHeight - viewH);
        window.scrollTo({ top: Math.round(maxTravel * 0.60), behavior: 'smooth' });
      });
    }

    // Re-sync drawing theme live if user switches Dark <-> Light theme
    onThemeChangeCallbacks.push(function (newTheme) {
      if (newTheme === currentTheme) return;
      currentTheme = newTheme;
      preloadThemePool(currentTheme);
      lastDrawnTheme = '';
      lastDrawnIdx = -1;
      applyRevealStyles(smoothP, springM, velM);
      scheduleRender();
    });
  })();

  /* ═══════════════════ 2. MOBILE MENU ═══════════════════ */
  var menuToggle = document.querySelector('.menu-toggle');
  var navMenu = document.getElementById('nav-menu');

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', function () {
      var open = navMenu.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(open));
    });
    navMenu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        navMenu.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('click', function (e) {
      if (!navMenu.contains(e.target) && !menuToggle.contains(e.target)) {
        navMenu.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ═══════════════════ 3. SCROLL REVEAL ═══════════════════ */
  var animEls = document.querySelectorAll('[data-anim]');
  if (!prefersReduced) {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          revealObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    animEls.forEach(function (el) { revealObs.observe(el); });
  } else {
    animEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ═══════════════════ 4. HEADER HIDE ON SCROLL ═══════════════════ */
  var header = document.querySelector('.header');
  var heroRunwayEl = document.getElementById('home');
  var lastY = 0;
  if (header && !prefersReduced) {
    var hTick = false;
    window.addEventListener('scroll', function () {
      if (hTick) return;
      hTick = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        var runwayGate = heroRunwayEl ? Math.max(350, heroRunwayEl.offsetHeight - window.innerHeight + 180) : 350;
        if (y > runwayGate && y > lastY) {
          header.classList.add('hide');
        } else {
          header.classList.remove('hide');
        }
        lastY = y;
        hTick = false;
      });
    }, { passive: true });
  }

  /* ═══════════════════ 5. CUSTOM CURSOR ═══════════════════ */
  var cursor = document.querySelector('.cursor');
  if (cursor && !isTouch) {
    var cx = 0, cy = 0, tx = 0, ty = 0;
    document.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!body.classList.contains('cursor-on')) {
        body.classList.add('cursor-on');
        cx = tx; cy = ty;
      }
    });
    (function loopCursor() {
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      cursor.style.left = cx + 'px';
      cursor.style.top = cy + 'px';
      requestAnimationFrame(loopCursor);
    })();
    document.querySelectorAll('a, button, .sphere-card, .sphere-stage, .funnel-pin, .lb-stage img, .g-item, .v-item, .disc-card, .prest, .canvas-3d-wrap').forEach(function (el) {
      el.addEventListener('mouseenter', function () { cursor.classList.add('hovering'); });
      el.addEventListener('mouseleave', function () { cursor.classList.remove('hovering'); });
    });
  } else if (cursor) {
    cursor.style.display = 'none';
  }

  /* ═══════════════════ 6. SMOOTH ANCHOR SCROLLING ═══════════════════ */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = this.getAttribute('href');
      if (id === '#' || id === '#top' || id === '#home') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      var target = document.querySelector(id);
      if (target) {
        e.preventDefault();
        var off = 0;
        if (id === '#univers') {
          off = header ? header.offsetHeight : 64;
        } else if (id === '#galerie') {
          off = 0;
        } else {
          off = header ? header.offsetHeight + 16 : 68;
        }
        window.scrollTo({
          top: target.getBoundingClientRect().top + window.scrollY - off,
          behavior: 'smooth'
        });
      }
    });
  });

  /* ═══════════════════ 6b. SAVOIR-FAIRE : SCROLL HORIZONTAL AU DÉFILEMENT ═══════════════════ */
  (function initUniversHorizontalScroll() {
    var runway = document.getElementById('univers');
    var track = document.getElementById('disciplinesTrack');
    if (!runway || !track || prefersReduced) return;

    var stickyEl = runway.querySelector('.univers-sticky');
    var maxScrollX = 0;
    var curX = 0;
    var targetX = 0;
    var rafId = 0;

    function getStickyTop() {
      if (!stickyEl) return 68;
      var topVal = parseFloat(getComputedStyle(stickyEl).top);
      return isNaN(topVal) ? 68 : topVal;
    }

    function measure() {
      var viewW = window.innerWidth;
      var stickyH = stickyEl ? stickyEl.offsetHeight : window.innerHeight;
      maxScrollX = Math.max(0, track.scrollWidth - viewW);
      var travel = Math.max(320, Math.round(maxScrollX * 0.95));
      runway.style.height = (stickyH + travel) + 'px';
      if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();
      }
    }

    function computeTargetX() {
      var rect = runway.getBoundingClientRect();
      var stickyH = stickyEl ? stickyEl.offsetHeight : window.innerHeight;
      var stickyTop = getStickyTop();
      var maxTravel = Math.max(1, runway.offsetHeight - stickyH);
      var scrolled = stickyTop - rect.top;
      var p = scrolled <= 0 ? 0 : (scrolled >= maxTravel ? 1 : scrolled / maxTravel);
      return p * maxScrollX;
    }

    function tick() {
      rafId = 0;
      var diff = targetX - curX;
      if (Math.abs(diff) < 0.35 || Math.abs(diff) > Math.max(200, maxScrollX * 0.45)) {
        curX = targetX;
      } else {
        curX += diff * 0.24;
        rafId = requestAnimationFrame(tick);
      }
      track.style.transform = 'translate3d(' + (-curX).toFixed(2) + 'px, 0px, 0px)';
    }

    function syncPosition(immediate) {
      targetX = computeTargetX();
      if (immediate) {
        curX = targetX;
        track.style.transform = 'translate3d(' + (-curX).toFixed(2) + 'px, 0px, 0px)';
      } else if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    }

    measure();
    syncPosition(true);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measure();
        syncPosition(true);
      });
    }

    window.addEventListener('scroll', function () {
      syncPosition(false);
    }, { passive: true });

    window.addEventListener('resize', function () {
      measure();
      syncPosition(true);
    });
  })();

  /* ═══════════════════ 7. GALERIE VIDÉOS TIKTOK : LECTURE AUTO AVEC SON COUPÉ ═══════════════════ */
  var videosTrack = document.getElementById('videosTrack');
  var vPrev = document.getElementById('vPrev');
  var vNext = document.getElementById('vNext');

  if (vPrev && videosTrack) {
    vPrev.addEventListener('click', function () {
      videosTrack.scrollBy({ left: -320, behavior: 'smooth' });
    });
  }
  if (vNext && videosTrack) {
    vNext.addEventListener('click', function () {
      videosTrack.scrollBy({ left: 320, behavior: 'smooth' });
    });
  }

  // Handle TikTok video cards: autoplay muted by default, click sound button to toggle audio
  var vCards = document.querySelectorAll('.v-item');
  vCards.forEach(function (card) {
    var url = card.dataset.tiktokUrl;
    var videoId = card.dataset.videoId;
    var embedSlot = card.querySelector('.v-embed-slot');
    var soundBtn = card.querySelector('.v-sound-btn');
    var iframe = card.querySelector('iframe');

    // Chargement à la demande : l'iframe TikTok (lourde) n'est chargée que quand la carte est proche de l'écran
    if (iframe && videoId) {
      var tkObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var ifr = card.querySelector('iframe');
          if (!ifr) return;
          var muteFlag = card.dataset.muted === 'false' ? '0' : '1';
          var wanted = 'https://www.tiktok.com/player/v1/' + videoId + '?autoplay=1&mute=' + muteFlag + '&loop=1';
          if (en.isIntersecting) {
            if (ifr.getAttribute('src') !== wanted) ifr.setAttribute('src', wanted);
          } else if (ifr.getAttribute('src')) {
            ifr.removeAttribute('src');
          }
        });
      }, { rootMargin: '200px 300px' });
      tkObs.observe(card);
    }

    // Ensure iframe exists with autoplay and muted audio
    if (!iframe && embedSlot && videoId) {
      iframe = document.createElement('iframe');
      iframe.src = 'https://www.tiktok.com/player/v1/' + videoId + '?autoplay=1&mute=1&loop=1';
      iframe.className = 'v-tiktok-iframe';
      iframe.allow = 'autoplay; fullscreen; encrypted-media';
      iframe.loading = 'lazy';
      iframe.title = 'TikTok LeRex Elike';
      embedSlot.appendChild(iframe);
    }

    // Professional SVG icons for sound states (never emojis)
    var SVG_SOUND_ON = '<span class="v-sound-icon"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg></span>';
    var SVG_SOUND_OFF = '<span class="v-sound-icon"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg></span>';

    // Sound toggle button: muted by default, user can unmute / mute on demand
    if (soundBtn) {
      soundBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var isMuted = card.dataset.muted !== 'false';
        var currentIframe = card.querySelector('iframe');

        if (isMuted) {
          // UNMUTE AUDIO
          card.dataset.muted = 'false';
          soundBtn.innerHTML = SVG_SOUND_ON + ' <span class="v-sound-text">Son activé</span>';
          soundBtn.classList.add('is-unmuted');
          soundBtn.setAttribute('aria-label', 'Couper le son');
          if (currentIframe && videoId) {
            currentIframe.src = 'https://www.tiktok.com/player/v1/' + videoId + '?autoplay=1&mute=0&loop=1';
          }
        } else {
          // MUTE AUDIO
          card.dataset.muted = 'true';
          soundBtn.innerHTML = SVG_SOUND_OFF + ' <span class="v-sound-text">Son coupé</span>';
          soundBtn.classList.remove('is-unmuted');
          soundBtn.setAttribute('aria-label', 'Activer le son');
          if (currentIframe && videoId) {
            currentIframe.src = 'https://www.tiktok.com/player/v1/' + videoId + '?autoplay=1&mute=1&loop=1';
          }
        }
      });
    }

    // Direct card click opens authentic TikTok page
    card.addEventListener('click', function (e) {
      if (e.target.closest('.v-sound-btn') || e.target.closest('a')) return;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    });
  });

  /* ═══════════════════ 8. LIGHTBOX AVEC EFFET DÉCOLLEMENT / RETOUR AU GLOBE ═══════════════════ */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var lbCaption = document.getElementById('lbCaption');
  var lbCounter = document.getElementById('lbCounter');
  var lbClose = document.querySelector('.lb-close');
  var lbPrev = document.querySelector('.lb-prev');
  var lbNext = document.querySelector('.lb-next');
  var gItems = Array.from(document.querySelectorAll('.sphere-card, .g-item'));
  var currentIdx = 0;
  var lbBusy = false;
  var activeFlyAnim = null;
  var activeGhost = null;

  var galleryBridge = {
    sphere: null,
    funnel: null,
    getOriginRect: function (idx) {
      if (this.funnel && this.funnel.isActive()) {
        var fRect = this.funnel.getPinOriginRect(idx);
        if (fRect) return fRect;
      }
      if (this.sphere && this.sphere.isReady()) {
        var sRect = this.sphere.getTileMetrics(idx);
        if (sRect) return sRect;
      }
      var item = gItems[idx];
      if (!item) return null;
      var img = item.querySelector('img');
      if (!img) return null;
      var r = img.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      return {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        centerX: r.left + r.width * 0.5,
        centerY: r.top + r.height * 0.5,
        rotXDeg: 0,
        rotYDeg: 0,
        borderRadius: 16,
        front: true,
        source: 'dom'
      };
    },
    setDetachedCard: function (idx) {
      if (this.sphere) this.sphere.setDetachedTile(idx);
      if (this.funnel) this.funnel.setInspectedCard(idx);
    },
    focusCard: function (idx) {
      if (this.sphere && (!this.funnel || !this.funnel.isActive())) {
        this.sphere.focusTile(idx);
      }
    }
  };

  function cleanupGhost() {
    if (activeFlyAnim) {
      try { activeFlyAnim.cancel(); } catch (err) { /* ignore */ }
      activeFlyAnim = null;
    }
    if (activeGhost && activeGhost.parentNode) {
      activeGhost.parentNode.removeChild(activeGhost);
    }
    activeGhost = null;
  }

  function animatePeelOpen(origin) {
    if (!lbImg || prefersReduced || !origin || typeof lbImg.animate !== 'function') {
      lbImg.style.opacity = '1';
      return;
    }
    var dest = lbImg.getBoundingClientRect();
    if (!dest.width || !dest.height) {
      lbImg.style.opacity = '1';
      return;
    }
    var dx = origin.centerX - (dest.left + dest.width * 0.5);
    var dy = origin.centerY - (dest.top + dest.height * 0.5);
    var sc = Math.max(0.08, Math.min(1, Math.max(origin.width, origin.height) / Math.max(dest.width, dest.height, 1)));
    var rx = origin.rotXDeg || 0;
    var ry = origin.rotYDeg || 0;
    var radStart = Math.round((origin.borderRadius || 16) / sc) + 'px';
    var scMid = sc + (1 - sc) * 0.34;

    lbImg.style.opacity = '1';
    if (activeFlyAnim) {
      try { activeFlyAnim.cancel(); } catch (err) { /* ignore */ }
    }
    activeFlyAnim = lbImg.animate(
      [
        {
          transform: 'perspective(1100px) translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0) rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) scale(' + sc.toFixed(4) + ')',
          borderRadius: radStart,
          opacity: origin.front ? 1 : 0.35
        },
        {
          transform: 'perspective(1100px) translate3d(' + (dx * 0.56).toFixed(1) + 'px, ' + (dy * 0.56 - 16).toFixed(1) + 'px, 40px) rotateX(' + (rx * 0.45).toFixed(1) + 'deg) rotateY(' + (ry * 0.45).toFixed(1) + 'deg) scale(' + scMid.toFixed(4) + ')',
          borderRadius: '18px',
          opacity: 1,
          offset: 0.28
        },
        {
          transform: 'perspective(1100px) translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) scale(1)',
          borderRadius: '6px',
          opacity: 1
        }
      ],
      {
        duration: 490,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'none'
      }
    );
    activeFlyAnim.onfinish = function () {
      activeFlyAnim = null;
    };
  }

  function openLB(idx) {
    var item = gItems[idx];
    if (!item || !lb || !lbImg) return;
    cleanupGhost();
    lbBusy = false;
    currentIdx = idx;

    var img = item.querySelector('img');
    var cap = item.querySelector('.sphere-card-caption') || item.querySelector('figcaption strong');
    var origin = galleryBridge.getOriginRect(idx);

    galleryBridge.setDetachedCard(idx);

    lbImg.style.opacity = '0';
    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lbCaption.textContent = cap ? cap.textContent : '';
    lbCounter.textContent = (idx + 1) + ' / ' + gItems.length;
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    body.style.overflow = 'hidden';

    var launched = false;
    function startOpenAnim() {
      if (launched) return;
      launched = true;
      requestAnimationFrame(function () {
        animatePeelOpen(origin);
      });
    }

    if (lbImg.complete && lbImg.naturalWidth > 0) {
      startOpenAnim();
    } else {
      lbImg.onload = startOpenAnim;
      setTimeout(startOpenAnim, 160);
    }
  }

  function closeLB() {
    if (!lb || !lb.classList.contains('open') || lbBusy) return;
    var dest = lbImg ? lbImg.getBoundingClientRect() : null;
    var returnTarget = galleryBridge.getOriginRect(currentIdx);

    if (prefersReduced || !dest || !dest.width || !returnTarget || typeof document.createElement('img').animate !== 'function') {
      lb.classList.remove('open');
      lb.setAttribute('aria-hidden', 'true');
      body.style.overflow = '';
      if (lbImg) {
        lbImg.src = '';
        lbImg.style.opacity = '';
      }
      galleryBridge.setDetachedCard(-1);
      return;
    }

    lbBusy = true;
    cleanupGhost();

    var ghost = document.createElement('img');
    ghost.className = 'lb-fly-ghost';
    ghost.src = lbImg.src;
    ghost.alt = lbImg.alt || '';
    ghost.style.left = dest.left.toFixed(1) + 'px';
    ghost.style.top = dest.top.toFixed(1) + 'px';
    ghost.style.width = dest.width.toFixed(1) + 'px';
    ghost.style.height = dest.height.toFixed(1) + 'px';
    ghost.style.borderRadius = '6px';
    document.body.appendChild(ghost);
    activeGhost = ghost;

    lbImg.style.opacity = '0';
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');

    var dx = returnTarget.centerX - (dest.left + dest.width * 0.5);
    var dy = returnTarget.centerY - (dest.top + dest.height * 0.5);
    var sc = Math.max(0.06, Math.min(1, Math.max(returnTarget.width, returnTarget.height) / Math.max(dest.width, dest.height, 1)));
    var rx = returnTarget.rotXDeg || 0;
    var ry = returnTarget.rotYDeg || 0;
    var radEnd = Math.round((returnTarget.borderRadius || 16) / sc) + 'px';
    var scMid = sc + (1 - sc) * 0.36;

    activeFlyAnim = ghost.animate(
      [
        {
          transform: 'perspective(1100px) translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) scale(1)',
          borderRadius: '6px',
          opacity: 1
        },
        {
          transform: 'perspective(1100px) translate3d(' + (dx * 0.68).toFixed(1) + 'px, ' + (dy * 0.68 - 10).toFixed(1) + 'px, 24px) rotateX(' + (rx * 0.65).toFixed(1) + 'deg) rotateY(' + (ry * 0.65).toFixed(1) + 'deg) scale(' + scMid.toFixed(4) + ')',
          borderRadius: Math.round((returnTarget.borderRadius || 16) / scMid) + 'px',
          opacity: 1,
          offset: 0.72
        },
        {
          transform: 'perspective(1100px) translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0) rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) scale(' + sc.toFixed(4) + ')',
          borderRadius: radEnd,
          opacity: returnTarget.front ? 1 : 0
        }
      ],
      {
        duration: 450,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }
    );

    activeFlyAnim.onfinish = function () {
      cleanupGhost();
      galleryBridge.setDetachedCard(-1);
      body.style.overflow = '';
      if (lbImg) {
        lbImg.src = '';
        lbImg.style.opacity = '';
      }
      lbBusy = false;
    };
  }

  function navLB(dir) {
    if (lbBusy) return;
    currentIdx = (currentIdx + dir + gItems.length) % gItems.length;
    var item = gItems[currentIdx];
    if (!item || !lbImg) return;
    var img = item.querySelector('img');
    var cap = item.querySelector('.sphere-card-caption') || item.querySelector('figcaption strong');

    galleryBridge.setDetachedCard(currentIdx);
    galleryBridge.focusCard(currentIdx);

    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lbImg.style.opacity = '1';
    lbCaption.textContent = cap ? cap.textContent : '';
    lbCounter.textContent = (currentIdx + 1) + ' / ' + gItems.length;

    if (!prefersReduced && typeof lbImg.animate === 'function') {
      if (activeFlyAnim) {
        try { activeFlyAnim.cancel(); } catch (err) { /* ignore */ }
      }
      activeFlyAnim = lbImg.animate(
        [
          { transform: 'translateX(' + (dir * 32) + 'px) scale(0.96)', opacity: 0.25 },
          { transform: 'translateX(0px) scale(1)', opacity: 1 }
        ],
        { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
      );
      activeFlyAnim.onfinish = function () { activeFlyAnim = null; };
    }
  }

  var lbTouchSwiped = false;
  if (lbClose) lbClose.addEventListener('click', closeLB);
  if (lbPrev) lbPrev.addEventListener('click', function () { navLB(-1); });
  if (lbNext) lbNext.addEventListener('click', function () { navLB(1); });
  if (lbImg) {
    lbImg.setAttribute('title', 'Cliquez pour replacer sur le globe');
    lbImg.addEventListener('click', function (e) {
      if (lbTouchSwiped) {
        lbTouchSwiped = false;
        return;
      }
      e.stopPropagation();
      closeLB();
    });
  }
  if (lb) lb.addEventListener('click', function (e) { if (e.target === lb) closeLB(); });

  document.addEventListener('keydown', function (e) {
    if (!lb || !lb.classList.contains('open')) return;
    if (e.key === 'Escape') closeLB();
    if (e.key === 'ArrowLeft') navLB(-1);
    if (e.key === 'ArrowRight') navLB(1);
  });

  if (lb) {
    var swipeStartX = 0;
    lb.addEventListener('touchstart', function (e) {
      lbTouchSwiped = false;
      swipeStartX = e.touches[0].clientX;
    }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var diff = swipeStartX - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 50) {
        lbTouchSwiped = true;
        navLB(diff > 0 ? 1 : -1);
      }
    });
  }

  /* ═══════════════════ 8b. GALERIE SPHÉRIQUE 3D WEBGL (TUILES COURBÉES) ═══════════════════ */
  var SPHERE_THOMSON_NORMALS = [
    [0.36796, 0.92984, -0.00160],
    [-0.38983, 0.87315, -0.29264],
    [0.00327, 0.75715, 0.65324],
    [0.41081, 0.60284, -0.68397],
    [-0.79209, 0.54903, 0.26675],
    [0.82634, 0.42053, 0.37458],
    [-0.37960, 0.31477, -0.86995],
    [-0.42905, 0.15346, 0.89015],
    [0.93231, 0.03170, -0.36027],
    [-0.92435, 0.00000, -0.38156],
    [0.40672, -0.03170, 0.91300],
    [0.32377, -0.15346, -0.93361],
    [-0.88272, -0.31477, 0.34888],
    [0.84996, -0.42053, 0.31737],
    [-0.37330, -0.54903, -0.74780],
    [-0.19126, -0.60284, 0.77460],
    [0.46310, -0.75715, -0.46073],
    [-0.48274, -0.87315, -0.06755],
    [0.25970, -0.92984, 0.26069]
  ];

  function initSphereGalleryWebGL(stage, cards) {
    var canvas = document.getElementById('sphereWebGL');
    var texturesSrc = window.SPHERE_TEXTURES;
    if (!canvas || !Array.isArray(texturesSrc) || !texturesSrc.length) return false;

    var gl = null;
    try {
      var opts = { alpha: true, antialias: true, powerPreference: 'high-performance' };
      gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    } catch (err) {
      gl = null;
    }
    if (!gl) return false;

    function compileShader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('WebGL shader compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    function createProgram(vsSrc, fsSrc) {
      var vs = compileShader(gl.VERTEX_SHADER, vsSrc);
      var fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      var prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('WebGL program link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        return null;
      }
      return prog;
    }

    var coreProg = createProgram(
      [
        'attribute vec3 aUnitNrm;',
        'uniform mat3 uModel;',
        'uniform mat4 uProj;',
        'uniform float uCamZ;',
        'uniform float uRadius;',
        'varying vec3 vViewNrm;',
        'varying vec3 vObjNrm;',
        'varying vec3 vViewDir;',
        'void main() {',
        '  vec3 worldPos = (uModel * aUnitNrm) * uRadius;',
        '  vViewDir = vec3(0.0, 0.0, uCamZ) - worldPos;',
        '  vViewNrm = uModel * aUnitNrm;',
        '  vObjNrm = aUnitNrm;',
        '  gl_Position = uProj * vec4(worldPos.x, worldPos.y, worldPos.z - uCamZ, 1.0);',
        '}'
      ].join('\n'),
      [
        'precision mediump float;',
        'varying vec3 vViewNrm;',
        'varying vec3 vObjNrm;',
        'varying vec3 vViewDir;',
        'uniform float uIsDark;',
        'void main() {',
        '  vec3 n = normalize(vViewNrm);',
        '  vec3 v = normalize(vViewDir);',
        '  vec3 lKey = normalize(vec3(-0.55, 0.72, 0.88));',
        '  vec3 lFill = normalize(vec3(0.70, -0.35, 0.40));',
        '  float diffKey = max(dot(n, lKey), 0.0);',
        '  float diffFill = max(dot(n, lFill), 0.0);',
        '  float rimBase = max(1.0 - max(dot(n, v), 0.0), 0.0001);',
        '  float fresnelLight = pow(rimBase, 4.2);',
        '  float fresnelDark = pow(rimBase, 3.6);',
        '  float lon = atan(vObjNrm.z, vObjNrm.x);',
        '  float lat = asin(clamp(vObjNrm.y, -0.9999, 0.9999));',
        '  float lonGrid = 1.0 - smoothstep(0.0, 0.024, abs(sin(lon * 6.0)));',
        '  float latGrid = 1.0 - smoothstep(0.0, 0.024, abs(sin(lat * 6.0)));',
        '  float poleFade = smoothstep(0.06, 0.34, 1.0 - abs(vObjNrm.y));',
        '  float gridMask = max(latGrid, lonGrid) * poleFade;',
        '  vec3 lShadow = vec3(0.800, 0.780, 0.746);',
        '  vec3 lMid = vec3(0.905, 0.892, 0.866);',
        '  vec3 lHi = vec3(0.972, 0.964, 0.948);',
        '  vec3 lGrid = vec3(0.68, 0.63, 0.57);',
        '  vec3 lRim = vec3(0.714, 0.290, 0.208);',
        '  vec3 lightCol = mix(lShadow, lMid, smoothstep(0.0, 0.55, diffKey + 0.34 * diffFill));',
        '  lightCol = mix(lightCol, lHi, smoothstep(0.45, 1.0, diffKey));',
        '  lightCol = mix(lightCol, lGrid, gridMask * 0.18);',
        '  lightCol = mix(lightCol, lRim, fresnelLight * 0.36);',
        '  vec3 dShadow = vec3(0.024, 0.021, 0.020);',
        '  vec3 dMid = vec3(0.070, 0.064, 0.060);',
        '  vec3 dHi = vec3(0.145, 0.130, 0.120);',
        '  vec3 dGrid = vec3(0.831, 0.478, 0.384);',
        '  vec3 dRim = vec3(0.831, 0.478, 0.384);',
        '  vec3 darkCol = mix(dShadow, dMid, smoothstep(0.0, 0.55, diffKey + 0.34 * diffFill));',
        '  darkCol = mix(darkCol, dHi, smoothstep(0.45, 1.0, diffKey));',
        '  darkCol = mix(darkCol, dGrid, gridMask * 0.14);',
        '  darkCol = mix(darkCol, dRim, fresnelDark * 0.48);',
        '  gl_FragColor = vec4(mix(lightCol, darkCol, uIsDark), 1.0);',
        '}'
      ].join('\n')
    );

    var tileProg = createProgram(
      [
        'attribute vec3 aUnitNrm;',
        'attribute vec2 aTexCoord;',
        'uniform mat3 uModel;',
        'uniform mat4 uProj;',
        'uniform float uCamZ;',
        'uniform float uTileRadius;',
        'varying vec2 vTexCoord;',
        'varying vec3 vViewNrm;',
        'varying vec3 vViewDir;',
        'void main() {',
        '  vec3 worldPos = (uModel * aUnitNrm) * uTileRadius;',
        '  vViewDir = vec3(0.0, 0.0, uCamZ) - worldPos;',
        '  vViewNrm = uModel * aUnitNrm;',
        '  vTexCoord = aTexCoord;',
        '  gl_Position = uProj * vec4(worldPos.x, worldPos.y, worldPos.z - uCamZ, 1.0);',
        '}'
      ].join('\n'),
      [
        'precision mediump float;',
        'varying vec2 vTexCoord;',
        'varying vec3 vViewNrm;',
        'varying vec3 vViewDir;',
        'uniform float uHover;',
        'uniform sampler2D uTex;',
        'void main() {',
        '  vec4 tex = texture2D(uTex, vTexCoord);',
        '  if (tex.a < 0.28) discard;',
        '  vec3 n = normalize(vViewNrm);',
        '  vec3 v = normalize(vViewDir);',
        '  float ndotv = max(dot(n, v), 0.0001);',
        '  float wrapShade = 0.65 + 0.35 * pow(ndotv, 0.55);',
        '  vec3 lKey = normalize(vec3(-0.45, 0.65, 0.90));',
        '  float spec = pow(max(dot(reflect(-lKey, n), v), 0.0001), 18.0) * 0.05;',
        '  vec3 col = tex.rgb * wrapShade + vec3(spec);',
        '  col += vec3(0.06, 0.045, 0.038) * uHover;',
        '  if (tex.a < 0.92 && uHover > 0.01) {',
        '    col = mix(col, vec3(0.89, 0.52, 0.42), uHover * 0.55);',
        '  }',
        '  gl_FragColor = vec4(min(col, vec3(1.0)), tex.a);',
        '}'
      ].join('\n')
    );

    if (!coreProg || !tileProg) return false;

    var count = Math.min(cards.length, texturesSrc.length, SPHERE_THOMSON_NORMALS.length);
    var HALF_SPAN = Math.tan(16.6 * Math.PI / 180);
    var R_CORE = 0.999;
    var R_TILE = 1.000;
    var R_HOVER = 1.022;
    var CAM_Z = 3.58;
    var FOV_Y = 36 * Math.PI / 180;

    // Build Core UV Sphere Mesh
    var STACKS = 56;
    var SLICES = 72;
    var coreVerts = new Float32Array((STACKS + 1) * (SLICES + 1) * 3);
    var cvPtr = 0;
    for (var sIdx = 0; sIdx <= STACKS; sIdx++) {
      var theta = (sIdx / STACKS) * Math.PI;
      var sinT = Math.sin(theta);
      var cosT = Math.cos(theta);
      for (var slIdx = 0; slIdx <= SLICES; slIdx++) {
        var phi = (slIdx / SLICES) * Math.PI * 2;
        coreVerts[cvPtr++] = sinT * Math.sin(phi);
        coreVerts[cvPtr++] = cosT;
        coreVerts[cvPtr++] = sinT * Math.cos(phi);
      }
    }
    var coreIndices = new Uint16Array(STACKS * SLICES * 6);
    var ciPtr = 0;
    for (var st = 0; st < STACKS; st++) {
      for (var sl = 0; sl < SLICES; sl++) {
        var v00 = st * (SLICES + 1) + sl;
        var v10 = v00 + (SLICES + 1);
        var v01 = v00 + 1;
        var v11 = v10 + 1;
        coreIndices[ciPtr++] = v00;
        coreIndices[ciPtr++] = v10;
        coreIndices[ciPtr++] = v11;
        coreIndices[ciPtr++] = v00;
        coreIndices[ciPtr++] = v11;
        coreIndices[ciPtr++] = v01;
      }
    }

    var coreVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, coreVbo);
    gl.bufferData(gl.ARRAY_BUFFER, coreVerts, gl.STATIC_DRAW);
    var coreIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, coreIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, coreIndices, gl.STATIC_DRAW);

    // Build 19 Curved Spherical Patch Meshes
    var GRID_SUB = 14;
    var VERTS_PER_TILE = (GRID_SUB + 1) * (GRID_SUB + 1);
    var INDICES_PER_TILE = GRID_SUB * GRID_SUB * 6;
    var tileVerts = new Float32Array(count * VERTS_PER_TILE * 5);
    var tileIndices = new Uint16Array(count * INDICES_PER_TILE);
    var tileBases = [];
    var tileTitles = [];
    var tileCardIdx = [];
    var hoverValues = new Float32Array(count);

    var tvPtr = 0;
    var tiPtr = 0;

    for (var t = 0; t < count; t++) {
      var nRaw = SPHERE_THOMSON_NORMALS[t];
      var nLen = Math.hypot(nRaw[0], nRaw[1], nRaw[2]);
      var nx = nRaw[0] / nLen, ny = nRaw[1] / nLen, nz = nRaw[2] / nLen;

      // U = normalize(cross([0,1,0], N)) = (nz, 0, -nx)
      var ux = nz, uy = 0, uz = -nx;
      var uLen = Math.hypot(ux, uy, uz) || 1;
      ux /= uLen; uy /= uLen; uz /= uLen;

      // V = normalize(cross(N, U))
      var vx = ny * uz - nz * uy;
      var vy = nz * ux - nx * uz;
      var vz = nx * uy - ny * ux;
      var vLen = Math.hypot(vx, vy, vz) || 1;
      vx /= vLen; vy /= vLen; vz /= vLen;

      tileBases.push({ N: [nx, ny, nz], U: [ux, uy, uz], V: [vx, vy, vz] });

      var capEl = cards[t].querySelector('.sphere-card-caption');
      tileTitles.push(capEl ? capEl.textContent.trim() : '');
      var parsedIdx = parseInt(cards[t].dataset.idx, 10);
      tileCardIdx.push(isNaN(parsedIdx) ? t : parsedIdx);

      var baseVert = t * VERTS_PER_TILE;
      for (var row = 0; row <= GRID_SUB; row++) {
        var v01 = row / GRID_SUB;
        var stCoordT = (v01 * 2 - 1) * HALF_SPAN;
        for (var col = 0; col <= GRID_SUB; col++) {
          var u01 = col / GRID_SUB;
          var stCoordS = (u01 * 2 - 1) * HALF_SPAN;
          var px = nx + stCoordS * ux + stCoordT * vx;
          var py = ny + stCoordS * uy + stCoordT * vy;
          var pz = nz + stCoordS * uz + stCoordT * vz;
          var plen = Math.hypot(px, py, pz);
          tileVerts[tvPtr++] = px / plen;
          tileVerts[tvPtr++] = py / plen;
          tileVerts[tvPtr++] = pz / plen;
          tileVerts[tvPtr++] = u01;
          tileVerts[tvPtr++] = v01;
        }
      }

      for (var r = 0; r < GRID_SUB; r++) {
        for (var c = 0; c < GRID_SUB; c++) {
          var i00 = baseVert + r * (GRID_SUB + 1) + c;
          var i10 = i00 + 1;
          var i01 = i00 + (GRID_SUB + 1);
          var i11 = i01 + 1;
          tileIndices[tiPtr++] = i00;
          tileIndices[tiPtr++] = i10;
          tileIndices[tiPtr++] = i11;
          tileIndices[tiPtr++] = i00;
          tileIndices[tiPtr++] = i11;
          tileIndices[tiPtr++] = i01;
        }
      }
    }

    var tileVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tileVbo);
    gl.bufferData(gl.ARRAY_BUFFER, tileVerts, gl.STATIC_DRAW);
    var tileIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tileIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tileIndices, gl.STATIC_DRAW);

    // Uniforms & Attributes lookup
    var coreLoc = {
      aUnitNrm: gl.getAttribLocation(coreProg, 'aUnitNrm'),
      uModel: gl.getUniformLocation(coreProg, 'uModel'),
      uProj: gl.getUniformLocation(coreProg, 'uProj'),
      uCamZ: gl.getUniformLocation(coreProg, 'uCamZ'),
      uRadius: gl.getUniformLocation(coreProg, 'uRadius'),
      uIsDark: gl.getUniformLocation(coreProg, 'uIsDark')
    };

    var tileLoc = {
      aUnitNrm: gl.getAttribLocation(tileProg, 'aUnitNrm'),
      aTexCoord: gl.getAttribLocation(tileProg, 'aTexCoord'),
      uModel: gl.getUniformLocation(tileProg, 'uModel'),
      uProj: gl.getUniformLocation(tileProg, 'uProj'),
      uCamZ: gl.getUniformLocation(tileProg, 'uCamZ'),
      uTileRadius: gl.getUniformLocation(tileProg, 'uTileRadius'),
      uHover: gl.getUniformLocation(tileProg, 'uHover'),
      uTex: gl.getUniformLocation(tileProg, 'uTex')
    };

    // Load 512x512 POT textures
    var anisoExt = gl.getExtension('EXT_texture_filter_anisotropic')
      || gl.getExtension('MOZ_EXT_texture_filter_anisotropic')
      || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    var maxAniso = anisoExt ? gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;

    var texObjs = new Array(count);
    var texLoaded = new Array(count).fill(false);
    var loadedCount = 0;
    var needsRedraw = true;

    function markWebGLReady() {
      if (!stage.classList.contains('webgl-ready')) {
        stage.classList.add('webgl-ready');
        stage.setAttribute('tabindex', '0');
        stage.setAttribute('role', 'region');
        stage.setAttribute('aria-label', 'Galerie sphérique 3D interactive des œuvres');
      }
    }

    for (var idxTex = 0; idxTex < count; idxTex++) {
      (function (k) {
        var tex = gl.createTexture();
        texObjs[k] = tex;
        var img = new Image();
        img.onload = function () {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.generateMipmap(gl.TEXTURE_2D);
          if (anisoExt && maxAniso > 1) {
            gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, maxAniso));
          }
          texLoaded[k] = true;
          loadedCount++;
          needsRedraw = true;
          if (loadedCount === count) {
            markWebGLReady();
          }
        };
        img.src = texturesSrc[k];
      })(idxTex);
    }
    setTimeout(function () {
      if (loadedCount > 0) markWebGLReady();
    }, 180);

    // State & Matrices
    var rotY = 0.25;
    var rotX = -0.14;
    var targetFocusRotY = null;
    var targetFocusRotX = null;
    var velY = 0;
    var velX = 0;
    var autoSpinSpeed = prefersReduced ? 0 : 0.0028;
    var isDragging = false;
    var hasMoved = false;
    var isInView = true;
    var hoveredIdx = -1;
    var detachedTileIdx = -1;
    var allTilesDetached = false;
    var scrollFrozen = false;
    var startX = 0, startY = 0, lastX = 0, lastY = 0;
    var activeLabel = document.getElementById('sphereActiveLabel');

    var projMat = new Float32Array(16);
    var modelMat = new Float32Array(9);
    var viewWidth = 1;
    var viewHeight = 1;

    function updateProjection(w, h) {
      var aspect = w / Math.max(h, 1);
      var f = 1.0 / Math.tan(FOV_Y * 0.5);
      var near = 0.1, far = 20.0;
      var nf = 1.0 / (near - far);
      projMat.fill(0);
      projMat[0] = f / aspect;
      projMat[5] = f;
      projMat[10] = (far + near) * nf;
      projMat[11] = -1;
      projMat[14] = (2 * far * near) * nf;
    }

    function syncSize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var cw = stage.clientWidth || 560;
      var ch = stage.clientHeight || 560;
      var pw = Math.max(1, Math.round(cw * dpr));
      var ph = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
        gl.viewport(0, 0, pw, ph);
        viewWidth = cw;
        viewHeight = ch;
        updateProjection(pw, ph);
        needsRedraw = true;
      }
    }
    syncSize();
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(syncSize).observe(stage);
    } else {
      window.addEventListener('resize', syncSize);
    }

    // M = RotX(rx) * RotY(ry) in column-major order for WebGL
    function updateModelMatrix(rx, ry) {
      var cx = Math.cos(rx), sx = Math.sin(rx);
      var cy = Math.cos(ry), sy = Math.sin(ry);
      // Column 0
      modelMat[0] = cy;
      modelMat[1] = sx * sy;
      modelMat[2] = -cx * sy;
      // Column 1
      modelMat[3] = 0;
      modelMat[4] = cx;
      modelMat[5] = sx;
      // Column 2
      modelMat[6] = sy;
      modelMat[7] = -sx * cy;
      modelMat[8] = cx * cy;
    }

    // Exact ray-sphere picking matching M = RotX(rotX) * RotY(rotY)
    function pickTile(clientX, clientY) {
      if (allTilesDetached || detachedTileIdx >= 0 || scrollFrozen) return -1;
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return -1;
      var ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      var ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
      var aspect = rect.width / rect.height;
      var tanHalf = Math.tan(FOV_Y * 0.5);

      var dx = ndcX * aspect * tanHalf;
      var dy = ndcY * tanHalf;
      var dz = -1;
      var dLen = Math.hypot(dx, dy, dz);
      dx /= dLen; dy /= dLen; dz /= dLen;

      var rPick = hoveredIdx >= 0 ? (R_TILE + 0.012) : R_TILE;
      var b = 2 * CAM_Z * dz;
      var c = CAM_Z * CAM_Z - rPick * rPick;
      var disc = b * b - 4 * c;
      if (disc < 0) return -1;

      var t = (-b - Math.sqrt(disc)) * 0.5;
      if (t <= 0) return -1;

      var wx = t * dx;
      var wy = t * dy;
      var wz = CAM_Z + t * dz;
      var wLen = Math.hypot(wx, wy, wz);
      wx /= wLen; wy /= wLen; wz /= wLen;

      // Inverse transform: RotY(-rotY) * RotX(-rotX)
      var cx = Math.cos(rotX), sx = Math.sin(rotX);
      var x1 = wx;
      var y1 = cx * wy + sx * wz;
      var z1 = -sx * wy + cx * wz;

      var cy = Math.cos(rotY), sy = Math.sin(rotY);
      var ox = cy * x1 - sy * z1;
      var oy = y1;
      var oz = sy * x1 + cy * z1;

      for (var i = 0; i < count; i++) {
        if (!texLoaded[i] || i === detachedTileIdx) continue;
        var bTile = tileBases[i];
        var N = bTile.N;
        var dotN = ox * N[0] + oy * N[1] + oz * N[2];
        if (dotN > 0.85) {
          var invDot = 1.0 / dotN;
          var U = bTile.U, V = bTile.V;
          var s = (ox * U[0] + oy * U[1] + oz * U[2]) * invDot;
          var v = (ox * V[0] + oy * V[1] + oz * V[2]) * invDot;
          if (Math.abs(s) <= HALF_SPAN && Math.abs(v) <= HALF_SPAN) {
            return i;
          }
        }
      }
      return -1;
    }

    function projectUnitPoint(px, py, pz, radius, rect) {
      var wx = (modelMat[0] * px + modelMat[3] * py + modelMat[6] * pz) * radius;
      var wy = (modelMat[1] * px + modelMat[4] * py + modelMat[7] * pz) * radius;
      var wz = (modelMat[2] * px + modelMat[5] * py + modelMat[8] * pz) * radius;
      var aspect = rect.width / Math.max(rect.height, 1);
      var f = 1.0 / Math.tan(FOV_Y * 0.5);
      var clipW = CAM_Z - wz;
      if (clipW <= 0.05) clipW = 0.05;
      var ndcX = ((f / aspect) * wx) / clipW;
      var ndcY = (f * wy) / clipW;
      return {
        x: rect.left + (ndcX * 0.5 + 0.5) * rect.width,
        y: rect.top + (1.0 - (ndcY * 0.5 + 0.5)) * rect.height
      };
    }

    function findTileByCardIdx(cardIdx) {
      for (var i = 0; i < count; i++) {
        if (tileCardIdx[i] === cardIdx) return i;
      }
      return (cardIdx >= 0 && cardIdx < count) ? cardIdx : -1;
    }

    function getTileMetrics(cardIdx) {
      var tIdx = findTileByCardIdx(cardIdx);
      if (tIdx < 0) return null;
      syncSize();
      updateModelMatrix(rotX, rotY);
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      var bTile = tileBases[tIdx];
      var N = bTile.N;
      var U = bTile.U;
      var V = bTile.V;
      var hov = hoverValues[tIdx] || 0;
      var radius = R_TILE + (R_HOVER - R_TILE) * hov;

      var nvx = modelMat[0] * N[0] + modelMat[3] * N[1] + modelMat[6] * N[2];
      var nvy = modelMat[1] * N[0] + modelMat[4] * N[1] + modelMat[7] * N[2];
      var nvz = modelMat[2] * N[0] + modelMat[5] * N[1] + modelMat[8] * N[2];

      var centerPt = projectUnitPoint(N[0], N[1], N[2], radius, rect);
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      var signs = [-1, 1];
      for (var si = 0; si < 2; si++) {
        for (var sj = 0; sj < 2; sj++) {
          var sx = signs[si] * HALF_SPAN;
          var sy = signs[sj] * HALF_SPAN;
          var cx = N[0] + sx * U[0] + sy * V[0];
          var cy = N[1] + sx * U[1] + sy * V[1];
          var cz = N[2] + sx * U[2] + sy * V[2];
          var clen = Math.hypot(cx, cy, cz) || 1;
          var pt = projectUnitPoint(cx / clen, cy / clen, cz / clen, radius, rect);
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.y > maxY) maxY = pt.y;
        }
      }

      var w = Math.max(44, maxX - minX);
      var h = Math.max(44, maxY - minY);
      var rotYDeg = Math.asin(Math.max(-0.85, Math.min(0.85, nvx))) * (180 / Math.PI);
      var rotXDeg = -Math.asin(Math.max(-0.85, Math.min(0.85, nvy))) * (180 / Math.PI);

      return {
        left: centerPt.x - w * 0.5,
        top: centerPt.y - h * 0.5,
        width: w,
        height: h,
        centerX: centerPt.x,
        centerY: centerPt.y,
        rotXDeg: rotXDeg,
        rotYDeg: rotYDeg,
        borderRadius: 16,
        front: nvz > -0.1,
        nvz: nvz,
        source: 'sphere'
      };
    }

    galleryBridge.sphere = {
      isReady: function () { return loadedCount > 0; },
      getTileMetrics: getTileMetrics,
      setDetachedTile: function (cardIdx) {
        var next = cardIdx >= 0 ? findTileByCardIdx(cardIdx) : -1;
        if (next === detachedTileIdx) return;
        detachedTileIdx = next;
        if (detachedTileIdx >= 0) {
          setHovered(-1);
          velY = 0;
          velX = 0;
        } else {
          targetFocusRotY = null;
          targetFocusRotX = null;
        }
        needsRedraw = true;
        drawFrame();
      },
      setAllDetached: function (flag) {
        var b = Boolean(flag);
        if (b === allTilesDetached) return;
        allTilesDetached = b;
        if (b) setHovered(-1);
        needsRedraw = true;
        drawFrame();
      },
      setScrollFrozen: function (flag) {
        var b = Boolean(flag);
        if (b === scrollFrozen) return;
        scrollFrozen = b;
        if (b) {
          isDragging = false;
          velY = 0;
          velX = 0;
          setHovered(-1);
        }
      },
      focusTile: function (cardIdx) {
        var tIdx = findTileByCardIdx(cardIdx);
        if (tIdx < 0) return;
        var N = tileBases[tIdx].N;
        var rXZ = Math.hypot(N[0], N[2]);
        var desiredY = Math.atan2(-N[0], N[2]);
        var twoPi = Math.PI * 2;
        var dY = ((desiredY - rotY + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
        targetFocusRotY = rotY + dY;
        targetFocusRotX = Math.max(-1.08, Math.min(1.08, Math.atan2(N[1], rXZ)));
        needsRedraw = true;
      }
    };

    function setHovered(idx) {
      if (idx === hoveredIdx) return;
      hoveredIdx = idx;
      stage.classList.toggle('is-tile-hover', idx >= 0);
      if (activeLabel) {
        if (idx >= 0 && tileTitles[idx]) {
          activeLabel.textContent = tileTitles[idx];
          activeLabel.classList.add('is-visible');
        } else {
          activeLabel.classList.remove('is-visible');
        }
      }
      needsRedraw = true;
    }

    var isDarkVal = body.classList.contains('dark') ? 1.0 : 0.0;
    if (Array.isArray(onThemeChangeCallbacks)) {
      onThemeChangeCallbacks.push(function (theme) {
        isDarkVal = theme === 'dark' ? 1.0 : 0.0;
        needsRedraw = true;
      });
    }

    // Drag, Hover & Click handlers
    var pointerInside = false;
    var lastHoverX = 0;
    var lastHoverY = 0;

    stage.addEventListener('pointerdown', function (e) {
      if (scrollFrozen || detachedTileIdx >= 0 || allTilesDetached) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDragging = true;
      hasMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      velY = 0;
      velX = 0;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });

    stage.addEventListener('pointermove', function (e) {
      if (isDragging) {
        var dx = e.clientX - lastX;
        var dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) {
          hasMoved = true;
          setHovered(-1);
        }
        velY = dx * 0.0055;
        velX = e.pointerType === 'touch' ? 0 : dy * 0.0055;
        rotY += velY;
        rotX = Math.max(-1.15, Math.min(1.15, rotX + velX));
        needsRedraw = true;
      } else if (e.pointerType !== 'touch') {
        pointerInside = true;
        lastHoverX = e.clientX;
        lastHoverY = e.clientY;
        setHovered(pickTile(lastHoverX, lastHoverY));
      }
    });

    function endDrag(e) {
      if (!isDragging) return;
      isDragging = false;
      try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (!hasMoved) {
        var hit = pickTile(e.clientX, e.clientY);
        if (hit >= 0 && typeof openLB === 'function') {
          openLB(tileCardIdx[hit]);
        }
      }
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', function (e) { hasMoved = true; endDrag(e); });
    stage.addEventListener('pointerleave', function () {
      pointerInside = false;
      if (!isDragging) setHovered(-1);
    });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { velY = -0.04; needsRedraw = true; }
      else if (e.key === 'ArrowRight') { velY = 0.04; needsRedraw = true; }
      else if (e.key === 'ArrowUp') { velX = -0.03; needsRedraw = true; }
      else if (e.key === 'ArrowDown') { velX = 0.03; needsRedraw = true; }
    });

    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver(function (entries) {
        isInView = entries[0].isIntersecting;
      }, { rootMargin: '250px 0px' }).observe(stage);
    }

    function drawFrame() {
      syncSize();
      updateModelMatrix(rotX, rotY);

      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      // 1. Draw Opaque Shaded Sphere Core
      gl.disable(gl.BLEND);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(true);
      gl.useProgram(coreProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, coreVbo);
      gl.enableVertexAttribArray(coreLoc.aUnitNrm);
      gl.vertexAttribPointer(coreLoc.aUnitNrm, 3, gl.FLOAT, false, 12, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, coreIbo);
      gl.uniformMatrix3fv(coreLoc.uModel, false, modelMat);
      gl.uniformMatrix4fv(coreLoc.uProj, false, projMat);
      gl.uniform1f(coreLoc.uCamZ, CAM_Z);
      gl.uniform1f(coreLoc.uRadius, R_CORE);
      gl.uniform1f(coreLoc.uIsDark, isDarkVal);
      gl.drawElements(gl.TRIANGLES, coreIndices.length, gl.UNSIGNED_SHORT, 0);

      // 2. Draw Curved Artwork Patches hugging sphere core
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1.5, -1.5);
      gl.useProgram(tileProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, tileVbo);
      gl.enableVertexAttribArray(tileLoc.aUnitNrm);
      gl.vertexAttribPointer(tileLoc.aUnitNrm, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(tileLoc.aTexCoord);
      gl.vertexAttribPointer(tileLoc.aTexCoord, 2, gl.FLOAT, false, 20, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tileIbo);
      gl.uniformMatrix3fv(tileLoc.uModel, false, modelMat);
      gl.uniformMatrix4fv(tileLoc.uProj, false, projMat);
      gl.uniform1f(tileLoc.uCamZ, CAM_Z);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(tileLoc.uTex, 0);

      for (var i = 0; i < count; i++) {
        if (!texLoaded[i] || allTilesDetached || i === detachedTileIdx) continue;
        var hov = hoverValues[i];
        var radius = R_TILE + (R_HOVER - R_TILE) * hov;
        gl.uniform1f(tileLoc.uTileRadius, radius);
        gl.uniform1f(tileLoc.uHover, hov);
        gl.bindTexture(gl.TEXTURE_2D, texObjs[i]);
        gl.drawElements(gl.TRIANGLES, INDICES_PER_TILE, gl.UNSIGNED_SHORT, i * INDICES_PER_TILE * 2);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      needsRedraw = false;
    }

    var lastFrameTime = 0;
    function tick(now) {
      var dt = lastFrameTime ? Math.min(50, Math.max(4, now - lastFrameTime)) / 16.667 : 1;
      lastFrameTime = now;

      var animatingHover = false;
      var hoverStep = Math.min(1, 0.24 * dt);
      for (var i = 0; i < count; i++) {
        var target = (i === hoveredIdx) ? 1.0 : 0.0;
        var diff = target - hoverValues[i];
        if (Math.abs(diff) > 0.005) {
          hoverValues[i] += diff * hoverStep;
          animatingHover = true;
          needsRedraw = true;
        } else {
          hoverValues[i] = target;
        }
      }

      if (targetFocusRotY !== null && targetFocusRotX !== null && detachedTileIdx >= 0) {
        var fStep = Math.min(1, 0.22 * dt);
        var dyF = targetFocusRotY - rotY;
        var dxF = targetFocusRotX - rotX;
        if (Math.abs(dyF) > 0.004 || Math.abs(dxF) > 0.004) {
          rotY += dyF * fStep;
          rotX += dxF * fStep;
          needsRedraw = true;
        } else {
          rotY = targetFocusRotY;
          rotX = targetFocusRotX;
          targetFocusRotY = null;
          targetFocusRotX = null;
          needsRedraw = true;
        }
      } else if (!isDragging && isInView && !scrollFrozen && detachedTileIdx < 0 && !allTilesDetached) {
        if (hoveredIdx >= 0 && Math.hypot(velY, velX) < 0.006) {
          velY = 0;
          velX = 0;
        }
        if (Math.abs(velY) > 0.0002 || Math.abs(velX) > 0.0002) {
          rotY += velY * dt;
          rotX = Math.max(-1.15, Math.min(1.15, rotX + velX * dt));
          var damp = Math.pow(hoveredIdx >= 0 ? 0.52 : 0.935, dt);
          velY *= damp;
          velX *= damp;
          if (Math.abs(velY) <= 0.0002) velY = 0;
          if (Math.abs(velX) <= 0.0002) velX = 0;
          if (pointerInside) {
            setHovered(pickTile(lastHoverX, lastHoverY));
          }
          needsRedraw = true;
        } else if (autoSpinSpeed > 0 && hoveredIdx < 0) {
          rotY += autoSpinSpeed * dt;
          if (pointerInside) {
            setHovered(pickTile(lastHoverX, lastHoverY));
          }
          needsRedraw = true;
        }
      }

      if (needsRedraw || animatingHover) {
        drawFrame();
      }
      requestAnimationFrame(tick);
    }

    drawFrame();
    requestAnimationFrame(tick);
    return true;
  }

  /* ═══════════════════ 8b. GALERIE SPHÉRIQUE 3D CIRCULAIRE INTERACTIVE ═══════════════════ */
  function initSphereGallery() {
    var stage = document.getElementById('sphereStage');
    var cluster = document.getElementById('sphereCluster');
    if (!stage || !cluster) return;

    var cards = Array.from(cluster.querySelectorAll('.sphere-card'));
    if (!cards.length) return;

    if (initSphereGalleryWebGL(stage, cards)) return;

    var count = cards.length;
    var rotY = 0;
    var rotX = -0.12; // Slight tilt towards viewer for 3D depth
    var isDragging = false;
    var hasMoved = false;
    var startX = 0;
    var startY = 0;
    var lastX = 0;
    var lastY = 0;
    var velX = 0;
    var velY = 0;
    var autoSpinSpeed = 0.0035;
    var isHovered = false;

    // Distribute cards on 3D spherical / orbital constellation
    var nodes = [];
    for (var i = 0; i < count; i++) {
      var phi = Math.acos(1 - 2 * (i + 0.5) / count);
      var theta = Math.PI * (1 + Math.sqrt(5)) * i;
      nodes.push({
        baseX: Math.sin(phi) * Math.cos(theta),
        baseY: Math.cos(phi) * 0.65, // Slight vertical compression for attractive disk orbit
        baseZ: Math.sin(phi) * Math.sin(theta)
      });
    }

    function renderSphere() {
      var rect = stage.getBoundingClientRect();
      var stageW = rect.width || 540;
      var radius = stageW * 0.37; // Orbit radius fits nicely within circle

      // Current angles with friction interpolation
      rotY += velX;
      rotX += velY;

      // Friction
      velX *= 0.92;
      velY *= 0.92;

      // When not dragging and inertia settled, gentle auto spin continues
      if (!isDragging && Math.abs(velX) < 0.0004 && Math.abs(velY) < 0.0004) {
        if (!isHovered) {
          rotY += autoSpinSpeed;
        }
      }

      // Clamp vertical tilt
      rotX = Math.max(-0.45, Math.min(0.45, rotX));

      var cosY = Math.cos(rotY);
      var sinY = Math.sin(rotY);
      var cosX = Math.cos(rotX);
      var sinX = Math.sin(rotX);

      var focal = radius * 2.6;

      for (var i = 0; i < count; i++) {
        var card = cards[i];
        var node = nodes[i];

        var bx = node.baseX * radius;
        var by = node.baseY * radius;
        var bz = node.baseZ * radius;

        // Rotation around Y
        var x1 = bx * cosY - bz * sinY;
        var z1 = bx * sinY + bz * cosY;

        // Rotation around X (tilt)
        var y2 = by * cosX - z1 * sinX;
        var z2 = by * sinX + z1 * cosX;

        // Perspective factor
        var depth = (z2 + radius) / (2 * radius); // 0.0 (back) to 1.0 (front)
        depth = Math.max(0, Math.min(1, depth));

        var persp = focal / (focal - z2 * 0.45);
        var screenX = x1 * persp;
        var screenY = y2 * persp;

        // Scale: front cards 1.05x, back cards 0.72x
        var scale = 0.72 + 0.35 * depth;
        var opacity = 0.45 + 0.55 * depth;
        var zIndex = Math.round(depth * 100);

        card.style.transform = 'translate3d(calc(-50% + ' + screenX.toFixed(2) + 'px), calc(-50% + ' + screenY.toFixed(2) + 'px), 0) scale(' + scale.toFixed(3) + ')';
        card.style.zIndex = zIndex;
        card.style.opacity = opacity.toFixed(2);
        card.style.filter = 'brightness(' + (0.7 + 0.3 * depth).toFixed(2) + ')';
      }

      requestAnimationFrame(renderSphere);
    }

    renderSphere();

    // Interaction : Drag / Appui long / Glisser
    function onPointerDown(clientX, clientY) {
      isDragging = true;
      hasMoved = false;
      startX = clientX;
      startY = clientY;
      lastX = clientX;
      lastY = clientY;
      velX = 0;
      velY = 0;
    }

    function onPointerMove(clientX, clientY) {
      if (!isDragging) return;
      var dx = clientX - lastX;
      var dy = clientY - lastY;

      if (Math.abs(clientX - startX) > 6 || Math.abs(clientY - startY) > 6) {
        hasMoved = true;
      }

      velX = dx * 0.006;
      velY = -dy * 0.004;

      rotY += velX;
      rotX += velY;

      lastX = clientX;
      lastY = clientY;
    }

    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
    }

    // Mouse events
    stage.addEventListener('mousedown', function (e) {
      onPointerDown(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', function (e) {
      onPointerMove(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', function () {
      onPointerUp();
    });

    // Touch events
    stage.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) {
        onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('touchmove', function (e) {
      if (isDragging && e.touches.length === 1) {
        onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('touchend', function () {
      onPointerUp();
    });

    // Hover pause
    stage.addEventListener('mouseenter', function () { isHovered = true; });
    stage.addEventListener('mouseleave', function () { isHovered = false; });

    // Click on card opens lightbox (only if not dragged)
    cards.forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (hasMoved) {
          e.preventDefault();
          return;
        }
        var idx = parseInt(card.dataset.idx, 10);
        if (!isNaN(idx) && typeof openLB === 'function') {
          openLB(idx);
        }
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var idx = parseInt(card.dataset.idx, 10);
          if (!isNaN(idx) && typeof openLB === 'function') {
            openLB(idx);
          }
        }
      });
    });
  }

  initSphereGallery();

  /* ═══════════════════ 8c. GALERIE ENTONNOIR PINTEREST AU DÉFILEMENT ═══════════════════ */
  function initGalerieFunnel() {
    var runway = document.getElementById('galerie');
    var stickyEl = document.getElementById('galerieSticky');
    var backdrop = document.getElementById('galerieBackdrop');
    var veil = document.getElementById('galerieVeil');
    var funnelStage = document.getElementById('galerieFunnelStage');
    var scroller = document.getElementById('funnelScroller');
    var cluster = document.getElementById('sphereCluster');
    var stage = document.getElementById('sphereStage');
    if (!runway || !stickyEl || !backdrop || !veil || !funnelStage || !scroller || !cluster) return;

    if (prefersReduced) {
      galleryBridge.funnel = {
        isActive: function () { return false; },
        getPinOriginRect: function () { return null; },
        setInspectedCard: function () {}
      };
      return;
    }

    var cards = Array.from(cluster.querySelectorAll('.sphere-card'));
    if (!cards.length) return;

    var PIN_RATIOS = [
      'tall', 'editorial', 'classic', 'compact', 'tall', 'classic', 'editorial', 'tall', 'compact',
      'editorial', 'tall', 'compact', 'classic', 'tall', 'editorial',
      'classic', 'tall', 'editorial', 'compact'
    ];
    var STAGGER_BASE = [
      0, -6, 4, -8, 2, -5, 5, -7, 1,
      -4, 6, -5, 3, -6, 2,
      -3, 5, -4, 2
    ];
    var ROW_SIZES = [9, 6, 4];

    scroller.innerHTML = '';
    var pinItems = [];
    var pinsByCardIdx = {};
    var cursorIdx = 0;

    for (var r = 0; r < ROW_SIZES.length; r++) {
      var rowEl = document.createElement('div');
      rowEl.className = 'funnel-row';
      rowEl.setAttribute('data-row', String(r));
      var targetCount = ROW_SIZES[r];
      for (var k = 0; k < targetCount && cursorIdx < cards.length; k++, cursorIdx++) {
        (function (srcCard, slotIdx) {
          var idxParsed = parseInt(srcCard.dataset.idx, 10);
          var cardIdx = isNaN(idxParsed) ? slotIdx : idxParsed;
          var srcImg = srcCard.querySelector('img');
          var srcCap = srcCard.querySelector('.sphere-card-caption');
          var titleText = srcCap ? srcCap.textContent.trim() : '';

          var pin = document.createElement('button');
          pin.type = 'button';
          pin.className = 'funnel-pin';
          pin.setAttribute('data-idx', String(cardIdx));
          pin.setAttribute('data-ratio', PIN_RATIOS[slotIdx % PIN_RATIOS.length]);
          pin.setAttribute('aria-label', titleText || ('Œuvre ' + (cardIdx + 1)));

          var media = document.createElement('div');
          media.className = 'funnel-pin-media';
          var img = document.createElement('img');
          img.src = srcImg ? srcImg.getAttribute('src') : '';
          img.alt = srcImg ? (srcImg.getAttribute('alt') || titleText) : titleText;
          img.decoding = 'sync';
          img.loading = 'eager';
          media.appendChild(img);

          var titleEl = document.createElement('span');
          titleEl.className = 'funnel-pin-title';
          titleEl.textContent = titleText;

          pin.appendChild(media);
          pin.appendChild(titleEl);
          rowEl.appendChild(pin);

          pin.addEventListener('click', function () {
            if (typeof openLB === 'function') openLB(cardIdx);
          });

          var itemObj = {
            cardIdx: cardIdx,
            slotIdx: slotIdx,
            pin: pin,
            mediaEl: media,
            titleEl: titleEl,
            baseStaggerY: STAGGER_BASE[slotIdx % STAGGER_BASE.length],
            staggerY: STAGGER_BASE[slotIdx % STAGGER_BASE.length],
            restRect: null
          };
          pinItems.push(itemObj);
          pinsByCardIdx[cardIdx] = itemObj;
        })(cards[cursorIdx], cursorIdx);
      }
      scroller.appendChild(rowEl);
    }

    var viewW = window.innerWidth || 1440;
    var viewH = window.innerHeight || 900;
    var scrollerLeft = 0;
    var scrollerH = 600;
    var yStart = 80;
    var yEnd = -720;
    var maxTravel = 1500;
    var staggerFactor = 1;

    var curP = 0;
    var targetP = 0;
    var rafId = 0;
    var hasPeelSnapshot = false;
    var peelOrigins = [];
    var isFunnelActive = false;
    var inspectedCardIdx = -1;

    function computeFallbackOrigin(slotIdx) {
      var stRect = stage ? stage.getBoundingClientRect() : { left: viewW * 0.5 - 240, top: viewH * 0.5 - 240, width: 480, height: 480 };
      var cxS = stRect.left + stRect.width * 0.5;
      var cyS = stRect.top + stRect.height * 0.5;
      var rad = stRect.width * 0.34;
      var ang = (slotIdx / Math.max(pinItems.length, 1)) * Math.PI * 2;
      var ox = cxS + Math.cos(ang) * rad * 0.8;
      var oy = cyS + Math.sin(ang) * rad * 0.8;
      var sSize = Math.max(48, stRect.width * 0.22);
      return {
        left: ox - sSize * 0.5,
        top: oy - sSize * 0.5,
        width: sSize,
        height: sSize,
        centerX: ox,
        centerY: oy,
        rotXDeg: 0,
        rotYDeg: 0,
        borderRadius: 16,
        front: true
      };
    }

    function snapshotSphereOrigins() {
      peelOrigins = new Array(pinItems.length);
      for (var i = 0; i < pinItems.length; i++) {
        var it = pinItems[i];
        var m = galleryBridge.sphere ? galleryBridge.sphere.getTileMetrics(it.cardIdx) : null;
        peelOrigins[i] = m || computeFallbackOrigin(i);
      }
      hasPeelSnapshot = true;
    }

    function measure() {
      viewW = window.innerWidth || 1440;
      viewH = window.innerHeight || 900;
      staggerFactor = viewW < 760 ? 0.32 : (viewW < 1025 ? 0.68 : 1);

      var prevTransform = scroller.style.transform;
      scroller.style.transform = 'none';
      for (var i = 0; i < pinItems.length; i++) {
        pinItems[i].pin.style.transform = '';
      }

      var sRect = scroller.getBoundingClientRect();
      scrollerLeft = sRect.left;
      scrollerH = Math.max(240, scroller.offsetHeight);

      for (var j = 0; j < pinItems.length; j++) {
        var it = pinItems[j];
        var mRect = it.mediaEl.getBoundingClientRect();
        it.staggerY = it.baseStaggerY * staggerFactor;
        it.restRect = {
          relX: mRect.left - sRect.left,
          relY: mRect.top - sRect.top,
          w: mRect.width,
          h: mRect.height
        };
      }

      yStart = Math.max(8, Math.round((viewH - scrollerH) * 0.44));
      yEnd = -(scrollerH + 130);

      var travel = Math.max(1100, Math.round(viewH * 1.45 + scrollerH * 0.52));
      runway.style.height = (viewH + travel) + 'px';
      maxTravel = Math.max(1, runway.offsetHeight - viewH);
      scroller.style.transform = prevTransform;

      if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();
      }
    }

    function applyProgress(p) {
      if (p <= 0.14) {
        isFunnelActive = false;
        hasPeelSnapshot = false;
        if (galleryBridge.sphere) {
          galleryBridge.sphere.setAllDetached(false);
          galleryBridge.sphere.setScrollFrozen(false);
        }
        backdrop.style.setProperty('--galerie-blur', '0px');
        backdrop.style.setProperty('--galerie-scale', '1');
        veil.style.setProperty('--galerie-veil', '0');
        veil.style.setProperty('--galerie-veil-dark', '0');
        funnelStage.classList.remove('is-active', 'is-interactive');
        funnelStage.setAttribute('aria-hidden', 'true');
        scroller.style.transform = 'translate3d(0px, ' + yStart + 'px, 0px)';
        return;
      }

      if (!hasPeelSnapshot) {
        snapshotSphereOrigins();
      }

      isFunnelActive = true;
      if (galleryBridge.sphere) {
        galleryBridge.sphere.setAllDetached(true);
        galleryBridge.sphere.setScrollFrozen(true);
      }

      // Phase B: Peel from sphere (0.14 -> 0.42)
      var tPeel = Math.min(1, Math.max(0, (p - 0.14) / 0.28));
      var ePeel = 1 - Math.pow(1 - tPeel, 3);

      // Phase C: Scroll 3-row funnel cleanly up over empty frozen blurred sphere (0.44 -> 0.90)
      var tScroll = Math.min(1, Math.max(0, (p - 0.44) / 0.46));
      var easeInOut = tScroll < 0.5 ? 2 * tScroll * tScroll : 1 - Math.pow(-2 * tScroll + 2, 2) / 2;
      var eScroll = tScroll * 0.35 + easeInOut * 0.65;
      var curY = yStart + (yEnd - yStart) * eScroll;

      // Subtle foreground approach scale during active funnel hover before exit
      var approachZoom = 1 + 0.025 * Math.sin(Math.min(1, Math.max(0, (p - 0.25) / 0.55)) * Math.PI);
      scroller.style.transform = 'translate3d(0px, ' + curY.toFixed(1) + 'px, 0px)';

      // Backdrop blur & scale: blurs sharply behind floating funnel, then eases gently at 0.86..1.00 to showcase empty sphere
      var blurPx = 9.0 * ePeel;
      var scaleBack = 1 - 0.06 * ePeel;
      var veilLight = 0.34 * ePeel;
      var veilDark = 0.48 * ePeel;

      if (p > 0.86) {
        var tClear = Math.min(1, (p - 0.86) / 0.14);
        var eClear = tClear * tClear * (3 - 2 * tClear);
        blurPx = blurPx * (1 - 0.68 * eClear);
        scaleBack = scaleBack + 0.04 * eClear;
        veilLight = veilLight * (1 - 0.72 * eClear);
        veilDark = veilDark * (1 - 0.72 * eClear);
      }

      backdrop.style.setProperty('--galerie-blur', blurPx.toFixed(2) + 'px');
      backdrop.style.setProperty('--galerie-scale', scaleBack.toFixed(4));
      veil.style.setProperty('--galerie-veil', veilLight.toFixed(3));
      veil.style.setProperty('--galerie-veil-dark', veilDark.toFixed(3));

      // Per-card simultaneous peel from sphere tile position -> 3-row funnel slot
      for (var i = 0; i < pinItems.length; i++) {
        var item = pinItems[i];
        if (item.cardIdx === inspectedCardIdx) {
          item.pin.classList.add('is-inspected');
          continue;
        }
        item.pin.classList.remove('is-inspected');

        if (tPeel < 0.999 && item.restRect) {
          var o = peelOrigins[i] || computeFallbackOrigin(i);
          var rr = item.restRect;
          var destX = scrollerLeft + rr.relX + rr.w * 0.5;
          var destY = curY + rr.relY + rr.h * 0.5;
          var origScale = Math.max(0.28, o.width / Math.max(rr.w, 1));
          var dx = (o.centerX - destX) * (1 - ePeel);
          var dy = (o.centerY - destY) * (1 - ePeel) - Math.sin(ePeel * Math.PI) * 26;
          var sc = origScale + (approachZoom - origScale) * ePeel + Math.sin(ePeel * Math.PI) * 0.14;
          var rx = (o.rotXDeg || 0) * (1 - ePeel);
          var ry = (o.rotYDeg || 0) * (1 - ePeel);
          var stY = item.staggerY * ePeel;

          item.pin.style.transform = 'perspective(950px) translate3d(' + dx.toFixed(1) + 'px, ' + (dy + stY).toFixed(1) + 'px, 0px) rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
          item.pin.style.opacity = o.front ? '1' : Math.min(1, ePeel * 2.4).toFixed(3);
          item.titleEl.style.opacity = Math.max(0, Math.min(1, (ePeel - 0.35) / 0.65)).toFixed(3);
        } else {
          var restTransform = '';
          if (item.staggerY || approachZoom !== 1) {
            restTransform = 'translate3d(0px, ' + item.staggerY.toFixed(1) + 'px, 0px) scale(' + approachZoom.toFixed(3) + ')';
          }
          item.pin.style.transform = restTransform;
          item.pin.style.opacity = '1';
          item.titleEl.style.opacity = '1';
        }
      }

      funnelStage.classList.add('is-active');
      var canClick = tPeel > 0.65 && p < 0.92;
      funnelStage.classList.toggle('is-interactive', canClick);
      funnelStage.setAttribute('aria-hidden', canClick ? 'false' : 'true');
    }

    function warmDecodeFunnelImages() {
      for (var w = 0; w < pinItems.length; w++) {
        var im = pinItems[w].mediaEl.querySelector('img');
        if (im && typeof im.decode === 'function') {
          im.decode().catch(function () {});
        }
      }
    }

    if (typeof IntersectionObserver === 'function') {
      var preObs = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          warmDecodeFunnelImages();
          preObs.disconnect();
        }
      }, { rootMargin: '1200px 0px' });
      preObs.observe(runway);
    }
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(warmDecodeFunnelImages, { timeout: 1500 });
    } else {
      setTimeout(warmDecodeFunnelImages, 450);
    }

    function computeProgress() {
      var rect = runway.getBoundingClientRect();
      var scrolled = -rect.top;
      if (scrolled <= 0) return 0;
      if (scrolled >= maxTravel) return 1;
      return scrolled / maxTravel;
    }

    var lastScrollT = 0;
    function tickScroll(now) {
      rafId = 0;
      var dt = lastScrollT ? Math.min(60, Math.max(4, now - lastScrollT)) / 16.667 : 1;
      lastScrollT = now;
      var diff = targetP - curP;
      if (Math.abs(diff) < 0.0012 || Math.abs(diff) > 0.35) {
        curP = targetP;
        lastScrollT = 0;
      } else {
        var step = 1 - Math.pow(0.68, dt);
        curP += diff * step;
        rafId = requestAnimationFrame(tickScroll);
      }
      applyProgress(curP);
    }

    function syncPosition(immediate) {
      targetP = computeProgress();
      if (immediate) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastScrollT = 0;
        curP = targetP;
        applyProgress(curP);
      } else if (!rafId) {
        lastScrollT = 0;
        rafId = requestAnimationFrame(tickScroll);
      }
    }

    galleryBridge.funnel = {
      isActive: function () { return isFunnelActive; },
      getPinOriginRect: function (cardIdx) {
        var it = pinsByCardIdx[cardIdx];
        if (!it || !it.mediaEl) return null;
        var r = it.mediaEl.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        var rad = parseFloat(getComputedStyle(it.mediaEl).borderRadius) || 12;
        return {
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
          centerX: r.left + r.width * 0.5,
          centerY: r.top + r.height * 0.5,
          rotXDeg: 0,
          rotYDeg: 0,
          borderRadius: rad,
          front: true,
          source: 'funnel'
        };
      },
      setInspectedCard: function (cardIdx) {
        inspectedCardIdx = cardIdx;
        if (isFunnelActive) {
          applyProgress(curP);
        }
      }
    };

    measure();
    syncPosition(true);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measure();
        syncPosition(true);
      });
    }

    window.addEventListener('scroll', function () {
      syncPosition(false);
    }, { passive: true });

    window.addEventListener('resize', function () {
      measure();
      syncPosition(true);
    });
  }

  initGalerieFunnel();

  /* ═══════════════════ 9. SCÈNE 3D EN PREMIER PLAN : AVION EN PAPIER DEVANT LES IMAGES ═══════════════════ */
  function b64ToArrayBuffer(b64) {
    var bin = atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function loadGLBModel(loader, url, b64Data, onLoad, onError) {
    if (b64Data && typeof b64Data === 'string' && b64Data.length > 100) {
      try {
        var ab = b64ToArrayBuffer(b64Data);
        loader.parse(ab, '', function (gltf) {
          onLoad(gltf);
        }, function (err) {
          console.warn('Embedded model parse error, falling back to network load:', err);
          loader.load(url, onLoad, undefined, onError);
        });
        return;
      } catch (e) {
        console.warn('Base64 decode error:', e);
      }
    }
    loader.load(url, onLoad, undefined, onError);
  }

  // Guaranteed procedural 3D origami paper airplane if all external loads fail
  function createProceduralPaperAirplane() {
    var geom = new THREE.BufferGeometry();
    var vertices = new Float32Array([
      0, 0, 1.4, 0, 0.05, -1.0, -1.4, 0.15, -1.0,
      0, 0, 1.4, 1.4, 0.15, -1.0, 0, 0.05, -1.0,
      0, 0, 1.4, -1.4, 0.15, -1.0, 0, -0.35, -1.0,
      0, 0, 1.4, 0, -0.35, -1.0, 1.4, 0.15, -1.0,
      0, 0, 1.4, 0, -0.35, -1.0, 0, 0.05, -1.0
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();

    var mat = new THREE.MeshStandardMaterial({
      color: 0xf8f6f0,
      roughness: 0.45,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    var mesh = new THREE.Mesh(geom, mat);
    var group = new THREE.Group();
    group.add(mesh);
    return group;
  }

  function initScene3D() {
    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') return;

    var canvas = document.getElementById('scene3d');
    if (!canvas) return;

    var gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) { canvas.style.display = 'none'; return; }

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 8);

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    if (THREE.SRGBColorSpace && renderer.outputColorSpace !== undefined) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    // High quality studio lighting so paper airplane is bright, crisp, white, and clearly visible
    var ambient = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambient);
    var mainLight = new THREE.DirectionalLight(0xffffff, 1.7);
    mainLight.position.set(6, 8, 7);
    scene.add(mainLight);
    var fillLight = new THREE.DirectionalLight(0xd47a62, 0.65);
    fillLight.position.set(-6, -2, 5);
    scene.add(fillLight);
    var topLight = new THREE.DirectionalLight(0xffffff, 0.95);
    topLight.position.set(0, 10, 3);
    scene.add(topLight);

    var airplaneModel = null;
    var loader = new THREE.GLTFLoader();

    function setupAirplaneMesh(root) {
      airplaneModel = root;
      airplaneModel.traverse(function (child) {
        if (child.isMesh && child.material) {
          child.material.side = THREE.DoubleSide;
          if (child.material.color) {
            child.material.color.setRGB(1.0, 1.0, 1.0);
          }
          child.material.roughness = 0.45;
          child.material.metalness = 0.05;
        }
      });
      // Start visible in Hero section
      airplaneModel.scale.set(2.6, 2.6, 2.6);
      airplaneModel.position.set(2.2, 1.1, 4.4);
      airplaneModel.rotation.set(0.15, Math.PI * 0.42, -0.15);
      airplaneModel.visible = true;
      scene.add(airplaneModel);
    }

    // Load Paper Airplane (Embedded Base64 first for 100% offline & file:/// CORS compatibility)
    loadGLBModel(
      loader,
      '3d/paper_airplane.glb',
      window.AIRPLANE_GLB_B64,
      function (gltf) {
        setupAirplaneMesh(gltf.scene);
      },
      function (err) {
        console.warn('GLB load failed, activating guaranteed procedural origami airplane:', err);
        setupAirplaneMesh(createProceduralPaperAirplane());
      }
    );

    var heroEl = document.querySelector('.hero');
    var galerieEl = document.getElementById('galerie');
    var mosaicEl = document.querySelector('.sphere-gallery-wrap') || document.querySelector('.sphere-stage');
    var atelierEl = document.getElementById('atelier-3d');
    var clock = new THREE.Clock();

    function animateForeground3D() {
      requestAnimationFrame(animateForeground3D);

      var elapsed = clock.getElapsedTime();
      var scrollY = window.scrollY || window.pageYOffset;

      if (airplaneModel) {
        var heroEndY = heroEl ? Math.max(window.innerHeight * 0.85, heroEl.offsetHeight - window.innerHeight * 0.25) : window.innerHeight * 0.85;
        var introStartY = heroEl ? Math.max(0, heroEl.offsetHeight - window.innerHeight * 1.05) : 0;

        // Keep initial drawing spotlight unobstructed; paper airplane glides gracefully as Morphose lands
        if (scrollY < introStartY) {
          airplaneModel.visible = false;
        } else if (scrollY <= heroEndY + window.innerHeight * 0.45) {
          airplaneModel.visible = true;
          var hp = (scrollY - introStartY) / Math.max(1, (heroEndY + window.innerHeight * 0.45) - introStartY);
          hp = Math.max(0, Math.min(1, hp));

          var hoverY = Math.sin(elapsed * 1.5) * 0.08;
          var hoverX = Math.cos(elapsed * 1.1) * 0.06;

          airplaneModel.position.x = 2.4 + hoverX - hp * 7.5;
          airplaneModel.position.y = 1.15 + hoverY + hp * 3.5;
          airplaneModel.position.z = 4.4 - hp * 2.5;

          var hs = 2.4 + hp * 0.8;
          airplaneModel.scale.set(hs, hs, hs);

          airplaneModel.rotation.set(
            0.15 - hp * 0.35,
            Math.PI * 0.42 + hp * 0.4,
            -0.15 + hp * 0.5 + Math.sin(elapsed * 1.3) * 0.04
          );
        } else {
          // PHASE 2: GRAND CROSSING IN GALERIE SECTION (strictly across the artwork images)
          var targetEl = mosaicEl || galerieEl;
          if (targetEl) {
            var gRect = targetEl.getBoundingClientRect();
            var aRect = atelierEl ? atelierEl.getBoundingClientRect() : null;

            // Trigger when the gallery images enter the viewport (just after "Réalisations" title)
            var enterY = window.innerHeight * 0.85;
            var exitY = aRect ? aRect.top : (gRect.bottom);

            var scrollStart = (gRect.top + scrollY) - enterY;
            var scrollEnd = (exitY + scrollY) - window.innerHeight * 0.85;
            if (scrollEnd <= scrollStart) scrollEnd = scrollStart + 1200;

            if (scrollY >= scrollStart && scrollY <= scrollEnd) {
              airplaneModel.visible = true;

              // Normalized progress 0.0 -> 1.0 across the images
              var t = (scrollY - scrollStart) / (scrollEnd - scrollStart);
              t = Math.max(0, Math.min(1, t));

              // Depth: foreground (z = 4.2 to 5.0) -> PASSES DIRECTLY IN FRONT OF ALL IMAGES
              var planeZ = 4.2 + Math.sin(t * Math.PI) * 0.8;
              airplaneModel.position.z = planeZ;

              // Compute exact visible frustum width at plane depth
              var dist = camera.position.z - planeZ;
              var vFOV = (camera.fov * Math.PI) / 180;
              var halfHeight = dist * Math.tan(vFOV * 0.5);
              var halfWidth = halfHeight * camera.aspect;

              // Departs cleanly from left edge and crosses all the way to right edge
              var margin = 0.8;
              var leftEdge = -halfWidth - margin;
              var rightEdge = halfWidth + margin;
              airplaneModel.position.x = leftEdge + t * (rightEdge - leftEdge);

              // Altitude: sweeping aerodynamic arc across the artwork cards
              airplaneModel.position.y = -0.2 + Math.sin(t * Math.PI) * 1.0 - (t - 0.5) * 0.35;

              // Significantly enlarged scale: bold, crisp, clearly visible folded paper
              var isSmall = window.innerWidth < 768;
              var baseScale = isSmall ? 4.2 : 5.5;
              var s = baseScale + Math.sin(t * Math.PI) * (isSmall ? 0.8 : 1.5);
              airplaneModel.scale.set(s, s, s);

              // Aerodynamic orientation: nose (+Z) points in flight direction (+X towards right)
              var yaw = Math.PI / 2 + (t - 0.5) * 0.22;
              var pitch = -0.12 + (t - 0.5) * 0.25;
              var bankRoll = 0.14 - Math.sin(t * Math.PI) * 0.22;
              airplaneModel.rotation.set(bankRoll, yaw, pitch);
            } else {
              airplaneModel.visible = false;
            }
          } else {
            airplaneModel.visible = false;
          }
        }
      }

      renderer.render(scene, camera);
    }

    animateForeground3D();

    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
    window.addEventListener('resize', onResize);
  }

  /* ═══════════════════ 9b. CRAYON 3D PROCÉDURAL DE SECOURS ═══════════════════ */
  function createProceduralPencil() {
    var pencilGroup = new THREE.Group();
    var bodyGeom = new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6);
    var bodyMat = new THREE.MeshStandardMaterial({ color: 0xba2b27, roughness: 0.25, metalness: 0.25 });
    var bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
    pencilGroup.add(bodyMesh);

    var woodGeom = new THREE.ConeGeometry(0.12, 0.45, 6);
    var woodMat = new THREE.MeshStandardMaterial({ color: 0xd9ab73, roughness: 0.85 });
    var woodMesh = new THREE.Mesh(woodGeom, woodMat);
    woodMesh.position.y = 1.1 + 0.225;
    pencilGroup.add(woodMesh);

    var leadGeom = new THREE.ConeGeometry(0.045, 0.18, 6);
    var leadMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.2, metalness: 0.5 });
    var leadMesh = new THREE.Mesh(leadGeom, leadMat);
    leadMesh.position.y = 1.1 + 0.36 + 0.09;
    pencilGroup.add(leadMesh);

    var ferruleGeom = new THREE.CylinderGeometry(0.122, 0.122, 0.22, 16);
    var ferruleMat = new THREE.MeshStandardMaterial({ color: 0xc4a35a, metalness: 0.8, roughness: 0.3 });
    var ferruleMesh = new THREE.Mesh(ferruleGeom, ferruleMat);
    ferruleMesh.position.y = -1.1 - 0.11;
    pencilGroup.add(ferruleMesh);

    var eraserGeom = new THREE.CylinderGeometry(0.118, 0.118, 0.18, 16);
    var eraserMat = new THREE.MeshStandardMaterial({ color: 0xe07278, roughness: 0.6 });
    var eraserMesh = new THREE.Mesh(eraserGeom, eraserMat);
    eraserMesh.position.y = -1.1 - 0.22 - 0.09;
    pencilGroup.add(eraserMesh);

    return pencilGroup;
  }

  /* ═══════════════════ 9c. SCÈNE 3D FIXE & MANIPULABLE : CRAYON D'ATELIER ═══════════════════ */
  function initInteractivePencil() {
    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') return;

    var canvas = document.getElementById('canvasPencil');
    if (!canvas) return;

    var container = canvas.parentElement;
    var width = container.clientWidth || 500;
    var height = container.clientHeight || 400;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 0, 3.6);

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    if (THREE.SRGBColorSpace && renderer.outputColorSpace !== undefined) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    // Studio lighting designed to bring out the gloss and wood grain of the pencil
    var ambient = new THREE.AmbientLight(0xffffff, 1.15);
    scene.add(ambient);
    var mainLight = new THREE.DirectionalLight(0xffffff, 1.4);
    mainLight.position.set(3, 5, 4);
    scene.add(mainLight);
    var rimLight = new THREE.DirectionalLight(0xB64A35, 0.65);
    rimLight.position.set(-3, -2, 3);
    scene.add(rimLight);
    var topLight = new THREE.DirectionalLight(0xffffff, 0.85);
    topLight.position.set(0, 4, -2);
    scene.add(topLight);

    var pencilGroup = new THREE.Group();
    scene.add(pencilGroup);

    var loader = new THREE.GLTFLoader();

    function setupPencilModel(model) {
      var box = new THREE.Box3().setFromObject(model);
      var center = box.getCenter(new THREE.Vector3());
      var size = box.getSize(new THREE.Vector3());
      var maxDim = Math.max(size.x, size.y, size.z);
      var scale = 2.45 / maxDim;
      model.scale.set(scale, scale, scale);
      model.position.sub(center.multiplyScalar(scale));
      // Natural sketching tilt
      model.rotation.z = 0.35;
      model.rotation.x = 0.18;
      pencilGroup.add(model);
    }

    loadGLBModel(
      loader,
      '3d/pencil.glb',
      window.PENCIL_GLB_B64,
      function (gltf) {
        setupPencilModel(gltf.scene);
      },
      function () {
        var fallback = createProceduralPencil();
        setupPencilModel(fallback);
      }
    );

    // Drag-to-rotate interaction (Mouse & Touch)
    // Default slow continuous rotation from right to left (targetRotY decreases)
    var isDragging = false;
    var prevX = 0, prevY = 0;
    var targetRotY = 0.3;
    var targetRotX = 0.05;
    var curRotY = 0.3;
    var curRotX = 0.05;

    canvas.addEventListener('pointerdown', function (e) {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      var dx = e.clientX - prevX;
      var dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;

      targetRotY += dx * 0.01;
      targetRotX += dy * 0.01;
      targetRotX = Math.max(-0.6, Math.min(0.6, targetRotX));
    });

    function stopDrag() { isDragging = false; }
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);

    function renderPencil() {
      requestAnimationFrame(renderPencil);

      if (!isDragging) {
        // Slow continuous rotation from right to left
        targetRotY -= 0.006;
      }

      curRotY += (targetRotY - curRotY) * 0.1;
      curRotX += (targetRotX - curRotX) * 0.1;

      pencilGroup.rotation.y = curRotY;
      pencilGroup.rotation.x = curRotX;

      renderer.render(scene, camera);
    }
    renderPencil();

    function onResizePencil() {
      var w = container.clientWidth || 500;
      var h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResizePencil);
  }

  /* ═══════════════════ 10. SCÈNE 3D FIXE & MANIPULABLE : BOB ROSS PAINTING ═══════════════════ */
  function initInteractivePainting() {
    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') return;

    var canvas = document.getElementById('canvasPainting');
    if (!canvas) return;

    var container = canvas.parentElement;
    var width = container.clientWidth || 500;
    var height = container.clientHeight || 400;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 3.6);

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    if (THREE.SRGBColorSpace && renderer.outputColorSpace !== undefined) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    // Studio lighting
    var ambient = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambient);
    var spotLight = new THREE.DirectionalLight(0xffffff, 1.3);
    spotLight.position.set(3, 5, 4);
    scene.add(spotLight);
    var rimLight = new THREE.DirectionalLight(0xB64A35, 0.45);
    rimLight.position.set(-3, -2, 3);
    scene.add(rimLight);

    var paintingGroup = new THREE.Group();
    scene.add(paintingGroup);

    var loader = new THREE.GLTFLoader();

    // Load Bob Ross Painting (Embedded Base64 first for 100% offline & file:/// CORS compatibility)
    loadGLBModel(
      loader,
      '3d/bob_ross_painting.glb',
      window.PAINTING_GLB_B64,
      function (gltf) {
        var model = gltf.scene;
        var box = new THREE.Box3().setFromObject(model);
        var center = box.getCenter(new THREE.Vector3());
        var size = box.getSize(new THREE.Vector3());
        var maxDim = Math.max(size.x, size.y, size.z);
        var scale = 2.0 / maxDim;
        model.scale.set(scale, scale, scale);
        model.position.sub(center.multiplyScalar(scale));
        paintingGroup.add(model);
      },
      function (err) {
        console.log('Interactive model load info:', err);
      }
    );

    // Drag-to-rotate interaction (Mouse & Touch) - Fixed position, no auto-spin, no scroll movement
    var isDragging = false;
    var prevX = 0, prevY = 0;
    var targetRotY = 0.25;
    var targetRotX = 0.05;
    var curRotY = 0.25;
    var curRotX = 0.05;

    canvas.addEventListener('pointerdown', function (e) {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      var dx = e.clientX - prevX;
      var dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;

      targetRotY += dx * 0.01;
      targetRotX += dy * 0.01;
      targetRotX = Math.max(-0.6, Math.min(0.6, targetRotX));
    });

    function stopDrag() { isDragging = false; }
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);

    function renderPainting() {
      requestAnimationFrame(renderPainting);

      // Smooth damping interpolation
      curRotY += (targetRotY - curRotY) * 0.1;
      curRotX += (targetRotX - curRotX) * 0.1;

      paintingGroup.rotation.y = curRotY;
      paintingGroup.rotation.x = curRotX;

      renderer.render(scene, camera);
    }
    renderPainting();

    function onResizePainting() {
      var w = container.clientWidth || 500;
      var h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResizePainting);
  }

  /* ═══════════════════ 11. GSAP SCROLLTRIGGER ═══════════════════ */
  function initGSAP() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined' || prefersReduced) return;
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ═══════════════════ 12. INITIALISATION AVEC ATTENTE ACTIVE DE THREE.JS ═══════════════════ */
  // Lance l'init d'une scène 3D seulement quand son canvas approche de l'écran (évite de télécharger les .glb pour rien)
  function lazyInit(canvasId, initFn) {
    var el = document.getElementById(canvasId);
    if (!el || !('IntersectionObserver' in window)) { initFn(); return; }
    var obs = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) {
        obs.disconnect();
        initFn();
      }
    }, { rootMargin: '600px 0px' });
    obs.observe(el);
  }

  var experienceStarted = false;
  function startExperience() {
    if (experienceStarted) return;

    // Active polling to ensure Three.js and GLTFLoader are 100% loaded before running
    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') {
      requestAnimationFrame(startExperience);
      return;
    }

    experienceStarted = true;
    initScene3D();
    lazyInit('canvasPencil', initInteractivePencil);
    lazyInit('canvasPainting', initInteractivePainting);
    initGSAP();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startExperience);
  } else {
    startExperience();
  }

  window.addEventListener('load', startExperience);

})();
