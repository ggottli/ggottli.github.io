/* Board drawing on one canvas. All layout is in units of one checker width. */
function createBoard(canvas) {
  const ctx = canvas.getContext('2d');
  const B = {
    view: 0,
    dir: 1,
    mode: 'rails',
    theme: THEMES.riviera,
    pos: null,
    dice: [],
    cube: null,
    sel: null,
    dests: [],
    movable: [],
    arrows: [],
    last: [],
    ghost: null,
    numbers: true,
    speed: 1,
    w: 0,
    h: 0,
    u: 30,
    W: 0,
    H: 0,
    drag: null,
    onCell: null,
    marks: null,
  };
  let dpr = 1,
    still = null,
    sprites = null,
    anims = [],
    dirty = true,
    raf = 0,
    G = {};
  const rnd = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => {
    const x = hex(a),
      y = hex(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`;
  };
  const mk = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    return c;
  };

  // --- value noise for textures
  const N = 64,
    grid = (() => {
      const r = rnd(4242),
        g = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) g[i] = r();
      return g;
    })();
  function noise(x, y) {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      fx = x - xi,
      fy = y - yi,
      a = xi & 63,
      b = yi & 63,
      c = (a + 1) & 63,
      d = (b + 1) & 63;
    const u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy);
    return (
      (grid[b * N + a] * (1 - u) + grid[b * N + c] * u) * (1 - v) +
      (grid[d * N + a] * (1 - u) + grid[d * N + c] * u) * v
    );
  }
  const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;
  function texture(kind) {
    // tileable-enough grey overlay, 256px
    const s = 256,
      c = mk(s, s),
      g = c.getContext('2d'),
      im = g.createImageData(s, s),
      r = rnd(99);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        let v;
        if (kind === 'wood') {
          const n = fbm(x * 0.012, y * 0.16);
          v = 0.5 + 0.5 * Math.sin((n * 9 + x * 0.004) * 6.28) * 0.55 + (r() - 0.5) * 0.2;
        } else if (kind === 'leather') {
          const n = noise(x * 0.25, y * 0.25),
            m = noise(x * 0.5 + 9, y * 0.5);
          v = 0.35 + Math.abs(n - 0.5) * 1.1 + m * 0.25 + (r() - 0.5) * 0.1;
        } else if (kind === 'cork') {
          const n = noise(x * 0.18, y * 0.18);
          v = n > 0.72 ? 0.1 : 0.45 + (r() - 0.5) * 0.35;
        } else v = 0.5 + (r() - 0.5) * 0.55;
        const k = (y * s + x) * 4,
          q = Math.max(0, Math.min(255, v * 255));
        im.data[k] = im.data[k + 1] = im.data[k + 2] = q;
        im.data[k + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    return c;
  }
  const texes = {};
  const tex = (k) => texes[k] || (texes[k] = texture(k));

  // --- layout
  B.resize = function (w, h) {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    const rails = B.mode === 'rails',
      vert = B.mode === 'vertical';
    const bw = 1.02,
      m = rails ? 0.14 : 0.3,
      tray = rails ? 0 : 1.3;
    G = { bw, m, tray, rail: rails ? 0.84 : 0.52 };
    G.W = m * 2 + 12 + bw + tray + (tray ? 0.16 : 0);
    const aw = vert ? h : w,
      ah = vert ? w : h;
    let u = aw / G.W;
    const minH = vert ? 10.3 : 11.6;
    if (ah / u < minH) u = ah / minH;
    const maxH = vert ? 11.4 : rails ? 18.6 : 12.9;
    G.H = Math.min(maxH, ah / u);
    B.u = u;
    const pw = (vert ? G.H : G.W) * u,
      ph = (vert ? G.W : G.H) * u;
    B.w = pw;
    B.h = ph;
    const width = Math.round(pw * dpr),
      height = Math.round(ph * dpr);
    const resized = canvas.width !== width || canvas.height !== height;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.width = pw + 'px';
    canvas.style.height = ph + 'px';
    G.y0 = G.rail;
    G.y1 = G.H - G.rail;
    G.half = (G.y1 - G.y0) / 2;
    G.mid = G.H / 2;
    G.len = G.half * 0.84;
    still = null;
    sprites = null;
    // Changing the backing size erases the canvas. Repaint in this frame.
    if (resized && B.pos && canvas.id === 'board') draw(performance.now());
    else B.dirty();
  };
  B.setTheme = (t) => {
    B.theme = t;
    still = null;
    sprites = null;
    B.dirty();
  };
  B.refresh = () => {
    still = null;
    B.dirty();
  };
  const vert = () => B.mode === 'vertical';
  const T = (x, y) => (vert() ? [y * B.u, x * B.u] : [x * B.u, y * B.u]);
  const mirror = (x) => (B.dir > 0 ? x : G.W - x);
  function colX(n) {
    const s = n <= 12 ? 12 - n : n - 13;
    return mirror(G.m + s + (s >= 6 ? G.bw : 0) + 0.5);
  }
  const barX = () => mirror(G.m + 6 + G.bw / 2);
  const toView = (pl, p) => (pl === B.view ? p : 25 - p); // player's own point -> number seen from the bottom seat
  // centre of checker number i (0-based) of cnt on a spot
  function spot(pl, p, i, cnt) {
    const mine = pl === B.view;
    if (p === 25) {
      const k = 1.12 + i * Math.min(1, 3 / Math.max(1, cnt));
      return [barX(), mine ? G.mid - k : G.mid + k];
    }
    if (p === 0) {
      if (G.tray)
        return [
          mirror(G.W - G.m - G.tray / 2 + 0.02),
          mine ? G.y1 - 0.16 - i * 0.295 : G.y0 + 0.16 + i * 0.295,
        ];
      const x = G.W - G.m - 0.2 - i * 0.315;
      return [mirror(x), mine ? G.H - 0.22 : 0.22];
    }
    const n = toView(pl, p),
      low = n <= 12,
      room = G.half - 0.62;
    const gap = Math.min(0.985, (room - 1) / Math.max(1, cnt - 1));
    const y = low ? G.y1 - 0.52 - i * gap : G.y0 + 0.52 + i * gap;
    return [colX(n), y];
  }

  // Reserve a slot for the destination ring on crowded points. Drawing and
  // hit testing must agree even when a stack compresses or the board rotates.
  const stackSize = (pl, p) =>
    B.pos[pl][p] + Number(p > 0 && pl === B.selPl && B.dests.some((d) => d.to === p));
  B.landing = (pl, p) => {
    const n = B.pos[pl][p];
    return T(...(p === 0 ? spot(pl, 0, G.tray ? 6 : 7, 15) : spot(pl, p, n, n + 1)));
  };

  // --- static layer
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function star(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        q = i % 2 ? r * 0.55 : r;
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.closePath();
  }
  function overlay(g, kind, alpha, scale, x, y, w, h, op) {
    g.save();
    g.globalAlpha = alpha;
    g.globalCompositeOperation = op || 'overlay';
    const p = g.createPattern(tex(kind), 'repeat');
    p.setTransform && p.setTransform(new DOMMatrix().scale(scale));
    g.fillStyle = p;
    g.fillRect(x, y, w, h);
    g.restore();
  }
  function drawStill() {
    const t = B.theme,
      c = mk(canvas.width, canvas.height),
      g = c.getContext('2d'),
      k = B.u * dpr;
    if (vert()) g.setTransform(0, k, k, 0, 0, 0);
    else g.setTransform(k, 0, 0, k, 0, 0);
    const W = G.W,
      H = G.H,
      px = 1 / k,
      ts = (1 / (B.u * dpr)) * dpr * 0.5;
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, t.frameHi);
    lg.addColorStop(0.08, t.frame);
    lg.addColorStop(0.92, t.frame);
    lg.addColorStop(1, mixc(t.frame, '#000000', 0.3));
    g.fillStyle = lg;
    rr(g, 0, 0, W, H, 0.34);
    g.fill();
    g.save();
    g.clip();
    overlay(
      g,
      ['inlay', 'timber'].includes(t.style) ? 'wood' : t.style === 'leather' ? 'leather' : 'grain',
      t.style === 'inlay' ? 0.55 : 0.35,
      ts,
      0,
      0,
      W,
      H,
      'soft-light',
    );
    g.restore();
    if (t.style === 'leather' && !vertRails()) {
      g.save();
      g.setLineDash([0.16, 0.1]);
      g.lineWidth = 0.025;
      g.strokeStyle = t.num;
      g.globalAlpha = 0.35;
      rr(g, 0.1, 0.1, W - 0.2, H - 0.2, 0.26);
      g.stroke();
      g.restore();
    }
    const xs = [G.m, G.m + 6 + G.bw];
    for (const x0r of xs) {
      const x0 = B.dir > 0 ? x0r : W - x0r - 6;
      g.save();
      g.fillStyle = t.feltEdge;
      g.fillRect(x0 - 0.05, G.y0 - 0.05, 6.1, G.y1 - G.y0 + 0.1);
      const rg = g.createRadialGradient(x0 + 3, H / 2, 0.5, x0 + 3, H / 2, H * 0.62);
      rg.addColorStop(0, t.felt);
      rg.addColorStop(1, mixc(t.felt, t.feltEdge, 0.55));
      g.fillStyle = rg;
      g.fillRect(x0, G.y0, 6, G.y1 - G.y0);
      overlay(
        g,
        ['inlay', 'timber'].includes(t.style) ? 'wood' : t.style === 'cork' ? 'cork' : 'grain',
        t.style === 'inlay' ? 0.5 : 0.3,
        ts,
        x0,
        G.y0,
        6,
        G.y1 - G.y0,
        'soft-light',
      );
      for (let i = 0; i < 6; i++)
        for (const top of [0, 1]) {
          const xx = x0 + i,
            yb = top ? G.y0 : G.y1,
            s = top ? 1 : -1,
            L = G.len,
            odd = (i + top) % 2;
          const col = odd ? t.a : t.b;
          g.beginPath();
          g.moveTo(xx + 0.05, yb);
          g.quadraticCurveTo(xx + 0.33, yb + s * L * 0.55, xx + 0.5, yb + s * L);
          g.quadraticCurveTo(xx + 0.67, yb + s * L * 0.55, xx + 0.95, yb);
          g.closePath();
          const pg = g.createLinearGradient(0, yb, 0, yb + s * L);
          pg.addColorStop(0, mixc(col, t.feltEdge, 0.12));
          pg.addColorStop(0.5, col);
          pg.addColorStop(1, mixc(col, '#ffffff', 0.1));
          g.fillStyle = pg;
          g.fill();
          g.lineWidth = Math.max(px, 0.022);
          g.strokeStyle = t.line;
          g.stroke();
          if (t.style === 'inlay') {
            g.save();
            g.clip();
            g.fillStyle = odd ? 'rgba(90,40,16,.5)' : 'rgba(246,224,180,.55)';
            for (let q = 0; q < 3; q++) {
              star(g, xx + 0.5, yb + s * (L * (0.16 + q * 0.2)), 0.2 - q * 0.04);
              g.fill();
            }
            g.restore();
            g.lineWidth = 0.035;
            g.stroke();
          }
        }
      // soft inner shadow
      for (const [a, b, c2, d] of [
        [0, G.y0, 0, G.y0 + 0.5],
        [0, G.y1, 0, G.y1 - 0.3],
      ]) {
        const q = g.createLinearGradient(a, b, c2, d);
        q.addColorStop(0, 'rgba(0,0,0,.34)');
        q.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = q;
        g.fillRect(x0, Math.min(b, d), 6, Math.abs(b - d));
      }
      for (const [a, b] of [
        [x0, x0 + 0.3],
        [x0 + 6, x0 + 5.75],
      ]) {
        const q = g.createLinearGradient(a, 0, b, 0);
        q.addColorStop(0, 'rgba(0,0,0,.28)');
        q.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = q;
        g.fillRect(Math.min(a, b), G.y0, 0.3, G.y1 - G.y0);
      }
      g.lineWidth = Math.max(px, 0.03);
      g.strokeStyle = t.frameHi;
      g.strokeRect(x0 - 0.03, G.y0 - 0.03, 6.06, G.y1 - G.y0 + 0.06);
      g.restore();
    }
    // bar and hinges
    const bx = B.dir > 0 ? G.m + 6 : W - G.m - 6 - G.bw;
    const bg = g.createLinearGradient(bx, 0, bx + G.bw, 0);
    const dk = mixc(t.bar, '#000000', 0.35);
    bg.addColorStop(0, dk);
    bg.addColorStop(0.2, t.bar);
    bg.addColorStop(0.48, t.frameHi);
    bg.addColorStop(0.52, dk);
    bg.addColorStop(0.6, t.bar);
    bg.addColorStop(1, dk);
    g.fillStyle = bg;
    g.fillRect(bx + 0.04, 0.02, G.bw - 0.08, H - 0.04);
    if (t.style === 'inlay') {
      g.fillStyle = 'rgba(246,224,180,.5)';
      for (let y = G.y0 + 0.5; y < G.y1; y += 0.8) {
        star(g, bx + G.bw / 2, y, 0.22);
        g.fill();
      }
      for (let x = 0.6; x < W; x += 0.8)
        for (const y of [G.rail / 2, H - G.rail / 2])
          if (!B.numbers && G.tray) {
            star(g, x, y, 0.13);
            g.fill();
          }
    }
    for (const y of [H * 0.2, H * 0.8]) {
      const hg = g.createLinearGradient(bx, 0, bx + G.bw, 0);
      hg.addColorStop(0, '#8d6a2f');
      hg.addColorStop(0.4, '#f5dc9a');
      hg.addColorStop(1, '#7a5520');
      g.fillStyle = hg;
      rr(g, bx + 0.3, y - 0.32, G.bw - 0.6, 0.64, 0.06);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,.35)';
      for (const s of [-0.2, 0.2]) {
        g.beginPath();
        g.arc(bx + G.bw / 2, y + s, 0.05, 0, 7);
        g.fill();
      }
    }
    if (G.tray) {
      const tx = B.dir > 0 ? W - G.m - G.tray + 0.1 : G.m - 0.1;
      for (const y of [G.y0, G.mid + 0.5]) {
        g.fillStyle = t.frame;
        rr(g, tx, y, G.tray - 0.16, G.half - 0.5, 0.12);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fill();
        g.lineWidth = 0.025;
        g.strokeStyle = t.frameHi;
        g.stroke();
      }
    } else
      for (const y of [0.04, H - 0.4]) {
        const x = B.dir > 0 ? W - 5.05 : 0.15;
        g.fillStyle = 'rgba(0,0,0,.3)';
        rr(g, x, y, 4.9, 0.36, 0.1);
        g.fill();
      }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (B.numbers) {
      g.fillStyle = t.num;
      g.globalAlpha = 0.85;
      g.font = `600 ${Math.max(8.5, B.u * 0.32)}px "Hanken Grotesk Variable",system-ui,sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let n = 1; n < 25; n++) {
        const y = n <= 12 ? G.y1 + (G.tray ? G.rail / 2 : 0.21) : G.y0 - (G.tray ? G.rail / 2 : 0.21),
          [a, b] = T(colX(n), y);
        g.fillText(n, a, b);
      }
    }
    return c;
  }
  const vertRails = () => false;
  function mixc(a, b, t) {
    return mix(a, b, t);
  }

  // --- pieces: Catalin-like discs, a few variants each
  function piece(col, seed, d) {
    const s = Math.ceil(d),
      c = mk(s, s),
      g = c.getContext('2d'),
      im = g.createImageData(s, s),
      A = hex(col.base),
      V = hex(col.vein),
      D = hex(col.deep),
      R = s / 2 - 0.5,
      sx = seed * 7.3,
      sy = seed * 3.1;
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const dx = (x + 0.5 - s / 2) / R,
          dy = (y + 0.5 - s / 2) / R,
          r = Math.hypot(dx, dy);
        if (r > 1.03) continue;
        const wx = fbm(dx * 1.5 + sx, dy * 1.5 + sy) * 3.2,
          n = Math.sin((dx * 1.1 + dy * 2.3 + wx * 1.7 + sx) * 3.1) * 0.5 + 0.5,
          m =
            col.material === 'stone'
              ? Math.random() * 0.22
              : col.material === 'marble'
                ? Math.pow(n, 12) * 0.72
                : col.material === 'shell'
                  ? 0.35 + 0.25 * Math.sin(10 * r + wx * 5)
                  : col.material === 'resin'
                    ? 0.48 * r * r + 0.22 * n
                    : Math.pow(n, 3) * 0.75;
        let l = 1,
          spec = 0;
        const nl = -dx * 0.55 - dy * 0.83;
        if (r > 0.86) {
          const e = (r - 0.86) / 0.14;
          l = 1 + nl * 0.42 * (0.4 + e) - e * 0.16;
          spec = Math.max(0, nl) ** 6 * 0.5 * Math.sin(Math.min(1, e) * 3.14);
        } else if (r > 0.66 && r < 0.74) {
          const e = Math.sin(((r - 0.66) / 0.08) * 6.283);
          l = 1 - e * nl * 0.34 - 0.07;
        } else if (r <= 0.66) l = 0.985 - (dx * 0.35 + dy * 0.55) * -0.09;
        else l = 1.03 + nl * 0.05;
        const k = (y * s + x) * 4,
          q = r > 0.9 ? (r - 0.9) * 3 : 0;
        for (let i = 0; i < 3; i++) {
          let v = A[i] + (V[i] - A[i]) * m;
          if (col.material === 'shell') v += 16 * Math.sin(6 * wx + 4 * r + i * 2);
          if (col.material === 'resin')
            v += Math.max(0, nl) ** 5 * 75 + 22 * Math.exp(-((r - 0.78) ** 2) / 0.002);
          if (['jade', 'ruby', 'royal'].includes(col.material) && r > 0.74 && r < 0.79)
            v = [252, 201, 103][i];
          v += (D[i] - v) * q;
          im.data[k + i] = Math.max(0, Math.min(255, v * l + spec * 255));
        }
        im.data[k + 3] =
          Math.max(0, Math.min(1, (1 - r) * R + 0.5)) * (col.material === 'resin' ? 207 + 42 * r : 255);
      }
    g.putImageData(im, 0, 0);
    return c;
  }
  function makeSprites() {
    const d = B.u * 0.97 * dpr,
      o = { d, p: [], sh: mk(d * 1.5, d * 1.5) };
    for (let k = 0; k < 2; k++) o.p.push([1, 2, 3, 4].map((s) => piece(B.theme.c[k], s + k * 5, d)));
    const g = o.sh.getContext('2d'),
      m = d * 0.75,
      q = g.createRadialGradient(m, m, d * 0.3, m, m, d * 0.66);
    q.addColorStop(0, 'rgba(0,0,0,.55)');
    q.addColorStop(0.55, 'rgba(0,0,0,.35)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, d * 1.5, d * 1.5);
    return o;
  }
  B.sprite = (k, size) => {
    const c = mk(size * 2, size * 2),
      g = c.getContext('2d');
    g.drawImage(piece(B.theme.c[k], 2 + k * 5, size * 2), 0, 0);
    return c.toDataURL();
  };

  function disc(pl, x, y, v, lift, alpha) {
    // screen px
    const s = sprites,
      d = s.d / dpr,
      z = 1 + (lift || 0) * 0.16;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    const o = d * (0.05 + (lift || 0) * 0.3),
      sd = d * 1.5 * z;
    ctx.drawImage(s.sh, x - sd / 2 + o * 0.5, y - sd / 2 + o, sd, sd);
    ctx.drawImage(s.p[B.colorOf(pl)][v & 3], x - (d * z) / 2, y - (d * z) / 2, d * z, d * z);
    ctx.globalAlpha = 1;
  }
  B.swap = false;
  B.colorOf = (pl) => (B.swap ? 1 - pl : pl);
  function slab(pl, x, y) {
    // borne-off piece seen edge-on
    const c = B.theme.c[B.colorOf(pl)],
      u = B.u;
    ctx.save();
    ctx.translate(x, y);
    let w, h;
    if (G.tray) {
      w = 0.92;
      h = 0.27;
      if (vert()) [w, h] = [h, w];
    } else {
      w = 0.28;
      h = 0.31;
    }
    const g =
      G.tray && !vert()
        ? ctx.createLinearGradient((-w * u) / 2, 0, (w * u) / 2, 0)
        : ctx.createLinearGradient(0, (-h * u) / 2, 0, (h * u) / 2);
    g.addColorStop(0, c.vein);
    g.addColorStop(0.35, c.base);
    g.addColorStop(1, c.deep);
    ctx.fillStyle = g;
    rr(ctx, (-w * u) / 2, (-h * u) / 2, w * u, h * u, u * 0.07);
    ctx.fill();
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.stroke();
    ctx.restore();
  }

  // --- dice as real cubes
  const FACES = [
    [1, [0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [6, [0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [2, [0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [5, [0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [3, [1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [4, [-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  ];
  const PIPS = {
    1: [[0, 0]],
    2: [
      [-1, -1],
      [1, 1],
    ],
    3: [
      [-1, -1],
      [0, 0],
      [1, 1],
    ],
    4: [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
    ],
    5: [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [0, 0],
    ],
    6: [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, 0],
      [1, 0],
    ],
  };
  const mul = (a, b) => {
    const r = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
    return r;
  };
  const app = (m, v) => [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
  function axis(x, y, z, a) {
    const l = Math.hypot(x, y, z);
    x /= l;
    y /= l;
    z /= l;
    const c = Math.cos(a),
      s = Math.sin(a),
      t = 1 - c;
    return [
      t * x * x + c,
      t * x * y - s * z,
      t * x * z + s * y,
      t * x * y + s * z,
      t * y * y + c,
      t * y * z - s * x,
      t * x * z - s * y,
      t * y * z + s * x,
      t * z * z + c,
    ];
  }
  const UP = {
    1: axis(1, 0, 0, 0),
    6: axis(1, 0, 0, Math.PI),
    2: axis(1, 0, 0, Math.PI / 2),
    5: axis(1, 0, 0, -Math.PI / 2),
    3: axis(0, 1, 0, -Math.PI / 2),
    4: axis(0, 1, 0, Math.PI / 2),
  };
  function die(x, y, val, M, size, pl, dim, lift) {
    const c = (B.theme.dice || B.theme.c)[B.colorOf(pl)],
      a = size / 2;
    ctx.save();
    ctx.globalAlpha = dim ? 0.38 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.beginPath();
    ctx.ellipse(x + a * (0.18 + lift * 0.5), y + a * (0.3 + lift * 0.9), a * 1.12, a * 1.05, 0, 0, 7);
    ctx.filter = 'none';
    ctx.fill();
    const pip = lum(c.base) > 0.5 ? c.deep : '#fff6e6';
    const pipc = lum(c.base) > 0.5 ? '#2a1a14' : '#fff6e6';
    const vis = [];
    for (const f of FACES) {
      const n = app(M, f[1]);
      if (n[2] > 0.02) vis.push([n[2], f, n]);
    }
    vis.sort((p, q) => p[0] - q[0]);
    for (const [nz, f, n] of vis) {
      const U = app(M, f[2]),
        V = app(M, f[3]),
        sh = 0.62 + 0.38 * nz + (-n[0] * 0.1 - n[1] * 0.16);
      ctx.save();
      ctx.transform(U[0], U[1], V[0], V[1], x + n[0] * a, y + n[1] * a);
      const r = size * 0.2;
      ctx.fillStyle = mix(c.base, sh > 1 ? '#ffffff' : '#000000', Math.min(0.6, Math.abs(1 - sh)));
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = size * 0.05;
      rr(ctx, -a * 0.96, -a * 0.96, size * 0.96, size * 0.96, r);
      ctx.fill();
      if (nz > 0.97) {
        const g = ctx.createLinearGradient(-a, -a, a, a);
        g.addColorStop(0, 'rgba(255,255,255,.35)');
        g.addColorStop(0.5, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(0,0,0,.14)');
        ctx.fillStyle = g;
        ctx.fill();
      }
      ctx.fillStyle = pipc;
      for (const [px, py] of PIPS[f[0]]) {
        ctx.beginPath();
        ctx.arc(px * a * 0.52, py * a * 0.52, size * 0.095, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const lum = (h) => {
    const c = hex(h);
    return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
  };
  // Render both player colors at display resolution for the catalog.
  B.samplePair = (theme, dice) => {
    B.theme = theme;
    canvas.width = 780;
    canvas.height = 400;
    const ground = ctx.createRadialGradient(390, 150, 20, 390, 180, 480);
    ground.addColorStop(0, theme.felt);
    ground.addColorStop(1, theme.feltEdge);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, 780, 400);
    for (let i = 0; i < 2; i++) {
      const x = i ? 529 : 251,
        y = i ? 215 : 178;
      if (dice) {
        const value = i ? 5 : 6;
        const orientation = mul(axis(0.9, -0.4, 0.4, 0.24), mul(axis(0, 0, 1, i ? 0.2 : -0.2), UP[value]));
        die(x, y, value, orientation, 206, i, false, 0.1);
      } else {
        ctx.shadowColor = 'rgba(0,0,0,.5)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 13;
        ctx.drawImage(piece(theme.c[i], 2 + i * 5, 244), x - 122, y - 122);
      }
    }
  };
  function dicePlace(i, n, pl) {
    const right = (pl === B.view) === B.dir > 0,
      cx = right
        ? B.dir > 0
          ? G.m + 6 + G.bw + 3
          : G.W - G.m - 3
        : B.dir > 0
          ? G.m + 3
          : G.W - G.m - 6 - G.bw - 3;
    const s = n > 2 ? 1.18 : 1.45;
    return [cx + (i - (n - 1) / 2) * s, G.mid];
  }
  const dieAngle = (i, v) => (((i * 37 + v * 11) % 30) - 15) / 60;
  B.setDice = (vals, pl) => {
    B.dice = vals.map((v, i) => ({
      v,
      pl,
      used: false,
      M: mul(axis(0, 0, 1, dieAngle(i, v)), UP[v]),
    }));
    B.dirty();
  };
  // Fixed time steps keep bounces and collisions independent of display refresh rate.
  // The throw only animates the already rolled values. It never decides the result.
  B.tumble = async (targets, opening = false) => {
    const ds = B.dice,
      diameter = ds.length > 2 ? 0.96 : 1.12;
    const bodies = ds.map((d, i) => {
      const [x, y] = targets[i],
        side = d.pl === B.view ? 1 : -1;
      const span = ds.length === 2 ? 1.25 : 0.38;
      const offset = (i % 2 ? 1 : -1) * span;
      return {
        d,
        fin: d.M,
        axis: [0.6 + Math.random(), Math.random() - 0.5, Math.random() * 0.35],
        tx: x,
        ty: y,
        x: x + offset,
        y: y + side * G.half * 0.78,
        z: 0.18,
        vx: -offset * 4.6,
        vy: -side * G.half * 2.7,
        vz: 5 + Math.random() * 1.5,
        spin: 11 + Math.random() * 5,
      };
    });
    const dt = 1 / 144;
    let frame = 0,
      lastSound = -30;
    function step() {
      let impact = 0;
      for (const p of bodies) {
        p.vz -= 36 * dt;
        p.z += p.vz * dt;
        if (p.z < 0) {
          impact = Math.max(impact, -p.vz);
          p.z = 0;
          p.vz = p.vz < -0.65 ? -p.vz * 0.41 : 0;
        }
        const damp = Math.exp(-dt * (p.z === 0 ? 6 : 2.7));
        p.vx *= damp;
        p.vy *= damp;
        p.x += dt * p.vx;
        p.y += dt * p.vy;
      }
      for (let i = 0; i < bodies.length; i++)
        for (let j = 0; j < i; j++) {
          const a = bodies[i],
            b = bodies[j],
            dx = a.x - b.x,
            dy = a.y - b.y,
            dist = Math.hypot(dx, dy) || 0.001;
          if (dist >= diameter || Math.abs(a.z - b.z) > 0.95) continue;
          const nx = dx / dist,
            ny = dy / dist,
            push = (diameter - dist) / 2;
          a.x += push * nx;
          a.y += push * ny;
          b.x -= push * nx;
          b.y -= push * ny;
          const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (approach > 0) {
            impact = Math.max(impact, approach);
            const impulse = 0.81 * approach;
            a.vx += nx * impulse;
            a.vy += ny * impulse;
            b.vx -= nx * impulse;
            b.vy -= ny * impulse;
          }
        }
      if (impact > 1.3 && frame - lastSound > 12 && B.speed < 5) {
        lastSound = frame;
        B.onBounce?.(impact);
      }
    }
    await tween((opening ? 680 : 760) / B.speed, (t) => {
      while (frame < Math.round(108 * t)) {
        step();
        frame++;
      }
      const settle = Math.max(0, (t - 0.38) / 0.62),
        blend = settle * settle * (3 - 2 * settle);
      for (const p of bodies) {
        const d = p.d;
        d.x = p.x + (p.tx - p.x) * blend;
        d.y = p.y + (p.ty - p.y) * blend;
        d.lift = p.z * (1 - blend);
        d.M = mul(axis(...p.axis, p.spin * (1 - t) ** 2), p.fin);
      }
    });
    for (const { d, fin } of bodies) {
      d.M = fin;
      d.lift = 0;
      if (!opening) {
        delete d.x;
        delete d.y;
      }
    }
    B.dirty();
  };
  B.rollDice = async (vals, pl) => {
    const pair = vals.slice(0, 2);
    B.setDice(pair, pl);
    const thrown = B.dice;
    await B.tumble(pair.map((_, i) => dicePlace(i, 2, pl)));
    if (pair[0] !== pair[1] || B.dice !== thrown) return;
    // Hold the settled pair for a beat before fanning each die into two.
    await tween(155 / B.speed, () => {});
    if (B.dice !== thrown) return;
    B.setDice(Array(4).fill(pair[0]), pl);
    const four = B.dice;
    const paths = four.map((d, i) => ({
      from: dicePlace(i >> 1, 2, pl)[0],
      to: dicePlace(i, 4, pl)[0],
      start: dieAngle(i >> 1, d.v),
      end: dieAngle(i, d.v),
    }));
    await tween(300 / B.speed, (t) => {
      const e = ease(t);
      four.forEach((d, i) => {
        const { from, to, start, end } = paths[i];
        d.size = 1.08 - 0.16 * e;
        d.x = from + (to - from) * e;
        d.y = G.mid;
        d.M = mul(axis(0, 0, 1, start + (end - start) * e), UP[d.v]);
      });
    });
    for (const d of four) {
      delete d.x;
      delete d.y;
      delete d.size;
    }
    B.dirty();
  };
  function drawCube() {
    if (!B.cube) return;
    const c = B.cube,
      u = B.u,
      own = c.owner;
    let y = G.mid;
    if (own !== null && own !== undefined) y = own === B.view ? G.y1 - 0.6 : G.y0 + 0.6;
    let x = barX();
    if (c.offer !== undefined && c.offer !== null) {
      const right = (c.offer === B.view) === B.dir > 0;
      x = barX() + (right ? 3.5 : -3.5);
      y = G.mid;
    }
    const [sx, sy] = T(x, y),
      s = u * (c.offer != null ? 1.3 : 0.82) * (c.pulse || 1);
    ctx.save();
    ctx.translate(sx, sy);
    if (own === null && c.offer == null) ctx.rotate((-Math.PI / 2) * 0);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    rr(ctx, -s / 2 + s * 0.05, -s / 2 + s * 0.1, s, s, s * 0.2);
    ctx.fill();
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    g.addColorStop(0, '#fffaf0');
    g.addColorStop(1, '#d9ccb4');
    ctx.fillStyle = g;
    rr(ctx, -s / 2, -s / 2, s, s, s * 0.2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(80,50,20,.35)';
    ctx.stroke();
    ctx.fillStyle = '#3a1a1a';
    ctx.font = `700 ${s * (c.v > 9 ? 0.5 : 0.62)}px "Hanken Grotesk Variable",system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.v === 1 ? 64 : c.v, 0, s * 0.04);
    ctx.restore();
  }
  function arrow(a, b, col, lw, dash) {
    const mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    const bend = Math.min(l * 0.18, B.u * 1.1);
    let nx = -dy / l,
      ny = dx / l;
    if ((my + ny * bend - B.h / 2) ** 2 > (my - ny * bend - B.h / 2) ** 2) {
      nx = -nx;
      ny = -ny;
    }
    const cx = mx + nx * bend * 2,
      cy = my + ny * bend * 2,
      an = Math.atan2(b[1] - cy, b[0] - cx),
      hd = lw * 2.6,
      ex = b[0] - Math.cos(an) * hd * 0.8,
      ey = b[1] - Math.sin(an) * hd * 0.8;
    for (const [c, w] of [
      ['rgba(0,0,0,.45)', lw + 3],
      [col, lw],
    ]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.setLineDash(dash ? [lw * 1.6, lw * 1.8] : []);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = col;
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b[0], b[1]);
    ctx.lineTo(b[0] - Math.cos(an - 0.5) * hd * 1.5, b[1] - Math.sin(an - 0.5) * hd * 1.5);
    ctx.lineTo(b[0] - Math.cos(an + 0.5) * hd * 1.5, b[1] - Math.sin(an + 0.5) * hd * 1.5);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  function glowPoint(n, col, a) {
    // highlight a point as seen from the bottom seat
    const x = colX(n),
      low = n <= 12,
      yb = low ? G.y1 : G.y0,
      s = low ? -1 : 1,
      k = B.u;
    ctx.save();
    if (vert()) ctx.transform(0, k, k, 0, 0, 0);
    else ctx.transform(k, 0, 0, k, 0, 0);
    const g = ctx.createLinearGradient(0, yb, 0, yb + s * G.len);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 0.47, yb);
    ctx.lineTo(x, yb + s * G.len);
    ctx.lineTo(x + 0.47, yb);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw(now) {
    if (!B.pos || !G.W) return;
    if (!still) still = drawStill();
    if (!sprites) sprites = makeSprites();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(still, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hi = B.theme.hi,
      u = B.u,
      off = [];
    for (const d of B.dests) if (d.to > 0) glowPoint(toView(B.selPl, d.to), hi, 0.75);
    if (B.marks) for (const m of B.marks) glowPoint(toView(m.pl, m.pt), m.col, 0.7);
    for (let pl = 0; pl < 2; pl++) {
      const a = B.pos[pl];
      for (let p = 0; p < 26; p++) {
        let n = a[p];
        if (!n) continue;
        const hide = B.hide.filter((h) => h.pl === pl && h.p === p).length,
          tot = stackSize(pl, p);
        for (let i = 0; i < n - hide; i++) {
          const [lx, ly] = spot(pl, p, i, tot),
            [x, y] = T(lx, ly);
          if (p === 0) slab(pl, x, y);
          else disc(pl, x, y, (p * 3 + i * 7 + pl) >> 1, 0);
        }
        const vis = n - hide;
        if (p > 0 && vis > 0) {
          const [lx, ly] = spot(pl, p, vis - 1, tot),
            [x, y] = T(lx, ly);
          const sel = B.sel && B.sel.pl === pl && B.sel.p === p;
          if (sel || (B.movable.length && B.selPl === pl && !B.sel && B.movable.includes(p))) {
            ctx.strokeStyle = hi;
            ctx.lineWidth = sel ? 3.2 : 1.8;
            ctx.globalAlpha = sel ? 1 : 0.8;
            ctx.beginPath();
            ctx.arc(x, y, u * 0.47, 0, 7);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          if (n > (p === 25 ? 3 : 5)) {
            const c = B.theme.c[B.colorOf(pl)];
            ctx.fillStyle = lum(c.base) > 0.5 ? '#2a1a14' : '#fff6e6';
            ctx.font = `700 ${u * 0.42}px "Hanken Grotesk Variable",system-ui,sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(n, x, y + 1);
          }
        }
      }
    }
    for (const l of B.last) {
      const [lx, ly] = spot(l.pl, l.p, Math.max(0, B.pos[l.pl][l.p] - 1), stackSize(l.pl, l.p)),
        [x, y] = T(lx, ly);
      if (l.p > 0 && B.pos[l.pl][l.p]) {
        ctx.fillStyle = hi;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(x, y, u * 0.09, 0, 7);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    for (const d of B.dests) {
      const [x, y] = B.landing(B.selPl, d.to);
      ctx.strokeStyle = hi;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (d.to === 0) {
        const w = (G.tray ? 1.1 : 4.9) * u,
          h = (G.tray ? G.half * 0.85 : 0.4) * u;
        const [ww, hh] = vert() ? [h, w] : [w, h];
        rr(ctx, x - ww / 2, y - hh / 2, ww, hh, 6);
        ctx.fillStyle = hi;
        ctx.globalAlpha = 0.3;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.arc(x, y, u * 0.43, 0, 7);
        ctx.fillStyle = hi;
        ctx.globalAlpha = 0.26;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawCube();
    B.dice.forEach((d, i) => {
      const e = dicePlace(i, B.dice.length, d.pl),
        [x, y] = d.x !== undefined ? T(d.x, d.y) : T(e[0], e[1]);
      const s = u * (d.size ?? (B.dice.length > 2 ? 0.92 : 1.08));
      if (d.lift) die(x, y - d.lift * u, d.v, d.M, s * (1 + d.lift * 0.15), d.pl, d.used, d.lift);
      else die(x, y, d.v, d.M, s, d.pl, d.used, 0);
    });
    for (const a of B.arrows) {
      const cnt = B.pos[a.pl][a.from],
        A = spot(a.pl, a.from, Math.max(0, cnt - 1 - (a.k || 0)), Math.max(1, cnt)),
        t =
          a.to === 0
            ? spot(a.pl, 0, 6, 15)
            : spot(
                a.pl,
                a.to,
                Math.min(B.pos[a.pl][a.to] + (a.j || 0), 5),
                Math.max(1, B.pos[a.pl][a.to] + 1),
              );
      arrow(T(...A), T(...t), a.col, Math.max(3, u * 0.13), a.dash);
    }
    for (const f of B.fly) {
      if (f.p0) disc(f.pl, f.x, f.y, f.v, f.lift);
    }
    if (B.drag) disc(B.drag.pl, B.drag.x, B.drag.y - (B.drag.touch ? u * 0.7 : 0), 1, 1);
  }
  B.fly = [];
  B.hide = [];
  B.dirty = () => {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  function tick(now) {
    raf = 0;
    for (const a of anims.slice()) {
      const t = Math.min(1, (now - a.t0) / a.d);
      a.f(t);
      if (t >= 1) {
        anims.splice(anims.indexOf(a), 1);
        a.r();
      }
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      draw(now);
    }
    if (anims.length && !raf) raf = requestAnimationFrame(tick);
  }
  function tween(d, f) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) d = 1;
    return new Promise((r) => {
      let done = false;
      const fin = () => {
        if (!done) {
          done = true;
          f(1);
          r();
        }
      };
      f(0);
      anims.push({ t0: performance.now(), d, f, r: fin });
      setTimeout(() => {
        const i = anims.findIndex((a) => a.r === fin);
        if (i >= 0) {
          anims.splice(i, 1);
          fin();
          B.dirty();
        }
      }, d + 400);
      B.dirty();
    });
  }
  B.tween = tween;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // Animate one step. after: absolute position [[...],[...]] once it is done
  let generation = 0;
  B.step = async (pl, from, to, hit, after, fromXY) => {
    const started = generation;
    const cntF = B.pos[pl][from],
      a = fromXY || T(...spot(pl, from, cntF - 1, cntF)),
      ct = after[pl][to],
      b = T(...spot(pl, to, ct - 1, ct));
    const f = { pl, p0: 1, x: a[0], y: a[1], v: 1, lift: 0 };
    B.hide.push({ pl, p: from });
    B.fly.push(f);
    const dist = Math.hypot(a[0] - b[0], a[1] - b[1]) / B.u;
    if (B.speed < 9)
      await tween(((130 + dist * 24) / B.speed) * (fromXY ? 0.5 : 1), (t) => {
        const e = ease(t);
        f.x = a[0] + (b[0] - a[0]) * e;
        f.y = a[1] + (b[1] - a[1]) * e;
        f.lift = Math.sin(t * Math.PI) * 0.9;
      });
    if (started !== generation) return;
    const op = 1 - pl;
    let g;
    if (hit) {
      const hp = 25 - to;
      g = { pl: op, p0: 1, v: 1, lift: 0 };
      const s = T(...spot(op, hp, 0, 1)),
        n = after[op][25],
        e = T(...spot(op, 25, n - 1, n));
      g.x = s[0];
      g.y = s[1];
      g.s = s;
      g.e = e;
    }
    B.fly = [];
    B.hide = [];
    B.pos = after.map((x) => x.slice());
    if (B.onLand) B.onLand(hit, to === 0);
    if (g) {
      B.hide = [{ pl: op, p: 25 }];
      B.fly = [g];
      if (B.speed < 9)
        await tween(320 / B.speed, (t) => {
          const e = ease(t);
          g.x = g.s[0] + (g.e[0] - g.s[0]) * e;
          g.y = g.s[1] + (g.e[1] - g.s[1]) * e;
          g.lift = Math.sin(t * Math.PI) * 1.4;
        });
      if (started !== generation) return;
      B.fly = [];
      B.hide = [];
    }
    B.dirty();
  };
  // Pieces tumbling down the board after a match win
  B.rain = (pl, kind) => {
    const big = kind === 'backgammon',
      double = kind === 'gammon';
    const n = big ? 42 : double ? 30 : 18,
      w = B.w,
      h = B.h,
      d = Array.from({ length: n }, (_, i) => ({
        pl,
        p0: 1,
        v: i,
        x: Math.random() * w,
        y: -40,
        lift: 0.8,
        vx: (Math.random() - 0.5) * w * 0.5,
        t0: Math.random() * 0.45,
        x0: big ? w * 0.5 : double ? w * (i % 2 ? 0.2 : 0.8) : Math.random() * w,
      }));
    B.fly = d;
    return tween(2600, (t) => {
      for (const f of d) {
        const u = Math.max(0, (t - f.t0) / 0.55),
          fl = h - B.u * 0.55;
        let y,
          k = u * 1.6;
        if (k < 1) y = -40 + (fl + 40) * k * k;
        else {
          const b = Math.min(1, (k - 1) / 0.7);
          y = fl - 4 * b * (1 - b) * h * 0.22;
        }
        if (big) {
          const angle = f.v * 2.4;
          f.x = w / 2 + Math.cos(angle) * w * 0.46 * Math.sin(u * Math.PI * 0.73);
          f.y = h * 0.48 + Math.sin(angle) * h * 0.41 * Math.sin(u * Math.PI * 0.73) + h * 0.55 * u * u;
          continue;
        }
        f.y = y;
        f.x = Math.max(12, Math.min(w - 12, f.x0 + f.vx * u));
        f.lift = Math.max(0, 1 - y / fl) * 0.9;
      }
      if (t >= 1 && B.fly === d) B.fly = [];
    });
  };
  B.clear = () => {
    generation++;
    B.sel = null;
    B.dests = [];
    B.movable = [];
    B.arrows = [];
    B.last = [];
    B.marks = null;
    B.fly = [];
    B.hide = [];
    B.drag = null;
    B.dirty();
  };
  // --- hit testing: returns {zone:'point'|'bar'|'off'|'dice'|'cube', n} with n as seen from the bottom seat
  B.at = (px, py) => {
    let x = px / B.u,
      y = py / B.u;
    if (vert()) [x, y] = [y, x];
    if (B.dir < 0) x = G.W - x;
    const low = y > G.mid;
    const bx = G.m + 6;
    if (G.tray && x > G.W - G.m - G.tray) return { zone: 'off', low };
    if (!G.tray && (y < 0.5 || y > G.H - 0.5) && x > G.W - 5.2) return { zone: 'off', low };
    if (x > bx + 0.02 && x < bx + G.bw - 0.02)
      return Math.abs(y - G.mid) < 0.55 ? { zone: 'cube' } : { zone: 'bar', low };
    let s = x < bx ? Math.floor(x - G.m) : Math.floor(x - G.m - G.bw);
    s = Math.max(0, Math.min(11, s));
    const n = low ? 12 - s : 13 + s;
    return { zone: 'point', n, low, mid: Math.abs(y - G.mid) < 0.75 };
  };
  // Distinguish tapping a movable stack from tapping its landing ring.
  B.onStack = (px, py, pl, p) => {
    const count = B.pos[pl][p];
    if (!count) return false;
    const [x, y] = T(...spot(pl, p, count - 1, stackSize(pl, p)));
    const [a, b] = T(...spot(pl, p, 0, count));
    const dx = px - Math.max(Math.min(x, a), Math.min(px, Math.max(x, a)));
    const dy = py - Math.max(Math.min(y, b), Math.min(py, Math.max(y, b)));
    return Math.hypot(dx, dy) <= B.u * 0.49;
  };
  B.onDice = (px, py) =>
    B.dice.some((d, i) => {
      const [x, y] = T(...dicePlace(i, B.dice.length, d.pl));
      return Math.max(Math.abs(px - x), Math.abs(py - y)) < 0.72 * B.u;
    });
  B.xy = (pl, p) => T(...spot(pl, p, Math.max(0, B.pos[pl][p] - 1), Math.max(1, stackSize(pl, p))));
  B.G = () => G;
  return B;
}
