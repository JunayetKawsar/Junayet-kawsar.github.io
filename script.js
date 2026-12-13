/* =========================================================
   Junayet Kawsar — site behaviour
   - architectural hero monument (line portal, no character art)
   - restrained camera parallax, scroll progress, reveals, tabs
   ========================================================= */

(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------------------------------------------------------
     ADD-ON: terminal content — the one place to edit copy.
     Each entry is an array of lines; an item may be
       { text, href }   for a clickable link, or
       ''               for a blank line.
     --------------------------------------------------------- */
  const TERM = {
    whoami: [
      'Junayet Kawsar',
      'Vibe coder · Cyber-security major · Dhaka, Bangladesh',
      'Security-minded architecture, fast prototyping, lean software.'
    ],
    projects: [
      '[1] Ultra-light Linux OS',
      '    a lean desktop built to stay out of the way',
      '[2] This portfolio',
      '    vanilla HTML/CSS/JS, no trackers, no frameworks',
      '',
      'More on GitHub — type  github'
    ],
    certs: [
      '✓ Wiz bug bounty certified',
      '✓ Cisco ethical hacking'
    ],
    stack: [
      'Vanilla · Linux · Web',
      'Focus: security-minded builds, minimal dependencies'
    ],
    contact: [
      { text: 'email     junayet.github.io@gmail.com', href: 'mailto:junayet.github.io@gmail.com' },
      { text: 'telegram  @Junayet_Kawsar', href: 'https://t.me/Junayet_Kawsar' },
      { text: 'github    @JunayetKawsar', href: 'https://github.com/JunayetKawsar' }
    ],
    github: [
      { text: 'github.com/JunayetKawsar', href: 'https://github.com/JunayetKawsar' }
    ]
  };

  const TERM_HELP = [
    'Available commands:',
    '  help      this list',
    '  whoami    who am I',
    '  projects  things I build',
    '  certs     certifications',
    '  stack     tools I use',
    '  contact   get in touch',
    '  github    my code',
    '  clear     clear the screen',
    '  exit      close terminal'
  ];

  const TERM_WELCOME = [
    '異端 terminal — Junayet Kawsar',
    'Type help to get started.',
    ''
  ];

  /* ---------------------------------------------------------
     Camera parallax (pointer + scroll), very restrained
     --------------------------------------------------------- */

  function initParallax() {
    const scene = document.querySelector('[data-parallax-scene]');
    if (!scene || reduceMotion) return;

    const layers = Array.from(document.querySelectorAll('[data-parallax]')).map((el) => ({
      el,
      depth: parseFloat(el.dataset.parallax) || 0.4,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0
    }));
    if (!layers.length) return;

    let pointerX = 0, pointerY = 0;
    let scrollY = window.scrollY;
    let raf = 0, active = false;

    const hero = document.querySelector('.hero');
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      pointerX = 0;
      pointerY = 0;
    }, { passive: true });

    window.addEventListener('scroll', () => {
      scrollY = window.scrollY;
    }, { passive: true });

    function tick() {
      raf = 0;
      const limit = hero.offsetHeight;
      const sp = clamp(scrollY / limit, 0, 1);
      let moving = false;

      for (const l of layers) {
        l.tx = -pointerX * 16 * l.depth;
        l.ty = -pointerY * 10 * l.depth - sp * 46 * l.depth;
        l.x += (l.tx - l.x) * 0.08;
        l.y += (l.ty - l.y) * 0.08;
        if (Math.abs(l.tx - l.x) > 0.05 || Math.abs(l.ty - l.y) > 0.05) moving = true;
        l.el.style.setProperty('--px', l.x.toFixed(2) + 'px');
        l.el.style.setProperty('--py', l.y.toFixed(2) + 'px');
      }

      if (moving || active) {
        active = moving;
        raf = requestAnimationFrame(tick);
      }
    }

    function kick() {
      if (!raf) raf = requestAnimationFrame(tick);
    }

    hero.addEventListener('pointermove', kick, { passive: true });
    hero.addEventListener('pointerleave', kick, { passive: true });
    window.addEventListener('scroll', kick, { passive: true });
  }

  /* ---------------------------------------------------------
     Scroll progress + sticky bar
     --------------------------------------------------------- */

  function initScrollUI() {
    const bar = document.getElementById('progress');
    const topbar = document.getElementById('topbar');
    let queued = false;
      let scrollMax = null;

    function update() {
      queued = false;
      const max = scrollMax !== null ? scrollMax : (scrollMax = document.documentElement.scrollHeight - window.innerHeight);
      const p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      if (bar) bar.style.transform = `scaleX(${p})`;
      if (topbar) topbar.classList.toggle('is-stuck', window.scrollY > 24);
    }

    window.addEventListener('scroll', () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });

    window.addEventListener('resize', update, { passive: true });
    update();
  }

  /* ---------------------------------------------------------
     Reveals
     --------------------------------------------------------- */

  function initReveals() {
    const items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    items.forEach((el) => io.observe(el));
  }

  /* ---------------------------------------------------------
     Tabs
     --------------------------------------------------------- */

  function initTabs() {
    const list = document.querySelector('[role="tablist"]');
    if (!list) return;

    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

    function activate(index, focus) {
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        if (panels[i]) {
          panels[i].hidden = !on;
          panels[i].classList.toggle('is-active', on);
        }
      });
      if (focus) tabs[index].focus();
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => activate(i, false));
      tab.addEventListener('keydown', (e) => {
        const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        let next = i;
        if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = tabs.length - 1;
        activate(next, true);
      });
    });
  }

  /* ---------------------------------------------------------
     Copy to clipboard
     --------------------------------------------------------- */

  function initCopy() {
    document.querySelectorAll('[data-copy]').forEach((btn) => {
      const original = btn.dataset.defaultLabel || btn.textContent.trim();
      const label = btn.querySelector('.ch__val, .btn__label') || btn;

      btn.addEventListener('click', async () => {
        const value = btn.dataset.copy;
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(value);
          } else {
            const helper = document.createElement('textarea');
            helper.value = value;
            helper.setAttribute('readonly', '');
            helper.style.position = 'fixed';
            helper.style.opacity = '0';
            document.body.appendChild(helper);
            helper.select();
            document.execCommand('copy');
            helper.remove();
          }
          label.textContent = 'Copied';
          btn.classList.add('is-copied');
          setTimeout(() => {
            label.textContent = original;
            btn.classList.remove('is-copied');
          }, 1800);
        } catch (err) {
          label.textContent = 'Copy failed';
          setTimeout(() => { label.textContent = original; }, 1800);
        }
      });
    });
  }

  /* ---------------------------------------------------------
     Contact scene: falling leaves, depth parallax, card tilt
     --------------------------------------------------------- */

  function initContact() {
    const section = document.getElementById('contact');
    if (!section) return;

    /* --- falling red leaves (canvas, paused offscreen) --- */
    const canvas = document.getElementById('contactLeaves');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      let W = 0, H = 0, raf = 0, running = false, visible = false;
      let leaves = [];

      function leafPath(x) {
        // simple 5-point maple-ish leaf silhouette, drawn at origin
        x.beginPath();
        const pts = [[0, -1], [0.28, -0.42], [0.85, -0.62], [0.62, -0.08], [1, 0.12], [0.52, 0.3], [0.62, 0.78], [0.22, 0.5], [0, 1], [-0.22, 0.5], [-0.62, 0.78], [-0.52, 0.3], [-1, 0.12], [-0.62, -0.08], [-0.85, -0.62], [-0.28, -0.42]];
        pts.forEach((p, i) => (i === 0 ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1])));
        x.closePath();
      }

      function spawn(initial) {
        return {
          x: Math.random() * W,
          y: initial ? Math.random() * H : -24,
          s: 5 + Math.random() * 9,
          vy: 0.35 + Math.random() * 0.75,
          sway: 18 + Math.random() * 34,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.02,
          alpha: 0.35 + Math.random() * 0.5
        };
      }

      function resize() {
        const r = section.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = r.width; H = r.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const count = clamp(Math.round(W / 55), 10, 28);
        leaves = Array.from({ length: count }, () => spawn(true));
        if (reduceMotion) drawFrame(0);
      }

      function drawFrame(t) {
        ctx.clearRect(0, 0, W, H);
        for (const l of leaves) {
          const x = l.x + Math.sin(t * 0.001 + l.phase) * l.sway * 0.4;
          ctx.save();
          ctx.translate(x, l.y);
          ctx.rotate(l.rot + Math.sin(t * 0.0013 + l.phase) * 0.6);
          ctx.globalAlpha = l.alpha;
          ctx.fillStyle = '#e0202a';
          ctx.scale(l.s, l.s);
          leafPath(ctx);
          ctx.fill();
          ctx.restore();
        }
      }

      function tick(t) {
        raf = 0;
        if (!running) return;
        for (const l of leaves) {
          l.y += l.vy;
          l.rot += l.vr;
          if (l.y > H + 30) Object.assign(l, spawn(false));
        }
        drawFrame(t);
        raf = requestAnimationFrame(tick);
      }

      function start() {
        if (running || reduceMotion) return;
        running = true;
        raf = requestAnimationFrame(tick);
      }
      function stop() {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      }

      resize();
      window.addEventListener('resize', resize, { passive: true });

      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          if (visible) start(); else stop();
        }, { threshold: 0.05 }).observe(section);
      } else if (!reduceMotion) {
        start();
      }
    }

    if (reduceMotion) return;

    /* --- restrained depth parallax across scene layers --- */
    const layers = Array.from(section.querySelectorAll('[data-depth]')).map((el) => ({
      el,
      depth: parseFloat(el.dataset.depth) || 0.4,
      x: 0, y: 0
    }));
    let px = 0, py = 0, raf = 0, active = false;

    section.addEventListener('pointermove', (e) => {
      const r = section.getBoundingClientRect();
      px = ((e.clientX - r.left) / r.width - 0.5) * 2;
      py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(tickParallax);
    }, { passive: true });
    section.addEventListener('pointerleave', () => { px = 0; py = 0; }, { passive: true });

    function tickParallax() {
      raf = 0;
      let moving = false;
      for (const l of layers) {
        const tx = -px * 22 * l.depth;
        const ty = -py * 12 * l.depth;
        l.x += (tx - l.x) * 0.07;
        l.y += (ty - l.y) * 0.07;
        if (Math.abs(tx - l.x) > 0.05 || Math.abs(ty - l.y) > 0.05) moving = true;
        l.el.style.transform = `translate3d(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px, 0)`;
      }
      active = moving;
      if (moving) raf = requestAnimationFrame(tickParallax);
    }

    /* --- card pointer tilt (transform lives on the link) --- */
    section.querySelectorAll('.ccard__link').forEach((card) => {
      const tilt = getComputedStyle(card).getPropertyValue('--tilt').trim() || '0deg';
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-ny * 7).toFixed(2)}deg) rotateY(${(nx * 9).toFixed(2)}deg) rotate(${tilt}) translateY(-6px)`;
      }, { passive: true });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------------------------------------------------------
     Contact staged entrance (GSAP + ScrollTrigger)
     Stages: atmosphere -> moon mask reveal -> torii layered
     reveal -> figure -> staggered title chars -> panels.
     Falls back to fully visible static content when GSAP is
     unavailable or reduced motion is preferred.
     --------------------------------------------------------- */

  function splitTitleChars() {
    const lets = document.querySelector('.contact__lets');
    const connect = document.querySelector('.contact__connect');
    if (!lets || !connect) return false;

    function build(el, firstCharClass) {
      const text = el.textContent;
      el.textContent = '';
      const frag = document.createDocumentFragment();
      Array.from(text).forEach((ch, i) => {
        const s = document.createElement('span');
        s.className = 'contact__char' + (firstCharClass && i === 0 ? ' contact__c' : '');
        s.textContent = ch === ' ' ? ' ' : ch;
        frag.appendChild(s);
      });
      el.appendChild(frag);
    }

    build(lets, false);
    build(connect, true);
    return document.querySelectorAll('.contact__char').length > 0;
  }

  function initContactStage() {
    const section = document.getElementById('contact');
    if (!section || reduceMotion || !window.gsap || !window.ScrollTrigger) return;

    const gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);

    const hasChars = splitTitleChars();

    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      scrollTrigger: {
        trigger: section,
        start: 'top 78%',
        toggleActions: 'play none none none',
        once: true
      },
      onComplete() {
        // hand transform ownership back to the pointer parallax
        gsap.set('.contact__moon, .contact__torii, .contact__figure, .contact__rocks, .contact__orbit', {
          clearProps: 'transform,opacity,clipPath'
        });
      }
    });

    // 1. background atmosphere
    tl.from('.contact__smoke, .contact__stars, .contact__fog', { opacity: 0, duration: 1.4, stagger: 0.15 }, 0);
    // 2. blood moon through a cinematic circular mask
    tl.from('.contact__moon', {
      clipPath: 'circle(0% at 50% 50%)',
      duration: 1.8,
      ease: 'power3.inOut'
    }, 0.3);
    tl.from('.contact__orbit', { opacity: 0, scale: 0.92, duration: 1.6 }, 0.6);
    // 3. torii layered reveal, shoreline settles with it
    tl.from('.contact__torii', {
      opacity: 0,
      y: 70,
      clipPath: 'inset(0 0 100% 0)',
      duration: 1.3
    }, 0.8);
    tl.from('.contact__rocks, .contact__water', { opacity: 0, y: 24, duration: 1 }, 1.0);
    // lone silhouette steps in beneath the gate
    tl.from('.contact__figure', { opacity: 0, y: 44, duration: 1 }, 1.5);
    // 4. headline, staggered per character
    if (hasChars) {
      tl.from('.contact__char', {
        y: 46,
        opacity: 0,
        rotateX: -35,
        transformOrigin: '50% 100%',
        duration: 0.7,
        stagger: 0.045
      }, 1.6);
      tl.from('.contact__underscore', { opacity: 0, duration: 0.4 }, 2.35);
    }
    tl.from('.contact__sub, .contact__jp-line', { y: 22, opacity: 0, duration: 0.8, stagger: 0.12 }, 2.3);
    // 5. contact panels rise with depth
    tl.from('.ccard', {
      y: 64,
      opacity: 0,
      rotateX: 10,
      transformPerspective: 900,
      duration: 0.9,
      stagger: 0.13
    }, 2.45);
    tl.from('.contact__top, .contact__foot', { opacity: 0, y: 10, duration: 0.8, stagger: 0.1 }, 2.55);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => window.ScrollTrigger.refresh());
    }
  }

  /* --- ADD-ON: tategaki progress + terminal easter egg --------- */
  function initExtras() {
    // vertical rail: write scroll progress into --p (rAF-throttled)
    const tg = document.querySelector('.tg');
    if (tg) {
      let queued = false;
      const paint = () => {
        const max = scrollMax !== null ? scrollMax : (scrollMax = document.documentElement.scrollHeight - window.innerHeight);
        tg.style.setProperty('--p', (max > 0 ? clamp(window.scrollY / max, 0, 1) : 0).toFixed(4));
        queued = false;
      };
      const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
      window.addEventListener('scroll', ask, { passive: true });
      window.addEventListener('resize', () => { scrollMax = null; });
      paint();
    }

    const panel = document.getElementById('term');
    const out = document.getElementById('termOut');
    const input = document.getElementById('termCmd');
    const btn = document.getElementById('termBtn');
    const closeBtn = document.getElementById('termClose');
    if (!panel || !out || !input || !btn) return;

    const history = [];
    let hIndex = 0, booted = false;

    // all output built with textContent, never innerHTML
    function write(item, cls) {
      const row = document.createElement('div');
      if (cls) row.className = cls;
      if (item && item.href) {
        const a = document.createElement('a');
        a.href = item.href;
        a.textContent = item.text;
        if (/^https?:/i.test(item.href)) { a.target = '_blank'; a.rel = 'noopener'; }
        row.appendChild(a);
      } else {
        row.textContent = item === '' ? '\u00a0' : (typeof item === 'string' ? item : item.text);
      }
      out.appendChild(row);
      out.scrollTop = out.scrollHeight;
    }

    // line-by-line stagger; instant under reduced motion
        // batch write - all lines rendered in next rAF frame to avoid setTimeout jank
    function print(lines, cls) {
  if (reduceMotion) {
    lines.forEach((line) => write(line, cls));
  } else {
    // queue all writes for next rAF to avoid jank from many setTimeouts
    const rows = lines.map((line) => {
      const row = document.createElement('div');
      if (cls) row.className = cls;
      if (line && line.href) {
        const a = document.createElement('a');
        a.href = line.href;
        a.textContent = line.text;
        if (/^https?:/i.test(line.href)) { a.target = '_blank'; a.rel = 'noopener'; }
        row.appendChild(a);
      } else {
        row.textContent = line === '' ? '\u00a0' : (typeof line === 'string' ? line : line.text);
      }
      return row;
    });
    requestAnimationFrame(() => {
      rows.forEach((row) => { out.appendChild(row); });
      out.scrollTop = out.scrollHeight;
    });
  }
}function run(raw) {
      const cmd = raw.trim().toLowerCase();
      write('$ ' + raw, 't-cmd');
      if (!cmd) return;
      history.push(raw); hIndex = history.length;
      if (cmd === 'help') print(TERM_HELP, 't-dim');
      else if (cmd === 'clear') out.textContent = '';
      else if (cmd === 'exit' || cmd === 'quit') close();
      else if (cmd.indexOf('sudo') === 0) print(['Nice try. Permission denied — this portfolio is hardened.'], 't-err');
      else if (Object.prototype.hasOwnProperty.call(TERM, cmd)) print(TERM[cmd], 't-ok');
      else print(['command not found: ' + cmd.slice(0, 40), 'Type help to see available commands.'], 't-err');
    }

    function open() {
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      if (!booted) { booted = true; print(TERM_WELCOME, 't-ghost'); }
      input.focus();
    }
    function close() {
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      btn.focus();
    }

    btn.addEventListener('click', () => (panel.hidden ? open() : close()));
    closeBtn.addEventListener('click', close);

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { run(input.value); input.value = ''; }
      else if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex] || ''; }
      else if (e.key === 'ArrowDown' && history.length) { e.preventDefault(); hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ''; }
    });

    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (e.key === 'Escape' && !panel.hidden) { close(); return; }
      if ((e.key === '\u0060' || e.key === '~') && !typing) { e.preventDefault(); panel.hidden ? open() : close(); }
    });
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */

  function boot() {
    initParallax();
    initScrollUI();
    initReveals();
    initTabs();
    initCopy();
    initContact();
    initContactStage();
    initExtras();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
