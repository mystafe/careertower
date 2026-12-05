/* CareerTower · app.js
   Renders the portal from PORTAL_DATA (built by scripts/build_portal.py) and PORTAL_STRINGS (UI labels).
   Every piece of workspace content goes through esc() or textContent; links must use the secure web protocol. */
(() => {
  const D = PORTAL_DATA, S = PORTAL_STRINGS, root = document.documentElement;
  if (!D) return;
  const $ = (id) => document.getElementById(id);
  const t = (key, vars) => {
    let s = S[key] ?? key;
    if (vars) for (const k of Object.keys(vars)) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => { try { return new URL(u).protocol === "https:" ? u : ""; } catch (_) { return ""; } };
  /* Company names are proper nouns: uppercase them by their own script, not the page language
     (a Turkish page would otherwise turn "Pixel Labs" into "PİXEL LABS"). */
  const upper = (name) => String(name ?? "").toLocaleUpperCase(/[çğıöşüİ]/i.test(name) ? "tr" : "en");
  const lang = D.lang || "en";
  const still = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; } })();
  const today = (() => { if (D.pinned_today) return new Date(D.pinned_today + "T12:00:00"); const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12); })();
  const settings = D.settings || {}, target = settings.target || {}, home = settings.home || {};
  const profile = D.profile || {}, prefs = D.preferences || {};
  const jobs = D.jobs || [], apps = D.applications || [], scans = D.scans || [], letters = D.letters || {};
  const followups = D.followups || {}, CVS = D.cv_strings || {};
  const cvT = (key) => CVS[key] ?? S[key] ?? key;

  /* ---------- state kept in this browser ---------- */
  const KEY = "careertower:" + D.workspace_id;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })();
  const state = Object.assign({ marks: {}, notes: "", exportedSnap: "", theme: "auto", paused: false, filter: "open", sort: "fit", selected: null, doc: "cv" }, saved);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* private mode: page still works */ } };

  /* ---------- formatting ---------- */
  const dayFmt = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" });
  const monthFmt = new Intl.DateTimeFormat(lang, { month: "short", year: "numeric" });
  const asDate = (iso) => new Date(iso + "T12:00:00");
  const fmtDay = (iso) => (iso ? dayFmt.format(asDate(iso)) : "");
  const daysFrom = (iso) => Math.round((asDate(iso) - today) / 864e5);
  const ago = (iso) => { const n = -daysFrom(iso); return n <= 0 ? t("scan.today") : n === 1 ? t("scan.yesterday") : t("scan.days_ago", { n }); };
  const money = (v, cur) => { try { return new Intl.NumberFormat(lang, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(v); } catch (_) { return v + " " + cur; } };

  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });

  /* ---------- derived ---------- */
  const STAGES = ["applied", "screening", "interview", "offer", "accepted"];
  const PROGRESS = { none: 6, applied: 28, screening: 46, interview: 66, offer: 88, accepted: 100 };
  const appByJob = Object.fromEntries(apps.map((a) => [a.job_id, a]));
  const jobById = Object.fromEntries(jobs.map((j) => [j.id, j]));
  const lastScan = scans[scans.length - 1];
  const newIds = new Set(lastScan ? lastScan.new || [] : []);
  const stageRank = (s) => STAGES.indexOf(s);
  /* A mark is "merged" once the workspace itself says the same thing; then the browser copy is dropped. */
  const merged = (id, m) => (m === "applied" && appByJob[id]) || (m === "skip" && jobById[id] && jobById[id].status === "skipped");
  for (const [id, m] of Object.entries(state.marks)) if (merged(id, m) || !jobById[id]) delete state.marks[id];

  function jobState(j) {
    const a = appByJob[j.id], mark = state.marks[j.id];
    if (a) return a.stage || "applied";
    if (mark === "applied") return "applied";
    if (mark === "skip") return "skipped";
    return j.status || "open";
  }
  const isApplied = (s) => STAGES.includes(s) || s === "no-reply";
  const isClosed = (s) => ["closed", "skipped", "rejected", "withdrawn"].includes(s);
  const stateLabel = (s) => (S["stage." + s] ? t("stage." + s) : t("job.status." + s));

  /* ---------- small helpers ---------- */
  let toastTimer = 0;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), 2400);
  }

  function countUp(el, to) {
    if (still || root.classList.contains("paused") || !to) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 900;
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* Departure-board flip: letters scramble, then settle left to right. */
  function flip(el, delay = 0) {
    if (still || root.classList.contains("paused")) return;
    const final = el.textContent, A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (!final.trim()) return;
    el.setAttribute("aria-label", final);
    const start = performance.now() + delay, dur = 420 + final.length * 16;
    let lastStep = 0;
    const step = (now) => {
      if (now < start) { requestAnimationFrame(step); return; }
      if (now - lastStep < 45) { requestAnimationFrame(step); return; }
      lastStep = now;
      const k = (now - start) / dur, settled = Math.floor(k * final.length);
      if (k >= 1) { el.textContent = final; el.removeAttribute("aria-label"); return; }
      el.textContent = [...final].map((ch, i) => (i < settled || ch === " " ? ch : (ch === ch.toLowerCase() ? A[(Math.random() * 26) | 0].toLowerCase() : A[(Math.random() * 26) | 0]))).join("");
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- tools: motion and theme ---------- */
  const THEMES = ["auto", "dark", "light"];
  function applyTheme() {
    if (state.theme === "auto") delete root.dataset.theme; else root.dataset.theme = state.theme;
    $("theme").textContent = "◐ " + t("theme." + state.theme);
    $("theme").setAttribute("aria-label", t("tools.theme") + ": " + t("theme." + state.theme));
  }
  function applyMotion() {
    root.classList.toggle("paused", !!state.paused);
    $("motion").textContent = state.paused ? "▶ " + t("tools.motion.play") : "❚❚ " + t("tools.motion.pause");
    $("motion").setAttribute("aria-pressed", state.paused ? "true" : "false");
  }
  $("theme").addEventListener("click", () => { state.theme = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length]; applyTheme(); save(); });
  $("motion").addEventListener("click", () => { state.paused = !state.paused; applyMotion(); save(); });
  applyTheme();
  applyMotion();

  /* ---------- sky ---------- */
  const skyEl = $("sky");
  skyEl.setAttribute("aria-label", t("sky.label", { city: target.city || "" }));
  skyEl.querySelector(".sky-code").textContent = target.iata || "";
  skyEl.querySelector(".sky-city").textContent = target.city || "";
  const playBtn = $("sky-play");
  playBtn.textContent = t("sky.play");
  let sky = null;
  if (typeof target.lat === "number" && typeof target.lon === "number") {
    sky = Sky.mount(skyEl, { lat: target.lat, lon: target.lon, timezone: target.timezone, city: target.city || "", lang, label: t, onDraw: (p, e) => Ambience.tint(p, e) });
    playBtn.addEventListener("click", () => sky.play(playBtn));
  } else playBtn.hidden = true;

  /* ---------- boarding pass ---------- */
  function renderTicket() {
    const active = apps.filter((a) => STAGES.includes(a.stage));
    const marked = Object.values(state.marks).includes("applied") ? "applied" : "none";
    const best = active.reduce((b, a) => (stageRank(a.stage) > stageRank(b) ? a.stage : b), marked);
    const next = active.filter((a) => a.due && a.next_step).sort((a, b) => a.due.localeCompare(b.due))[0];
    const role = (prefs.roles || [])[0] || profile.headline || "";
    const boarding = prefs.start ? monthFmt.format(asDate(prefs.start.length === 7 ? prefs.start + "-01" : prefs.start)) : t("ticket.flexible");
    const p = PROGRESS[best] ?? 6;
    const due = next ? daysFrom(next.due) : null;
    $("ticket").innerHTML = `
      <div class="ticket-main">
        <p class="eyebrow" id="ticket-title">${esc(t("ticket.eyebrow"))}</p>
        <div class="route">
          <div class="port"><span class="lbl">${esc(t("ticket.from"))}</span><b class="code">${esc(home.iata || "···")}</b><span class="city">${esc(home.city || "")}</span></div>
          <div class="path" style="--p:${p}%"><i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg></div>
          <div class="port to"><span class="lbl">${esc(t("ticket.to"))}</span><b class="code">${esc(target.iata || "···")}</b><span class="city">${esc(target.city || "")}</span></div>
        </div>
        <dl class="fields">
          <div><dt>${esc(t("ticket.passenger"))}</dt><dd>${esc(profile.name || "")}</dd></div>
          <div><dt>${esc(t("ticket.flight"))}</dt><dd>${esc(role)}</dd></div>
          <div><dt>${esc(t("ticket.boarding"))}</dt><dd>${esc(boarding)}</dd></div>
          <div><dt>${esc(t("ticket.status"))}</dt><dd><span class="stage s-${esc(best)}">${esc(t("stage." + best))}</span></dd></div>
        </dl>
        <p class="journey">${esc(t("ticket.progress", { p }))}</p>
      </div>
      <div class="ticket-stub">
        <p class="eyebrow">${esc(t("ticket.next"))}</p>
        ${next ? `<p class="next"><b>${esc(next.next_step)}</b><span>${esc(next.company)} · <span class="${due < 0 ? "late" : ""}">${esc(due < 0 ? t("passport.overdue") : fmtDay(next.due))}</span></span></p>`
               : `<p class="next"><b>${esc(t("ticket.none"))}</b></p>`}
        <div class="barcode" aria-hidden="true"></div>
        <p class="code-line">${esc(D.portal_name || "CareerTower")} · ${esc(home.iata || "···")}–${esc(target.iata || "···")}</p>
      </div>`;
    if (!still) requestAnimationFrame(() => { const path = $("ticket").querySelector(".path"); if (path) path.classList.add("go"); });
  }

  /* ---------- gauges ---------- */
  function renderGauges() {
    const open = jobs.filter((j) => jobState(j) === "open" && (j.fit ?? 0) >= 60).length;
    const goal = prefs.weekly_goal || 3;
    const week = apps.filter((a) => a.applied && daysFrom(a.applied) > -7 && daysFrom(a.applied) <= 0).length;
    const interviews = apps.filter((a) => a.stage === "interview").length;
    const offers = apps.filter((a) => a.stage === "offer" || a.stage === "accepted").length;
    const ring = Math.min(1, week / goal);
    const card = (n, label, hint, extra = "") => `<div class="gauge">${extra}<b class="num" data-n="${n}">0</b><span class="g-label">${esc(label)}</span><span class="g-hint">${esc(hint)}</span></div>`;
    $("gauges").setAttribute("aria-label", t("gauge.open") + ", " + t("gauge.week") + ", " + t("gauge.interviews") + ", " + t("gauge.offers"));
    $("gauges").innerHTML =
      card(open, t("gauge.open"), t("gauge.open_hint")) +
      card(week, t("gauge.week"), t("gauge.week_hint", { n: week, goal }), `<svg class="ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5"/><circle class="ring-on" cx="18" cy="18" r="15.5" style="--k:${ring.toFixed(3)}"/></svg>`) +
      card(interviews, t("gauge.interviews"), t("gauge.interviews_hint")) +
      card(offers, t("gauge.offers"), t("gauge.offers_hint"));
    $("gauges").querySelectorAll(".num").forEach((el) => countUp(el, +el.dataset.n));
  }

  /* ---------- departures board ---------- */
  const FILTERS = ["all", "open", "applied", "closed"];
  function renderFilters() {
    $("board-filter").setAttribute("aria-label", t("board.filter"));
    $("board-filter").innerHTML = FILTERS.map((f) => `<button type="button" class="chip" data-f="${f}" aria-pressed="${state.filter === f}">${esc(t("board.filter." + f))}</button>`).join("");
    $("board-sort").innerHTML = ["fit", "new"].map((s) => `<option value="${s}"${state.sort === s ? " selected" : ""}>${esc(t("board.sort." + s))}</option>`).join("");
  }
  $("board-filter").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; state.filter = b.dataset.f; save(); renderFilters(); renderBoard(); });
  $("board-sort").addEventListener("change", (e) => { state.sort = e.target.value; save(); renderBoard(); });

  function visibleJobs() {
    const list = jobs.filter((j) => {
      const s = jobState(j);
      if (state.filter === "open") return s === "open";
      if (state.filter === "applied") return isApplied(s);
      if (state.filter === "closed") return isClosed(s);
      return true;
    });
    return list.sort(state.sort === "new"
      ? (a, b) => (b.first_seen || "").localeCompare(a.first_seen || "") || (b.fit ?? 0) - (a.fit ?? 0)
      : (a, b) => (b.fit ?? 0) - (a.fit ?? 0));
  }

  let boardFlipped = false;
  function renderBoard() {
    const list = visibleJobs();
    const head = `<div class="row head" aria-hidden="true"><span></span><span>${esc(t("board.col.company"))}</span><span class="c-role">${esc(t("board.col.role"))}</span><span>${esc(t("board.col.fit"))}</span><span>${esc(t("board.col.status"))}</span></div>`;
    if (!list.length) { $("board").innerHTML = head + `<p class="empty">${esc(t("board.empty"))}</p>`; return; }
    $("board").innerHTML = head + list.map((j) => {
      const s = jobState(j), fit = j.fit == null ? "--" : String(j.fit).padStart(2, "0");
      return `<button type="button" class="row${state.selected === j.id ? " on" : ""}" data-id="${esc(j.id)}" aria-pressed="${state.selected === j.id}">
        <span class="lamp s-${esc(s)}" aria-hidden="true"></span>
        <span class="c-company"><span class="txt">${esc(upper(j.company))}</span>${newIds.has(j.id) ? `<em class="new">${esc(t("job.new"))}</em>` : ""}</span>
        <span class="c-role">${esc(j.title)}</span>
        <span class="c-fit" aria-label="${esc(t("board.col.fit"))} ${esc(j.fit ?? "")}">${[...fit].map((d) => `<i>${esc(d)}</i>`).join("")}</span>
        <span class="c-status s-${esc(s)}">${esc(stateLabel(s))}</span>
      </button>`;
    }).join("");
    if (!boardFlipped) { boardFlipped = true; $("board").querySelectorAll(".row:not(.head) .c-company .txt").forEach((el, i) => { if (i < 10) flip(el, 120 + i * 60); }); }
  }
  $("board").addEventListener("click", (e) => {
    const r = e.target.closest(".row[data-id]");
    if (!r) return;
    select(r.dataset.id, true);
  });

  function select(id, scroll) {
    state.selected = id; save();
    $("board").querySelectorAll(".row[data-id]").forEach((r) => { const on = r.dataset.id === id; r.classList.toggle("on", on); r.setAttribute("aria-pressed", on); });
    renderDetail();
    if (scroll) $("detail").scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }

  /* ---------- job detail ---------- */
  function renderDetail() {
    const j = jobById[state.selected];
    if (!j) { $("detail").innerHTML = `<p class="eyebrow">${esc(t("detail.eyebrow"))}</p><p class="muted">${esc(t("detail.pick"))}</p>`; return; }
    const s = jobState(j), app = appByJob[j.id], url = safeUrl(j.url), letter = letters[j.id];
    const floor = prefs.salary_floor;
    let salary = `<span class="chip-s">${esc(t("detail.salary.none"))}</span>`;
    if (j.salary_min || j.salary_max) {
      const range = [j.salary_min, j.salary_max].filter(Boolean).map((v) => money(v, j.salary_currency || target.currency || "EUR")).join(" – ");
      const per = j.salary_period ? " " + t("salary.period." + j.salary_period) : "";
      const src = j.salary_source ? ` · ${t("detail.salary." + j.salary_source)}` : "";
      const low = floor && floor.currency === j.salary_currency && floor.period === j.salary_period && (j.salary_max || j.salary_min) < floor.min;
      salary = `<span class="chip-s${low ? " warn" : ""}">${esc(range + per + src)}${low ? ` · ${esc(t("detail.below_floor"))}` : ""}</span>`;
    }
    const markSel = app ? "" : `
      <label class="mark"><span>${esc(t("detail.mark"))}</span>
        <select id="mark">${["none", "applied", "skip"].map((m) => `<option value="${m}"${(state.marks[j.id] || "none") === m ? " selected" : ""}>${esc(t("detail.mark." + m))}</option>`).join("")}</select>
      </label>`;
    $("detail").innerHTML = `
      <div class="detail-head">
        <div>
          <p class="eyebrow">${esc(t("detail.eyebrow"))}</p>
          <h2>${esc(j.title)}</h2>
          <p class="company">${esc(j.company)}${j.location ? ` · ${esc(j.location)}` : ""}</p>
        </div>
        <div class="fit-dial" style="--fit:${j.fit ?? 0}" role="img" aria-label="${esc(t("detail.fit"))} ${esc(j.fit ?? "")}"><b>${esc(j.fit ?? "--")}</b><span>${esc(t("detail.fit"))}</span></div>
      </div>
      <div class="chips-s">
        <span class="chip-s s-${esc(s)}">${esc(stateLabel(s))}</span>
        ${j.work_mode ? `<span class="chip-s">${esc(t("mode." + j.work_mode))}</span>` : ""}
        ${j.priority ? `<span class="chip-s">${esc(t("detail.priority", { n: j.priority }))}</span>` : ""}
        ${salary}
        ${j.first_seen ? `<span class="chip-s">${esc(t("detail.seen", { date: fmtDay(j.first_seen) }))}</span>` : ""}
      </div>
      <div class="detail-grid">
        <div class="detail-text">
          ${j.fit_reason ? `<h3>${esc(t("detail.why"))}</h3><p>${esc(j.fit_reason)}</p>` : ""}
          ${j.company_note ? `<h3>${esc(t("detail.company"))}</h3><p>${esc(j.company_note)}</p>` : ""}
          ${j.notes || (app && app.notes) ? `<h3>${esc(t("detail.notes"))}</h3><p>${esc([j.notes, app && app.notes].filter(Boolean).join(" · "))}</p>` : ""}
          <div class="actions">
            ${url ? `<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t("detail.open"))} ↗</a>` : ""}
            ${markSel}
          </div>
        </div>
        <div class="letter">
          <div class="letter-head"><h3>${esc(t("detail.letter"))}</h3>${letter ? `<button type="button" class="btn" id="copy-letter">${esc(t("detail.copy"))}</button>` : ""}</div>
          ${letter ? `<pre id="letter-text" tabindex="0">${esc(letter)}</pre>` : `<p class="muted">${esc(t("detail.no_letter", { company: j.company }))}</p>`}
        </div>
      </div>`;
    const mark = $("mark");
    if (mark) mark.addEventListener("change", () => {
      if (mark.value === "none") delete state.marks[j.id]; else state.marks[j.id] = mark.value;
      save(); renderAll(false); toast(t("notes.saved"));
    });
    const copy = $("copy-letter");
    if (copy) copy.addEventListener("click", () => {
      const done = () => { copy.textContent = t("detail.copied"); setTimeout(() => { copy.textContent = t("detail.copy"); }, 1600); };
      const fallback = () => { const r = document.createRange(); r.selectNodeContents($("letter-text")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast(t("detail.copy_failed")); };
      try { navigator.clipboard.writeText(letter).then(done, fallback); } catch (_) { fallback(); }
    });
  }

  /* ---------- passport ---------- */
  function renderPassport() {
    const stamps = apps.slice().sort((a, b) => (b.applied || "").localeCompare(a.applied || ""));
    const pending = Object.entries(state.marks).filter(([id, m]) => m === "applied" && !appByJob[id] && jobById[id]);
    const r = Sky.seeded(D.workspace_id + "stamps");
    const stamp = (company, stage, date, extra = "") => `<div class="stamp s-${esc(stage)}${extra}" style="--r:${(r() * 16 - 8).toFixed(1)}deg"><b>${esc(upper(company))}</b><span>${esc(t("stage." + stage))}</span><em>${esc(date)}</em></div>`;
    const due = apps.filter((a) => STAGES.includes(a.stage) && a.due && a.next_step && daysFrom(a.due) <= 3).sort((a, b) => a.due.localeCompare(b.due));
    $("passport").innerHTML = `
      <div class="block-head"><p class="eyebrow">${esc(t("passport.eyebrow"))}</p><h2 class="flip" id="passport-title">${esc(t("passport.title"))}</h2></div>
      ${stamps.length || pending.length
        ? `<div class="stamps">${stamps.map((a) => stamp(a.company, a.stage || "applied", fmtDay(a.applied))).join("")}${pending.map(([id]) => stamp(jobById[id].company, "applied", "· · ·", " pending")).join("")}</div>`
        : `<p class="muted">${esc(t("passport.empty"))}</p>`}
      <h3>${esc(t("passport.followups"))}</h3>
      ${due.length ? `<ul class="followups">${due.map((a) => { const n = daysFrom(a.due); return `<li><span class="when${n < 0 ? " late" : ""}">${esc(n < 0 ? t("passport.overdue") : t("passport.due", { date: fmtDay(a.due) }))}</span><span>${esc(a.next_step)}</span><b>${esc(a.company)}</b></li>`; }).join("")}</ul>`
                   : `<p class="muted">${esc(t("passport.none_due"))}</p>`}`;
  }

  /* ---------- last scan ---------- */
  function renderScan() {
    const head = `<div class="block-head"><p class="eyebrow">${esc(t("scan.eyebrow"))}</p><h2 class="flip" id="scan-title">${esc(t("scan.title"))}</h2></div>`;
    if (!lastScan) { $("scan").innerHTML = head + `<p class="muted">${esc(t("scan.never"))}</p>`; return; }
    const fresh = (lastScan.new || []).map((id) => jobById[id]).filter(Boolean);
    const older = scans.slice(0, -1).reverse();
    $("scan").innerHTML = head + `
      <div class="radar" aria-hidden="true"><i class="sweep"></i>${fresh.map((_, i) => `<b style="--a:${(i * 137) % 360}deg;--d:${0.35 + ((i * 29) % 50) / 100}"></b>`).join("")}</div>
      <p class="scan-when"><b>${esc(fmtDay(lastScan.date))}</b> · ${esc(ago(lastScan.date))}</p>
      ${lastScan.summary ? `<p>${esc(lastScan.summary)}</p>` : ""}
      <p class="lbl">${esc(t("scan.sources"))}</p>
      <div class="chips-s">${(lastScan.sources || []).map((s) => `<span class="chip-s">${esc(s)}</span>`).join("")}</div>
      <p class="lbl">${esc(t("scan.new"))}</p>
      ${fresh.length ? `<ul class="fresh">${fresh.map((j) => `<li><button type="button" class="link" data-id="${esc(j.id)}">${esc(j.company)} · ${esc(j.title)}</button><span class="fit-s">${esc(j.fit ?? "")}</span></li>`).join("")}</ul>` : `<p class="muted">${esc(t("scan.none_new"))}</p>`}
      ${older.length ? `<details><summary>${esc(t("scan.history"))}</summary><ul class="history">${older.map((s) => `<li><b>${esc(fmtDay(s.date))}</b> ${esc(s.summary || "")}</li>`).join("")}</ul></details>` : ""}`;
  }
  $("scan").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (!b) return; state.filter = "all"; renderFilters(); renderBoard(); select(b.dataset.id, true); });

  /* ---------- notes and export ---------- */
  const snapshot = () => JSON.stringify({ marks: state.marks, notes: state.notes });
  const pendingCount = () => Object.keys(state.marks).length + (state.notes.trim() ? 1 : 0);
  function renderNotes() {
    $("notes").innerHTML = `
      <div class="block-head"><p class="eyebrow">${esc(t("notes.eyebrow"))}</p><h2 class="flip" id="notes-title">${esc(t("notes.title"))}</h2></div>
      <label class="sr" for="notes-text">${esc(t("notes.label"))}</label>
      <textarea id="notes-text" rows="5" placeholder="${esc(t("notes.placeholder"))}"></textarea>
      <div class="notes-bar">
        <span class="pending" id="pending"></span>
        <div class="actions"><button type="button" class="btn" id="copy-changes">${esc(t("notes.copy"))}</button><button type="button" class="btn primary" id="export">${esc(t("notes.export"))}</button></div>
      </div>
      <p class="muted small">${esc(t("notes.hint"))}</p>`;
    const ta = $("notes-text");
    ta.value = state.notes || "";
    let timer = 0;
    ta.addEventListener("input", () => { state.notes = ta.value; clearTimeout(timer); timer = setTimeout(() => { save(); updatePending(); }, 400); });
    $("export").addEventListener("click", exportChanges);
    $("copy-changes").addEventListener("click", () => {
      const text = changesJson();
      try { navigator.clipboard.writeText(text).then(() => { markExported(); toast(t("detail.copied")); }, () => toast(t("detail.copy_failed"))); } catch (_) { toast(t("detail.copy_failed")); }
    });
    updatePending();
  }
  function updatePending() {
    const n = pendingCount(), el = $("pending");
    if (!el) return;
    if (n && snapshot() === state.exportedSnap) { el.textContent = t("notes.waiting"); el.classList.add("on"); return; }
    const form = (() => { try { return new Intl.PluralRules(lang).select(n); } catch (_) { return "other"; } })();
    el.textContent = n ? t(S["notes.pending." + form] ? "notes.pending." + form : "notes.pending.other", { n }) : t("notes.clean");
    el.classList.toggle("on", !!n);
  }
  const changesJson = () => JSON.stringify({ careertower_changes: 1, workspace_id: D.workspace_id, exported: new Date().toISOString(), marks: state.marks, notes: state.notes }, null, 2);
  function markExported() { state.exportedSnap = snapshot(); save(); updatePending(); }
  function exportChanges() {
    const blob = new Blob([changesJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `careertower-changes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    markExported();
    toast(t("notes.exported"));
  }

  /* ---------- documents: the CV (built from the profile) and every letter, to read, copy or print ---------- */
  const cvDate = (v) => {
    if (!v) return cvT("cv.present");
    if (/^\d{4}-\d{2}/.test(v)) { try { return new Intl.DateTimeFormat(D.cv_lang || lang, { month: "short", year: "numeric" }).format(asDate(v.slice(0, 7) + "-01")); } catch (_) { return v; } }
    return String(v);
  };
  function cvHtml() {
    const p = profile, c = p.contact || {};
    const contact = [c.email, c.phone, p.location, ...(p.links || []).map((l) => l.url)].filter(Boolean);
    const sec = (key, body) => (body ? `<section><h4>${esc(cvT(key))}</h4>${body}</section>` : "");
    const exp = (p.experience || []).map((x) => `
      <div class="cv-job"><p class="cv-row"><span><b>${esc(x.title)}</b> · ${esc(x.company)}</span><span class="cv-dates">${esc(cvDate(x.start))} – ${esc(cvDate(x.end))}</span></p>
      ${(x.highlights || []).length ? `<ul>${x.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}</div>`).join("");
    const langs = (p.languages || []).map((l) => (typeof l === "string" ? l : `${l.name}${l.level ? " (" + l.level + ")" : ""}`)).join(" · ");
    const edu = (p.education || []).map((e) => `<p>${esc([e.degree, e.school, e.year].filter(Boolean).join(", "))}</p>`).join("");
    return `<article class="cv" lang="${esc(D.cv_lang || lang)}">
      <header><h3 class="cv-name">${esc(p.name)}</h3>${p.headline ? `<p class="cv-headline">${esc(p.headline)}</p>` : ""}${contact.length ? `<p class="cv-contact">${esc(contact.join(" · "))}</p>` : ""}</header>
      ${sec("cv.summary", p.summary ? `<p>${esc(p.summary)}</p>` : "")}
      ${sec("cv.experience", exp)}
      ${sec("cv.skills", (p.skills || []).length ? `<p>${esc(p.skills.join(" · "))}</p>` : "")}
      ${sec("cv.languages", langs ? `<p>${esc(langs)}</p>` : "")}
      ${sec("cv.education", edu)}
    </article>`;
  }
  function cvText() {
    const p = profile, c = p.contact || {}, out = [p.name, p.headline, [c.email, c.phone, p.location].filter(Boolean).join(" · "), ""];
    if (p.summary) out.push(cvT("cv.summary").toUpperCase(), p.summary, "");
    if ((p.experience || []).length) {
      out.push(cvT("cv.experience").toUpperCase());
      for (const x of p.experience) { out.push(`${x.title} · ${x.company} · ${cvDate(x.start)} – ${cvDate(x.end)}`); for (const h of x.highlights || []) out.push("- " + h); out.push(""); }
    }
    if ((p.skills || []).length) out.push(cvT("cv.skills").toUpperCase(), p.skills.join(" · "), "");
    return out.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n").trim();
  }
  function docItems() {
    const items = [{ id: "cv", kind: "cv", title: profile.name || t("docs.kind.cv"), sub: t("docs.kind.cv") }];
    for (const j of jobs) {
      if (letters[j.id]) items.push({ id: "letter:" + j.id, kind: "letter", title: j.company, sub: t("docs.letter_for", { role: j.title }), text: letters[j.id] });
      if (followups[j.id]) items.push({ id: "followup:" + j.id, kind: "followup", title: j.company, sub: t("docs.kind.followup"), text: followups[j.id] });
    }
    return items;
  }
  function renderDocuments() {
    const items = docItems();
    if (!items.some((d) => d.id === state.doc)) state.doc = "cv";
    const cur = items.find((d) => d.id === state.doc);
    $("documents").innerHTML = `
      <div class="block-head"><p class="eyebrow">${esc(t("docs.eyebrow"))}</p><h2 class="flip" id="documents-title">${esc(t("docs.title"))}</h2></div>
      <div class="docs">
        <ul class="doc-list">${items.map((d) => `<li><button type="button" data-doc="${esc(d.id)}" aria-pressed="${d.id === state.doc}"><span class="doc-kind">${esc(t("docs.kind." + d.kind))}</span><b>${esc(d.title)}</b>${d.kind === "cv" ? "" : `<span class="muted">${esc(d.sub)}</span>`}</button></li>`).join("")}
          ${items.length === 1 ? `<li class="muted small">${esc(t("docs.no_letters"))}</li>` : ""}</ul>
        <div class="doc-preview">
          <div class="doc-head"><p class="muted small">${esc(cur.kind === "cv" ? t("docs.cv_hint") : cur.sub)}</p>
            <div class="actions"><button type="button" class="btn" id="doc-copy">${esc(t("detail.copy"))}</button><button type="button" class="btn primary" id="doc-print">${esc(t("docs.print"))}</button></div></div>
          <div class="paper" id="doc-paper" tabindex="0">${cur.kind === "cv" ? cvHtml() : `<pre class="letter-text">${esc(cur.text)}</pre>`}</div>
        </div>
      </div>`;
    $("documents").querySelector(".doc-list").addEventListener("click", (e) => { const b = e.target.closest("[data-doc]"); if (!b) return; state.doc = b.dataset.doc; save(); renderDocuments(); });
    const copyBtn = $("doc-copy");
    copyBtn.addEventListener("click", () => {
      const text = cur.kind === "cv" ? cvText() : cur.text;
      const done = () => { copyBtn.textContent = t("detail.copied"); setTimeout(() => { copyBtn.textContent = t("detail.copy"); }, 1600); };
      const fallback = () => { const r = document.createRange(); r.selectNodeContents($("doc-paper")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast(t("detail.copy_failed")); };
      try { navigator.clipboard.writeText(text).then(done, fallback); } catch (_) { fallback(); }
    });
    $("doc-print").addEventListener("click", () => {
      root.classList.add("print-doc");
      const off = () => { root.classList.remove("print-doc"); removeEventListener("afterprint", off); };
      addEventListener("afterprint", off);
      try { window.print(); } catch (_) { off(); }
      setTimeout(off, 60000);
    });
  }

  /* ---------- footer ---------- */
  $("foot").innerHTML = `<span>${esc(t("footer.built", { date: fmtDay(D.built) }))}</span><span>${esc(t("footer.private"))}</span><span>${esc(t("footer.refresh"))}</span>`;

  /* ---------- go ---------- */
  function renderAll(first) {
    renderTicket(); renderGauges(); renderBoard(); renderDetail(); renderPassport(); renderScan();
    if (first) { renderNotes(); renderDocuments(); } else updatePending();
  }
  if (!state.selected || !jobById[state.selected]) {
    const top = jobs.filter((j) => jobState(j) === "open").sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0))[0];
    state.selected = top ? top.id : null;
  }
  renderFilters();
  renderAll(true);
  document.querySelectorAll(".flip").forEach((el, i) => flip(el, 200 + i * 140));
  Ambience.mount((profile.name || "") + "|" + (target.city || ""));
})();
