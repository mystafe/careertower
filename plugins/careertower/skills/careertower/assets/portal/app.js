/* CareerTower · app.js
   Renders the portal from PORTAL_DATA (built by scripts/build_portal.py) and PORTAL_STRINGS (UI labels).
   Every piece of workspace content goes through esc() or textContent; links must use the secure web protocol. */
(() => {
  const D = PORTAL_DATA, S = PORTAL_STRINGS, root = document.documentElement;
  if (!D) return;
  const $ = (id) => document.getElementById(id);
  /* {assistant} in a string is the assistant running the skill (settings.assistant: Claude, Codex, ...); without it,
     the language's generic word. A sentence that starts with it gets a capital letter. */
  const ASSISTANT = (typeof D.assistant === "string" && /^[\p{L}\p{N}_][\p{L}\p{N}_ .-]{0,29}$/u.test(D.assistant) && D.assistant) || S["assistant.default"] || "";
  const t = (key, vars) => {
    let s = S[key] ?? key;
    if (s.includes("{assistant}")) {
      const lead = s.startsWith("{assistant}");
      s = s.split("{assistant}").join(ASSISTANT);
      if (lead) s = s.charAt(0).toLocaleUpperCase(D.lang || "en") + s.slice(1);
    }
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
  const state = Object.assign({ marks: {}, notes: "", rescan: null, exportedSnap: "", theme: "auto", paused: false, filter: "open", sort: "fit", selected: null, doc: "cv" }, saved);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* private mode: page still works */ } };

  /* ---------- formatting ---------- */
  const dayFmt = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" });
  const monthFmt = new Intl.DateTimeFormat(lang, { month: "short", year: "numeric" });
  const asDate = (iso) => new Date(iso + "T12:00:00");
  const fmtDay = (iso) => (iso ? dayFmt.format(asDate(iso)) : "");
  const daysFrom = (iso) => Math.round((asDate(iso) - today) / 864e5);
  const ago = (iso) => { const n = -daysFrom(iso); return n <= 0 ? t("scan.today") : n === 1 ? t("scan.yesterday") : t("scan.days_ago", { n }); };
  /* Full dates ("Oct 30, 2026" / "30 Eki 2026") and relative days ("in 3 days" / "3 gün sonra") come from Intl,
     so every language gets its own order and month names without a table in this file. */
  const fullFmt = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" });
  const wdayFmt = new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short" });
  const fmtFull = (iso) => (iso ? fullFmt.format(asDate(iso)) : "");
  const relFmt = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const plural = (base, n) => {
    const form = (() => { try { return new Intl.PluralRules(lang).select(n); } catch (_) { return "other"; } })();
    return t(S[base + "." + form] ? base + "." + form : base + ".other", { n });
  };
  const relDay = (iso) => { const n = daysFrom(iso); return n < 0 ? plural("time.overdue", -n) : relFmt.format(n, "day"); };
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
  /* A rescan request is answered once a scan in scans.json names it. */
  if (state.rescan && scans.some((s) => s.request === state.rescan.requested)) state.rescan = null;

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
    // an open dialog sits in the top layer, so the toast moves into it to stay visible
    const host = document.querySelector("dialog[open]") || document.body;
    if (el.parentNode !== host) host.append(el);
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
  const PAGE = 10;
  let boardPage = 0;
  function renderFilters() {
    $("board-filter").setAttribute("aria-label", t("board.filter"));
    $("board-filter").innerHTML = FILTERS.map((f) => `<button type="button" class="chip" data-f="${f}" aria-pressed="${state.filter === f}">${esc(t("board.filter." + f))}</button>`).join("");
    $("board-sort").innerHTML = ["fit", "new"].map((s) => `<option value="${s}"${state.sort === s ? " selected" : ""}>${esc(t("board.sort." + s))}</option>`).join("");
  }
  $("board-filter").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; state.filter = b.dataset.f; boardPage = 0; save(); renderFilters(); renderBoard(); });
  $("board-sort").addEventListener("change", (e) => { state.sort = e.target.value; boardPage = 0; save(); renderBoard(); });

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
    const all = visibleJobs();
    const pages = Math.max(1, Math.ceil(all.length / PAGE));
    boardPage = Math.min(Math.max(0, boardPage), pages - 1);
    const from = boardPage * PAGE, list = all.slice(from, from + PAGE);
    const pager = $("board-pager");
    pager.hidden = pages < 2;
    pager.innerHTML = pages < 2 ? "" : `<button type="button" class="icon-btn" data-page="-1" aria-label="${esc(t("apps.prev_page"))}"${boardPage === 0 ? " disabled" : ""}>‹</button><span aria-live="polite">${esc(t("apps.range", { from: from + 1, to: from + list.length, n: all.length }))}</span><button type="button" class="icon-btn" data-page="1" aria-label="${esc(t("apps.next_page"))}"${boardPage >= pages - 1 ? " disabled" : ""}>›</button>`;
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
  $("board-pager").addEventListener("click", (e) => {
    const p = e.target.closest("[data-page]");
    if (!p) return;
    boardPage += Number(p.dataset.page);
    renderBoard();
    const again = $("board-pager").querySelector(`[data-page="${p.dataset.page}"]`);
    (again && !again.disabled ? again : $("board").querySelector(".row[data-id]"))?.focus();
  });
  $("board").addEventListener("click", (e) => {
    const r = e.target.closest(".row[data-id]");
    if (!r) return;
    openDetail(r.dataset.id, visibleJobs().map((j) => j.id));
  });

  /* Highlights the job on the board and, if the drawer is open, shows it there. */
  function select(id) {
    state.selected = id; save();
    $("board").querySelectorAll(".row[data-id]").forEach((r) => { const on = r.dataset.id === id; r.classList.toggle("on", on); r.setAttribute("aria-pressed", on); });
    if (dlg.open) renderDetail();
  }

  /* ---------- job detail: a drawer (native modal dialog) with ‹ › through the list it was opened from ---------- */
  const dlg = $("detail");
  let navList = [];
  function openDetail(id, list) {
    if (!jobById[id]) return;
    navList = [...new Set(list || [])].filter((x) => jobById[x]);
    state.selected = id;
    select(id);
    renderDetail();
    if (!dlg.open) { try { dlg.showModal(); } catch (_) { dlg.setAttribute("open", ""); } }
    $("detail-body").scrollTop = 0;
  }
  function navStep(d) {
    const i = navList.indexOf(state.selected), n = i + d;
    if (i < 0 || n < 0 || n >= navList.length) return;
    select(navList[n]);
    $("detail-body").scrollTop = 0;
  }
  const activeStage = (s) => STAGES.includes(s) || s === "no-reply";

  function renderDetail() {
    const j = jobById[state.selected];
    if (!j) return;
    const s = jobState(j), app = appByJob[j.id], url = safeUrl(j.url), letter = letters[j.id];
    const i = navList.indexOf(j.id), n = navList.length;
    $("detail-nav").hidden = n < 2 || i < 0;
    $("detail-pos").textContent = i < 0 ? "" : `${i + 1} / ${n}`;
    $("detail-prev").disabled = i <= 0;
    $("detail-next").disabled = i < 0 || i >= n - 1;
    $("detail-company").textContent = upper(j.company);
    $("detail-title").textContent = j.title || "";
    $("detail-meta").innerHTML = [j.location, j.work_mode && t("mode." + j.work_mode), j.source].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");

    const floor = prefs.salary_floor;
    let salary = `<span class="chip-s">${esc(t("detail.salary.none"))}</span>`;
    if (j.salary_min || j.salary_max) {
      const range = [j.salary_min, j.salary_max].filter(Boolean).map((v) => money(v, j.salary_currency || target.currency || "EUR")).join(" – ");
      const per = j.salary_period ? " " + t("salary.period." + j.salary_period) : "";
      const src = j.salary_source ? ` · ${t("detail.salary." + j.salary_source)}` : "";
      const low = floor && floor.currency === j.salary_currency && floor.period === j.salary_period && (j.salary_max || j.salary_min) < floor.min;
      salary = `<span class="chip-s${low ? " warn" : ""}">${esc(range + per + src)}${low ? ` · ${esc(t("detail.below_floor"))}` : ""}</span>`;
    }
    const cards = [];
    if (app && app.applied) cards.push(`<div class="card"><span class="eyebrow">${esc(t("detail.applied"))}</span><b><time datetime="${esc(app.applied)}">${esc(fmtFull(app.applied))}</time></b><span class="small muted">${esc(relFmt.format(daysFrom(app.applied), "day"))}</span></div>`);
    if (app && app.due && activeStage(app.stage || "applied")) {
      const late = daysFrom(app.due) < 0;
      cards.push(`<div class="card"><span class="eyebrow">${esc(t("detail.followup"))}</span><b><time datetime="${esc(app.due)}">${esc(fmtFull(app.due))}</time></b><span class="small${late ? " late" : " muted"}">${esc(relDay(app.due))}</span>${app.next_step ? `<span class="small muted clamp" title="${esc(app.next_step)}">${esc(app.next_step)}</span>` : ""}</div>`);
    }
    const dates = [[t("detail.first_seen"), j.first_seen], [t("detail.last_checked"), j.last_checked]].filter(([, v]) => v);
    $("detail-body").innerHTML = `
      <div class="drawer-top">
        <div class="chips-s">
          <span class="chip-s s-${esc(s)}">${esc(stateLabel(s))}</span>
          ${j.priority ? `<span class="chip-s">${esc(t("detail.priority", { n: j.priority }))}</span>` : ""}
          ${salary}
        </div>
        <div class="fit-dial" style="--fit:${j.fit ?? 0}" role="img" aria-label="${esc(t("detail.fit"))} ${esc(j.fit ?? "")}"><b>${esc(j.fit ?? "--")}</b><span>${esc(t("detail.fit"))}</span></div>
      </div>
      ${cards.length ? `<div class="cards">${cards.join("")}</div>` : ""}
      ${j.fit_reason ? `<section><h3>${esc(t("detail.why"))}</h3><p>${esc(j.fit_reason)}</p></section>` : ""}
      ${j.company_note ? `<section><h3>${esc(t("detail.company"))}</h3><p>${esc(j.company_note)}</p></section>` : ""}
      ${j.notes || (app && app.notes) ? `<section><h3>${esc(t("detail.notes"))}</h3><p>${esc([j.notes, app && app.notes].filter(Boolean).join(" · "))}</p></section>` : ""}
      <section class="letter">
        <h3>${esc(t("detail.letter"))}</h3>
        ${letter ? `<pre id="letter-text" tabindex="0">${esc(letter)}</pre>` : `<p class="muted">${esc(t("detail.no_letter", { company: j.company }))}</p>`}
      </section>
      ${dates.length ? `<dl class="dates">${dates.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd><time datetime="${esc(v)}">${esc(fmtFull(v))}</time></dd></div>`).join("")}</dl>` : ""}`;
    const markSel = app ? "" : `
      <label class="mark"><span>${esc(t("detail.mark"))}</span>
        <select id="mark">${["none", "applied", "skip"].map((m) => `<option value="${m}"${(state.marks[j.id] || "none") === m ? " selected" : ""}>${esc(t("detail.mark." + m))}</option>`).join("")}</select>
      </label>`;
    $("detail-foot").innerHTML = `
      ${url ? `<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t("detail.open"))} ↗</a>` : ""}
      ${markSel}
      <span class="grow"></span>
      ${letter ? `<button type="button" class="btn" id="copy-letter">${esc(t("detail.copy_letter"))}</button>` : ""}`;
  }

  $("detail-close").setAttribute("aria-label", t("detail.close"));
  $("detail-prev").setAttribute("aria-label", t("detail.prev"));
  $("detail-next").setAttribute("aria-label", t("detail.next"));
  dlg.addEventListener("click", (e) => {
    if (e.target.closest("#detail-close")) { dlg.close(); return; }
    if (e.target.closest("#detail-prev")) { navStep(-1); return; }
    if (e.target.closest("#detail-next")) { navStep(1); return; }
    const copy = e.target.closest("#copy-letter");
    if (!copy) return;
    const letter = letters[state.selected];
    const done = () => { copy.textContent = t("detail.copied"); setTimeout(() => { copy.textContent = t("detail.copy_letter"); }, 1600); };
    const fallback = () => { const pre = $("letter-text"); if (!pre) return; const r = document.createRange(); r.selectNodeContents(pre); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast(t("detail.copy_failed")); };
    try { navigator.clipboard.writeText(letter).then(done, fallback); } catch (_) { fallback(); }
  });
  dlg.addEventListener("change", (e) => {
    if (e.target.id !== "mark") return;
    const id = state.selected;
    if (e.target.value === "none") delete state.marks[id]; else state.marks[id] = e.target.value;
    save(); renderAll(false); toast(t("notes.saved"));
    const again = $("mark"); if (again) again.focus();
  });
  dlg.addEventListener("keydown", (e) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (e.target.closest("input, select, textarea") || $("detail-nav").hidden) return;
    e.preventDefault();
    navStep(e.key === "ArrowLeft" ? -1 : 1);
  });
  /* Click outside closes it: closedby="any" where supported, this where not (press and release both outside). */
  /* closedby="any" closes a dialog on a click outside it; where the browser lacks it, a press and release
     both outside the panel do the same. */
  function lightDismiss(d) {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    let pressedOutside = false;
    d.addEventListener("pointerdown", (e) => { pressedOutside = outside(e); });
    d.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e)) d.close(); });
  }
  lightDismiss(dlg);
  /* ---------- passport: stamps, then every application grouped by its follow-up day, ten or more to a page ---------- */
  const STAMP_MAX = 6;
  let appPage = 0, appKeys = [], appSize = PAGE, appTotal = 0;
  const isDone = (e) => e.stage === "rejected" || e.stage === "withdrawn";
  function appEntries() {
    const list = apps.map((a) => {
      const j = jobById[a.job_id];
      return { id: j ? j.id : null, company: a.company || (j && j.company) || "", title: a.title || (j && j.title) || "", stage: a.stage || "applied", due: a.due, next: a.next_step, applied: a.applied, pr: j && j.priority };
    });
    for (const [id, m] of Object.entries(state.marks)) {
      if (m !== "applied" || appByJob[id] || !jobById[id]) continue;
      const j = jobById[id];
      list.push({ id, company: j.company, title: j.title, stage: "applied", pending: true, pr: j.priority });
    }
    // overdue, then dated (soonest first), then no date, then closed (newest first)
    const rank = (e) => (isDone(e) ? 3 : !e.due ? 2 : daysFrom(e.due) < 0 ? 0 : 1);
    return list.sort((a, b) => rank(a) - rank(b)
      || (rank(a) < 2 ? a.due.localeCompare(b.due) : (b.applied || "").localeCompare(a.applied || ""))
      || a.company.localeCompare(b.company));
  }
  const groupOf = (e) => (isDone(e) ? ["closed", t("apps.group.closed")]
    : !e.due ? ["none", t("apps.group.none")]
    : daysFrom(e.due) < 0 ? ["late", t("apps.group.overdue")]
    : [e.due, wdayFmt.format(asDate(e.due)) + " · " + relDay(e.due)]);

  function renderPassport() {
    const stamps = apps.slice().sort((a, b) => (b.applied || "").localeCompare(a.applied || ""));
    const pending = Object.entries(state.marks).filter(([id, m]) => m === "applied" && !appByJob[id] && jobById[id]);
    const r = Sky.seeded(D.workspace_id + "stamps");
    const stamp = (company, stage, date, extra = "") => `<div class="stamp s-${esc(stage)}${extra}" style="--r:${(r() * 16 - 8).toFixed(1)}deg"><b>${esc(upper(company))}</b><span>${esc(t("stage." + stage))}</span><em>${esc(date)}</em></div>`;
    const all = [...pending.map(([id]) => stamp(jobById[id].company, "applied", "· · ·", " pending")), ...stamps.map((a) => stamp(a.company, a.stage || "applied", fmtDay(a.applied)))];
    const more = all.length - STAMP_MAX;

    const entries = appEntries();
    appKeys = entries.filter((e) => e.id).map((e) => e.id);
    appTotal = entries.length;
    const pages = Math.max(1, Math.ceil(entries.length / appSize));
    appPage = Math.min(Math.max(0, appPage), pages - 1);
    const from = appPage * appSize, shown = entries.slice(from, from + appSize);
    const counts = {};
    for (const e of entries) { const [k] = groupOf(e); counts[k] = (counts[k] || 0) + 1; }
    const row = (e) => {
      const late = e.due && !isDone(e) && daysFrom(e.due) < 0;
      const inner = `
        <span class="pr${e.pr ? " pr-" + esc(e.pr) : ""}" ${e.pr ? `title="${esc(t("detail.priority", { n: e.pr }))}"` : "aria-hidden=\"true\""}>${e.pr ? `<span class="sr">${esc(t("detail.priority", { n: e.pr }))}: </span>${esc(e.pr)}` : ""}</span>
        <span class="app-name"><b>${esc(e.company)}</b><span class="muted">${esc(e.title)}</span>${e.next && !isDone(e) ? `<span class="app-next">${esc(e.next)}</span>` : ""}</span>
        <span class="app-side"><span class="chip-s s-${esc(e.stage)}">${esc(t("stage." + e.stage))}</span>${late ? `<span class="when late">${esc(fmtDay(e.due))}</span>` : e.pending ? `<span class="when">${esc(t("apps.pending"))}</span>` : ""}</span>`;
      return `<li>${e.id ? `<button type="button" class="app-row" data-id="${esc(e.id)}">${inner}</button>` : `<div class="app-row">${inner}</div>`}</li>`;
    };
    let list = "", last = null;
    for (const e of shown) {
      const [k, label] = groupOf(e);
      if (k !== last) { list += `<li class="app-group${k === "late" ? " late" : k === "none" || k === "closed" ? " quiet" : ""}"><span>${esc(label)}</span><span>${esc(plural("apps.count", counts[k]))}</span></li>`; last = k; }
      list += row(e);
    }
    $("passport").innerHTML = `
      <div class="block-head"><p class="eyebrow">${esc(t("passport.eyebrow"))}</p><h2 class="flip" id="passport-title">${esc(t("passport.title"))}</h2></div>
      ${all.length ? `<div class="stamps">${all.slice(0, STAMP_MAX).join("")}${more > 0 ? `<span class="stamp-more">${esc(t("passport.more", { n: more }))}</span>` : ""}</div>`
        : `<p class="muted">${esc(t("passport.empty"))}</p>`}
      ${entries.length ? `<div class="apps-head"><h3>${esc(t("apps.title"))}</h3>${rescanBtn}</div>
      <ul class="apps">${list}</ul>
      ${pages > 1 ? `<div class="pager"><button type="button" class="icon-btn" data-page="-1" aria-label="${esc(t("apps.prev_page"))}"${appPage === 0 ? " disabled" : ""}>‹</button><span aria-live="polite">${esc(t("apps.range", { from: from + 1, to: from + shown.length, n: entries.length }))}</span><button type="button" class="icon-btn" data-page="1" aria-label="${esc(t("apps.next_page"))}"${appPage >= pages - 1 ? " disabled" : ""}>›</button></div>` : ""}` : ""}`;
  }
  $("passport").addEventListener("click", (e) => {
    const p = e.target.closest("[data-page]");
    if (p) {
      appPage += Number(p.dataset.page);
      renderPassport();
      const again = $("passport").querySelector(`[data-page="${p.dataset.page}"]`);
      (again && !again.disabled ? again : $("passport").querySelector(".app-row"))?.focus();
      return;
    }
    const b = e.target.closest(".app-row[data-id]");
    if (b) openDetail(b.dataset.id, appKeys);
  });
  /* On a wide screen the list sits beside the board and the radar. Ten rows would leave the right column
     short, so the page grows (never below ten) until the list is as tall as the left column; a narrow screen
     keeps ten. Only the first page is fitted; page turns and later pages never refit, so the ranges do not shift
     while someone pages through. */
  const wide = matchMedia("(min-width: 901px)");
  function fitApps() {
    const pass = $("passport"), dep = $("departures"), scan = $("scan");
    const beside = wide.matches && scan.offsetHeight > 0 && pass.getBoundingClientRect().left >= dep.getBoundingClientRect().right - 1;
    const first = appPage * appSize;
    const keep = document.activeElement && pass.contains(document.activeElement) ? document.activeElement.dataset.id || document.activeElement.dataset.page : null;
    let redrawn = false;
    const set = (n) => { appSize = n; appPage = Math.floor(first / n); renderPassport(); redrawn = true; };
    if (!beside) { if (appSize !== PAGE) set(PAGE); }
    // only the first page is measured: on a later page the list is short or the page is someone else's choice,
    // and a new page size would move the range (or send them back to page one)
    else if (appPage === 0 && pass.querySelector(".apps")) {
      // heights, not positions: the radar block may be stuck to the top of the screen
      const gap = parseFloat(getComputedStyle(pass.parentElement).rowGap) || 0;
      const leftH = dep.offsetHeight + gap + scan.offsetHeight;
      const rowH = () => pass.querySelector(".app-row")?.offsetHeight || 48;
      const full = () => pass.querySelectorAll(".apps .app-row").length === appSize;
      let guard = 0;
      while (guard++ < 60 && appSize < appTotal && full() && pass.offsetHeight + rowH() + 4 <= leftH) set(appSize + 1);
      while (guard++ < 120 && appSize > PAGE && pass.offsetHeight > leftH + 2) set(appSize - 1);
    }
    if (redrawn && keep) (pass.querySelector(`[data-id="${CSS.escape(keep)}"], [data-page="${CSS.escape(keep)}"]`) || pass.querySelector(".app-row"))?.focus();
  }
  {
    let timer = 0;
    const soon = () => { clearTimeout(timer); timer = setTimeout(fitApps, 120); };
    addEventListener("resize", soon);
    wide.addEventListener?.("change", soon);
    // the left column changes height with the board's filter and page, marks and the radar's folded list
    if ("ResizeObserver" in window) { const ro = new ResizeObserver(soon); ro.observe($("departures")); ro.observe($("scan")); }
    document.fonts?.ready.then(soon);
  }

  /* ---------- last scan: the radar's dots are the new jobs; closer to the middle means a better fit ---------- */
  function renderScan() {
    const head = `<div class="block-head with-tool"><div><p class="eyebrow">${esc(t("scan.eyebrow"))}</p><h2 class="flip" id="scan-title">${esc(t("scan.title"))}</h2></div>${rescanBtn}</div>`;
    const req = state.rescan ? `<p class="rescan-pending"><span>${esc(t("rescan.pending", { date: fmtDay(state.rescan.requested.slice(0, 10)) }))}</span><button type="button" class="link" id="rescan-withdraw">${esc(t("rescan.withdraw"))}</button></p>` : "";
    if (!lastScan) { $("scan").innerHTML = head + req + `<p class="muted">${esc(t("scan.never"))}</p>`; fitScan(); return; }
    const fresh = (lastScan.new || []).map((id) => jobById[id]).filter(Boolean);
    const older = scans.slice(0, -1).reverse();
    const FRESH_MAX = 6;
    const freshItem = (j) => `<li><button type="button" class="link" data-id="${esc(j.id)}">${esc(j.company)} · ${esc(j.title)}</button><span class="fit-s">${esc(j.fit ?? "")}</span></li>`;
    // at most twelve dots, the best fits, so they never pile up; the list below names every new job
    const dots = fresh.slice().sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0)).slice(0, 12);
    const dist = (fit) => Math.min(0.9, Math.max(0.18, (100 - (fit ?? 40)) / 45)).toFixed(2);
    $("scan").innerHTML = `
      <div class="scan-top">${head}
        <div class="radar"${fresh.length ? ` role="group" aria-label="${esc(t("scan.radar"))}"` : ` aria-hidden="true"`}><i class="sweep" aria-hidden="true"></i>${dots.map((j, i) => `<button type="button" class="blip" data-id="${esc(j.id)}" style="--a:${(i * 137) % 360}deg;--d:${dist(j.fit)}" title="${esc(j.company)} · ${esc(j.title)}" aria-label="${esc(t("scan.blip", { company: j.company, role: j.title, fit: j.fit ?? "--" }))}"></button>`).join("")}</div>
      </div>${req}
      <p class="scan-when"><b>${esc(fmtDay(lastScan.date))}</b> · ${esc(ago(lastScan.date))}</p>
      ${lastScan.summary ? `<p>${esc(lastScan.summary)}</p>` : ""}
      <p class="lbl">${esc(t("scan.sources"))}</p>
      <div class="chips-s">${(lastScan.sources || []).map((s) => `<span class="chip-s">${esc(s)}</span>`).join("")}</div>
      <p class="lbl">${esc(t("scan.new"))}</p>
      ${fresh.length ? `<ul class="fresh">${fresh.slice(0, FRESH_MAX).map(freshItem).join("")}</ul>${fresh.length > FRESH_MAX ? `<details class="fresh-more"><summary>${esc(t("scan.more", { n: fresh.length - FRESH_MAX }))}</summary><ul class="fresh">${fresh.slice(FRESH_MAX).map(freshItem).join("")}</ul></details>` : ""}` : `<p class="muted">${esc(t("scan.none_new"))}</p>`}
      ${older.length ? `<details><summary>${esc(t("scan.history"))}</summary><ul class="history">${older.map((s) => `<li><b>${esc(fmtDay(s.date))}</b> ${esc(s.summary || "")}</li>`).join("")}</ul></details>` : ""}`;
    fitScan();
  }
  /* The scan block follows the page only while it fits on screen; a taller one would hide its own end. */
  const fitScan = () => $("scan").classList.toggle("stick", $("scan").offsetHeight < innerHeight - 40);
  addEventListener("resize", fitScan);
  $("scan").addEventListener("toggle", fitScan, true);
  $("scan").addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    openDetail(b.dataset.id, (lastScan.new || []).filter((id) => jobById[id]));
  });
  /* ---------- rescan: ask the assistant to scan again, limited to places, roles and sources from the person's own
     preferences (all ticked at first). The request waits in this browser and leaves with the exported changes. ---------- */
  const rdlg = $("rescan");
  let rescanFrom = "#scan [data-rescan]";
  $("rescan-close").setAttribute("aria-label", t("detail.close"));
  lightDismiss(rdlg);
  function rescanGroups() {
    const uniq = (a) => [...new Set(a.map((s) => String(s ?? "").trim()).filter(Boolean))];
    const list = (v) => (Array.isArray(v) ? v : []);
    let country = "";
    try { if (target.country) country = new Intl.DisplayNames([lang], { type: "region" }).of(String(target.country).toUpperCase()) || ""; } catch (_) { country = ""; }
    const places = uniq([...list(prefs.cities), target.city, country && t("rescan.anywhere_in", { country })]);
    const roles = uniq(list(prefs.roles));
    const sources = uniq(list(prefs.platforms).filter((p) => p && p.access !== "skip").map((p) => p.name));
    return [["locations", t("rescan.where"), places], ["roles", t("rescan.roles"), roles], ["sources", t("rescan.sources"), sources]].filter((g) => g[2].length);
  }
  function rescanForm() {
    const prev = state.rescan;
    const on = (g, v) => !prev || (prev[g] || []).includes(v);
    $("rescan-form").innerHTML = rescanGroups().map(([g, label, opts]) => `
      <fieldset class="rescan-group" data-g="${g}"><legend>${esc(label)}</legend>
        <div class="rescan-all"><button type="button" class="link" data-all="1">${esc(t("rescan.all"))}</button><button type="button" class="link" data-all="0">${esc(t("rescan.none"))}</button></div>
        <div class="rescan-opts">${opts.map((v) => `<label class="opt"><input type="checkbox" name="${g}" value="${esc(v)}"${on(g, v) ? " checked" : ""}><span>${esc(v)}</span></label>`).join("")}</div>
      </fieldset>`).join("")
      + (apps.length ? `<label class="opt solo"><input type="checkbox" name="recheck"${!prev || prev.recheck_applied ? " checked" : ""}><span>${esc(t("rescan.recheck"))}</span></label>` : "")
      + `<div class="rescan-extra"><label for="rescan-extra">${esc(t("rescan.extra"))}</label>
        <textarea id="rescan-extra" name="extra" rows="3" maxlength="500" aria-describedby="rescan-extra-hint">${esc(prev ? prev.extra : "")}</textarea>
        <p class="muted small" id="rescan-extra-hint">${esc(t("rescan.extra_hint"))}</p></div>`;
    $("rescan-msg").textContent = "";
  }
  function openRescan(btn) {
    rescanFrom = btn.closest("#passport") ? "#passport [data-rescan]" : "#scan [data-rescan]";
    rescanForm();
    try { rdlg.showModal(); } catch (_) { rdlg.setAttribute("open", ""); }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rescan]");
    if (b) { openRescan(b); return; }
    if (e.target.closest("#rescan-withdraw")) {
      state.rescan = null; save(); renderScan(); updatePending(); toast(t("rescan.withdrawn"));
      document.querySelector("#scan [data-rescan]")?.focus();
    }
  });
  $("rescan-cancel").addEventListener("click", () => rdlg.close());
  $("rescan-close").addEventListener("click", () => rdlg.close());
  // the opener may have been drawn again while the dialog was open; give focus back to its replacement
  rdlg.addEventListener("close", () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) document.querySelector(rescanFrom)?.focus(); }));
  $("rescan-form").addEventListener("click", (e) => {
    const b = e.target.closest("[data-all]");
    if (!b) return;
    const fs = b.closest("fieldset");
    for (const c of fs.querySelectorAll("input[type=checkbox]")) c.checked = b.dataset.all === "1";
    if (b.dataset.all === "1") clearBad(fs);
  });
  const clearBad = (fs) => {
    if (!fs.classList.contains("bad")) return;
    fs.classList.remove("bad"); fs.removeAttribute("aria-describedby");
    if (!$("rescan-form").querySelector(".bad")) $("rescan-msg").textContent = "";
  };
  $("rescan-form").addEventListener("change", (e) => { const fs = e.target.closest("fieldset"); if (fs && e.target.checked) clearBad(fs); });
  $("rescan-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = $("rescan-form");
    const pick = (g) => [...f.querySelectorAll(`input[name="${g}"]:checked`)].map((c) => c.value);
    const extra = f.elements.extra.value.trim().slice(0, 500);
    // a scan needs somewhere and something to look for, unless the free text says it
    const empty = ["locations", "roles"].filter((g) => f.querySelector(`input[name="${g}"]`) && !pick(g).length);
    if (empty.length && !extra) {
      for (const g of empty) { const fs = f.querySelector(`fieldset[data-g="${g}"]`); fs.classList.add("bad"); fs.setAttribute("aria-describedby", "rescan-msg"); }
      $("rescan-msg").textContent = t("rescan.need");
      f.querySelector(`input[name="${empty[0]}"]`).focus();
      return;
    }
    const now = new Date();
    state.rescan = {
      requested: new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 19),
      locations: pick("locations"), roles: pick("roles"), sources: pick("sources"),
      recheck_applied: !!(f.elements.recheck && f.elements.recheck.checked), extra,
    };
    save();
    rdlg.close();
    renderScan(); updatePending();
    toast(t("rescan.saved"));
  });
  const rescanBtn = `<button type="button" class="btn small" data-rescan><span aria-hidden="true">↻</span> ${esc(t("rescan.button"))}</button>`;

  /* ---------- notes and export ---------- */
  const snapshot = () => JSON.stringify({ marks: state.marks, notes: state.notes, rescan: state.rescan });
  const pendingCount = () => Object.keys(state.marks).length + (state.notes.trim() ? 1 : 0) + (state.rescan ? 1 : 0);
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
  const changesJson = () => JSON.stringify(Object.assign({ careertower_changes: 1, workspace_id: D.workspace_id, exported: new Date().toISOString(), marks: state.marks, notes: state.notes }, state.rescan ? { scan_request: state.rescan } : {}), null, 2);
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
  /* Letters in three groups: drafts still waiting to be sent, letters already sent (with the stage they reached)
     and parked ones (the job was skipped or closed, with the reason from the notes). The CV stays on top. */
  function docGroups() {
    const cv = { id: "cv", kind: "cv", title: profile.name || t("docs.kind.cv"), sub: t("docs.kind.cv") };
    const g = { draft: [], sent: [], parked: [] };
    for (const j of jobs) {
      if (!letters[j.id] && !followups[j.id]) continue;
      const s = jobState(j), app = appByJob[j.id];
      const where = app || isApplied(s) ? "sent" : s === "skipped" || s === "closed" ? "parked" : "draft";
      const base = { job: j, state: s, applied: app && app.applied, reason: j.notes || "" };
      if (letters[j.id]) g[where].push({ ...base, id: "letter:" + j.id, kind: "letter", title: j.company, sub: t("docs.letter_for", { role: j.title }), text: letters[j.id] });
      if (followups[j.id]) g[where].push({ ...base, id: "followup:" + j.id, kind: "followup", title: j.company, sub: t("docs.kind.followup"), text: followups[j.id] });
    }
    g.draft.sort((a, b) => (b.job.fit ?? 0) - (a.job.fit ?? 0));
    g.sent.sort((a, b) => (b.applied || "").localeCompare(a.applied || ""));
    return { cv, ...g, all: [cv, ...g.draft, ...g.sent, ...g.parked] };
  }
  const docOpen = new Set();
  function renderDocuments() {
    const G = docGroups(), items = G.all;
    if (!items.some((d) => d.id === state.doc)) state.doc = "cv";
    const cur = items.find((d) => d.id === state.doc);
    for (const k of ["sent", "parked"]) if (G[k].some((d) => d.id === state.doc)) docOpen.add(k);
    const item = (d, extra = "") => `<li><button type="button" data-doc="${esc(d.id)}" aria-pressed="${d.id === state.doc}"><span class="doc-kind">${esc(t("docs.kind." + d.kind))}</span><b>${esc(d.title)}</b>${d.kind === "cv" ? "" : `<span class="muted">${esc(d.sub)}</span>`}${extra}</button></li>`;
    const sentExtra = (d) => `<span class="doc-meta"><span class="chip-s s-${esc(d.state)}">${esc(stateLabel(d.state))}</span>${d.applied ? `<time datetime="${esc(d.applied)}">${esc(fmtDay(d.applied))}</time>` : ""}</span>`;
    const parkedExtra = (d) => `<span class="doc-reason" title="${esc(d.reason)}">${esc(d.reason || stateLabel(d.state))}</span>`;
    const group = (k, list, extra) => (list.length ? `<li class="doc-group"><details data-group="${k}"${docOpen.has(k) ? " open" : ""}><summary>${esc(t("docs.group." + k, { n: list.length }))}</summary><ul>${list.map((d) => item(d, extra(d))).join("")}</ul></details></li>` : "");
    const letterCount = items.length - 1;
    let list = item(G.cv);
    if (!letterCount) list += `<li class="muted small">${esc(t("docs.no_letters"))}</li>`;
    else {
      list += `<li class="doc-label">${esc(t("docs.group.draft", { n: G.draft.length }))}</li>`;
      list += G.draft.length ? G.draft.map((d) => item(d)).join("") : `<li class="muted small">${esc(t("docs.no_drafts"))}</li>`;
      list += group("sent", G.sent, sentExtra) + group("parked", G.parked, parkedExtra);
    }
    $("documents").innerHTML = `
      <div class="block-head"><p class="eyebrow">${esc(t("docs.eyebrow"))}</p><h2 class="flip" id="documents-title">${esc(t("docs.title"))}</h2></div>
      <div class="docs">
        <ul class="doc-list">${list}</ul>
        <div class="doc-preview">
          <div class="doc-head"><p class="muted small">${esc(cur.kind === "cv" ? t("docs.cv_hint") : cur.sub)}</p>
            <div class="actions"><button type="button" class="btn" id="doc-copy">${esc(t("detail.copy"))}</button><button type="button" class="btn primary" id="doc-print">${esc(t("docs.print"))}</button></div></div>
          <div class="paper" id="doc-paper" tabindex="0">${cur.kind === "cv" ? cvHtml() : `<pre class="letter-text">${esc(cur.text)}</pre>`}</div>
        </div>
      </div>`;
    const docList = $("documents").querySelector(".doc-list");
    docList.addEventListener("click", (e) => { const b = e.target.closest("[data-doc]"); if (!b) return; state.doc = b.dataset.doc; save(); renderDocuments(); const again = $("documents").querySelector(`[data-doc="${CSS.escape(state.doc)}"]`); if (again) again.focus(); });
    docList.addEventListener("toggle", (e) => { const d = e.target; if (d.dataset && d.dataset.group) { if (d.open) docOpen.add(d.dataset.group); else docOpen.delete(d.dataset.group); } }, true);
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
  const published = !D.published ? "" : D.published_zone ? t("footer.published_in", { date: D.published, zone: D.published_zone }) : t("footer.published", { date: D.published });
  if (D.version) {
    const v = $("version");
    v.textContent = "v" + D.version;
    v.title = published;
    v.hidden = false;
  }
  $("foot").innerHTML = `<span>${esc(D.version ? t("footer.version", { version: D.version }) + " · " + published : t("footer.built", { date: fmtDay(D.built) }))}</span><span>${esc(t("footer.private"))}</span><span>${esc(t("footer.refresh"))}</span>`;

  /* ---------- skill update: once a day the page reads one line (the newest version number) from the repository.
     Nothing about the person is sent. settings.update_check: false turns it off (no check_url in the data).
     A pinned build (--today) never asks; it only shows what this browser already knows. ---------- */
  const SKILL = D.skill || {};
  const UPD_KEY = "careertower:update";
  const VER_RULE = /^\d+(\.\d+){1,3}$/;
  const newer = (a, b) => {
    const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0; }
    return false;
  };
  const updLoad = () => { try { return JSON.parse(localStorage.getItem(UPD_KEY)) || {}; } catch (_) { return {}; } };
  const updSave = (c) => { try { localStorage.setItem(UPD_KEY, JSON.stringify(c)); } catch (_) { /* private mode */ } };
  const udlg = $("update-dlg");
  let updLatest = "";
  $("update-hide").setAttribute("aria-label", t("update.hide"));
  $("update-hide").title = t("update.hide");
  $("update-close").setAttribute("aria-label", t("detail.close"));
  lightDismiss(udlg);
  function updSteps() {
    const kind = ["plugin", "git", "copy"].includes(SKILL.install) ? SKILL.install : "other";
    const cmds = {
      plugin: ["claude plugin marketplace update careertower", "claude plugin update careertower@careertower"],
      git: ["git pull"],
      copy: ["git pull", "python3 tools/install_skill.py --copy --force"],
      other: [],
    }[kind];
    const readme = safeUrl((SKILL.repo_url || "") + "#quick-start");
    const code = cmds.length ? `<pre class="update-cmd"><code>${esc(cmds.join("\n"))}</code></pre>
      <div class="actions"><button type="button" class="btn small" id="update-copy">${esc(t("update.copy"))}</button></div>` : "";
    const more = kind === "other" && readme ? `<p><a href="${esc(readme)}" target="_blank" rel="noopener">${esc(t("update.readme"))}</a></p>` : "";
    return `<section><h2 class="update-h">${esc(t("update.step1"))}</h2><p>${esc(t("update.kind." + kind))}</p>${code}${more}<p class="update-note">${esc(t("update.rebuild"))}</p></section>
      <section><h2 class="update-h">${esc(t("update.step2"))}</h2><p>${esc(t("update.ask"))}</p></section>
      <section><h2 class="update-h">${esc(t("update.safe_h"))}</h2><p>${esc(t("update.safe"))}</p><p class="update-note">${esc(t("update.privacy"))}</p></section>`;
  }
  function openUpdate() {
    $("update-title").textContent = t("update.title", { version: updLatest });
    $("update-meta").textContent = t("update.have", { version: SKILL.version });
    $("update-body").innerHTML = updSteps();
    const news = safeUrl((SKILL.repo_url || "") + "/commits/main");
    $("update-news").hidden = !news;
    if (news) $("update-news").href = news;
    $("update-copy")?.addEventListener("click", () => {
      const text = $("update-body").querySelector("code").textContent;
      try { navigator.clipboard.writeText(text).then(() => toast(t("detail.copied")), () => toast(t("detail.copy_failed"))); } catch (_) { toast(t("detail.copy_failed")); }
    });
    try { udlg.showModal(); } catch (_) { udlg.setAttribute("open", ""); }
  }
  function showUpdate() {
    const c = updLoad();
    updLatest = c.latest || "";
    const on = !!(SKILL.version && VER_RULE.test(updLatest) && newer(updLatest, SKILL.version) && c.dismissed !== updLatest);
    $("update").hidden = !on;
    if (on) $("update-text").innerHTML = esc(t("update.banner", { version: "\u0000" })).replace("\u0000", `<b>${esc(updLatest)}</b>`);
  }
  function hideUpdate() {
    const c = updLoad(); c.dismissed = updLatest; updSave(c);
    $("update").hidden = true;
    toast(t("update.hidden"));
  }
  async function checkUpdate() {
    const c = updLoad();
    if (!SKILL.check_url || D.pinned_today || (c.at && Date.now() - c.at < 864e5)) return;
    try {
      const r = await fetch(SKILL.check_url, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
      const v = r.ok ? (await r.text()).trim() : "";
      updSave(Object.assign(updLoad(), { at: Date.now() }, VER_RULE.test(v) ? { latest: v } : {}));
      showUpdate();
    } catch (_) { /* offline or blocked: try again next time the page opens */ }
  }
  $("update-how").addEventListener("click", openUpdate);
  $("update-hide").addEventListener("click", hideUpdate);
  $("update-close").addEventListener("click", () => udlg.close());
  $("update-done").addEventListener("click", () => udlg.close());
  udlg.addEventListener("close", () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) ($("update").hidden ? $("theme") : $("update-how")).focus(); }));
  showUpdate();
  checkUpdate();

  /* ---------- go ---------- */
  function renderAll(first) {
    renderTicket(); renderGauges(); renderBoard(); renderPassport(); renderScan(); renderDocuments();
    if (dlg.open) renderDetail();
    if (first) renderNotes(); else updatePending();
    fitApps();
  }
  // The last job looked at stays highlighted on the board; the drawer opens only when someone picks a job.
  if (state.selected && !jobById[state.selected]) state.selected = null;
  renderFilters();
  renderAll(true);
  document.querySelectorAll(".flip").forEach((el, i) => flip(el, 200 + i * 140));
  Ambience.mount((profile.name || "") + "|" + (target.city || ""));
})();
