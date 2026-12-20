/* Mahden Town — a walkable pixel-art hero for the portfolio.
   Dependency-free canvas game. Every building opens content cloned from the
   classic sections further down the page, so there is one source of truth. */
(function () {
  "use strict";
  const ctl = (window.__townCtl = window.__townCtl || {});

  const canvas = document.getElementById("town-canvas");
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("town-stage");
  const section = document.getElementById("hero");
  const root = document.documentElement;
  const promptEl = document.getElementById("town-prompt");
  const promptText = document.getElementById("town-prompt-text");
  const promptBtn = document.getElementById("town-prompt-btn");
  const travelList = document.getElementById("town-travel-list");
  const dialog = document.getElementById("town-dialog");
  const dialogTitle = document.getElementById("town-dialog-title");
  const dialogIcon = document.getElementById("town-dialog-icon");
  const dialogBody = document.getElementById("town-dialog-body");
  const dialogClose = document.getElementById("town-dialog-close");
  const joystick = document.getElementById("town-joystick");
  const joyKnob = joystick ? joystick.querySelector("span") : null;
  const hud = document.getElementById("town-hud");
  const hudToggle = document.getElementById("town-hud-toggle");

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => reducedQuery.matches && !window.__motionForced;

  /* ================= World ================= */
  const T = 16;            // logical pixels per tile
  const W = 48, H = 30;    // world size in tiles
  const WW = W * T, WH = H * T;
  const OUT = "#3b2f4a";   // the soft outline colour used everywhere

  // Small seeded RNG so the town looks the same on every visit.
  function makeRng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = makeRng(20240529);

  const GRASS = 0, PATH = 1, WATER = 2, PLAZA = 3, SOIL = 4;
  const ground = new Uint8Array(W * H);
  const solid = new Uint8Array(W * H);
  const at = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  function fill(arr, x0, y0, x1, y1, v) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) arr[at(x, y)] = v;
  }

  // Roads, plaza and the little loop path to the post office.
  fill(ground, 1, 11, 46, 12, PATH);
  fill(ground, 1, 21, 46, 22, PATH);
  fill(ground, 23, 8, 24, 22, PATH);
  fill(ground, 18, 14, 29, 19, PLAZA);
  fill(ground, 19, 23, 20, 28, PATH);
  fill(ground, 27, 23, 28, 28, PATH);
  fill(ground, 19, 28, 28, 28, PATH);
  // Pond with rounded corners.
  fill(ground, 3, 24, 10, 28, WATER);
  [[3, 24], [10, 24], [3, 28], [10, 28]].forEach(([x, y]) => (ground[at(x, y)] = GRASS));
  // Garden beds.
  fill(ground, 35, 25, 43, 25, SOIL);
  fill(ground, 35, 27, 43, 27, SOIL);
  for (let i = 0; i < W * H; i++) if (ground[i] === WATER || ground[i] === SOIL) solid[i] = 1;
  // Fountain.
  fill(solid, 22, 16, 25, 18, 1);

  /* ================= Content helpers ================= */
  function cleanClone(node) {
    const copy = node.cloneNode(true);
    const all = [copy, ...copy.querySelectorAll("*")];
    all.forEach((el) => {
      el.removeAttribute("id");
      el.removeAttribute("style");
      if (el.classList) {
        const wasReveal = el.classList.contains("reveal");
        el.classList.remove("reveal", "reveal-left", "reveal-right", "reveal-scale", "is-hidden", "is-tilting");
        if (wasReveal) el.classList.add("visible");
      }
    });
    return copy;
  }
  function cloneOf(selector, index) {
    const nodes = document.querySelectorAll(selector);
    const node = nodes[index || 0];
    return node ? cleanClone(node) : null;
  }
  function boardContent() {
    const wrap = document.createElement("div");
    wrap.className = "town-board-content";
    const intro = document.createElement("p");
    intro.textContent =
      "Welcome to Mahden Town! I'm a full-stack software engineer who designs, builds, and ships " +
      "web applications end-to-end, from database schema to the interface. Every building here " +
      "holds part of my portfolio.";
    wrap.appendChild(intro);
    const grid = document.createElement("ul");
    grid.className = "town-stats";
    document.querySelectorAll(".stats-band .stat").forEach((stat) => {
      const value = stat.querySelector("[data-count]");
      const label = stat.querySelector(".stat-label");
      if (!value || !label) return;
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = value.dataset.count;
      const span = document.createElement("span");
      span.textContent = label.textContent;
      li.append(strong, span);
      grid.appendChild(li);
    });
    wrap.appendChild(grid);
    return wrap;
  }

  /* ================= Buildings ================= */
  const B = (o) => Object.assign({ w: 6, h: 6 }, o);
  const buildings = [
    B({ id: "about", name: "Mahden's House", short: "About me", icon: "", x: 2, y: 5, style: "house", roof: "#e5786a", wall: "#fff1d6", content: () => cloneOf("#about .about-grid") }),
    B({ id: "languages", name: "Language Library", short: "Languages", icon: "", x: 9, y: 5, style: "library", roof: "#7c8ce3", wall: "#f7ecd2", content: () => cloneOf("#skills .skill-card", 0) }),
    B({ id: "frontend", name: "Front-End Studio", short: "Front end", icon: "", x: 16, y: 5, style: "studio", roof: "#e88bc4", wall: "#fff4f0", content: () => cloneOf("#skills .skill-card", 1) }),
    B({ id: "backend", name: "Back-End Workshop", short: "Back end", icon: "", x: 26, y: 5, style: "workshop", roof: "#e6a54f", wall: "#fdf0dc", content: () => cloneOf("#skills .skill-card", 2) }),
    B({ id: "databases", name: "Database Vault", short: "Databases", icon: "", x: 33, y: 5, style: "vault", roof: "#7f8a9c", wall: "#d4d9e1", content: () => cloneOf("#skills .skill-card", 3) }),
    B({ id: "ai", name: "AI Lab", short: "AI & CS", icon: "", x: 40, y: 5, style: "dome", roof: "#5cc6bb", wall: "#eefaf8", content: () => cloneOf("#skills .skill-card", 4) }),
    B({ id: "cloud", name: "Cloud & Tools Tower", short: "Cloud & tools", icon: "", x: 2, y: 15, style: "tower", roof: "#6fb4ea", wall: "#eef6ff", content: () => cloneOf("#skills .skill-card", 5) }),
    B({ id: "projects", name: "Project Gallery", short: "Projects", icon: "", x: 10, y: 15, style: "columns", roof: "#caa36c", wall: "#fbf3e2", wide: true, content: () => cloneOf("#projects-grid") }),
    B({ id: "experience", name: "Experience Guild Hall", short: "Experience", icon: "", x: 32, y: 15, style: "hall", roof: "#a9764f", wall: "#fbeedb", content: () => cloneOf("#experience .timeline") }),
    B({ id: "certs", name: "Trophy Hall", short: "Certifications", icon: "", x: 40, y: 15, style: "columns", roof: "#e9c45b", wall: "#fffaf0", trophy: true, wide: true, content: () => cloneOf("#certifications .cert-grid") }),
    B({ id: "contact", name: "Post Office", short: "Contact", icon: "", x: 21, y: 23, h: 5, style: "post", roof: "#e3625b", wall: "#fff4e6", content: () => cloneOf("#contact .contact-inner") }),
  ];
  const board = { id: "board", name: "Town Board", short: "Town board", icon: "", x: 22, y: 6, w: 4, h: 2, style: "board", content: boardContent };

  buildings.forEach((b) => {
    fill(solid, b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, 1);
    b.px = b.x * T; b.py = b.y * T; b.pw = b.w * T; b.ph = b.h * T;
    b.front = { x: b.px + b.pw / 2, y: b.py + b.ph + T / 2 };
    b.signScale = 1; b.signVel = 0; b.near = 0;
  });
  fill(solid, board.x, board.y, board.x + board.w - 1, board.y + board.h - 1, 1);
  Object.assign(board, { px: board.x * T, py: board.y * T, pw: board.w * T, ph: board.h * T, signScale: 1, signVel: 0, near: 0 });
  board.front = { x: board.px + board.pw / 2, y: board.py + board.ph + T / 2 };
  const places = buildings.concat([board]);

  /* ================= Trees, lamps, flowers ================= */
  const trees = [];
  const lamps = [];
  const flowers = [];
  const free = (x, y) => inside(x, y) && !solid[at(x, y)] && ground[at(x, y)] === GRASS;
  function addTree(x, y, big) {
    if (!free(x, y)) return;
    solid[at(x, y)] = 1;
    trees.push({ x: x * T + T / 2, y: y * T + T - 2, phase: rand() * 6.28, size: big ? 1.15 : 0.85 + rand() * 0.3, hue: rand() });
  }
  function addLamp(x, y) {
    if (!inside(x, y) || solid[at(x, y)]) return;
    solid[at(x, y)] = 1;
    lamps.push({ x: x * T + T / 2, y: y * T + T - 2, phase: rand() * 6.28 });
  }
  for (let x = 1; x < W - 1; x += 2) addTree(x, 1, true);
  for (let x = 2; x < W - 1; x += 3) addTree(x, 3, false);
  for (let y = 5; y < H - 1; y += 3) {
    if ((y >= 10 && y <= 13) || (y >= 20 && y <= 23)) continue;
    addTree(0, y, true); addTree(W - 1, y, true);
  }
  [[8, 17], [9, 20], [38, 16], [39, 19], [16, 15], [16, 19], [31, 15], [31, 19], [12, 24], [14, 27], [17, 25],
   [30, 24], [31, 27], [45, 24], [46, 27], [1, 25], [1, 28], [33, 28], [21, 3], [26, 3]].forEach(([x, y]) => addTree(x, y));
  [[5, 13], [13, 13], [20, 13], [27, 13], [35, 13], [43, 13], [18, 14], [29, 14], [18, 19], [29, 19],
   [6, 23], [15, 23], [32, 23], [44, 23], [22, 9], [25, 9]].forEach(([x, y]) => addLamp(x, y));

  const PETALS = ["#ff8fb1", "#ffd166", "#ffffff", "#b39cff", "#ff9e6d", "#7fd8ff"];
  for (let i = 0; i < 230; i++) {
    const x = (rand() * W) | 0, y = (rand() * H) | 0;
    if (!free(x, y)) continue;
    flowers.push({ x: x * T + 2 + rand() * 12, y: y * T + 4 + rand() * 10, c: PETALS[(rand() * PETALS.length) | 0], phase: rand() * 6.28 });
  }
  // Tulip rows in the garden beds.
  for (let x = 35 * T + 4; x < 44 * T - 2; x += 6) {
    [25, 27].forEach((row, r) => flowers.push({ x, y: row * T + 11, c: PETALS[(x / 6 + r) % 4 | 0], phase: x * 0.3, tulip: true }));
  }
  const lilies = [];
  for (let i = 0; i < 6; i++) lilies.push({ x: 4 * T + rand() * 6 * T, y: 24.6 * T + rand() * 3.6 * T, phase: rand() * 6.28, flower: i % 2 === 0 });

  /* ================= Colour helpers ================= */
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    return "#" + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
  }
  function rectO(g, x, y, w, h, color) {
    g.fillStyle = OUT; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = color; g.fillRect(x, y, w, h);
  }
  function poly(g, pts, color, outline) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = color; g.fill();
    if (outline !== false) { g.strokeStyle = OUT; g.lineWidth = 1; g.stroke(); }
  }

  /* ================= Ground (pre-rendered once) ================= */
  const groundCanvas = document.createElement("canvas");
  groundCanvas.width = WW; groundCanvas.height = WH;
  (function paintGround() {
    const g = groundCanvas.getContext("2d");
    const gr = makeRng(99);
    const GRASSES = ["#93d36d", "#8dcd67", "#98d874"];
    const isG = (x, y) => !inside(x, y) || ground[at(x, y)] === GRASS || ground[at(x, y)] === SOIL;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = ground[at(x, y)], px = x * T, py = y * T;
      if (t === GRASS || t === SOIL) {
        g.fillStyle = GRASSES[(gr() * 3) | 0]; g.fillRect(px, py, T, T);
        for (let k = 0; k < 3; k++) {
          g.fillStyle = gr() < 0.5 ? "#7dbf58" : "#a9e283";
          const tx = px + ((gr() * 14) | 0), ty = py + ((gr() * 14) | 0);
          g.fillRect(tx, ty, 1, 2); g.fillRect(tx + 2, ty + 1, 1, 1);
        }
        if (t === SOIL) {
          g.fillStyle = "#a6754f"; g.fillRect(px, py + 3, T, 11);
          g.fillStyle = "#8f6040"; for (let k = 0; k < T; k += 4) g.fillRect(px + k, py + 6, 2, 1), g.fillRect(px + k + 2, py + 10, 2, 1);
        }
      } else if (t === PATH) {
        g.fillStyle = "#ecd7a6"; g.fillRect(px, py, T, T);
        for (let k = 0; k < 3; k++) { g.fillStyle = gr() < 0.5 ? "#dcc08a" : "#f6e6bf"; g.fillRect(px + ((gr() * 14) | 0), py + ((gr() * 14) | 0), 2, 1); }
        g.fillStyle = "#cfb07a";
        if (isG(x, y - 1)) g.fillRect(px, py, T, 1);
        if (isG(x, y + 1)) g.fillRect(px, py + T - 1, T, 1);
        if (isG(x - 1, y)) g.fillRect(px, py, 1, T);
        if (isG(x + 1, y)) g.fillRect(px + T - 1, py, 1, T);
      } else if (t === PLAZA) {
        g.fillStyle = "#e6decf"; g.fillRect(px, py, T, T);
        g.fillStyle = "#d2c8b5";
        g.fillRect(px, py + T - 1, T, 1); g.fillRect(px + ((y % 2) ? 0 : 8), py, 1, T);
        g.fillStyle = "#f2ece0"; g.fillRect(px + 2, py + 2, 3, 1);
      } else if (t === WATER) {
        g.fillStyle = "#6ccbe9"; g.fillRect(px, py, T, T);
        g.fillStyle = "#58b8dc"; g.fillRect(px, py + 10, T, 6);
        g.fillStyle = "#c7f1fb";
        if (ground[at(x, y - 1)] !== WATER) g.fillRect(px, py, T, 2);
        if (!inside(x, y + 1) || ground[at(x, y + 1)] !== WATER) g.fillRect(px, py + T - 2, T, 2);
        if (ground[at(x - 1, y)] !== WATER) g.fillRect(px, py, 2, T);
        if (ground[at(x + 1, y)] !== WATER) g.fillRect(px + T - 2, py, 2, T);
      }
    }
    // A soft vignette of darker grass along the map edge.
    const edge = g.createLinearGradient(0, 0, 0, 48);
    edge.addColorStop(0, "rgba(40,90,40,.35)"); edge.addColorStop(1, "rgba(40,90,40,0)");
    g.fillStyle = edge; g.fillRect(0, 0, WW, 48);
  })();

  /* ================= Building sprites ================= */
  function windowAt(g, b, x, y, w, h) {
    rectO(g, x, y, w, h, "#ffffff");
    g.fillStyle = "#a8e6ff"; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = "#d9f5ff"; g.fillRect(x + 2, y + 2, 2, h - 5); g.fillRect(x + 4, y + 2, 1, 2);
    g.fillStyle = "#ffffff"; g.fillRect(x + (w >> 1), y, 1, h); g.fillRect(x, y + (h >> 1), w, 1);
    b.windows.push({ x: b.px + x, y: b.py + y, w, h });
  }
  function flowerBox(g, x, y, w) {
    rectO(g, x, y, w, 2, "#8a5a3b");
    for (let k = 1; k < w; k += 3) { g.fillStyle = k % 2 ? "#ff8fb1" : "#ffd166"; g.fillRect(x + k, y - 2, 2, 2); g.fillStyle = "#5fae4f"; g.fillRect(x + k + 1, y - 1, 1, 1); }
  }
  function awning(g, x, y, w, c) {
    for (let k = 0; k < w; k += 4) { g.fillStyle = (k / 4) % 2 ? "#ffffff" : c; g.fillRect(x + k, y, 4, 5); }
    g.fillStyle = OUT; g.fillRect(x, y - 1, w, 1);
    for (let k = 0; k < w; k += 4) { g.fillStyle = (k / 4) % 2 ? "#ffffff" : c; g.beginPath(); g.arc(x + k + 2, y + 5, 2, 0, Math.PI); g.fill(); }
  }

  function makeBuilding(b) {
    const bw = b.pw, bh = b.ph;
    const c = document.createElement("canvas");
    c.width = bw; c.height = bh + 16;          // 16px headroom for towers and chimneys
    const g = c.getContext("2d");
    g.translate(0, 16);
    b.windows = []; b.smoke = null; b.blink = null;
    const roof = b.roof, wall = b.wall;
    const roofH = Math.round(bh * (b.style === "post" ? 0.5 : 0.46));
    const wallTop = roofH - 3;

    // Ground shadow.
    g.fillStyle = "rgba(40,30,60,.22)"; g.fillRect(4, bh - 4, bw - 6, 4);

    if (b.style === "tower") {
      rectO(g, 4, roofH + 6, bw - 8, bh - roofH - 9, wall);
      poly(g, [[2, roofH + 7], [10, roofH - 2], [bw - 10, roofH - 2], [bw - 2, roofH + 7]], roof);
      const tx = Math.round(bw * 0.3), tw = Math.round(bw * 0.4);
      rectO(g, tx, 6, tw, bh - 9, shade(wall, -0.04));
      poly(g, [[tx - 4, 8], [bw / 2, -15], [tx + tw + 4, 8]], roof);
      g.fillStyle = shade(roof, 0.25); g.fillRect(bw / 2 - 1, -12, 2, 18);
      windowAt(g, b, bw / 2 - 5, 14, 10, 9);
      windowAt(g, b, bw / 2 - 5, 30, 10, 9);
      windowAt(g, b, 9, roofH + 14, 10, 9);
      windowAt(g, b, bw - 19, roofH + 14, 10, 9);
      b.blink = { x: b.px + bw / 2, y: b.py - 15 };
    } else if (b.style === "dome") {
      rectO(g, 4, roofH - 2, bw - 8, bh - roofH - 1, wall);
      g.fillStyle = OUT; g.beginPath(); g.arc(bw / 2, roofH, bw * 0.36 + 1, Math.PI, 0); g.fill();
      g.fillStyle = "#bfeff0"; g.beginPath(); g.arc(bw / 2, roofH, bw * 0.36, Math.PI, 0); g.fill();
      g.fillStyle = roof;
      for (let k = -2; k <= 2; k++) g.fillRect(bw / 2 + k * 8 - 1, roofH - Math.sqrt(Math.max(0, (bw * 0.36) ** 2 - (k * 8) ** 2)) + 1, 2, Math.sqrt(Math.max(0, (bw * 0.36) ** 2 - (k * 8) ** 2)));
      g.fillStyle = "#ffffff"; g.fillRect(bw / 2 - 14, roofH - 22, 4, 3);
      rectO(g, 2, roofH - 3, bw - 4, 3, shade(roof, -0.2));
      g.fillStyle = OUT; g.fillRect(bw / 2, roofH - bw * 0.36 - 10, 1, 10);
      b.blink = { x: b.px + bw / 2 + 0.5, y: b.py + roofH - bw * 0.36 - 11 };
      windowAt(g, b, 12, roofH + 8, 14, 12);
      windowAt(g, b, bw - 26, roofH + 8, 14, 12);
    } else if (b.style === "vault") {
      rectO(g, 4, wallTop, bw - 8, bh - wallTop - 3, wall);
      g.fillStyle = shade(wall, -0.1);
      for (let yy = wallTop + 4; yy < bh - 4; yy += 5) for (let xx = 4 + ((yy / 5) % 2) * 5; xx < bw - 6; xx += 10) g.fillRect(xx, yy, 1, 5), g.fillRect(4, yy, bw - 8, 1);
      rectO(g, 1, wallTop - 10, bw - 2, 10, roof);
      for (let xx = 2; xx < bw - 4; xx += 10) rectO(g, xx, wallTop - 15, 6, 4, roof);
      g.fillStyle = shade(roof, 0.3); g.fillRect(2, wallTop - 9, bw - 4, 2);
      windowAt(g, b, 12, wallTop + 10, 12, 10);
      windowAt(g, b, bw - 24, wallTop + 10, 12, 10);
    } else if (b.style === "columns") {
      rectO(g, 4, wallTop + 4, bw - 8, bh - wallTop - 7, wall);
      poly(g, [[0, wallTop + 4], [bw / 2, 8], [bw, wallTop + 4]], roof);
      rectO(g, 2, wallTop + 2, bw - 4, 4, shade(roof, -0.15));
      if (b.trophy) {
        g.fillStyle = "#fff6c9"; g.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(bw / 2 + Math.cos(a) * r, wallTop - 10 + Math.sin(a) * r); }
        g.closePath(); g.fill(); g.strokeStyle = OUT; g.stroke();
      } else {
        rectO(g, bw / 2 - 8, wallTop - 17, 16, 11, "#8a5a3b");
        g.fillStyle = "#7fd8ff"; g.fillRect(bw / 2 - 6, wallTop - 15, 12, 7);
        g.fillStyle = "#5fae4f"; g.fillRect(bw / 2 - 6, wallTop - 11, 12, 3);
        g.fillStyle = "#ffd166"; g.fillRect(bw / 2 + 2, wallTop - 14, 2, 2);
      }
      for (let k = 0; k < 4; k++) {
        const cx = 10 + k * ((bw - 26) / 3);
        if (k === 1 || k === 2) { if (Math.abs(cx + 3 - bw / 2) < 10) continue; }
        rectO(g, cx, wallTop + 8, 6, bh - wallTop - 14, "#fbf7ee");
        g.fillStyle = "#e6dfd0"; g.fillRect(cx + 4, wallTop + 8, 2, bh - wallTop - 14);
        rectO(g, cx - 1, wallTop + 7, 8, 2, "#efe7d6");
      }
      rectO(g, 4, bh - 6, bw - 8, 3, "#d8cfbd");
    } else {
      // Gabled roofs: house, library, studio, workshop, hall, post office.
      if (b.style === "house" || b.style === "workshop") {
        const cx = b.style === "house" ? bw - 28 : 18;
        rectO(g, cx, 0, 8, 16, b.style === "house" ? "#c46b5c" : "#9b9b9b");
        g.fillStyle = OUT; g.fillRect(cx - 1, 0, 10, 2);
        b.smoke = { x: b.px + cx + 4, y: b.py - 2 };
      }
      rectO(g, 4, wallTop, bw - 8, bh - wallTop - 3, wall);
      g.fillStyle = shade(wall, -0.07); g.fillRect(bw - 10, wallTop, 6, bh - wallTop - 3);
      poly(g, [[0, roofH], [12, 6], [bw - 12, 6], [bw, roofH]], roof);
      g.save();
      g.beginPath(); g.moveTo(0, roofH); g.lineTo(12, 6); g.lineTo(bw - 12, 6); g.lineTo(bw, roofH); g.closePath(); g.clip();
      g.fillStyle = shade(roof, -0.14);
      for (let yy = 11; yy < roofH; yy += 6) {
        g.fillRect(0, yy, bw, 1);
        for (let xx = (yy / 6) % 2 ? 0 : 5; xx < bw; xx += 10) g.fillRect(xx, yy, 1, 6);
      }
      g.fillStyle = shade(roof, 0.25); g.fillRect(12, 7, bw - 24, 2);
      g.restore();
      rectO(g, 1, roofH - 1, bw - 2, 3, shade(roof, -0.28));
      if (b.style === "library") {
        rectO(g, bw / 2 - 7, 12, 14, 14, "#fff7e0");
        g.fillStyle = OUT; g.beginPath(); g.arc(bw / 2, 19, 5, 0, 6.28); g.stroke();
        g.fillRect(bw / 2, 15, 1, 4); g.fillRect(bw / 2, 19, 3, 1);
      }
      if (b.style === "hall") {
        ["#7c8ce3", "#e5786a", "#5cc6bb"].forEach((col, i) => {
          const fx = 14 + i * ((bw - 34) / 2);
          poly(g, [[fx, wallTop + 3], [fx + 6, wallTop + 3], [fx + 6, wallTop + 16], [fx + 3, wallTop + 13], [fx, wallTop + 16]], col);
        });
      }
      const wy = b.style === "hall" ? wallTop + 20 : wallTop + 9;
      if (b.style === "studio") {
        windowAt(g, b, 9, wy + 3, 24, 14);
        windowAt(g, b, bw - 33, wy + 3, 24, 14);
        awning(g, 7, wy - 3, 28, "#e88bc4");
        awning(g, bw - 35, wy - 3, 28, "#e88bc4");
      } else if (b.style === "workshop") {
        windowAt(g, b, 11, wy + 3, 16, 12);
        windowAt(g, b, bw - 27, wy + 3, 16, 12);
        awning(g, 9, wy - 3, 20, "#e6a54f");
        awning(g, bw - 29, wy - 3, 20, "#e6a54f");
      } else {
        windowAt(g, b, 12, wy, 14, 12);
        windowAt(g, b, bw - 26, wy, 14, 12);
        flowerBox(g, 11, wy + 13, 16);
        flowerBox(g, bw - 27, wy + 13, 16);
      }
      if (b.style === "post") {
        rectO(g, bw - 22, bh - 16, 8, 10, "#4f7fe0");
        g.fillStyle = OUT; g.fillRect(bw - 20, bh - 13, 4, 1);
        g.fillStyle = "#8a5a3b"; g.fillRect(bw - 19, bh - 6, 2, 3);
      }
      rectO(g, 4, bh - 6, bw - 8, 3, shade(wall, -0.25));
    }

    // Door (a round hatch for the vault, an arched wooden door elsewhere).
    const dw = 14, dh = 19, dx = Math.round(bw / 2 - dw / 2), dy = bh - 3 - dh;
    if (b.style === "vault") {
      g.fillStyle = OUT; g.beginPath(); g.arc(bw / 2, dy + 10, 10, 0, 6.28); g.fill();
      g.fillStyle = "#aab3c2"; g.beginPath(); g.arc(bw / 2, dy + 10, 9, 0, 6.28); g.fill();
      g.fillStyle = "#8d96a6"; g.beginPath(); g.arc(bw / 2, dy + 10, 5, 0, 6.28); g.fill();
      g.fillStyle = "#e9edf3"; for (let a = 0; a < 6.28; a += 1.05) g.fillRect(bw / 2 + Math.cos(a) * 7 - 1, dy + 10 + Math.sin(a) * 7 - 1, 2, 2);
    } else {
      const dc = b.style === "columns" ? "#6b4a35" : "#8a5a3b";
      g.fillStyle = OUT; g.fillRect(dx - 1, dy + 4, dw + 2, dh - 3);
      g.beginPath(); g.arc(bw / 2, dy + 5, dw / 2 + 1, Math.PI, 0); g.fill();
      g.fillStyle = dc; g.fillRect(dx, dy + 5, dw, dh - 5);
      g.beginPath(); g.arc(bw / 2, dy + 5, dw / 2, Math.PI, 0); g.fill();
      g.fillStyle = shade(dc, 0.18); g.fillRect(dx + 2, dy + 5, 4, dh - 8); g.fillRect(dx + 8, dy + 5, 4, dh - 8);
      g.fillStyle = "#ffd166"; g.fillRect(dx + dw - 4, dy + 11, 2, 2);
      rectO(g, dx - 2, bh - 3, dw + 4, 2, "#cbbfa8");
    }
    b.door = { x: b.px + dx - 2, y: b.py + dy - 3, w: dw + 4, h: dh + 3 };
    b.roofTop = { tower: -15, dome: roofH - bw * 0.36 - 11, vault: wallTop - 15, columns: 8 }[b.style];
    if (b.roofTop === undefined) b.roofTop = 6;   // gabled roofs start at y = 6
    b.sprite = c;
  }
  buildings.forEach(makeBuilding);

  (function makeBoard() {
    const c = document.createElement("canvas");
    c.width = board.pw; c.height = board.ph + 16;
    const g = c.getContext("2d");
    g.translate(0, 16);
    g.fillStyle = "rgba(40,30,60,.22)"; g.fillRect(6, board.ph - 3, board.pw - 12, 3);
    rectO(g, 8, 4, 3, board.ph - 4, "#8a5a3b");
    rectO(g, board.pw - 11, 4, 3, board.ph - 4, "#8a5a3b");
    poly(g, [[2, -6], [board.pw / 2, -14], [board.pw - 2, -6]], "#e5786a");
    rectO(g, 4, -6, board.pw - 8, 22, "#c98c5a");
    g.fillStyle = "#fff6dd"; g.fillRect(7, -3, board.pw - 14, 16);
    g.fillStyle = "#f2c45a"; g.fillRect(10, 0, 10, 7);
    g.fillStyle = "#9fd8ff"; g.fillRect(24, 1, 12, 9);
    g.fillStyle = "#ff8fb1"; g.fillRect(40, 0, 12, 6);
    g.fillStyle = "#c9b99a"; g.fillRect(10, 9, 10, 1); g.fillRect(40, 8, 12, 1); g.fillRect(40, 10, 9, 1);
    g.fillStyle = "#e5786a"; g.fillRect(14, -1, 2, 2); g.fillRect(29, 0, 2, 2); g.fillRect(45, -1, 2, 2);
    board.sprite = c;
    board.roofTop = -14;
    board.windows = [];
    board.door = { x: board.px + 4, y: board.py - 6, w: board.pw - 8, h: 22 };
  })();

  /* ================= Characters ================= */
  const PLAYER_PAL = { skin: "#f2c9a0", hair: "#3a2a22", shirt: "#2cb5a8", pants: "#3b4a6b", shoe: "#2b2233" };
  function drawPerson(g, x, y, dir, frame, pal, bob) {
    const ox = Math.round(x) - 6, oy = Math.round(y) - 18 + bob;
    const parts = [];
    const P = (px, py, w, h, c) => parts.push([px, py, w, h, c]);
    const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    // legs and shoes
    P(3, 13, 2, step > 0 ? 3 : 4, pal.pants); P(7, 13, 2, step < 0 ? 3 : 4, pal.pants);
    P(3, step > 0 ? 16 : 17, 2, 1, pal.shoe); P(7, step < 0 ? 16 : 17, 2, 1, pal.shoe);
    // body and arms
    P(2, 9, 8, 5, pal.shirt);
    const swing = dir === "left" || dir === "right" ? 0 : step;
    P(1, 9 + Math.max(0, swing), 1, 4, pal.shirt); P(10, 9 + Math.max(0, -swing), 1, 4, pal.shirt);
    P(1, 12 + Math.max(0, swing), 1, 1, pal.skin); P(10, 12 + Math.max(0, -swing), 1, 1, pal.skin);
    // head
    P(1, 1, 10, 8, pal.skin);
    if (dir === "up") P(1, 0, 10, 8, pal.hair);
    else {
      P(1, 0, 10, 3, pal.hair);
      if (dir === "left") P(7, 2, 4, 5, pal.hair);
      else if (dir === "right") P(1, 2, 4, 5, pal.hair);
      else { P(1, 3, 1, 3, pal.hair); P(10, 3, 1, 3, pal.hair); }
    }
    g.fillStyle = "rgba(40,30,60,.25)";
    g.beginPath(); g.ellipse(Math.round(x), Math.round(y), 5, 2, 0, 0, 6.28); g.fill();
    g.fillStyle = OUT;
    parts.forEach(([px, py, w, h]) => g.fillRect(ox + px - 1, oy + py - 1, w + 2, h + 2));
    parts.forEach(([px, py, w, h, c]) => { g.fillStyle = c; g.fillRect(ox + px, oy + py, w, h); });
    g.fillStyle = OUT;
    if (dir === "down") { g.fillRect(ox + 3, oy + 5, 1, 2); g.fillRect(ox + 8, oy + 5, 1, 2); }
    else if (dir === "left") g.fillRect(ox + 2, oy + 5, 1, 2);
    else if (dir === "right") g.fillRect(ox + 9, oy + 5, 1, 2);
    if (dir !== "up") {
      g.fillStyle = "#ff9fb0";
      if (dir !== "right") g.fillRect(ox + 2, oy + 7, 1, 1);
      if (dir !== "left") g.fillRect(ox + 9, oy + 7, 1, 1);
    }
  }
  function drawCat(g, x, y, dir, t, moving) {
    const flip = dir === "left" ? -1 : 1;
    g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(flip, 1);
    g.fillStyle = "rgba(40,30,60,.25)"; g.beginPath(); g.ellipse(0, 0, 5, 1.6, 0, 0, 6.28); g.fill();
    const tail = Math.round(Math.sin(t * 4) * 1.5);
    const leg = moving ? (Math.floor(t * 8) % 2) : 0;
    const P = [[-5, -6, 8, 4], [1, -9, 5, 5], [1, -11, 2, 2], [4, -11, 2, 2], [-7, -9 + tail, 2, 4], [-4, -2, 1, 2 - leg], [1, -2, 1, 1 + leg]];
    g.fillStyle = OUT; P.forEach(([a, b, w, h]) => g.fillRect(a - 1, b - 1, w + 2, h + 2));
    g.fillStyle = "#f4a25b"; P.forEach(([a, b, w, h]) => g.fillRect(a, b, w, h));
    g.fillStyle = "#ffd8a8"; g.fillRect(-3, -4, 4, 1);
    g.fillStyle = OUT; g.fillRect(4, -7, 1, 1);
    g.fillStyle = "#ff9fb0"; g.fillRect(5, -6, 1, 1);
    g.restore();
  }

  const player = { x: 24 * T, y: 12 * T + 4, vx: 0, vy: 0, dir: "down", phase: 0, path: null, pending: null, fast: false };

  const npcs = [
    { kind: "person", pal: { skin: "#e8b48a", hair: "#7a4b2a", shirt: "#ef8a7a", pants: "#5a4a7a", shoe: "#2b2233" }, x: 20 * T, y: 15 * T, area: [18, 13, 29, 20],
      line: "Welcome to Mahden Town! Walk up to any door and press E (or tap) to step inside." },
    { kind: "person", pal: { skin: "#f5d0b0", hair: "#e0b44a", shirt: "#9b7be0", pants: "#3b4a6b", shoe: "#2b2233" }, x: 8 * T, y: 12 * T, area: [3, 11, 20, 12],
      line: "Did you hear? Mahden's thesis app raised Grade 4 test scores by 20%!" },
    { kind: "person", pal: { skin: "#c98f68", hair: "#2a1d18", shirt: "#f2c45a", pants: "#4a5a4a", shoe: "#2b2233" }, x: 38 * T, y: 22 * T, area: [26, 21, 45, 22],
      line: "Psst… every project in the Gallery ships with real tests. 195 of them!" },
    { kind: "person", pal: { skin: "#f2c9a0", hair: "#b0503a", shirt: "#6fb4ea", pants: "#5a4a7a", shoe: "#2b2233" }, x: 30 * T, y: 26 * T, area: [29, 23, 33, 28],
      line: "Want to work with Mahden? The Post Office is the place." },
    { kind: "cat", x: 15 * T, y: 26 * T, area: [11, 23, 18, 28], line: "Mrrp. (The cat approves of zero-dependency code.)" },
  ];
  npcs.forEach((n) => Object.assign(n, { dir: "down", phase: 0, tx: n.x, ty: n.y, wait: rand() * 2, moving: false, bubble: 0, bubbleVel: 0, bob: rand() * 6 }));

  /* ================= Collision & pathfinding ================= */
  function blockedTile(tx, ty) { return !inside(tx, ty) || solid[at(tx, ty)] === 1; }
  function blocked(x, y, hw, hh) {
    hw = hw || 4; hh = hh || 3;
    const x0 = Math.floor((x - hw) / T), x1 = Math.floor((x + hw) / T);
    const y0 = Math.floor((y - hh) / T), y1 = Math.floor((y + 1) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (blockedTile(tx, ty)) return true;
    return false;
  }
  function moveBody(e, dx, dy) {
    if (dx && !blocked(e.x + dx, e.y)) e.x += dx; else if (dx) { e.vx = 0; e.hitX = true; }
    if (dy && !blocked(e.x, e.y + dy)) e.y += dy; else if (dy) { e.vy = 0; e.hitY = true; }
  }
  function nearestOpen(tx, ty) {
    if (!blockedTile(tx, ty)) return [tx, ty];
    for (let r = 1; r < 6; r++) {
      let best = null, bd = Infinity;
      for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
        if (blockedTile(x, y)) continue;
        const d = (x - tx) ** 2 + (y - ty) ** 2;
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) return best;
    }
    return null;
  }
  function findPath(fx, fy, tx, ty) {
    const start = at(fx, fy), goal = at(tx, ty);
    const prev = new Int32Array(W * H).fill(-1);
    prev[start] = start;
    const queue = [start];
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      if (cur === goal) break;
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ddx, ny = cy + ddy;
        if (blockedTile(nx, ny)) continue;
        const ni = at(nx, ny);
        if (prev[ni] !== -1) continue;
        prev[ni] = cur; queue.push(ni);
      }
    }
    if (prev[goal] === -1) return null;
    const out = [];
    for (let cur = goal; cur !== start; cur = prev[cur]) out.push({ x: (cur % W) * T + T / 2, y: ((cur / W) | 0) * T + T / 2 + 3 });
    return out.reverse();
  }
  function walkTo(wx, wy, place, fast) {
    const target = nearestOpen(Math.floor(wx / T), Math.floor(wy / T));
    if (!target) return;
    const path = findPath(Math.floor(player.x / T), Math.floor(player.y / T), target[0], target[1]);
    if (!path) return;
    if (place) path.push({ x: place.front.x, y: place.front.y - 2 });
    else if (path.length) path[path.length - 1] = { x: Math.max(6, Math.min(WW - 6, wx)), y: Math.max(6, Math.min(WH - 2, wy)) };
    player.path = path;
    player.pending = place || null;
    player.fast = !!fast;
    showMarker(path.length ? path[path.length - 1] : { x: wx, y: wy });
  }
  ctl.walkToPlace = (id) => { const b = places.find((p) => p.id === id); if (b) walkTo(b.front.x, b.front.y + 4, null, true); };
  const marker = { x: 0, y: 0, t: 1 };
  function showMarker(p) { marker.x = p.x; marker.y = p.y; marker.t = 0; }

  /* ================= Particles & ambient life ================= */
  const particles = [];
  const fountain = { x: 24 * T, y: 17 * T + 2 };
  const fireflies = [], butterflies = [], clouds = [];
  for (let i = 0; i < 34; i++) fireflies.push({ x: rand() * WW, y: rand() * WH, phase: rand() * 6.28, speed: 0.3 + rand() * 0.6 });
  for (let i = 0; i < 7; i++) butterflies.push({ x: rand() * WW, y: rand() * WH, phase: rand() * 6.28, c: PETALS[i % PETALS.length], hx: rand() * WW, hy: rand() * WH });
  for (let i = 0; i < 5; i++) clouds.push({ x: rand() * WW * 1.4 - WW * 0.2, y: rand() * WH, r: 40 + rand() * 50, s: 4 + rand() * 5 });

  let fountainAcc = 0, smokeAcc = 0;
  function updateAmbient(dt, time) {
    const k = calm() ? 0.5 : 1;
    fountainAcc += dt * 34 * k;
    while (fountainAcc > 1) {
      fountainAcc -= 1;
      const a = rand() * 6.28;
      const sp = 12 + rand() * 10;
      particles.push({ type: "drop", x: fountain.x, y: fountain.y - 20, z: 0, vx: Math.cos(a) * sp * 0.7, vy: Math.sin(a) * sp * 0.35, vz: 34 + rand() * 12, life: 0, max: 2 });
    }
    smokeAcc += dt * 1.4 * k;
    while (smokeAcc > 1) {
      smokeAcc -= 1;
      buildings.forEach((b) => { if (b.smoke) particles.push({ type: "smoke", x: b.smoke.x, y: b.smoke.y, vx: 3 + rand() * 3, vy: -8 - rand() * 4, life: 0, max: 3 + rand() }); });
    }
    if (rand() < dt * 1.5 * k) particles.push({ type: "ripple", x: fountain.x + (rand() - 0.5) * 34, y: fountain.y + (rand() - 0.5) * 12, life: 0, max: 1.4 });
    if (rand() < dt * 0.8 * k) particles.push({ type: "pondring", x: 4 * T + rand() * 6 * T, y: 24.5 * T + rand() * 4 * T, life: 0, max: 2.2 });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt * k;
      if (p.type === "drop") {
        p.x += p.vx * dt * k; p.y += p.vy * dt * k; p.vz -= 90 * dt * k; p.z += p.vz * dt * k;
        if (p.z < -14) { particles.splice(i, 1); continue; }
      } else if (p.type === "smoke") { p.x += p.vx * dt * k; p.y += p.vy * dt * k; }
      if (p.life > p.max) particles.splice(i, 1);
    }
    fireflies.forEach((f) => {
      f.x += Math.cos(time * f.speed + f.phase) * 8 * dt * k;
      f.y += Math.sin(time * f.speed * 1.3 + f.phase) * 6 * dt * k;
    });
    butterflies.forEach((bf) => {
      if (Math.hypot(bf.hx - bf.x, bf.hy - bf.y) < 8) { bf.hx = rand() * WW; bf.hy = rand() * WH; }
      const a = Math.atan2(bf.hy - bf.y, bf.hx - bf.x) + Math.sin(time * 2 + bf.phase) * 0.9;
      bf.x += Math.cos(a) * 14 * dt * k; bf.y += Math.sin(a) * 14 * dt * k;
    });
    clouds.forEach((c) => { c.x += c.s * dt * k; if (c.x - c.r > WW + 60) { c.x = -c.r - 60; c.y = rand() * WH; } });
  }

  function updateNpcs(dt, time) {
    npcs.forEach((n) => {
      const d = Math.hypot(player.x - n.x, player.y - n.y);
      const talking = d < 30;
      const targetBubble = talking ? 1 : 0;
      // Spring the bubble toward its target (slight overshoot = ease-out-back feel).
      n.bubbleVel += ((targetBubble - n.bubble) * 160 - n.bubbleVel * (calm() ? 26 : 16)) * dt;
      n.bubble += n.bubbleVel * dt;
      if (Math.abs(n.bubble) < 0.002 && !talking) { n.bubble = 0; n.bubbleVel = 0; }
      if (talking) {
        n.moving = false;
        const dx = player.x - n.x, dy = player.y - n.y;
        n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
        return;
      }
      if (n.wait > 0) { n.wait -= dt; n.moving = false; return; }
      const dx = n.tx - n.x, dy = n.ty - n.y, dist = Math.hypot(dx, dy);
      if (dist < 1.5) {
        n.wait = 1 + rand() * 3;
        for (let tries = 0; tries < 12; tries++) {
          const tx = n.area[0] + ((rand() * (n.area[2] - n.area[0] + 1)) | 0);
          const ty = n.area[1] + ((rand() * (n.area[3] - n.area[1] + 1)) | 0);
          if (!blockedTile(tx, ty)) { n.tx = tx * T + T / 2; n.ty = ty * T + T / 2 + 3; break; }
        }
        n.moving = false;
        return;
      }
      const sp = (n.kind === "cat" ? 26 : 20) * dt;
      const mx = (dx / dist) * Math.min(sp, dist), my = (dy / dist) * Math.min(sp, dist);
      n.hitX = n.hitY = false;
      moveBody(n, mx, my);
      if (n.hitX || n.hitY) { n.tx = n.x; n.ty = n.y; }
      n.moving = true;
      n.phase += dt * 7;
      n.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? "left" : "right") : my < 0 ? "up" : "down";
    });
  }

  /* ================= Input ================= */
  const keys = new Set();
  const joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0, moved: false, downAt: 0 };
  let visibleRatio = 1;
  let canvasFocused = false;
  const MOVE = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };

  function typingTarget(el) {
    return el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  }
  window.addEventListener("keydown", (e) => {
    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey || typingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    const onTown = ctl.explore ? (visibleRatio > 0.5 || canvasFocused) : canvasFocused;
    if (!onTown) return;
    if (MOVE[k]) {
      const arrow = k.startsWith("arrow");
      if (arrow && !canvasFocused && visibleRatio < 0.6) return;
      // Buttons and links keep their own keys unless the map has focus.
      if (!canvasFocused && document.activeElement && document.activeElement !== document.body && arrow) return;
      keys.add(k); player.path = null; player.pending = null;
      e.preventDefault();
    } else if (k === "e" || ((k === "enter" || k === " ") && canvasFocused)) {
      if (nearPlace) { e.preventDefault(); openPlace(nearPlace); }
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  canvas.addEventListener("focus", () => (canvasFocused = true));
  canvas.addEventListener("blur", () => { canvasFocused = false; keys.clear(); });

  function toWorld(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { x: cam.x + (clientX - r.left) / zoom, y: cam.y + (clientY - r.top) / zoom };
  }
  function placeAt(p) {
    return places.find((b) => p.x >= b.px && p.x < b.px + b.pw && p.y >= b.py - 12 && p.y < b.py + b.ph) || null;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    canvas.focus({ preventScroll: true });
    joy.id = e.pointerId; joy.sx = e.clientX; joy.sy = e.clientY; joy.moved = false; joy.dx = joy.dy = 0; joy.active = true; joy.downAt = performance.now();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && !joy.active) {
      const hover = placeAt(toWorld(e.clientX, e.clientY));
      canvas.style.cursor = hover ? "pointer" : "crosshair";
    }
    if (!joy.active || e.pointerId !== joy.id) return;
    const dx = e.clientX - joy.sx, dy = e.clientY - joy.sy;
    const dist = Math.hypot(dx, dy);
    if (!joy.moved && dist > 14 && e.pointerType !== "mouse") {
      joy.moved = true;
      player.path = null; player.pending = null;
      if (joystick) {
        const r = stage.getBoundingClientRect();
        joystick.style.left = joy.sx - r.left + "px";
        joystick.style.top = joy.sy - r.top + "px";
        joystick.classList.add("is-active");
      }
    }
    if (joy.moved) {
      const max = 42, m = Math.min(dist, max);
      joy.dx = dist ? (dx / dist) * (m / max) : 0;
      joy.dy = dist ? (dy / dist) * (m / max) : 0;
      if (joyKnob) joyKnob.style.transform = `translate(${joy.dx * 26}px, ${joy.dy * 26}px)`;
    }
  });
  function endPointer(e) {
    if (!joy.active || e.pointerId !== joy.id) return;
    if (!joy.moved && e.type === "pointerup") {
      const p = toWorld(e.clientX, e.clientY);
      const place = placeAt(p);
      if (place && nearPlace === place) openPlace(place);
      else if (place) walkTo(place.front.x, place.front.y, place);
      else {
        const npc = npcs.find((n) => Math.hypot(n.x - p.x, n.y - 8 - p.y) < 12);
        walkTo(npc ? npc.x : p.x, npc ? npc.y + 10 : p.y, null);
      }
    }
    joy.active = false; joy.moved = false; joy.dx = joy.dy = 0;
    if (joystick) joystick.classList.remove("is-active");
    if (joyKnob) joyKnob.style.transform = "";
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  /* ================= Fast travel + prompt ================= */
  places.forEach((b) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "town-chip";
    btn.innerHTML = `<span aria-hidden="true">${b.icon}</span> `;
    btn.appendChild(document.createTextNode(b.short));
    btn.setAttribute("aria-label", `${b.short}: ${b.name}`);
    btn.addEventListener("click", () => {
      // Keyboard and screen-reader users are taken straight inside; pointer
      // users watch the character run there first.
      if (calm() || btn.matches(":focus-visible")) {
        player.x = b.front.x; player.y = b.front.y - 2; player.vx = player.vy = 0;
        player.dir = "up";
        openPlace(b, btn);
      } else walkTo(b.front.x, b.front.y, b, true);
    });
    li.appendChild(btn);
    travelList.appendChild(li);
  });
  promptBtn.addEventListener("click", () => nearPlace && openPlace(nearPlace));

  let nearPlace = null;
  let rearmFrom = null;   // a place that must be walked away from before walking-in works again
  let promptOnTop = false;
  function updatePrompt() {
    const low = (player.y - cam.y) * zoom > ch * 0.55;
    if (low !== promptOnTop) { promptOnTop = low; promptEl.classList.toggle("is-top", low); }
    let best = null, bd = 20;
    places.forEach((b) => {
      const d = Math.hypot(player.x - b.front.x, player.y - b.front.y);
      if (d < bd) { bd = d; best = b; }
    });
    if (rearmFrom && (!best || best !== rearmFrom)) rearmFrom = null;
    if (best !== nearPlace) {
      nearPlace = best;
      if (best) {
        const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
        promptText.textContent = `${best.icon} ${best.name}`;
        promptBtn.textContent = fine ? "Press E to enter" : "Tap to enter";
        promptEl.classList.add("is-visible");
      } else promptEl.classList.remove("is-visible");
    }
  }

  // The place the player is standing at, for explore mode's pop-up. It is entered within the door prompt's
  // reach and only left a few steps further away, so standing at the edge doesn't make it flicker.
  let here = null;
  function updateHere() {
    let next = here;
    if (!here || nearPlace && nearPlace !== here || Math.hypot(player.x - here.front.x, player.y - here.front.y) > 30) next = nearPlace;
    if (next === here) return;
    here = next;
    ctl.here = here ? here.id : null;
    if (ctl.onNear) ctl.onNear(ctl.here);
  }

  /* ================= Dialog ================= */
  let returnFocus = null;
  function openPlace(b, from) {
    if (ctl.onOpen) {
      // While exploring, the place is shown beside you and you keep walking.
      if (!ctl.explore) { player.path = null; player.pending = null; player.vx = player.vy = 0; keys.clear(); }
      ctl.onOpen(b.id);
      return;
    }
    if (dialog.open) return;
    const content = b.content();
    dialogTitle.textContent = b.name;
    dialogIcon.textContent = b.icon;
    dialogBody.replaceChildren();
    if (content) dialogBody.appendChild(content);
    dialog.dataset.place = b.id;
    dialog.classList.toggle("is-wide", !!b.wide);
    dialog.classList.remove("is-closing");
    keys.clear();
    player.path = null; player.pending = null; player.vx = player.vy = 0;
    returnFocus = from || canvas;
    dialog.showModal();
    dialogBody.scrollTop = 0;
    dialogClose.focus({ preventScroll: true });
    rearmFrom = b;
  }
  function closeDialog() {
    if (!dialog.open || dialog.classList.contains("is-closing")) return;
    dialog.classList.add("is-closing");
    const done = () => {
      dialog.classList.remove("is-closing");
      dialog.close();
      if (returnFocus) returnFocus.focus({ preventScroll: true });
    };
    if (calm()) return done();
    setTimeout(done, 220);
  }
  dialogClose.addEventListener("click", closeDialog);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(); });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) closeDialog(); });
  // In-page links inside a building (e.g. "see Projects") close it first.
  dialogBody.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='#']");
    if (a) closeDialog();
  });

  if (hudToggle && hud) {
    const setHud = (open) => {
      hud.classList.toggle("is-collapsed", !open);
      hudToggle.setAttribute("aria-expanded", String(open));
      hudToggle.setAttribute("aria-label", open ? "Hide intro card" : "Show intro card");
    };
    hudToggle.addEventListener("click", () => setHud(hud.classList.contains("is-collapsed")));
    const short = window.matchMedia("(max-height: 520px) and (orientation: landscape)");
    setHud(!short.matches);
    short.addEventListener("change", (e) => setHud(!e.matches));
  }

  /* ================= Sizing ================= */
  let cw = 300, ch = 300, dpr = 1, zoom = 2;
  const cam = { x: 0, y: 0, snapped: false };
  function resize() {
    const r = stage.getBoundingClientRect();
    cw = Math.max(1, r.width); ch = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    // Tiles across the short side grow with screen size (cozy on phones, a
    // wider view on desktops); never zoom out past the world's edges.
    const short = Math.min(cw, ch);
    const tiles = short < 480 ? 15 : short < 760 ? 18 : 21;
    zoom = Math.max(short / (tiles * T), cw / WW, ch / WH);
    zoom = Math.min(zoom, 6);
    if (!running) render(lastTime / 1000);
  }
  new ResizeObserver(resize).observe(stage);

  /* ================= Update ================= */
  let nightAmt = typeof ctl.night === "number" ? ctl.night : (root.getAttribute("data-theme") === "light" ? 0 : 1);
  let sunsetAmt = 0;
  const SPEED = 80;

  function update(dt, time) {
    // Input direction: keyboard, then joystick, then path following.
    let ix = 0, iy = 0;
    keys.forEach((k) => { if (MOVE[k]) { ix += MOVE[k][0]; iy += MOVE[k][1]; } });
    if (joy.moved) { ix += joy.dx; iy += joy.dy; }
    let speed = SPEED;
    if (!ix && !iy && player.path && player.path.length) {
      const wp = player.path[0];
      const dx = wp.x - player.x, dy = wp.y - player.y, d = Math.hypot(dx, dy);
      if (d < 3) {
        player.path.shift();
        if (!player.path.length) {
          player.path = null;
          if (player.pending) { const b = player.pending; player.pending = null; openPlace(b); }
        }
      } else { ix = dx / d; iy = dy / d; }
      if (player.fast) speed = SPEED * 1.7;
    }
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }

    // Eased acceleration / deceleration.
    const accel = 1 - Math.exp(-dt * (mag ? 12 : 16));
    player.vx += (ix * speed - player.vx) * accel;
    player.vy += (iy * speed - player.vy) * accel;
    if (Math.abs(player.vx) < 0.5 && !ix) player.vx = 0;
    if (Math.abs(player.vy) < 0.5 && !iy) player.vy = 0;
    player.hitX = player.hitY = false;
    moveBody(player, player.vx * dt, player.vy * dt);
    // A path that gets stuck (e.g. on an NPC-sized corner) gives up gracefully.
    if (player.path && (player.hitX && player.hitY)) player.path = null;

    const v = Math.hypot(player.vx, player.vy);
    if (v > 6) {
      player.dir = Math.abs(player.vx) > Math.abs(player.vy) ? (player.vx < 0 ? "left" : "right") : player.vy < 0 ? "up" : "down";
      player.phase += dt * (v / 9);
    } else player.phase = 0;

    updatePrompt();
    updateHere();
    // Walking up into a door goes inside (re-armed after leaving the doorstep).
    if (nearPlace && nearPlace !== rearmFrom && iy < -0.5 && player.hitY && !dialog.open) openPlace(nearPlace);

    updateNpcs(dt, time);
    updateAmbient(dt, time);

    places.forEach((b) => {
      const target = b === nearPlace ? 1.22 : 1;
      b.signVel += ((target - b.signScale) * 220 - b.signVel * (calm() ? 30 : 14)) * dt;
      b.signScale += b.signVel * dt;
      b.near += ((b === nearPlace ? 1 : 0) - b.near) * (1 - Math.exp(-dt * 8));
    });
    marker.t = Math.min(1, marker.t + dt * 1.4);

    const night = typeof ctl.night === "number" ? ctl.night : (root.getAttribute("data-theme") === "light" ? 0 : 1);
    nightAmt += (night - nightAmt) * (1 - Math.exp(-dt * 3.2));
    sunsetAmt += ((ctl.sunset || 0) - sunsetAmt) * (1 - Math.exp(-dt * 3.2));

    // Smooth camera follow, clamped to the world.
    const vw = cw / zoom, vh = ch / zoom;
    const lead = calm() ? 0 : 0.25;
    let tx = player.x + player.vx * lead - vw / 2 - (ctl.explore ? (ctl.popX || 0) : (ctl.shiftX || 0)) * vw, ty = player.y - 8 + player.vy * lead - vh / 2 + (ctl.explore ? (ctl.popY || 0) : (ctl.shiftY || 0)) * vh;
    tx = vw >= WW ? (WW - vw) / 2 : Math.max(0, Math.min(WW - vw, tx));
    ty = vh >= WH ? (WH - vh) / 2 : Math.max(0, Math.min(WH - vh, ty));
    if (!cam.snapped) { cam.x = tx; cam.y = ty; cam.snapped = true; }
    const ce = 1 - Math.exp(-dt * 5);
    cam.x += (tx - cam.x) * ce; cam.y += (ty - cam.y) * ce;
    ctl.sx = ((player.x - cam.x) * zoom) / cw;   // where the player is across the screen, 0 to 1
  }

  /* ================= Render ================= */
  function drawTree(g, tr, time) {
    const sway = Math.sin(time * 1.3 + tr.phase) * (calm() ? 0.5 : 1.1);
    const s = tr.size;
    g.fillStyle = "rgba(40,30,60,.22)";
    g.beginPath(); g.ellipse(tr.x, tr.y, 9 * s, 3 * s, 0, 0, 6.28); g.fill();
    rectO(g, tr.x - 2, tr.y - 9 * s, 4, 9 * s, "#8a5a3b");
    const cx = tr.x + sway, cy = tr.y - 16 * s;
    const dark = tr.hue < 0.5 ? "#3f9a4f" : "#4a9f5a", mid = tr.hue < 0.5 ? "#55b562" : "#62bb63", light = "#7fd47a";
    g.fillStyle = OUT;
    [[0, 0, 10], [-6, 3, 7], [6, 3, 7], [0, -6, 7]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(cx + dx * s, cy + dy * s, r * s + 1, 0, 6.28); g.fill(); });
    g.fillStyle = dark;
    [[0, 0, 10], [-6, 3, 7], [6, 3, 7], [0, -6, 7]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(cx + dx * s, cy + dy * s, r * s, 0, 6.28); g.fill(); });
    g.fillStyle = mid;
    [[-1, -2, 8], [-5, 1, 5], [4, 0, 5], [0, -7, 5]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(cx + dx * s, cy + dy * s, r * s, 0, 6.28); g.fill(); });
    g.fillStyle = light;
    g.beginPath(); g.arc(cx - 3 * s, cy - 6 * s, 2.5 * s, 0, 6.28); g.fill();
    g.fillRect(cx + 2 * s, cy - 2 * s, 2, 2);
  }
  function drawLamp(g, l) {
    g.fillStyle = "rgba(40,30,60,.22)"; g.beginPath(); g.ellipse(l.x, l.y, 4, 1.5, 0, 0, 6.28); g.fill();
    rectO(g, l.x - 1, l.y - 18, 2, 18, "#4a4a5a");
    rectO(g, l.x - 3, l.y - 24, 6, 6, nightAmt > 0.5 ? "#ffe9a6" : "#fff6d6");
    g.fillStyle = "#4a4a5a"; g.fillRect(l.x - 4, l.y - 25, 8, 2); g.fillRect(l.x - 2, l.y - 1, 4, 1);
  }
  function drawFountain(g, time) {
    const { x, y } = fountain;
    g.fillStyle = "rgba(40,30,60,.2)"; g.beginPath(); g.ellipse(x, y + 4, 32, 12, 0, 0, 6.28); g.fill();
    g.fillStyle = OUT; g.beginPath(); g.ellipse(x, y, 31, 15, 0, 0, 6.28); g.fill();
    g.fillStyle = "#d9d2c3"; g.beginPath(); g.ellipse(x, y, 30, 14, 0, 0, 6.28); g.fill();
    g.fillStyle = "#c4bba8"; g.fillRect(x - 30, y, 60, 4);
    g.fillStyle = "#6fcbe9"; g.beginPath(); g.ellipse(x, y - 1, 25, 10, 0, 0, 6.28); g.fill();
    g.fillStyle = "#9fe0f4"; g.beginPath(); g.ellipse(x - 6 + Math.sin(time) * 2, y - 4, 10, 3, 0, 0, 6.28); g.fill();
    particles.forEach((p) => {
      if (p.type !== "ripple") return;
      const t = p.life / p.max;
      g.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.7})`; g.lineWidth = 1;
      g.beginPath(); g.ellipse(p.x, p.y, 2 + t * 8, 1 + t * 3, 0, 0, 6.28); g.stroke();
    });
    rectO(g, x - 3, y - 18, 6, 16, "#e8e2d4");
    g.fillStyle = OUT; g.beginPath(); g.ellipse(x, y - 18, 10, 4, 0, 0, 6.28); g.fill();
    g.fillStyle = "#e8e2d4"; g.beginPath(); g.ellipse(x, y - 18, 9, 3, 0, 0, 6.28); g.fill();
    g.fillStyle = "#6fcbe9"; g.beginPath(); g.ellipse(x, y - 18.5, 7, 2, 0, 0, 6.28); g.fill();
    const jet = 6 + Math.sin(time * 6) * 1.5;
    g.fillStyle = "#bdeefb"; g.fillRect(x - 1, y - 20 - jet, 2, jet);
    g.fillStyle = "#ffffff"; g.fillRect(x - 1, y - 22 - jet, 2, 2);
  }
  function drawWater(g, time) {
    const k = calm() ? 0.5 : 1;
    // Drifting shimmer lines on the pond.
    for (let i = 0; i < 9; i++) {
      const px = 3.5 * T + ((i * 37 + time * 8 * k) % (7 * T));
      const py = 24.5 * T + ((i * 23) % (4 * T));
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      if (!inside(tx, ty) || ground[at(tx, ty)] !== WATER) continue;
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(time * 2 + i)})`;
      g.fillRect(Math.round(px), Math.round(py), 5, 1);
    }
    particles.forEach((p) => {
      if (p.type !== "pondring") return;
      const t = p.life / p.max;
      g.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.6})`; g.lineWidth = 1;
      g.beginPath(); g.ellipse(p.x, p.y, 2 + t * 10, 1 + t * 4, 0, 0, 6.28); g.stroke();
    });
    lilies.forEach((l) => {
      const by = l.y + Math.sin(time * 1.5 * k + l.phase) * 0.8;
      g.fillStyle = OUT; g.beginPath(); g.ellipse(l.x, by, 6, 3, 0, 0, 6.28); g.fill();
      g.fillStyle = "#5fb35a"; g.beginPath(); g.ellipse(l.x, by, 5, 2.4, 0, 0.4, 6.0); g.lineTo(l.x, by); g.fill();
      if (l.flower) { g.fillStyle = "#ff9fc4"; g.fillRect(l.x - 1, by - 2, 3, 2); g.fillStyle = "#fff"; g.fillRect(l.x, by - 2, 1, 1); }
    });
  }
  function drawFlowers(g, time, vx0, vy0, vx1, vy1) {
    const k = calm() ? 0.4 : 1;
    flowers.forEach((f) => {
      if (f.x < vx0 - 4 || f.x > vx1 + 4 || f.y < vy0 - 6 || f.y > vy1 + 4) return;
      const sway = Math.sin(time * 2.2 * k + f.phase + f.x * 0.02) * (f.tulip ? 0.8 : 0.6);
      g.fillStyle = "#4f9a45"; g.fillRect(f.x, f.y - (f.tulip ? 4 : 2), 1, f.tulip ? 4 : 2);
      g.fillStyle = f.c;
      if (f.tulip) { g.fillRect(f.x - 1 + sway, f.y - 7, 3, 3); g.fillRect(f.x - 1 + sway, f.y - 8, 1, 1); g.fillRect(f.x + 1 + sway, f.y - 8, 1, 1); }
      else { g.fillRect(f.x - 1 + sway, f.y - 3, 3, 1); g.fillRect(f.x + sway, f.y - 4, 1, 3); g.fillStyle = "#ffe08a"; g.fillRect(f.x + sway, f.y - 3, 1, 1); }
    });
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function wrap(g, text, maxW) {
    const words = text.split(" "), lines = [];
    let line = "";
    words.forEach((w) => {
      const test = line ? line + " " + w : w;
      if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  let running = false, lastTime = 0, rafId = 0;
  function render(time) {
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#7fbf5c";
    g.fillRect(0, 0, canvas.width, canvas.height);

    const s = zoom * dpr;
    // Snap the camera to whole device pixels to avoid shimmering seams.
    const camX = Math.round(cam.x * s) / s, camY = Math.round(cam.y * s) / s;
    g.setTransform(s, 0, 0, s, -camX * s, -camY * s);
    const vx0 = camX, vy0 = camY, vx1 = camX + cw / zoom, vy1 = camY + ch / zoom;

    g.drawImage(groundCanvas, 0, 0);
    drawWater(g, time);
    drawFlowers(g, time, vx0, vy0, vx1, vy1);

    // Walk-target marker.
    if (marker.t < 1) {
      const e = 1 - Math.pow(1 - marker.t, 3);
      g.strokeStyle = `rgba(255,255,255,${1 - marker.t})`; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(marker.x, marker.y, 3 + e * 7, 1.5 + e * 3, 0, 0, 6.28); g.stroke();
    }

    // Door glow (under the y-sorted layer so it sits on the building face).
    const drawables = [];
    places.forEach((b) => drawables.push({ y: b.py + b.ph, f: () => {
      g.drawImage(b.sprite, b.px, b.py - 16);
      if (b.near > 0.02) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 5);
        g.strokeStyle = `rgba(255,236,140,${b.near * pulse})`; g.lineWidth = 2;
        roundRect(g, b.door.x - 1, b.door.y - 1, b.door.w + 2, b.door.h + 2, 4); g.stroke();
      }
    } }));
    trees.forEach((tr) => { if (tr.x > vx0 - 24 && tr.x < vx1 + 24 && tr.y > vy0 - 4 && tr.y < vy1 + 40) drawables.push({ y: tr.y, f: () => drawTree(g, tr, time) }); });
    lamps.forEach((l) => drawables.push({ y: l.y, f: () => drawLamp(g, l) }));
    drawables.push({ y: fountain.y + 12, f: () => drawFountain(g, time) });
    npcs.forEach((n) => drawables.push({ y: n.y, f: () => {
      const idleBob = !n.moving ? Math.round(Math.sin(time * 2.4 + n.bob) * 0.6 - 0.2) : 0;
      if (n.kind === "cat") drawCat(g, n.x, n.y, n.dir, time, n.moving);
      else drawPerson(g, n.x, n.y, n.dir, n.moving ? (Math.floor(n.phase) % 2) + 1 : 0, n.pal, n.moving && Math.floor(n.phase) % 2 ? -1 : idleBob);
    } }));
    const pv = Math.hypot(player.vx, player.vy);
    const pf = pv > 6 ? (Math.floor(player.phase) % 2) + 1 : 0;
    drawables.push({ y: player.y + 0.1, f: () => drawPerson(g, player.x, player.y, player.dir, pf, PLAYER_PAL, pf === 1 ? -1 : pv > 6 ? 0 : Math.round(Math.sin(time * 2.2) * 0.5 - 0.3)) });
    drawables.sort((a, b) => a.y - b.y).forEach((d) => d.f());

    // Fountain spray and chimney smoke on top.
    particles.forEach((p) => {
      if (p.type === "drop") {
        g.fillStyle = `rgba(220,248,255,${0.9 - (p.life / p.max) * 0.5})`;
        g.fillRect(p.x, p.y - p.z, 1.5, 1.5);
      } else if (p.type === "smoke") {
        const t = p.life / p.max;
        g.fillStyle = `rgba(245,245,250,${(1 - t) * 0.6})`;
        g.beginPath(); g.arc(p.x, p.y, 2 + t * 5, 0, 6.28); g.fill();
      }
    });

    // Daytime: butterflies and soft cloud shadows drifting over the town.
    const day = 1 - nightAmt;
    if (day > 0.02) {
      butterflies.forEach((bf) => {
        const flap = Math.abs(Math.sin(time * 14 + bf.phase));
        g.fillStyle = bf.c; g.globalAlpha = day;
        g.fillRect(bf.x - 2 * flap - 0.5, bf.y - 1, 2 * flap + 0.5, 2);
        g.fillRect(bf.x + 0.5, bf.y - 1, 2 * flap + 0.5, 2);
        g.fillStyle = OUT; g.fillRect(bf.x, bf.y - 1, 0.6, 2);
        g.globalAlpha = 1;
      });
      clouds.forEach((c) => {
        if (c.x + c.r * 1.2 < vx0 || c.x - c.r * 1.2 > vx1) return;
        g.save(); g.translate(c.x, c.y); g.scale(1, 0.5);
        const grad = g.createRadialGradient(0, 0, 0, 0, 0, c.r);
        grad.addColorStop(0, `rgba(40,60,90,${0.07 * day})`);
        grad.addColorStop(1, "rgba(40,60,90,0)");
        g.fillStyle = grad; g.fillRect(-c.r, -c.r, c.r * 2, c.r * 2);
        g.restore();
      });
    }

    // Golden hour: a warm wash before night falls.
    if (sunsetAmt > 0.01) {
      g.fillStyle = `rgba(255,122,54,${0.22 * sunsetAmt})`;
      g.fillRect(vx0 - 2, vy0 - 2, vx1 - vx0 + 4, vy1 - vy0 + 4);
    }
    // Night: darken, then add warm light from lamps, windows and fireflies.
    if (nightAmt > 0.01) {
      g.fillStyle = `rgba(22,26,74,${0.5 * nightAmt})`;
      g.fillRect(vx0 - 2, vy0 - 2, vx1 - vx0 + 4, vy1 - vy0 + 4);
      g.globalCompositeOperation = "lighter";
      lamps.forEach((l) => {
        const flick = 0.85 + 0.15 * Math.sin(time * 9 + l.phase) * Math.sin(time * 3.7 + l.phase * 2);
        const r = 34 * flick;
        const grad = g.createRadialGradient(l.x, l.y - 21, 0, l.x, l.y - 21, r);
        grad.addColorStop(0, `rgba(255,200,110,${0.55 * nightAmt})`);
        grad.addColorStop(1, "rgba(255,200,110,0)");
        g.fillStyle = grad; g.fillRect(l.x - r, l.y - 21 - r, r * 2, r * 2);
      });
      places.forEach((b) => b.windows.forEach((wnd, i) => {
        const flick = 0.9 + 0.1 * Math.sin(time * 2 + i + b.px);
        g.fillStyle = `rgba(255,190,90,${0.55 * nightAmt * flick})`;
        g.fillRect(wnd.x + 1, wnd.y + 1, wnd.w - 2, wnd.h - 2);
        const cx = wnd.x + wnd.w / 2, cy = wnd.y + wnd.h / 2;
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, 18);
        grad.addColorStop(0, `rgba(255,190,90,${0.22 * nightAmt})`);
        grad.addColorStop(1, "rgba(255,190,90,0)");
        g.fillStyle = grad; g.fillRect(cx - 18, cy - 18, 36, 36);
      }));
      fireflies.forEach((f) => {
        if (f.x < vx0 || f.x > vx1 || f.y < vy0 || f.y > vy1) return;
        const a = Math.max(0, Math.sin(time * 2.5 + f.phase)) * nightAmt;
        const grad = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 5);
        grad.addColorStop(0, `rgba(220,255,140,${0.9 * a})`);
        grad.addColorStop(1, "rgba(220,255,140,0)");
        g.fillStyle = grad; g.fillRect(f.x - 5, f.y - 5, 10, 10);
      });
      g.globalCompositeOperation = "source-over";
    }
    // Blinking antenna lights on the lab and tower (day and night).
    buildings.forEach((b) => {
      if (!b.blink) return;
      const on = Math.sin(time * 3 + b.px) > 0;
      g.fillStyle = on ? "#ff5d73" : "#7a2a3a";
      g.fillRect(b.blink.x - 1, b.blink.y - 1, 2, 2);
    });

    /* ---- Screen-space text: signs and speech bubbles stay crisp ---- */
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const toS = (wx, wy) => [(wx - camX) * zoom, (wy - camY) * zoom];
    const fs = Math.max(11, Math.min(15, zoom * 4.4));
    g.textAlign = "center"; g.textBaseline = "middle";
    // Labels: place the unpinned ones first, then pin edge labels on screen
    // and slide them down past any label they would cover.
    g.font = `700 ${fs}px Inter, system-ui, sans-serif`;
    const labels = [];
    // the page's fixed bar (name, clock, buttons) and review strip cover the town: labels keep clear of them too
    const covers = [...document.querySelectorAll(".bar .chip, .mock")].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.bottom > 0);
    places.forEach((b) => {
      const [x0, roofY] = toS(b.px + b.pw / 2, b.py + b.roofTop);
      const left = (b.px - camX) * zoom, right = (b.px + b.pw - camX) * zoom;
      if (right < 0 || left > cw || roofY < -40 || roofY > ch - 4) return;   // roof not on screen   // building off screen
      const sc = Math.max(0.6, b.signScale);
      // iPhone browsers measure emoji as ~0 wide in canvas, so the icon gets a
      // fixed slot and only the plain text is measured.
      const text = b.short;
      const iconW = 0, gap = 0, pad = fs * 0.7;
      const textW = g.measureText(text).width;
      const tw = pad + iconW + gap + textW + pad, th = fs * 1.75;
      const y0 = roofY - (th * sc) / 2 - 3;   // sits just above the roof's highest point
      const half = (tw / 2) * sc + 6, halfH = (th / 2) * sc + 4;
      // a label stays with its house: it fades out as it nears a screen edge, so none is ever cut off or left behind
      const room = Math.min(x0 - half, cw - half - x0, y0 - halfH, ch - halfH - y0);
      let alpha = Math.max(0, Math.min(1, room / 28));
      const lw = (tw / 2) * sc, lh = (th / 2) * sc;
      covers.forEach((r) => {
        const gap = Math.max(r.left - (x0 + lw), (x0 - lw) - r.right, r.top - (y0 + lh), (y0 - lh) - r.bottom);
        alpha = Math.min(alpha, Math.max(0, Math.min(1, (gap - 2) / 16)));
      });
      if (alpha <= 0) return;
      labels.push({ b, text, iconW, gap, pad, tw, th, sc, sx: x0, sy: y0, w: tw * sc, h: th * sc, alpha, pinned: false });
    });
    labels.sort((p, q) => (q.b.near > 0.5) - (p.b.near > 0.5) || p.pinned - q.pinned);
    const placed = [];
    const hits = (l) => placed.some((o) => Math.abs(o.sx - l.sx) < (o.w + l.w) / 2 + 4 && Math.abs(o.sy - l.sy) < (o.h + l.h) / 2 + 3);
    labels.forEach((l) => {
      for (let tries = 0; tries < 4 && hits(l); tries++) l.sy += l.h + 6;
      if (hits(l) || l.sy > ch - l.h / 2 - 4) return;   // no room: skip rather than overlap
      placed.push(l);
      g.save(); g.globalAlpha = l.alpha; g.translate(l.sx, l.sy); g.scale(l.sc, l.sc);
      g.fillStyle = "rgba(59,47,74,.35)"; roundRect(g, -l.tw / 2 + 1.5, -l.th / 2 + 2.5, l.tw, l.th, l.th / 2); g.fill();
      g.fillStyle = l.b.near > 0.5 ? "#fff3b0" : "#fffaf0";
      roundRect(g, -l.tw / 2, -l.th / 2, l.tw, l.th, l.th / 2); g.fill();
      g.strokeStyle = OUT; g.lineWidth = 1.5; g.stroke();
      // Draw left-aligned from known positions instead of trusting centring.
      g.textAlign = "left";
      g.fillText(l.b.icon, -l.tw / 2 + l.pad, 1);
      g.fillStyle = OUT; g.fillText(l.text, -l.tw / 2 + l.pad + l.iconW + l.gap, 1);
      g.textAlign = "center";
      g.restore();
    });
    npcs.forEach((n) => {
      if (n.bubble < 0.02) return;
      const [sx, sy] = toS(n.x, n.y - (n.kind === "cat" ? 14 : 22));
      g.save();
      g.font = `600 ${fs * 0.95}px Inter, system-ui, sans-serif`;
      const maxW = Math.min(220, cw * 0.6);
      const lines = wrap(g, n.line, maxW);
      const lh = fs * 1.3;
      const bw = Math.max(...lines.map((l) => g.measureText(l).width)) + fs * 1.4;
      const bh = lines.length * lh + fs * 0.9;
      const bx = Math.max(8 + bw / 2, Math.min(cw - 8 - bw / 2, sx));
      g.translate(bx, sy - 6); g.scale(n.bubble, n.bubble);
      g.globalAlpha = Math.min(1, n.bubble * 1.4);
      g.fillStyle = "#ffffff"; g.strokeStyle = OUT; g.lineWidth = 1.5;
      roundRect(g, -bw / 2, -bh, bw, bh, 10); g.fill(); g.stroke();
      const tailX = Math.max(-bw / 2 + 12, Math.min(bw / 2 - 12, sx - bx));
      g.beginPath(); g.moveTo(tailX - 6, -1); g.lineTo(tailX, 7); g.lineTo(tailX + 6, -1); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(tailX - 6, 0); g.lineTo(tailX, 7); g.lineTo(tailX + 6, 0); g.stroke();
      g.fillStyle = OUT;
      lines.forEach((l, i) => g.fillText(l, 0, -bh + fs * 0.45 + lh * (i + 0.5)));
      g.restore();
    });
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    update(dt, now / 1000);
    render(now / 1000);
    rafId = requestAnimationFrame(frame);
  }
  function start() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(rafId); }

  new IntersectionObserver((entries) => {
    entries.forEach((e) => { visibleRatio = e.intersectionRatio; });
    if (visibleRatio > 0 && !document.hidden) start(); else stop();
  }, { threshold: [0, 0.25, 0.5, 0.6, 0.75, 1] }).observe(section);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (visibleRatio > 0) start(); });

  resize();
  update(0, 0);
  render(0);

  // Test and debugging hook (read-only snapshot).
  window.__town = { get player() { return { x: player.x, y: player.y, dir: player.dir }; }, get near() { return nearPlace && nearPlace.id; }, places: places.map((p) => p.id) };
})();
