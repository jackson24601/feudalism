(() => {
  const stage = document.querySelector(".game");
  const layer = document.getElementById("villagers");
  const menu = document.getElementById("task-menu");
  const title = document.getElementById("task-menu-title");
  const current = document.getElementById("task-menu-current");
  const health = document.getElementById("task-menu-health");
  const status = document.getElementById("task-status");
  const closeButton = menu?.querySelector(".task-menu__close");
  const buildToggle = document.getElementById("build-toggle");
  const buildMenu = document.getElementById("build-menu");
  if (!stage || !layer || !menu || !title || !current || !health || !closeButton) return;
  if (!buildToggle || !buildMenu) return;

  const portraitQuery = window.matchMedia("(max-width: 700px)");
  const villagers = [
    {
      id: "alda",
      name: "Alda",
      landscape: { x: 0.372, y: 0.358 },
      portrait: { x: 0.292, y: 0.318 },
    },
    {
      id: "bram",
      name: "Bram",
      landscape: { x: 0.312, y: 0.514 },
      portrait: { x: 0.198, y: 0.484 },
    },
    {
      id: "cora",
      name: "Cora",
      landscape: { x: 0.398, y: 0.668 },
      portrait: { x: 0.248, y: 0.654 },
    },
    {
      id: "dunstan",
      name: "Dunstan",
      landscape: { x: 0.578, y: 0.294 },
      portrait: { x: 0.668, y: 0.278 },
    },
    {
      id: "edith",
      name: "Edith",
      landscape: { x: 0.628, y: 0.466 },
      portrait: { x: 0.718, y: 0.458 },
    },
  ];

  const buildings = [
    { name: "Cottage", cost: { wood: 100, food: 500 } },
    { name: "Farm", cost: { wood: 300, stone: 50 } },
    { name: "Chapel", cost: { wood: 500, food: 500, stone: 200 } },
    { name: "Mine", cost: { wood: 600, food: 1000 } },
  ];

  const MAX_HIT_POINTS = 10;
  const FOOD_YIELD = 10;
  const FOOD_EVERY_MS = 30000;
  const WOOD_YIELD = 5;
  const WOOD_EVERY_MS = 60000;
  const FELL_TREE_MS = 120000;
  const WALK_SPEED = 52;
  const STEP_MS = 10;
  // Browsers wake hidden tabs at least once a minute, so a longer gap means the
  // computer slept and the manor should not earn hours of harvest at once.
  const MAX_CATCH_UP_MS = 120000;
  const LABEL_SPACE = 38;
  const HINT_SPACE = 46;
  const ELBOW_ROOM = 50;

  // All positions below are in map pixels, at the villager's feet.
  const lands = {
    landscape: {
      width: 1280,
      height: 720,
      plots: [
        [403, 404], [449, 440], [493, 466],
        [802, 360], [848, 384], [832, 268], [868, 318],
      ],
      river: [
        [578, 172], [594, 205], [592, 228], [565, 255], [547, 280], [543, 308],
        [570, 345], [604, 385], [622, 425], [612, 465], [590, 500], [568, 540],
        [556, 590], [556, 650], [570, 719],
      ],
      solids: [
        [448, 262, 492, 302], [430, 312, 466, 340], [422, 332, 468, 372],
        [514, 370, 570, 414], [596, 240, 680, 310], [716, 202, 770, 250],
        [732, 292, 786, 340], [658, 355, 858, 498],
      ],
    },
    portrait: {
      width: 720,
      height: 1280,
      plots: [
        [135, 700], [180, 822], [234, 768],
        [522, 632], [590, 655], [572, 432], [586, 528],
      ],
      river: [
        [318, 275], [345, 340], [340, 370], [318, 410], [290, 470], [283, 520],
        [285, 560], [300, 610], [335, 660], [365, 700], [375, 730], [355, 790],
        [325, 850], [290, 920], [262, 1000], [255, 1070],
      ],
      solids: [
        [190, 458, 238, 512], [175, 532, 210, 573], [162, 580, 211, 641],
        [256, 646, 316, 716], [328, 430, 420, 530], [448, 357, 505, 422],
        [468, 518, 530, 594], [408, 636, 606, 858],
      ],
    },
  };
  for (const [layout, land] of Object.entries(lands)) {
    land.trees = (window.manorTrees?.[layout] || []).map(([x, y, half], id) => ({
      id,
      x,
      y,
      half,
      chopped: 0,
      felled: false,
    }));
  }

  const stock = Object.create(null);
  for (const node of document.querySelectorAll("[data-resource]")) {
    stock[node.dataset.resource] = Number(node.textContent);
  }

  const tasks = Object.create(null);
  let layout = portraitQuery.matches ? "portrait" : "landscape";
  let openId = null;
  let lastFocus = null;

  function mapView() {
    const land = lands[layout];
    const viewW = stage.clientWidth || window.innerWidth;
    const viewH = stage.clientHeight || window.innerHeight;
    const scale = Math.max(viewW / land.width, viewH / land.height);
    return {
      scale,
      viewW,
      viewH,
      originX: (viewW - land.width * scale) / 2,
      originY: (viewH - land.height * scale) / 2,
    };
  }

  function homeOf(villager) {
    const spot = villager[layout];
    const land = lands[layout];
    return { x: spot.x * land.width, y: spot.y * land.height };
  }

  function addResource(name, amount) {
    stock[name] += amount;
    const node = document.querySelector(`[data-resource="${name}"]`);
    if (node) node.textContent = String(stock[name]);
    if (!buildMenu.hidden) syncBuildMenu();
  }

  function listResources(amounts) {
    return Object.entries(amounts)
      .map(([name, amount]) => {
        const label = name[0].toUpperCase() + name.slice(1);
        return `${amount.toLocaleString("en-US")} ${label}`;
      })
      .join(", ");
  }

  // Materials set aside for a villager's current project come back if they
  // switch, so they count towards whatever that villager builds next.
  function missingFor(building, villager) {
    const missing = {};
    for (const [name, amount] of Object.entries(building.cost)) {
      const short = amount - stock[name] - (villager.building?.cost[name] || 0);
      if (short > 0) missing[name] = short;
    }
    return missing;
  }

  function setProject(villager, building) {
    const before = villager.building;
    villager.building = building;
    for (const [name, amount] of Object.entries(before?.cost || {})) {
      addResource(name, amount);
    }
    for (const [name, amount] of Object.entries(building?.cost || {})) {
      addResource(name, -amount);
    }
  }

  function riverX(y) {
    const river = lands[layout].river;
    if (y <= river[0][1]) return river[0][0];
    for (let i = 1; i < river.length; i += 1) {
      const [x1, y1] = river[i];
      if (y > y1) continue;
      const [x0, y0] = river[i - 1];
      return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    }
    return river[river.length - 1][0];
  }

  function sameBank(a, b) {
    return a.x < riverX(a.y) === b.x < riverX(b.y);
  }

  function isOnSolid(spot) {
    return lands[layout].solids.some(
      ([x0, y0, x1, y1]) =>
        spot.x > x0 - 10 && spot.x < x1 + 10 && spot.y > y0 && spot.y < y1 + 2,
    );
  }

  // Can a villager stand here without leaving the screen or sliding under the HUD?
  function isReachable(spot, view, figureHeight) {
    const x = view.originX + spot.x * view.scale;
    const y = view.originY + spot.y * view.scale;
    const bar = document.querySelector(".resource-bar");
    const floor = bar ? bar.offsetTop : view.viewH;
    return (
      x > 38 &&
      x < view.viewW - 38 &&
      y - figureHeight > HINT_SPACE &&
      y + LABEL_SPACE < floor
    );
  }

  function nearest(villager, spots) {
    let best = null;
    let bestCost = Infinity;
    for (const spot of spots) {
      let cost = Math.hypot(spot.x - villager.x, spot.y - villager.y);
      // There is no bridge, so the far bank is only a last resort.
      if (!sameBank(villager, spot)) cost += 10000;
      if (cost < bestCost) {
        best = spot;
        bestCost = cost;
      }
    }
    return best;
  }

  function figureHeight(villager) {
    return villager.button.querySelector(".villager__figure").offsetHeight;
  }

  // Keeps figures and name labels from piling on top of each other.
  function isCrowded(spot, others, view, figureHeight) {
    return others.some((other) => {
      const at = other.target || other;
      return (
        Math.abs(at.x - spot.x) * view.scale < ELBOW_ROOM &&
        Math.abs(at.y - spot.y) * view.scale < figureHeight + LABEL_SPACE
      );
    });
  }

  function findPlot(villager) {
    const view = mapView();
    const height = figureHeight(villager);
    const others = villagers.filter((other) => other !== villager);
    const taken = new Set(others.map((other) => other.plot));
    const free = lands[layout].plots
      .map(([x, y], id) => ({ x, y, plot: id + 1, facing: 1 }))
      .filter((spot) => !taken.has(spot.plot));
    const visible = free.filter((spot) => isReachable(spot, view, height));
    const roomy = visible.filter(
      (spot) => sameBank(villager, spot) && !isCrowded(spot, others, view, height),
    );
    return [roomy, visible, free].map((spots) => nearest(villager, spots)).find(Boolean);
  }

  function findTree(villager) {
    const view = mapView();
    const height = figureHeight(villager);
    const reach = (height * 0.45) / view.scale;
    const others = villagers.filter((other) => other !== villager);
    const spots = [];
    for (const tree of lands[layout].trees) {
      if (tree.felled || others.some((other) => other.tree === tree)) continue;
      const sides = [-1, 1]
        .map((side) => ({
          x: tree.x + side * reach,
          y: tree.y + 2,
          facing: -side,
          tree,
        }))
        .filter(
          (spot) =>
            isReachable(spot, view, height) &&
            isReachable(tree, view, 0) &&
            Math.abs(spot.x - riverX(spot.y)) > 26 &&
            sameBank(spot, tree) &&
            !isOnSolid(spot) &&
            !isCrowded(spot, others, view, height),
        );
      const spot = nearest(villager, sides);
      if (spot) spots.push(spot);
    }
    return nearest(villager, spots);
  }

  function setPose(villager, pose) {
    if (villager.pose === pose) return;
    villager.pose = pose;
    for (const name of ["walking", "farming", "chopping"]) {
      villager.button.classList.toggle(`is-${name}`, name === pose);
    }
  }

  function face(villager, direction) {
    if (villager.facing === direction) return;
    villager.facing = direction;
    villager.button.style.setProperty("--facing", direction);
  }

  function chooseTarget(villager) {
    villager.tree = null;
    villager.plot = null;
    villager.target = null;
    const task = tasks[villager.id];
    let target = null;
    if (task === "Farm") target = findPlot(villager);
    else if (task === "Chop Wood") target = findTree(villager);
    else target = homeOf(villager);
    if (target) {
      villager.target = target;
      villager.tree = target.tree || null;
      villager.plot = target.plot || null;
      if (Math.abs(target.x - villager.x) > 1) {
        face(villager, target.x < villager.x ? -1 : 1);
      }
    }
    villager.arrived = false;
    setPose(villager, target ? "walking" : "idle");
  }

  function arrive(villager) {
    villager.arrived = true;
    if (villager.target.facing) face(villager, villager.target.facing);
    if (villager.tree) setPose(villager, "chopping");
    else if (villager.plot) setPose(villager, "farming");
    else setPose(villager, "idle");
  }

  function walk(villager) {
    const dx = villager.target.x - villager.x;
    const dy = villager.target.y - villager.y;
    const distance = Math.hypot(dx, dy);
    const stride = (WALK_SPEED * STEP_MS) / 1000;
    if (distance <= stride) {
      villager.x = villager.target.x;
      villager.y = villager.target.y;
      arrive(villager);
      return;
    }
    villager.x += (dx / distance) * stride;
    villager.y += (dy / distance) * stride;
  }

  function work(villager) {
    if (!villager.tree && !villager.plot) return;
    villager.worked += STEP_MS;
    if (villager.plot) {
      if (villager.worked % FOOD_EVERY_MS === 0) addResource("food", FOOD_YIELD);
      return;
    }
    if (villager.worked % WOOD_EVERY_MS === 0) addResource("wood", WOOD_YIELD);
    const tree = villager.tree;
    tree.chopped += STEP_MS;
    if (tree.chopped >= FELL_TREE_MS) {
      tree.felled = true;
      window.manorMap?.clearTree(layout, tree.id);
      chooseTarget(villager);
    }
  }

  function draw(villager, view) {
    const { button, x, y } = villager;
    button.style.left = `${view.originX + x * view.scale}px`;
    button.style.top = `${view.originY + y * view.scale}px`;
    button.style.zIndex = String(Math.round(y));
  }

  let clock = performance.now();
  let owed = 0;

  function advance() {
    const now = performance.now();
    owed += Math.min(now - clock, MAX_CATCH_UP_MS);
    clock = now;
    const moving = new Set();
    while (owed >= STEP_MS) {
      owed -= STEP_MS;
      for (const villager of villagers) {
        if (!villager.target) continue;
        if (villager.arrived) {
          work(villager);
        } else {
          walk(villager);
          moving.add(villager);
        }
      }
    }
    if (!moving.size) return;
    const view = mapView();
    for (const villager of moving) draw(villager, view);
  }

  function frame() {
    advance();
    requestAnimationFrame(frame);
  }

  // The two maps are drawn differently, so everyone resumes at a matching spot.
  function changeLayout() {
    layout = portraitQuery.matches ? "portrait" : "landscape";
    for (const villager of villagers) {
      villager.tree = null;
      villager.plot = null;
      villager.target = null;
      Object.assign(villager, homeOf(villager));
    }
    for (const villager of villagers) {
      if (!tasks[villager.id]) continue;
      chooseTarget(villager);
      if (!villager.target) continue;
      villager.x = villager.target.x;
      villager.y = villager.target.y;
      arrive(villager);
    }
  }

  function placeVillagers() {
    if (portraitQuery.matches !== (layout === "portrait")) changeLayout();
    const view = mapView();
    for (const villager of villagers) draw(villager, view);
    if (openId) positionMenu();
    stage.classList.add("has-villagers");
  }

  function taskLabel(id) {
    const { building } = villagers.find((villager) => villager.id === id);
    if (building) return `Build ${building.name}`;
    return tasks[id] || "Unassigned";
  }

  function syncVillager(villager) {
    const button = layer.querySelector(`[data-villager="${villager.id}"]`);
    if (!button) return;
    const task = taskLabel(villager.id);
    button.querySelector(".villager__task").textContent = task;
    button.setAttribute(
      "aria-label",
      task === "Unassigned"
        ? `${villager.name}, villager, no task assigned`
        : `${villager.name}, villager, assigned to ${task}`,
    );
    button.classList.toggle("is-assigned", task !== "Unassigned");
  }

  function positionMenu() {
    const button = layer.querySelector(`[data-villager="${openId}"]`);
    const panel = menu.querySelector(".task-menu__panel");
    if (!button || !panel || portraitQuery.matches || window.innerWidth <= 700) {
      panel.style.left = "";
      panel.style.top = "";
      panel.style.maxHeight = "";
      return;
    }
    const rect = button.getBoundingClientRect();
    const margin = 12;
    const bar = document.querySelector(".resource-bar");
    const floor = bar
      ? bar.getBoundingClientRect().top - margin
      : window.innerHeight - margin;
    panel.style.maxHeight = `${floor - margin}px`;
    const panelRect = panel.getBoundingClientRect();
    let left = rect.right + 10;
    let top = rect.top - 8;
    if (left + panelRect.width > window.innerWidth - margin) {
      left = rect.left - panelRect.width - 10;
    }
    if (left < margin) left = margin;
    if (top + panelRect.height > floor) {
      top = floor - panelRect.height;
    }
    if (top < margin) top = margin;
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }

  function syncBuildMenu() {
    const villager = villagers.find((item) => item.id === openId);
    if (!villager) return;
    for (const building of buildings) {
      const { option, need } = building;
      const chosen = villager.building === building;
      const missing = listResources(missingFor(building, villager));
      const blocked = Boolean(missing);
      option.classList.toggle("is-selected", chosen);
      option.setAttribute("aria-pressed", String(chosen));
      option.setAttribute("aria-disabled", String(blocked));
      need.hidden = !blocked;
      need.textContent = blocked ? `Missing: ${missing}` : "";
    }
  }

  function showBuildMenu(open) {
    buildMenu.hidden = !open;
    buildToggle.setAttribute("aria-expanded", String(open));
    if (open) syncBuildMenu();
    if (openId) positionMenu();
    if (open) buildMenu.scrollIntoView({ block: "nearest" });
  }

  function openMenu(id) {
    const villager = villagers.find((item) => item.id === id);
    const button = layer.querySelector(`[data-villager="${id}"]`);
    if (!villager || !button) return;
    openId = id;
    lastFocus = button;
    title.textContent = villager.name;
    const task = taskLabel(id);
    current.textContent = task === "Unassigned" ? "No task yet" : `Currently: ${task}`;
    health.textContent = `Hit points: ${villager.hitPoints} / ${MAX_HIT_POINTS}`;
    for (const choice of menu.querySelectorAll(".task-menu__choice")) {
      const selected = choice.dataset.task === tasks[id];
      choice.classList.toggle("is-selected", selected);
      choice.setAttribute("aria-pressed", selected ? "true" : "false");
    }
    menu.hidden = false;
    stage.classList.add("menu-open");
    showBuildMenu(false);
    const selected = menu.querySelector(".task-menu__choice.is-selected");
    (selected || menu.querySelector(".task-menu__choice")).focus();
  }

  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    stage.classList.remove("menu-open");
    openId = null;
    if (lastFocus) lastFocus.focus();
  }

  function assignTask(task, building = null) {
    if (!openId) return;
    const villager = villagers.find((item) => item.id === openId);
    if (building && listResources(missingFor(building, villager))) return;
    if (tasks[openId] !== task || villager.building !== building) {
      tasks[openId] = task;
      setProject(villager, building);
      villager.worked = 0;
      syncVillager(villager);
      chooseTarget(villager);
    }
    if (status) status.textContent = `${villager.name} is assigned to ${taskLabel(openId)}.`;
    closeMenu();
  }

  for (const villager of villagers) {
    const button = layer.querySelector(`[data-villager="${villager.id}"]`);
    if (!button) continue;
    button.querySelector(".villager__figure").innerHTML =
      '<img src="assets/villager-peasant.png" alt="" width="78" height="140" />' +
      '<span class="villager__action"></span>';
    Object.assign(villager, homeOf(villager), {
      button,
      hitPoints: MAX_HIT_POINTS,
      building: null,
      worked: 0,
      target: null,
      tree: null,
      plot: null,
      arrived: false,
    });
    syncVillager(villager);
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (openId === villager.id) closeMenu();
      else openMenu(villager.id);
    });
  }

  for (const building of buildings) {
    const item = document.createElement("li");
    item.innerHTML =
      '<button class="build-menu__option" type="button">' +
      '<span class="build-menu__name"></span>' +
      '<span class="build-menu__cost"></span>' +
      '<span class="build-menu__need" hidden></span>' +
      "</button>";
    building.option = item.querySelector("button");
    building.need = item.querySelector(".build-menu__need");
    building.option.dataset.building = building.name;
    item.querySelector(".build-menu__name").textContent = building.name;
    item.querySelector(".build-menu__cost").textContent = listResources(building.cost);
    building.option.addEventListener("click", () => assignTask("Build", building));
    buildMenu.append(item);
  }

  for (const choice of menu.querySelectorAll(".task-menu__choice")) {
    if (choice === buildToggle) continue;
    choice.addEventListener("click", () => assignTask(choice.dataset.task));
  }
  buildToggle.addEventListener("click", () => showBuildMenu(buildMenu.hidden));

  closeButton.addEventListener("click", closeMenu);
  menu.addEventListener("click", (event) => {
    if (event.target === menu) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  window.addEventListener("resize", placeVillagers);
  portraitQuery.addEventListener("change", placeVillagers);
  if ("ResizeObserver" in window) {
    new ResizeObserver(placeVillagers).observe(stage);
  }

  placeVillagers();
  requestAnimationFrame(frame);
  // Animation frames stop in a hidden tab; the timer keeps the work going.
  setInterval(advance, 1000);
})();
