/* CareerTower · ambience.js
   The page background. Dark theme: always night (two layers of stars that move at different depths,
   twinkles, four-point glints, shooting stars, a wish star where you click the empty sky).
   Light theme: day (clouds, a flock of birds). Both: slow light blooms tinted by the target city's sky,
   and departure-board letters that flip around the pointer. Everything stops when motion is paused,
   when the tab is hidden, and for people who prefer reduced motion. */
const Ambience = (() => {
  const root = document.documentElement;
  const still = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; } })();
  const paused = () => root.classList.contains("paused");

  function tint(p, elevation) {
    const a = document.querySelector(".ambience");
    if (!a) return;
    a.style.setProperty("--a1", Sky.rgb(p[1]));
    a.style.setProperty("--a2", Sky.rgb(p[2]));
    a.style.setProperty("--a3", Sky.rgb(p[3]));
    a.style.setProperty("--night", Sky.clamp((-2 - elevation) / 8, 0, 1).toFixed(2));
  }

  function mount(seedText) {
    const A = document.querySelector(".ambience");
    if (!A) return;
    const far = A.querySelector(".amb-far"), near = A.querySelector(".amb-near"), clouds = A.querySelector(".amb-clouds");
    const bloom = A.querySelector(".amb-bloom"), day = A.querySelector(".amb-day");

    /* Stars: same sky every time for the same person; the layer is 118% tall so scrolling can lift it. */
    const TONES = ["255 255 255", "224 232 255", "255 242 224", "206 218 255"];
    const drawStars = () => {
      const r = Sky.seeded(seedText + "#stars"), w = innerWidth, h = innerHeight * 1.18;
      const list = (n, a0, a1, blur) => Array.from({ length: n }, () => `${(r() * w) | 0}px ${(r() * h) | 0}px 0 ${blur} rgb(${TONES[(r() * TONES.length) | 0]} / ${(a0 + r() * (a1 - a0)).toFixed(2)})`).join(",");
      if (far) far.firstElementChild.style.boxShadow = list(Math.min(320, Math.round((w * h) / 6500)), 0.22, 0.62, "0px");
      if (near) near.firstElementChild.style.boxShadow = list(Math.min(110, Math.round((w * h) / 22000)), 0.5, 0.95, ".5px");
    };
    drawStars();
    let resizeTimer = 0;
    addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(drawStars, 220); });

    if (near) {
      const r = Sky.seeded(seedText + "#twinkle");
      for (let i = 0; i < 24; i++) {
        const s = document.createElement("span");
        s.className = "amb-twinkle";
        s.style.cssText = `left:${(r() * 100).toFixed(1)}%;top:${(r() * 84).toFixed(1)}%;--s:${(1.4 + r() * 1.9).toFixed(1)}px;--t:${(3 + r() * 5).toFixed(1)}s;--d:${(-r() * 8).toFixed(1)}s${r() < 0.3 ? ";--c:255 236 210" : ""}`;
        near.append(s);
      }
      [[6, 13], [31, 8], [57, 17], [79, 6], [95, 30], [3, 60], [48, 88], [42, 52], [89, 72]].forEach(([x, y]) => {
        const g = document.createElement("span");
        g.className = "amb-glint";
        g.style.cssText = `--x:${x}%;--y:${y}%;--t:${(4.6 + r() * 3.5).toFixed(1)}s;--d:${(-r() * 4).toFixed(1)}s;--s:${(0.72 + r() * 0.42).toFixed(2)}`;
        near.append(g);
      });
    }

    /* Clouds: three soft shapes, each crossing at its own speed (negative delays spread them on load). */
    if (clouds) {
      const SHAPES = [
        '<ellipse cx="120" cy="72" rx="104" ry="20"/><circle cx="78" cy="60" r="28"/><circle cx="118" cy="46" r="36"/><circle cx="160" cy="58" r="26"/>',
        '<ellipse cx="120" cy="70" rx="80" ry="18"/><circle cx="102" cy="58" r="24"/><circle cx="136" cy="54" r="28"/>',
        '<ellipse cx="120" cy="62" rx="112" ry="12"/><ellipse cx="96" cy="54" rx="58" ry="12"/><ellipse cx="150" cy="56" rx="48" ry="10"/>',
      ];
      clouds.innerHTML = '<svg width="0" height="0" style="position:absolute"><filter id="amb-soft" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></svg>' +
        [[62, 6, 300, 0.92, 150, -20, 0], [12, 17, 190, 0.75, 120, -85, 1], [38, 30, 160, 0.7, 135, -40, 1], [74, 44, 360, 0.55, 190, -60, 2], [20, 60, 260, 0.8, 160, -128, 0], [46, 78, 420, 0.55, 210, -15, 2]]
          .map(([x, y, w, o, t, d, v]) => `<svg viewBox="0 0 240 100" style="--x0:${x}vw;--y:${y}%;--w:${w}px;--o:${o};--t:${t}s;--d:${d}s"><g fill="#fff" filter="url(#amb-soft)">${SHAPES[v]}</g></svg>`).join("");
    }

    /* Depth: with a fine pointer the near layer moves more than the far one; scrolling lifts the sky. */
    const fine = (() => { try { return matchMedia("(hover:hover) and (pointer:fine)").matches; } catch (_) { return false; } })();
    const LAYERS = [[far, 7, 5, 0.05], [near, 16, 11, 0.13], [bloom, -22, -15, 0.08], [day, 0, 0, 0.22], [clouds, 12, 8, 0]].filter((k) => k[0]);
    let tx = 0, ty = 0, x = 0, y = 0, p = 0, pp = 0, raf = 0;
    const progress = () => { const m = root.scrollHeight - innerHeight; return m > 0 ? Math.min(1, Math.max(0, scrollY / m)) : 0; };
    const tick = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08; pp += (p - pp) * 0.18;
      const H = innerHeight;
      for (const [el, kx, ky, ks] of LAYERS) el.style.transform = `translate3d(${(x * -kx).toFixed(2)}px,${(y * -ky - pp * H * ks).toFixed(2)}px,0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(p - pp) > 0.0008 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf && !paused()) raf = requestAnimationFrame(tick); };
    if (fine && !still) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; wake(); }, { passive: true });
    if (!still) addEventListener("scroll", () => { p = progress(); wake(); }, { passive: true });
    p = pp = still ? 0 : progress();
    tick();

    const isEmptySky = (el) => el === document.body || el === root || (el.matches && el.matches(".wrap"));

    /* Wish: click the empty sky (outside the cards) and a star crosses from there. */
    document.addEventListener("click", (e) => {
      if (still || paused() || !isEmptySky(e.target)) return;
      const d = document.createElement("i");
      d.className = "amb-wish";
      d.style.left = e.clientX + "px";
      d.style.top = e.clientY + "px";
      A.append(d);
      d.addEventListener("animationend", () => d.remove());
      setTimeout(() => d.remove(), 2000);
    });

    /* Departure-board letters: characters flip and fade where the pointer passes. When the pointer
       rests, a ring of letters spreads from a glint every 9 seconds (on touch screens: tap the sky).
       Capped at 30 frames per second; draws nothing while idle, paused or hidden. */
    const cv = A.querySelector(".amb-glyphs");
    if (!cv || still || !cv.getContext) return;
    const c = cv.getContext("2d"), CHARS = "ABCDEFGHIJKLMNOPRSTUVYZ0123456789/+:·<>=", CELL = 22;
    let R = 160, wave = 0, lastMove = -1e9, W = 0, H = 0, cols = 0, rows = 0, grid = null, colour = "#c9d4ff", font = "600 12px monospace";
    let mx = -999, my = -999, sx = -999, sy = -999, lx = 0, ly = 0, energy = 0, last = 0, loop = 0, prev = null;
    const style = () => {
      const cs = getComputedStyle(root);
      colour = cs.getPropertyValue("--glyph").trim() || colour;
      font = "600 12px " + (cs.getPropertyValue("--f-mono").trim() || "monospace");
    };
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL);
      grid = new Uint8Array(cols * rows);
      for (let i = 0; i < grid.length; i++) grid[i] = (Math.random() * CHARS.length) | 0;
      prev = null; style();
    };
    const draw = (t) => {
      loop = 0;
      if (paused()) { c.clearRect(0, 0, W, H); prev = null; energy = 0; return; }
      if (t - last < 32) { loop = requestAnimationFrame(draw); return; }
      last = t;
      if (wave) {
        const e = (t - wave) / 1500;
        R = 60 + Math.min(1, e) * 190; sx = mx; sy = my; energy = Math.max(0, 1 - e * e);
        if (e >= 1) { wave = 0; energy = 0; }
      } else { R = 160; sx += (mx - sx) * 0.3; sy += (my - sy) * 0.3; energy *= 0.93; }
      if (prev) c.clearRect(prev[0], prev[1], prev[2], prev[3]);
      if (energy < 0.02) { prev = null; return; }
      const RR = R + CELL;
      const x0 = Math.max(0, ((sx - RR) / CELL) | 0), x1 = Math.min(cols - 1, ((sx + RR) / CELL) | 0);
      const y0 = Math.max(0, ((sy - RR) / CELL) | 0), y1 = Math.min(rows - 1, ((sy + RR) / CELL) | 0);
      c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = colour;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const cx = i * CELL + CELL / 2, cy = j * CELL + CELL / 2, d = Math.hypot(cx - sx, cy - sy);
        if (d > R) continue;
        const k = wave ? Math.max(0, 1 - Math.abs(d - R * 0.72) / (R * 0.42)) : 1 - d / R, n = j * cols + i;
        if (k <= 0) continue;
        if (Math.random() < 0.1 * k * energy) grid[n] = (Math.random() * CHARS.length) | 0;
        c.globalAlpha = Math.min(1, k * k * energy);
        c.fillText(CHARS[grid[n]], cx, cy);
      }
      c.globalAlpha = 1;
      prev = [x0 * CELL, y0 * CELL, (x1 - x0 + 1) * CELL, (y1 - y0 + 1) * CELL];
      loop = requestAnimationFrame(draw);
    };
    size();
    let sizeTimer = 0;
    addEventListener("resize", () => { clearTimeout(sizeTimer); sizeTimer = setTimeout(size, 220); });
    const startWave = (px, py) => {
      if (paused() || document.hidden) return;
      if (prev) c.clearRect(prev[0], prev[1], prev[2], prev[3]);
      prev = null; mx = sx = px; my = sy = py; wave = performance.now(); energy = 1;
      if (!loop) loop = requestAnimationFrame(draw);
    };
    setInterval(() => {
      if (performance.now() - lastMove < 4000 || wave) return;
      const glints = near ? near.querySelectorAll(".amb-glint") : [];
      if (!glints.length) return;
      const b = glints[(Math.random() * glints.length) | 0].getBoundingClientRect();
      if (b.top < 130 || b.top > innerHeight - 40) return;
      startWave(b.left + b.width / 2, b.top + b.height / 2);
    }, 9000);
    if (!fine) addEventListener("pointerdown", (e) => { if (isEmptySky(e.target)) startWave(e.clientX, e.clientY); }, { passive: true });
    if (fine) addEventListener("pointermove", (e) => {
      if (paused()) return;
      lastMove = performance.now(); wave = 0; mx = e.clientX; my = e.clientY;
      if (sx < -900) { sx = mx; sy = my; }
      const v = Math.hypot(mx - lx, my - ly);
      lx = mx; ly = my;
      energy = Math.min(1, energy + 0.05 + v * 0.006);
      if (!loop) loop = requestAnimationFrame(draw);
    }, { passive: true });
    try {
      new MutationObserver(style).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
      matchMedia("(prefers-color-scheme:dark)").addEventListener("change", style);
    } catch (_) { /* older browsers: colours stay as they were */ }
  }

  return { mount, tint };
})();
