/* =========================================================
   Junayet Kawsar — site behaviour
   - 3D thorned halo (canvas, real perspective, independent rotation)
   - restrained camera parallax, scroll progress, reveals, tabs
   ========================================================= */

(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------------------------------------------------------
     3D thorned halo
     Ring lives in a 3D plane: spins on its own axis, tilts with
     a slow wobble, projects through a perspective camera.
     --------------------------------------------------------- */

  function makeSprite(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function glintSprite() {
    const S = 96;
    const c = makeSprite(S, S);
    const x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.12, 'rgba(255,255,255,0.42)');
    g.addColorStop(0.42, 'rgba(205,212,230,0.10)');
    g.addColorStop(1, 'rgba(190,198,220,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = 'rgba(255,255,255,0.8)';
    x.lineWidth = 1.4;
    x.beginPath();
    x.moveTo(S / 2, 6); x.lineTo(S / 2, S - 6);
    x.moveTo(6, S / 2); x.lineTo(S - 6, S / 2);
    x.stroke();
    return c;
  }

  function initHalo(canvas, figure) {
    if (!canvas || !figure) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // seeded pseudo-random so the crown is identical on every load
    let seed = 20261212;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const TAU = Math.PI * 2;

    const CX = 0.490;
    const CY = 0.335;
    const R = 0.228;        // ring centreline, in canvas widths
    const TUBE = 0.064;     // half thickness of the metal band
    const CAM = 1.55;       // camera distance, ring widths

    const SEG = 108;
    const SPIKES = 168;
    const PEARLS = 34;

    const glint = glintSprite();

    // ---- crown geometry, generated once -------------------------------
    // long radial spikes radiating out of the band
    const thorns = [];
    for (let i = 0; i < SPIKES; i++) {
      const r = rnd();
      const long = r > 0.885;
      thorns.push({
        a: (i / SPIKES) * TAU + (rnd() - 0.5) * 0.06,
        len: long ? 0.075 + rnd() * 0.072 : 0.012 + Math.pow(rnd(), 1.7) * 0.045,
        wid: 0.0010 + rnd() * 0.0016 + (long ? 0.0007 : 0),
        z: (rnd() - 0.5) * 0.016,
        bend: (rnd() - 0.5) * 0.06,
        tone: rnd(),
        inward: false,
        long
      });
    }
    // short barbs turned into the opening
    for (let i = 0; i < 30; i++) {
      thorns.push({
        a: (i / 30) * TAU + 0.1 + (rnd() - 0.5) * 0.1,
        len: -(0.007 + rnd() * 0.020),
        wid: 0.0009 + rnd() * 0.0011,
        z: (rnd() - 0.5) * 0.028,
        bend: (rnd() - 0.5) * 0.18,
        tone: rnd(),
        inward: true,
        long: false
      });
    }

    // curled filigree that fills the band like tangled barbed wire
    const curls = [];
    for (let i = 0; i < 620; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      curls.push({
        a: rnd() * TAU,
        rr: R + side * (TUBE * 0.18 + rnd() * TUBE * 0.78),
        span: (0.08 + rnd() * 0.28) * (rnd() < 0.5 ? -1 : 1),
        bulge: (rnd() - 0.5) * TUBE * 0.5,
        z: (rnd() - 0.5) * TUBE * 1.15,
        tone: rnd(),
        wid: 0.0010 + rnd() * 0.0022
      });
    }

    // small metal beads caught in the filigree
    const beads = [];
    for (let i = 0; i < 40; i++) {
      beads.push({
        a: rnd() * TAU,
        rr: R + (rnd() - 0.5) * TUBE * 1.5,
        s: 0.0010 + rnd() * 0.0018,
        z: (rnd() - 0.5) * TUBE,
        tone: rnd()
      });
    }

    // welded loops, read as ornate metalwork
    const loops = [];
    for (let i = 0; i < 92; i++) {
      loops.push({
        a: rnd() * TAU,
        rr: R + (rnd() - 0.5) * TUBE * 1.35,
        s: 0.004 + rnd() * 0.011,
        z: (rnd() - 0.5) * TUBE * 1.1,
        tone: rnd(),
        wid: 0.0009 + rnd() * 0.0016
      });
    }

    // pearl row on the inner lower rim
    const pearls = [];
    for (let i = 0; i < PEARLS; i++) {
      const u = i / (PEARLS - 1);
      pearls.push({
        a: Math.PI * (0.16 + 0.68 * u),
        rr: R - TUBE * 0.72,
        s: 0.0024 + Math.sin(u * Math.PI) * 0.0016 + rnd() * 0.0008,
        tone: rnd()
      });
    }

    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0;
    let raf = 0, running = false, lastFrame = 0, t = 0, visible = true;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = CX * W;
      cy = CY * H;
      if (!running) draw(t);
    }

    // light direction in screen space (upper-left, slightly in front)
    const LX = -0.46, LY = -0.80, LZ = 0.40;

    // rotate ring space -> screen space, then project
    function makeMatrix(time) {
      const spin = time * 0.13;
      const pitch = 0.34 + Math.sin(time * 0.11) * 0.10;
      const yaw = Math.sin(time * 0.09 + 1.35) * 0.17;
      return {
        cs: Math.cos(spin), ss: Math.sin(spin),
        ca: Math.cos(pitch), sa: Math.sin(pitch),
        cb: Math.cos(yaw), sb: Math.sin(yaw)
      };
    }

    function project(x, y, z, m) {
      const x1 = x * m.cs - y * m.ss;
      const y1 = x * m.ss + y * m.cs;
      const y2 = y1 * m.ca - z * m.sa;
      const z2 = y1 * m.sa + z * m.ca;
      const x3 = x1 * m.cb + z2 * m.sb;
      const z3 = -x1 * m.sb + z2 * m.cb;
      const s = CAM / (CAM - z3);
      return [cx + x3 * W * s, cy + y2 * W * s, z3, s];
    }

    function normalAt(a, m) {
      const x1 = Math.cos(a) * m.cs - Math.sin(a) * m.ss;
      const y1 = Math.cos(a) * m.ss + Math.sin(a) * m.cs;
      const y2 = y1 * m.ca;
      const z2 = y1 * m.sa;
      const x3 = x1 * m.cb + z2 * m.sb;
      const z3 = -x1 * m.sb + z2 * m.cb;
      return Math.max(0, x3 * LX + y2 * LY + z3 * LZ);
    }

    function fillAt(a, m) {
      const x1 = Math.cos(a) * m.cs - Math.sin(a) * m.ss;
      const y1 = Math.cos(a) * m.ss + Math.sin(a) * m.cs;
      const y2 = y1 * m.ca;
      const z2 = y1 * m.sa;
      const x3 = x1 * m.cb + z2 * m.sb;
      const z3 = -x1 * m.sb + z2 * m.cb;
      return Math.max(0, x3 * 0.52 + y2 * 0.74 + z3 * 0.28);
    }

    // one tapered spike: silhouette + bright inner core
    function spike(a, rr, len, wid, z, bend, tone, bright, m) {
      const bx = Math.cos(a) * rr;
      const by = Math.sin(a) * rr;
      const tipA = a + bend;
      const tr = rr + len;
      const p0 = project(bx, by, z, m);
      const p1 = project(Math.cos(tipA) * tr, Math.sin(tipA) * tr, z + len * 0.10, m);

      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const dl = Math.hypot(dx, dy) || 0.001;
      const uw = -dy / dl, uy = dx / dl;
      const hw = Math.max(0.5, wid * W * (p0[3] + p1[3]) * 0.5);

      const lit = normalAt(a, m);
      const fill = fillAt(a, m);
      const depth = p0[2];
      const near = depth > 0;

      const base = Math.round(10 + 115 * lit + 10 * fill);
      const alpha = (near ? 0.9 : 0.4) * (0.42 + 0.58 * tone);

      // silhouette
      ctx.beginPath();
      ctx.moveTo(p0[0] + uw * hw, p0[1] + uy * hw);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p0[0] - uw * hw, p0[1] - uy * hw);
      ctx.closePath();
      ctx.fillStyle = `rgba(${base},${base + 3},${base + 9},${alpha})`;
      ctx.fill();

      if (bright) {
        // bright core, two thirds up the needle
        const k = 0.28;
        const ax = p0[0] + (p1[0] - p0[0]) * k;
        const ay = p0[1] + (p1[1] - p0[1]) * k;
        const hw2 = hw * 0.44;
        const v = Math.round(104 + 136 * lit);
        ctx.beginPath();
        ctx.moveTo(ax + uw * hw2, ay + uy * hw2);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(ax - uw * hw2, ay - uy * hw2);
        ctx.closePath();
        ctx.fillStyle = `rgba(${v},${v + 1},${Math.min(255, v + 5)},${near ? 0.8 : 0.3})`;
        ctx.fill();
      }
    }

    function draw(time) {
      if (!W) return;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const m = makeMatrix(time);

      // ---- far spikes ---------------------------------------------------
      for (let i = 0; i < thorns.length; i++) {
        const th = thorns[i];
        const rr = th.inward ? R - TUBE * 0.92 : R - TUBE * 0.20;
        const p = project(Math.cos(th.a) * rr, Math.sin(th.a) * rr, th.z, m);
        if (p[2] >= 0) continue;
        spike(th.a, rr, th.len, th.wid, th.z, th.bend, th.tone, th.long && th.tone > 0.3, m);
      }

      // ---- band, far half first ----------------------------------------
      const step = TAU / SEG;
      const segs = [];
      for (let i = 0; i < SEG; i++) {
        const mid = i * step;
        const n = normalAt(mid, m);
        segs.push([mid, n, Math.sin(mid) * m.sa, i]);
      }
      segs.sort((a, b) => a[2] - b[2]);

      for (let k = 0; k < segs.length; k++) {
        const mid = segs[k][0];
        const lit = segs[k][1];
        const depth = segs[k][2];
        const a0 = mid - step * 0.53;
        const a1 = mid + step * 0.53;

        const rad = (a, kind) => {
          const w = 1 + 0.016 * Math.sin(a * 3 + 1.2) + 0.009 * Math.sin(a * 7 + 0.4);
          if (kind === 0) return (R - TUBE * (0.945 + 0.035 * Math.sin(a * 5 + 2))) * w;
          if (kind === 3) return (R + TUBE * (0.945 + 0.030 * Math.sin(a * 4 + 1))) * w;
          if (kind === 1) return (R - TUBE * 0.26) * w;
          return (R + TUBE * 0.28) * w;
        };

        const fill = fillAt(mid, m);
        const base = 6 + 22 * lit + 5 * fill + 5 * clamp(depth * 2.4, -1, 1)
          + 2.5 * Math.sin(mid * 11 + 0.7);
        const bandCol = (v) => {
          const c = Math.max(4, Math.min(255, Math.round(v)));
          return `rgb(${Math.max(4, c - 3)},${c},${Math.min(255, c + 6)})`;
        };

        // three radial strips give the band a raised metal ridge
        const strips = [
          [0, 1, 0.55],
          [1, 2, 1.00],
          [2, 3, 0.62]
        ];
        for (let s = 0; s < 3; s++) {
          const r0a = rad(a0, strips[s][0]), r0b = rad(a0, strips[s][1]);
          const r1a = rad(a1, strips[s][0]), r1b = rad(a1, strips[s][1]);
          const q0 = project(Math.cos(a0) * r0a, Math.sin(a0) * r0a, 0, m);
          const q1 = project(Math.cos(a1) * r1a, Math.sin(a1) * r1a, 0, m);
          const q2 = project(Math.cos(a1) * r1b, Math.sin(a1) * r1b, 0, m);
          const q3 = project(Math.cos(a0) * r0b, Math.sin(a0) * r0b, 0, m);

          let v = base * strips[s][2];
          if (s === 1) v += 9 * lit + 3 * fill;
          ctx.beginPath();
          ctx.moveTo(q0[0], q0[1]);
          ctx.lineTo(q1[0], q1[1]);
          ctx.lineTo(q2[0], q2[1]);
          ctx.lineTo(q3[0], q3[1]);
          ctx.closePath();
          ctx.fillStyle = bandCol(v);
          ctx.fill();
        }

        const pIn = project(Math.cos(a0) * rad(a0, 0), Math.sin(a0) * rad(a0, 0), 0, m);
        const pInNext = project(Math.cos(a1) * rad(a1, 0), Math.sin(a1) * rad(a1, 0), 0, m);
        const pOut = project(Math.cos(a0) * rad(a0, 3), Math.sin(a0) * rad(a0, 3), 0, m);
        const pOutNext = project(Math.cos(a1) * rad(a1, 3), Math.sin(a1) * rad(a1, 3), 0, m);

        // specular ridge sweeping across the metal
        if (lit > 0.55) {
          const ra = project(Math.cos(a0) * rad(a0, 2), Math.sin(a0) * rad(a0, 2), 0, m);
          const rb = project(Math.cos(a1) * rad(a1, 2), Math.sin(a1) * rad(a1, 2), 0, m);
          ctx.beginPath();
          ctx.moveTo(ra[0], ra[1]);
          ctx.lineTo(rb[0], rb[1]);
          ctx.strokeStyle = `rgba(238,242,248,${(lit - 0.55) * 1.25})`;
          ctx.lineWidth = Math.max(0.6, W * 0.0012);
          ctx.stroke();
        }

        // polished outer rim
        const sheen = lit > 0.58 ? (lit - 0.58) * 1.2 : 0;
        if (sheen > 0.012) {
          ctx.beginPath();
          ctx.moveTo(pOut[0], pOut[1]);
          ctx.lineTo(pOutNext[0], pOutNext[1]);
          ctx.strokeStyle = `rgba(228,233,242,${Math.min(0.5, sheen)})`;
          ctx.lineWidth = Math.max(0.5, W * 0.0013);
          ctx.stroke();
        }
        // inner rim stays legible even in shadow
        ctx.beginPath();
        ctx.moveTo(pIn[0], pIn[1]);
        ctx.lineTo(pInNext[0], pInNext[1]);
        ctx.strokeStyle = `rgba(${Math.round(30 + 88 * lit)},${Math.round(32 + 90 * lit)},${Math.round(38 + 94 * lit)},0.55)`;
        ctx.lineWidth = Math.max(0.5, W * 0.0011);
        ctx.stroke();
      }

      // ---- filigree and beads on the band ------------------------------
      for (let i = 0; i < curls.length; i++) {
        const g = curls[i];
        const lit = normalAt(g.a, m);
        const fill = fillAt(g.a, m);
        const pA = project(Math.cos(g.a) * g.rr, Math.sin(g.a) * g.rr, g.z, m);
        const pA2 = project(Math.cos(g.a + g.span) * g.rr, Math.sin(g.a + g.span) * g.rr, g.z, m);
        const mid = project(Math.cos(g.a + g.span * 0.5) * (g.rr + g.bulge),
          Math.sin(g.a + g.span * 0.5) * (g.rr + g.bulge), g.z, m);
        const near = pA[2] > 0;
        const dark = g.tone < 0.17;
        const v = dark
          ? 3 + 16 * lit
          : 5 + 280 * Math.pow(lit, 1.9) * (0.15 + 0.85 * g.tone) + 8 * fill;
        const c = Math.round(Math.max(3, Math.min(246, v)));
        ctx.beginPath();
        ctx.moveTo(pA[0], pA[1]);
        ctx.quadraticCurveTo(mid[0], mid[1], pA2[0], pA2[1]);
        ctx.strokeStyle = `rgba(${Math.max(4, c - 3)},${c},${Math.min(255, c + 7)},${near ? 0.9 : 0.34})`;
        ctx.lineWidth = Math.max(0.55, g.wid * W * pA[3]);
        ctx.stroke();
      }

      for (let i = 0; i < beads.length; i++) {
        const b = beads[i];
        const p = project(Math.cos(b.a) * b.rr, Math.sin(b.a) * b.rr, b.z, m);
        const lit = normalAt(b.a, m);
        const r = Math.max(0.4, b.s * W * p[3]);
        const v = Math.round(12 + 130 * Math.pow(lit, 1.3) * (0.30 + 0.70 * b.tone));
        ctx.beginPath();
        ctx.arc(p[0], p[1], r, 0, TAU);
        ctx.fillStyle = `rgba(${v},${v + 2},${v + 7},${p[2] > 0 ? 0.8 : 0.4})`;
        ctx.fill();
      }

      for (let i = 0; i < loops.length; i++) {
        const g = loops[i];
        const lit = normalAt(g.a, m);
        const ca = Math.cos(g.a), sa = Math.sin(g.a);
        const v = 3 + 268 * Math.pow(lit, 1.9) * (0.15 + 0.85 * g.tone);
        const c = Math.round(Math.max(3, Math.min(244, v)));
        ctx.beginPath();
        for (let j = 0; j < 10; j++) {
          const phi = (j / 9) * TAU;
          const ox = Math.cos(phi) * g.s, oy = Math.sin(phi) * g.s;
          const p = project(
            ca * g.rr + ca * ox - sa * oy,
            sa * g.rr + sa * ox + ca * oy,
            g.z, m
          );
          if (j === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        }
        ctx.strokeStyle = `rgba(${Math.max(3, c - 2)},${c},${Math.min(255, c + 6)},0.85)`;
        ctx.lineWidth = Math.max(0.5, g.wid * W);
        ctx.stroke();
      }

      // ---- pearl row on the inner lower rim ----------------------------
      for (let i = 0; i < pearls.length; i++) {
        const b = pearls[i];
        const p = project(Math.cos(b.a) * b.rr, Math.sin(b.a) * b.rr, 0, m);
        const lit = normalAt(b.a, m);
        const r = Math.max(0.5, b.s * W * p[3] * 0.8);
        ctx.beginPath();
        ctx.arc(p[0], p[1], r, 0, TAU);
        ctx.fillStyle = `rgba(${Math.round(58 + 118 * lit)},${Math.round(60 + 120 * lit)},${Math.round(68 + 124 * lit)},0.72)`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p[0] - r * 0.32, p[1] - r * 0.35, r * 0.36, 0, TAU);
        ctx.fillStyle = `rgba(255,255,255,${0.16 + 0.34 * lit})`;
        ctx.fill();
      }

      // ---- near spikes --------------------------------------------------
      for (let i = 0; i < thorns.length; i++) {
        const th = thorns[i];
        const rr = th.inward ? R - TUBE * 0.92 : R - TUBE * 0.20;
        const p = project(Math.cos(th.a) * rr, Math.sin(th.a) * rr, th.z, m);
        if (p[2] < 0) continue;
        spike(th.a, rr, th.len, th.wid, th.z, th.bend, th.tone, th.long && th.tone > 0.25, m);
      }

      // ---- glints --------------------------------------------------------
      ctx.globalCompositeOperation = 'lighter';
      const spark = [[-2.55, 0.55], [-2.80, 0.75]];
      for (let i = 0; i < spark.length; i++) {
        const a = spark[i][0] + Math.sin(time * 0.22 + i) * 0.05;
        const p = project(Math.cos(a) * (R + TUBE * 1.0), Math.sin(a) * (R + TUBE * 1.0), 0, m);
        const tw = 0.5 + 0.5 * Math.sin(time * (0.8 + i * 0.17) + i * 2.1);
        const size = W * (0.005 + 0.005 * tw) * p[3] * spark[i][1];
        ctx.globalAlpha = 0.05 + 0.08 * tw;
        ctx.drawImage(glint, p[0] - size, p[1] - size, size * 2, size * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function loop(now) {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      if (!lastFrame) lastFrame = now;
      const dt = Math.min(80, now - lastFrame);
      lastFrame = now;
      if (dt < 31) return; // ~30fps is plenty for this motion
      t += dt / 1000;
      draw(t);
    }

    function start() {
      if (running || reduceMotion) return;
      running = true;
      lastFrame = 0;
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    resize();
    draw(0.9);

    if (reduceMotion) {
      window.addEventListener('resize', resize);
      return;
    }

    const ro = new ResizeObserver(resize);
    ro.observe(figure);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible && !document.hidden) start();
        else stop();
      }, { threshold: 0 }).observe(canvas);
    } else {
      start();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else if (visible) start();
    });

    window.addEventListener('resize', resize, { passive: true });
  }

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

    function update() {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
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

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */

  function boot() {
    initHalo(document.getElementById('halo'), document.querySelector('.hero__figure'));
    initParallax();
    initScrollUI();
    initReveals();
    initTabs();
    initCopy();
    initContact();
    initContactStage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
