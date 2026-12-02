/* CareerTower · sky.js
   The target city's live sky: the sun's real position from latitude, longitude and the current time,
   sky colours that follow the sun, the moon's phase, and a procedural skyline seeded by the city name. */
const Sky = (() => {
  const RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgb = (c) => "rgb(" + c.map(Math.round).join(",") + ")";

  /* Sun elevation in degrees → sky top, middle, horizon, skyline, ground, cloud colour, cloud opacity. */
  const PALETTE = [
    [-18, [4, 8, 24], [10, 19, 48], [22, 34, 74], [5, 9, 26], [9, 15, 38], [150, 165, 205], 0.10],
    [-6, [16, 28, 70], [58, 56, 120], [201, 115, 94], [10, 15, 36], [20, 26, 56], [226, 170, 160], 0.38],
    [0, [42, 75, 146], [232, 160, 122], [255, 207, 135], [27, 36, 68], [58, 62, 98], [255, 214, 180], 0.78],
    [8, [61, 127, 214], [156, 198, 242], [255, 230, 189], [71, 97, 143], [110, 138, 180], [255, 255, 255], 0.90],
    [30, [47, 128, 228], [119, 184, 246], [220, 236, 246], [111, 139, 181], [143, 166, 199], [255, 255, 255], 0.92],
  ];

  function palette(elevation) {
    const T = PALETTE;
    if (elevation <= T[0][0]) return T[0];
    if (elevation >= T[T.length - 1][0]) return T[T.length - 1];
    let j = 0;
    while (elevation > T[j + 1][0]) j++;
    const a = T[j], b = T[j + 1], t = (elevation - a[0]) / (b[0] - a[0]);
    const mix = (x, y) => x.map((v, n) => v + (y[n] - v) * t);
    return [elevation, mix(a[1], b[1]), mix(a[2], b[2]), mix(a[3], b[3]), mix(a[4], b[4]), mix(a[5], b[5]), mix(a[6], b[6]), a[7] + (b[7] - a[7]) * t];
  }

  /* NOAA low-precision solar position. Returns elevation (deg), hour angle (deg, negative before noon)
     and the hour angle of sunrise/sunset (0 = polar night, 180 = midnight sun). */
  function sun(date, lat, lon) {
    const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
    const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    const g = (2 * Math.PI / 365) * (day - 1 + (hours - 12) / 24);
    const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    let hourAngle = ((hours * 60 + eqTime + 4 * lon) / 60 - 12) * 15;
    hourAngle = ((hourAngle + 540) % 360) - 180;
    const elevation = Math.asin(clamp(Math.sin(lat * RAD) * Math.sin(decl) + Math.cos(lat * RAD) * Math.cos(decl) * Math.cos(hourAngle * RAD), -1, 1)) / RAD;
    const halfDay = Math.acos(clamp(-Math.tan(lat * RAD) * Math.tan(decl), -1, 1)) / RAD;
    return { elevation, hourAngle, halfDay };
  }

  function phase(elevation, hourAngle) {
    if (elevation > 8) return "day";
    if (elevation > -1) return hourAngle < 0 ? "sunrise" : "sunset";
    if (elevation > -9) return hourAngle < 0 ? "dawn" : "dusk";
    return "night";
  }

  /* Moon: phase from a known new moon; it trails the sun by its phase. */
  function moon(date) {
    const age = ((((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) / 29.530588853) % 1 + 1) % 1;
    return { age, light: (1 - Math.cos(2 * Math.PI * age)) / 2 };
  }

  function seeded(text) {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    let t = h >>> 0;
    return () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }

  /* A skyline that is the same every time for the same city, different for every city. */
  function skyline(svg, city) {
    const r = seeded(city), W = 1000, H = 100, NS = "http://www.w3.org/2000/svg";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    const body = document.createElementNS(NS, "path"), lit = document.createElementNS(NS, "path");
    let d = "", w = "", x = 0;
    const f = (n) => n.toFixed(1);
    while (x < W) {
      const bw = 12 + r() * 30, tall = r() < 0.14, bh = tall ? 38 + r() * 30 : 10 + r() * 26;
      let top = H - bh;
      d += `M${f(x)} ${H}V${f(top)}H${f(x + bw)}V${H}Z`;
      if (tall && r() < 0.65) {
        const tw = bw * (0.42 + r() * 0.3), th = 6 + r() * 12, tx = x + (bw - tw) / 2;
        d += `M${f(tx)} ${f(top)}V${f(top - th)}H${f(tx + tw)}V${f(top)}Z`;
        top -= th;
        if (r() < 0.6) d += `M${f(x + bw / 2 - 0.6)} ${f(top)}v${f(-5 - r() * 9)}h1.2v${f(5 + r() * 9)}Z`;
      }
      for (let wy = H - bh + 4; wy < H - 5; wy += 6) for (let wx = x + 3; wx < x + bw - 4; wx += 5) if (r() < 0.18) w += `M${f(wx)} ${f(wy)}h2v2.4h-2Z`;
      x += bw + (r() < 0.35 ? 2 + r() * 12 : 0.6);
    }
    body.setAttribute("d", d);
    lit.setAttribute("d", w);
    lit.setAttribute("class", "sky-windows");
    svg.replaceChildren(body, lit);
  }

  /* Stars as box-shadows on one element (cheap to draw). */
  function stars(el, city) {
    const r = seeded(city + "*"), list = [];
    for (let i = 0; i < 70; i++) list.push(`${(r() * 100).toFixed(2)}cqw ${(r() * 70).toFixed(2)}cqh 0 ${r() < 0.2 ? 1 : 0}px rgba(255,255,255,${(0.35 + r() * 0.6).toFixed(2)})`);
    el.style.boxShadow = list.join(",");
  }

  function mount(root, opts) {
    const { lat, lon, timezone, city, lang, label, onDraw } = opts;
    const $ = (s) => root.querySelector(s);
    skyline($(".sky-skyline"), city);
    stars($(".sky-stars"), city);
    const timeFmt = (() => { try { return new Intl.DateTimeFormat(lang, { timeZone: timezone, hour: "2-digit", minute: "2-digit" }); } catch (_) { return null; } })();
    let playing = 0, live = 0;

    function draw(date) {
      const s = sun(date, lat, lon), p = palette(s.elevation), st = root.style, set = (k, v) => st.setProperty(k, v);
      set("--g1", rgb(p[1])); set("--g2", rgb(p[2])); set("--g3", rgb(p[3]));
      set("--skyline", rgb(p[4])); set("--ground", rgb(p[5]));
      set("--cloud", rgb(p[6])); set("--cloud-op", p[7].toFixed(2));
      set("--night", clamp((-2 - s.elevation) / 8, 0, 1).toFixed(2));
      set("--windows", clamp((3 - s.elevation) / 7, 0, 1).toFixed(2));
      const half = s.halfDay < 1 ? 90 : s.halfDay, low = clamp(1 - s.elevation / 10, 0, 1);
      set("--sun-x", clamp(50 + 38 * s.hourAngle / half, 2, 98).toFixed(2));
      set("--sun-y", (90 - 74 * Math.pow(Math.max(0, Math.sin(s.elevation * RAD)), 0.75)).toFixed(2));
      set("--sun-op", s.elevation > -1.5 ? "1" : "0");
      set("--sun", rgb([255, 246 - 67 * low, 216 - 126 * low]));
      set("--glow", `rgba(255,${Math.round(244 - 94 * low)},${Math.round(200 - 120 * low)},.58)`);
      const m = moon(date);
      let mha = s.hourAngle - m.age * 360;
      mha = ((mha + 540) % 360) - 180;
      const mel = Math.asin(Math.cos(lat * RAD) * Math.cos(mha * RAD)) / RAD;
      set("--moon-x", clamp(50 + 38 * mha / 90, 2, 98).toFixed(2));
      set("--moon-y", (90 - 74 * Math.pow(Math.max(0, Math.sin(mel * RAD)), 0.75)).toFixed(2));
      set("--moon-op", mel > 1 && m.light > 0.04 ? (0.28 + 0.72 * clamp((2 - s.elevation) / 8, 0, 1)).toFixed(2) : "0");
      const shade = $(".sky-moon-shade");
      if (shade) shade.setAttribute("cx", (m.age < 0.5 ? 10 - 18 * m.light : 10 + 18 * m.light).toFixed(1));
      const clock = $(".sky-clock");
      if (clock && timeFmt) clock.textContent = timeFmt.format(date);
      const ph = phase(s.elevation, s.hourAngle);
      const phaseEl = $(".sky-phase");
      if (phaseEl) phaseEl.textContent = label("sky.phase." + ph);
      if (onDraw) onDraw(p, s.elevation);
      return s;
    }

    function tick() { draw(new Date()); }
    function start() { tick(); clearInterval(live); live = setInterval(tick, 60000); }

    /* Time-lapse: one full day in about 14 seconds, then back to the live sky. */
    function play(button) {
      if (playing) { cancelAnimationFrame(playing); playing = 0; root.classList.remove("is-playing"); start(); if (button) button.textContent = label("sky.play"); return; }
      clearInterval(live);
      root.classList.add("is-playing");
      if (button) button.textContent = label("sky.stop");
      const t0 = performance.now(), base = new Date(), DUR = 14000;
      const step = (now) => {
        const k = (now - t0) / DUR;
        if (k >= 1) { playing = 0; root.classList.remove("is-playing"); if (button) button.textContent = label("sky.play"); start(); return; }
        draw(new Date(base.getTime() + k * 864e5));
        playing = requestAnimationFrame(step);
      };
      playing = requestAnimationFrame(step);
    }

    start();
    return { draw, play };
  }

  return { mount, sun, palette, phase, rgb, clamp, seeded };
})();
