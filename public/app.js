(() => {
  "use strict";

  const desktop = document.getElementById("desktop");
  const iconsEl = document.getElementById("icons");
  const tasksEl = document.getElementById("tasks");
  const startBtn = document.getElementById("start");
  const startMenu = document.getElementById("startmenu");
  const smList = document.getElementById("sm-list");

  const COLORS = ["#c8e83a", "#f2793b", "#35a7e8", "#f27ab0", "#f5d33a", "#5fd1a8", "#b79cf2"];
  const REPO_URL = "https://github.com/ronoccc/vibe-projects";
  const QUIPS = [
    "It looks like you're making slop. Would you like help?",
    "Tip: it works on my machine.",
    "Have you tried asking the AI again?",
    "This feature wasn't in the spec. Neither was the spec.",
    "Tip: commit before the AI \"fixes\" it.",
    "Looks good. Ship it.",
    "I have no idea what this code does either.",
  ];

  const wins = new Map(); // id -> { id, el, title, color, state, task }
  let z = 10;
  let activeId = null;

  /* ---------- tiny DOM helper ---------- */
  function h(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null) e.append(kid);
    return e;
  }

  /* ---------- pixel icons ---------- */
  const ICONS = {
    doc: '<svg viewBox="0 0 16 16"><path d="M3.5 1.5h6l3 3v10h-9z" fill="#fff" stroke="#000"/><path d="M9.5 1.5v3h3" fill="none" stroke="#000"/><path d="M5.5 7.5h5M5.5 9.5h5M5.5 11.5h3" stroke="#000" fill="none"/></svg>',
    clock: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="#fff" stroke="#000"/><path d="M8.5 4v4.5l3 2" stroke="#d9402b" fill="none"/></svg>',
    disk: '<svg viewBox="0 0 16 16"><path d="M1.5 1.5h10l3 3v10h-13z" fill="#5a7fd8" stroke="#000"/><rect x="4.5" y="1.5" width="6" height="4" fill="#fff" stroke="#000"/><rect x="3.5" y="8.5" width="9" height="6" fill="#fff" stroke="#000"/></svg>',
    trash: '<svg viewBox="0 0 16 16"><path d="M3.5 5.5h9l-1 9h-7z" fill="#ddd" stroke="#000"/><path d="M2.5 4.5h11M6.5 2.5h3v2" stroke="#000" fill="none"/><path d="M6.5 7.5v5M9.5 7.5v5" stroke="#000"/></svg>',
  };

  /* ---------- window manager ---------- */
  function isStack() {
    return desktop.classList.contains("stack");
  }

  function createWindow(id, { title, color, width, content }) {
    const el = h("section", { class: "win", role: "dialog", "aria-label": title });
    el.style.setProperty("--c", color);
    el.style.width = width + "px";

    const minBtn = h("button", { type: "button", "aria-label": "Minimize", title: "Minimize", text: "_" });
    const closeBtn = h("button", { type: "button", "aria-label": "Close", title: "Close", text: "\u00d7" });
    const titlebar = h("header", { class: "titlebar" }, h("span", { class: "ttl", text: title }), h("span", { class: "btns" }, minBtn, closeBtn));
    const menu = h("div", { class: "menu" }, ["File", "Edit", "Search", "Help"].map((t) => h("span", { text: t })));
    el.append(titlebar, menu, h("div", { class: "content" }, content));
    desktop.append(el);

    const w = { id, el, title, color, state: "open", task: null };
    wins.set(id, w);

    el.addEventListener("pointerdown", () => focusWin(id));
    minBtn.addEventListener("click", () => minimizeWin(id));
    closeBtn.addEventListener("click", () => closeWin(id));

    // dragging
    titlebar.addEventListener("pointerdown", (e) => {
      if (isStack() || e.button !== 0 || e.target.closest("button")) return;
      const startX = e.clientX, startY = e.clientY;
      const baseL = el.offsetLeft, baseT = el.offsetTop;
      titlebar.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const maxL = desktop.clientWidth - 60;
        const maxT = desktop.scrollHeight - 30;
        el.style.left = Math.min(Math.max(baseL + ev.clientX - startX, 60 - el.offsetWidth), maxL) + "px";
        el.style.top = Math.min(Math.max(baseT + ev.clientY - startY, 0), maxT) + "px";
      };
      const up = () => {
        titlebar.removeEventListener("pointermove", move);
        titlebar.removeEventListener("pointerup", up);
        titlebar.removeEventListener("pointercancel", up);
      };
      titlebar.addEventListener("pointermove", move);
      titlebar.addEventListener("pointerup", up);
      titlebar.addEventListener("pointercancel", up);
    });

    addTask(w);
    return w;
  }

  function addTask(w) {
    w.task = h("button", { class: "task", type: "button", title: w.title }, h("span", { text: w.title }));
    w.task.addEventListener("click", () => {
      if (w.state === "min") focusWin(w.id);
      else if (activeId === w.id) minimizeWin(w.id);
      else focusWin(w.id);
    });
    tasksEl.append(w.task);
  }

  function refreshTasks() {
    wins.forEach((w) => {
      w.el.classList.toggle("active", activeId === w.id && w.state === "open");
      if (w.task) w.task.classList.toggle("on", activeId === w.id && w.state === "open");
    });
  }

  function focusWin(id) {
    const w = wins.get(id);
    if (!w || w.state === "closed") return;
    if (w.state === "min") {
      w.state = "open";
      w.el.hidden = false;
    }
    w.el.style.zIndex = ++z;
    activeId = id;
    refreshTasks();
  }

  function minimizeWin(id) {
    const w = wins.get(id);
    if (!w) return;
    w.state = "min";
    w.el.hidden = true;
    if (activeId === id) activeId = null;
    refreshTasks();
  }

  function closeWin(id) {
    const w = wins.get(id);
    if (!w) return;
    w.state = "closed";
    w.el.hidden = true;
    if (w.task) { w.task.remove(); w.task = null; }
    if (activeId === id) activeId = null;
    refreshTasks();
  }

  function openWin(id) {
    const w = wins.get(id);
    if (!w) return;
    if (w.state === "closed") {
      w.state = "open";
      w.el.hidden = false;
      addTask(w);
      if (isStack()) w.el.scrollIntoView({ block: "start" });
    }
    focusWin(id);
  }

  /* ---------- start menu ---------- */
  function setMenu(open) {
    startMenu.hidden = !open;
    startBtn.setAttribute("aria-expanded", String(open));
  }
  startBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setMenu(startMenu.hidden);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!startMenu.hidden && !startMenu.contains(e.target) && !startBtn.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMenu(false);
  });

  function buildStartMenu() {
    smList.textContent = "";
    const item = (label, onClick, color) => {
      const b = h("button", { type: "button" }, color ? h("span", { class: "dot", style: `--c:${color}` }) : null, h("span", { text: label }));
      b.addEventListener("click", () => { setMenu(false); onClick(); });
      return h("li", {}, b);
    };
    wins.forEach((w) => smList.append(item(w.title, () => openWin(w.id), w.color)));
    smList.append(h("li", { class: "rule" }));
    smList.append(item("Close all windows", () => wins.forEach((w) => closeWin(w.id))));
  }

  /* ---------- desktop icons ---------- */
  const coarse = matchMedia("(pointer: coarse)").matches;
  let selected = null;
  function addIcon(label, svg, action) {
    const b = h("button", { class: "icon", type: "button", title: coarse ? label : "Double-click to open" }, h("span", { html: svg }), h("span", { class: "lbl", text: label }));
    const run = () => { b.classList.remove("sel"); selected = null; action(); };
    b.addEventListener("click", () => {
      if (coarse) return run();
      if (selected && selected !== b) selected.classList.remove("sel");
      selected = b;
      b.classList.add("sel");
    });
    b.addEventListener("dblclick", run);
    b.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
    iconsEl.append(b);
  }
  desktop.addEventListener("pointerdown", (e) => {
    if (selected && !e.target.closest(".icon")) { selected.classList.remove("sel"); selected = null; }
  });

  /* ---------- window content ---------- */
  function projectContent(p) {
    const host = new URL(p.url).host;
    return h("div", {},
      h("a", { class: "shot", href: p.url, target: "_blank", rel: "noopener", "aria-label": "Open " + p.name },
        h("img", { src: `shots/${p.slug}.jpg?v=5`, alt: `Screenshot of ${p.name}`, loading: "lazy", draggable: "false" })),
      h("p", { class: "kv" }, h("b", { text: "<< Name: " }), p.name),
      h("p", { class: "kv" }, h("b", { text: "<< Host: " }), host),
      h("hr", { class: "sep" }),
      h("p", { class: "tagline", text: p.tagline || "" }),
      h("p", { class: "desc", text: p.description || "" }),
      h("p", { class: "tags", text: (p.tags || []).map((t) => "#" + t).join(" ") }),
      h("a", { class: "btn", href: p.url, target: "_blank", rel: "noopener", text: "Open site \u2197" }));
  }

  function aboutContent(count) {
    return h("div", { class: "about" },
      h("p", { class: "kanji", lang: "ja", text: "時計" }),
      h("h1", {}, "Slop I've made", h("br"), h("span", { text: "with AI." })),
      h("p", { text: "tokei (時計): n. clock, watch." }),
      h("p", { text: "A running log of things I built with AI. Drag the windows around, or open anything from the start menu." }),
      h("p", { class: "stats", text: `${count} projects \u00b7 all live \u00b7 built with Cursor` }));
  }

  function clockContent() {
    const svg = h("div", { html: '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" class="face"/><g id="ticks"></g><line id="hh" x1="100" y1="100" x2="100" y2="58" class="hand hand-h"/><line id="mh" x1="100" y1="100" x2="100" y2="34" class="hand hand-m"/><line id="sh" x1="100" y1="112" x2="100" y2="26" class="hand hand-s"/><circle cx="100" cy="100" r="5" class="pin"/></svg>' });
    return h("div", { class: "clock-wrap" }, svg, h("div", { class: "digital", id: "digital", text: "--:--:--" }));
  }

  function assistantContent() {
    const quip = h("p", { id: "quip", text: QUIPS[0] });
    let i = 0;
    const more = h("button", { class: "btn", type: "button", text: "More slop" });
    more.addEventListener("click", () => { i = (i + 1) % QUIPS.length; quip.textContent = QUIPS[i]; });
    const no = h("button", { class: "btn", type: "button", text: "No thanks" });
    no.addEventListener("click", () => closeWin("assistant"));
    return h("div", { class: "assistant" },
      h("div", { class: "wiz", text: "\ud83e\uddd9", "aria-hidden": "true" }),
      h("div", {}, quip, h("div", { class: "btnrow" }, more, no)));
  }

  /* ---------- clock ---------- */
  function setupClock() {
    const ticks = document.getElementById("ticks");
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const a = (i * 6 * Math.PI) / 180;
      const r1 = major ? 76 : 83, r2 = 90;
      const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      l.setAttribute("x1", 100 + r1 * Math.sin(a));
      l.setAttribute("y1", 100 - r1 * Math.cos(a));
      l.setAttribute("x2", 100 + r2 * Math.sin(a));
      l.setAttribute("y2", 100 - r2 * Math.cos(a));
      l.setAttribute("class", major ? "tick major" : "tick");
      ticks.append(l);
    }
    const pad = (n) => String(n).padStart(2, "0");
    const sh = document.getElementById("sh"), mh = document.getElementById("mh"), hh = document.getElementById("hh");
    const digital = document.getElementById("digital");
    const tray = document.getElementById("tray-time");
    let lastSec = -1;
    (function tick() {
      const d = new Date();
      const s = d.getSeconds();
      if (s !== lastSec) {
        lastSec = s;
        const m = d.getMinutes() + s / 60;
        const hr = (d.getHours() % 12) + m / 60;
        sh.style.transform = `rotate(${s * 6}deg)`;
        mh.style.transform = `rotate(${m * 6}deg)`;
        hh.style.transform = `rotate(${hr * 30}deg)`;
        digital.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(s)}`;
        tray.textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
      setTimeout(tick, 250);
    })();
  }

  /* ---------- layout ---------- */
  let layoutKey = "";
  function layout(force) {
    const stack = innerWidth < 760;
    desktop.classList.toggle("stack", stack);
    if (stack) {
      layoutKey = "stack";
      wins.forEach((w) => { w.el.style.left = w.el.style.top = ""; });
      desktop.style.height = "";
      return;
    }
    const left = 112, cellW = 322, cellH = 450, gap = 14;
    const W = desktop.clientWidth;
    const cols = Math.max(1, Math.floor((W - left - 10) / (cellW + gap)));
    const key = "grid" + cols;
    if (!force && key === layoutKey) return;
    layoutKey = key;

    const order = gridOrder;
    order.forEach((id, i) => {
      const w = wins.get(id);
      const c = i % cols, r = Math.floor(i / cols);
      const jx = Math.sin(i * 91.7 + 1.3) * 10, jy = Math.sin(i * 53.1 + 2.7) * 12;
      w.el.style.left = Math.round(left + c * (cellW + gap) + jx) + "px";
      w.el.style.top = Math.round(16 + r * cellH + jy) + "px";
      w.el.style.zIndex = i + 1;
    });
    const rows = Math.ceil(order.length / cols);
    const minH = innerHeight - 24 - 34;
    desktop.style.height = Math.max(rows * cellH + 60, minH) + "px";

    const asst = wins.get("assistant");
    if (asst) {
      asst.el.style.left = Math.max(left, W - 330) + "px";
      asst.el.style.top = Math.max(60, minH - 190) + "px";
      asst.el.style.zIndex = z + 1;
    }
  }

  let gridOrder = [];

  /* ---------- boot ---------- */
  fetch("projects.json")
    .then((r) => r.json())
    .then((projects) => {
      createWindow("about", { title: "readme.txt", color: "#f5d33a", width: 330, content: aboutContent(projects.length) });
      projects.forEach((p, i) => {
        const num = String(i + 1).padStart(2, "0");
        createWindow(p.slug, { title: `${num} ${p.name}`, color: COLORS[i % COLORS.length], width: 310, content: projectContent(p) });
      });
      createWindow("clock", { title: "clock.exe", color: "#f27ab0", width: 220, content: clockContent() });
      createWindow("assistant", { title: "Slop Assistant", color: "#35a7e8", width: 300, content: assistantContent() });

      gridOrder = ["about", ...projects.map((p) => p.slug), "clock"];

      addIcon("readme.txt", ICONS.doc, () => openWin("about"));
      addIcon("clock.exe", ICONS.clock, () => openWin("clock"));
      addIcon("source", ICONS.disk, () => window.open(REPO_URL, "_blank", "noopener"));
      addIcon("Trash", ICONS.trash, () => openWin("assistant"));

      document.getElementById("mb-about").addEventListener("click", () => openWin("about"));

      buildStartMenu();
      setupClock();
      layout(true);
      focusWin("about");

      let t;
      addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => layout(false), 120); });
    });
})();
