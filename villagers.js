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
  const choices = menu.querySelector(".task-menu__choices");
  const farmChoice = menu.querySelector('[data-task="Farm"]');
  const farmNote = document.getElementById("farm-note");
  const mineChoice = menu.querySelector('[data-task="Mine"]');
  const chapelMenu = document.getElementById("chapel-menu");
  const chapelMonks = document.getElementById("chapel-monks");
  const trainButton = document.getElementById("train-monk");
  const trainNeed = document.getElementById("train-monk-need");
  const monkMenu = document.getElementById("monk-menu");
  const monkTitle = document.getElementById("monk-menu-title");
  const monkCurrent = document.getElementById("monk-menu-current");
  const prayNote = document.getElementById("pray-note");
  const scribeNote = document.getElementById("scribe-note");
  const researchNote = document.getElementById("research-note");
  const garrisonMenu = document.getElementById("garrison-menu");
  const garrisonStatus = document.getElementById("garrison-status");
  const unitOptions = document.getElementById("unit-options");
  const manor = document.getElementById("manor");
  const hint = document.querySelector(".game__hint");
  if (!buildToggle || !buildMenu || !farmNote || !mineChoice || !chapelMenu || !monkMenu) return;
  if (!garrisonMenu || !manor) return;
  const monkChoices = monkMenu.querySelectorAll(".task-menu__choice");
  const scribeChoice = monkMenu.querySelector('[data-monk-task="Scribe"]');
  const researchChoice = monkMenu.querySelector('[data-monk-task="Research"]');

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

  // Sizes are in map pixels. Depth is how much of the height rests on the ground.
  const buildings = [
    {
      name: "Cottage",
      cost: { wood: 100, food: 500 },
      seconds: 120,
      width: 62,
      height: 56,
      depth: 28,
    },
    {
      name: "Farm",
      cost: { wood: 300, stone: 50 },
      seconds: 180,
      width: 108,
      height: 68,
      depth: 66,
    },
    {
      name: "Chapel",
      cost: { wood: 500, food: 500, stone: 200 },
      seconds: 240,
      width: 80,
      height: 109,
      depth: 40,
    },
    {
      name: "Mine",
      cost: { wood: 600, food: 1000 },
      seconds: 300,
      width: 100,
      height: 71,
      depth: 30,
      once: true,
      onRock: true,
    },
    {
      name: "Library",
      cost: { wood: 500, stone: 500 },
      seconds: 240,
      width: 78,
      height: 104,
      depth: 40,
      undiscovered: true,
    },
    {
      name: "Watermill",
      cost: { wood: 500, stone: 300, food: 200 },
      seconds: 180,
      width: 84,
      height: 88,
      depth: 36,
      once: true,
      undiscovered: true,
      research: true,
      byRiver: true,
    },
    {
      name: "Sawmill",
      cost: { wood: 750, stone: 100, iron: 100 },
      seconds: 180,
      width: 100,
      height: 70,
      depth: 32,
      once: true,
      undiscovered: true,
      research: true,
    },
    {
      name: "Garrison",
      cost: { wood: 300, stone: 300, iron: 100 },
      seconds: 180,
      width: 104,
      height: 88,
      depth: 36,
      once: true,
      undiscovered: true,
      research: true,
    },
  ];
  const library = buildings.find((type) => type.name === "Library");
  const MONK_COST = { food: 500, gold: 100 };
  // Every strikeMs in range a unit flips a coin, and on a 1 it does its damage.
  const unitTypes = [
    {
      name: "Spearman",
      cost: { iron: 50, gold: 5 },
      seconds: 120,
      hitPoints: 15,
      damage: 2,
      strikeMs: 2000,
      about: "15 hit points. 2 damage up close.",
    },
    {
      name: "Archer",
      cost: { iron: 25, wood: 50, gold: 15 },
      seconds: 240,
      hitPoints: 5,
      damage: 3,
      strikeMs: 3000,
      rangeCm: 2,
      about: "5 hit points. 3 damage from 2 cm.",
    },
  ];
  const NEW_NAMES = [
    "Frida", "Godwin", "Hilda", "Ivo", "Joan", "Kenric", "Lettice", "Maud",
    "Nicholas", "Osric", "Petra", "Rowena", "Sibyl", "Thurstan", "Wulfric",
  ];

  const MAX_HIT_POINTS = 10;
  // What each kind of work earns: resource, amount, and how often in milliseconds.
  const YIELDS = {
    farming: [["food", 10, 15000]],
    chopping: [["wood", 5, 20000]],
    mining: [["stone", 10, 60000], ["iron", 5, 60000], ["gold", 5, 120000]],
  };
  const POSES = [
    "walking", "farming", "chopping", "building", "mining", "praying", "writing",
    "fighting",
  ];
  const WOLF_CHANCE_MS = 60000;
  const STRIKE_MS = 2000;
  const WOLF_SPEED = 170;
  const WOLF_FALL_MS = 2400;
  // Any blow that lands kills a wolf.
  const WOLF_HIT_POINTS = 1;
  // One centimeter on screen, as CSS measures it.
  const CM_PX = 96 / 2.54;
  const CHARGE_SPEED = 104;
  const SWING_MS = 400;
  const ARROW_MS = 220;
  const FELL_TREE_MS = 40000;
  const GROW_TREE_MS = 90000;
  const PRAYERS_FOR_MIRACLE = 100;
  // One roll of a three-sided die picks one of these.
  const MIRACLES = [{ food: 100 }, { wood: 50 }, { gold: 10 }];
  const MIRACLE_SHOWN_MS = 6000;
  const DISCOVER_LIBRARY_MS = 300000;
  const RESEARCH_MS = 180000;
  const PRAYER_LAP_MS = 14000;
  const WALK_SPEED = 52;
  const STEP_MS = 10;
  // Browsers wake hidden tabs at least once a minute, so a longer gap means the
  // computer slept and the manor should not earn hours of harvest at once.
  const MAX_CATCH_UP_MS = 120000;
  const LABEL_SPACE = 38;
  const HINT_SPACE = 46;
  const ELBOW_ROOM = 50;
  const NEWS_MS = 7000;

  // All positions below are in map pixels, at the villager's feet.
  const lands = {
    landscape: {
      width: 1280,
      height: 720,
      // Each starting farm lists the places a villager can stand in it.
      farms: [
        [[449, 440], [403, 404], [493, 466]],
        [[832, 268], [868, 318]],
        [[848, 384], [802, 360]],
      ],
      fields: [
        [359, 362, 430, 420], [395, 395, 480, 460], [430, 430, 526, 500],
        [750, 218, 885, 322], [743, 322, 925, 392],
      ],
      manorSpace: [590, 232, 686, 372],
      mine: [752, 476],
      pits: [
        [688, 494], [816, 494], [752, 518], [872, 480], [700, 548], [804, 548],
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
      farms: [
        [[180, 822], [135, 700], [234, 768]],
        [[572, 432], [586, 528]],
        [[522, 632], [590, 655]],
      ],
      fields: [
        [98, 632, 190, 730], [120, 690, 250, 800], [165, 770, 312, 886],
        [500, 375, 640, 560], [500, 555, 640, 678],
      ],
      manorSpace: [318, 425, 432, 630],
      mine: [500, 815],
      pits: [
        [425, 838], [576, 838], [500, 862], [390, 782], [440, 906], [560, 906],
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
    const startCleared = new Set(window.manorStartClearing?.[layout]);
    land.trees = (window.manorTrees?.[layout] || []).map(([x, y, half], id) => ({
      id,
      x,
      y,
      half,
      chopped: 0,
      felled: startCleared.has(id),
      grown: false,
    }));
  }

  const stock = Object.create(null);
  for (const node of document.querySelectorAll("[data-resource]")) {
    stock[node.dataset.resource] = Number(node.textContent);
  }

  const tasks = Object.create(null);
  let structures = [];
  const monks = [];
  const units = [];
  let garrison = null;
  let prayerClock = 0;
  let wolves = [];
  let wolfClock = 0;
  let growClock = 0;
  let newcomers = 0;
  let layout = portraitQuery.matches ? "portrait" : "landscape";
  let openId = null;
  let openChapel = null;
  let openMonk = null;
  let garrisonOpen = false;
  let chosen = null;
  let fiefReady = false;
  let hallAnswered = false;
  let lastFocus = null;

  function roll(sides) {
    return Math.floor(Math.random() * sides) + 1;
  }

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
    if (villager.cottage) return besideBuilding(villager.cottage);
    const spot = villager[layout];
    const land = lands[layout];
    return { x: spot.x * land.width, y: spot.y * land.height };
  }

  function addResource(name, amount) {
    stock[name] += amount;
    const node = document.querySelector(`[data-resource="${name}"]`);
    if (node) node.textContent = String(stock[name]);
    if (!buildMenu.hidden) syncBuildMenu();
    if (openChapel) syncChapelMenu();
    if (garrisonOpen) syncGarrisonMenu();
  }

  function addResources(amounts, sign) {
    for (const [name, amount] of Object.entries(amounts)) {
      addResource(name, sign * amount);
    }
  }

  function listResources(amounts) {
    return Object.entries(amounts)
      .map(([name, amount]) => {
        const label = name[0].toUpperCase() + name.slice(1);
        return `${amount.toLocaleString("en-US")} ${label}`;
      })
      .join(", ");
  }

  function missingFor(cost, returned = {}) {
    const missing = {};
    for (const [name, amount] of Object.entries(cost)) {
      const short = amount - stock[name] - (returned[name] || 0);
      if (short > 0) missing[name] = short;
    }
    return listResources(missing);
  }

  // Says why a villager cannot start a building, or nothing if they can. Their
  // unfinished project would be given up, so its materials and land count as free.
  function obstacleTo(type, villager) {
    const others = structures.filter((item) => item !== villager.project);
    const built = type.once && others.find((item) => item.type === type);
    if (built) return built.done ? "Already built" : "Already being built";
    const missing = missingFor(type.cost, villager.project?.type.cost);
    if (findSite(type, villager, others)) return missing && `Missing: ${missing}`;
    if (type.byRiver) {
      return missing
        ? `Missing: ${missing}, cleared land beside the stream`
        : "Missing: cleared land beside the stream. Chop down trees by the water.";
    }
    return missing
      ? `Missing: ${missing}, cleared land`
      : "Missing: cleared land. Chop down more trees.";
  }

  function overlaps(a, b) {
    return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  }

  function groundOf(type, spot, margin = 0) {
    return [
      spot.x - type.width / 2 - margin,
      spot.y - type.depth - margin,
      spot.x + type.width / 2 + margin,
      spot.y + margin,
    ];
  }

  // Trees behind a building only need their trunks off its land; trees in front
  // must not poke through its walls.
  function treesInTheWay(type, spot) {
    const ground = groundOf(type, spot, 6);
    const outline = groundOf({ ...type, depth: type.height }, spot);
    return lands[layout].trees.filter((tree) => {
      if (tree.felled) return false;
      const { x, y, half } = tree;
      if (y <= spot.y) return x > ground[0] && x < ground[2] && y > ground[1];
      return overlaps(outline, [x - half * 0.7, y - half * 2, x + half * 0.7, y]);
    });
  }

  // Clicking one of these opens its menu, and its name hangs underneath.
  function hasMenu(type) {
    return type.name === "Chapel" || type.name === "Garrison";
  }

  function isOpenGround(type, spot, others, scale, homes) {
    const land = lands[layout];
    const ground = groundOf(type, spot);
    const outline = groundOf({ ...type, depth: type.height }, spot);
    const bank = type.width / 2 + 24;
    const besideWater = type.byRiver
      ? riverBeside(type, spot)
      : [ground[1], spot.y].every((y) => Math.abs(spot.x - riverX(y)) > bank);
    // Whoever lives in a cottage waits beside it, and must not block the manor.
    const porch = type.name === "Cottage" ? 46 : 0;
    const withPorch = [outline[0] - porch, outline[1], outline[2] + porch, outline[3]];
    // Leaves room for the name that hangs under some buildings.
    const label = 24 / scale;
    const spread = (kind, at) => {
      const box = groundOf({ ...kind, depth: kind.height }, at, 4);
      if (kind.name === "Chapel") {
        // Monks at prayer walk close around it.
        box[0] -= 20;
        box[2] += 20;
      }
      if (hasMenu(kind)) box[3] += label;
      return box;
    };
    return (
      besideWater &&
      sameBank({ x: spot.x, y: ground[1] }, spot) &&
      !overlaps(withPorch, land.manorSpace) &&
      !land.pits.some(([x, y]) =>
        overlaps(outline, [x - 18, y - 40, x + 18, y + LABEL_SPACE / scale]),
      ) &&
      ![...land.solids, ...land.fields].some((box) => overlaps(ground, box)) &&
      !others.some(
        (item) =>
          item.sites[layout] &&
          overlaps(spread(type, spot), spread(item.type, item.sites[layout])),
      ) &&
      !homes.some(({ x, y }) => overlaps(outline, [x - 18, y - 24, x + 18, y + 12]))
    );
  }

  function isBuildingInView(type, spot, view) {
    const inset = Math.max(0, type.width / 2 - 30 / view.scale);
    return [-inset, inset].every((dx) =>
      isReachable({ x: spot.x + dx, y: spot.y }, view, type.height * view.scale),
    );
  }

  // Building land always takes in the stump of at least one of the given trees.
  function sitesAround(type, trees, others) {
    const spots = [];
    const { scale } = mapView();
    const homes = villagers
      .filter(({ cottage }) => !cottage || cottage.sites[layout])
      .map(homeOf);
    for (const tree of trees) {
      for (const dy of [2, type.depth / 2, type.depth - 2]) {
        for (const dx of [0, -0.25, 0.25, -0.45, 0.45]) {
          const spot = { x: tree.x + dx * type.width, y: tree.y + dy };
          if (isOpenGround(type, spot, others, scale, homes)) spots.push(spot);
        }
      }
    }
    return spots;
  }

  // The watermill sits on the bank: its near wall is just off the water.
  function riverBeside(type, spot) {
    const ground = groundOf(type, spot);
    let nearest = Infinity;
    for (let y = ground[1]; y <= spot.y; y += 4) {
      const rx = riverX(y);
      if (rx > ground[0] && rx < ground[2]) return false;
      const dist = rx < ground[0] ? ground[0] - rx : rx - ground[2];
      nearest = Math.min(nearest, dist);
    }
    return nearest >= 10 && nearest <= 36;
  }

  function bankSites(type, others) {
    const land = lands[layout];
    const { scale } = mapView();
    const homes = villagers
      .filter(({ cottage }) => !cottage || cottage.sites[layout])
      .map(homeOf);
    const spots = [];
    for (let y = 80; y < land.height - 12; y += 8) {
      const rx = riverX(y);
      for (const side of [-1, 1]) {
        const spot = { x: rx + side * (type.width / 2 + 22), y };
        if (isOpenGround(type, spot, others, scale, homes)) spots.push(spot);
      }
    }
    return spots;
  }

  function findSite(type, from, others) {
    const land = lands[layout];
    if (type.onRock) return { x: land.mine[0], y: land.mine[1] };
    const view = mapView();
    const cleared = land.trees.filter((tree) => tree.felled);
    if (type.byRiver) {
      return bankSites(type, others)
        .filter((spot) =>
          cleared.some((tree) => Math.hypot(tree.x - spot.x, tree.y - spot.y) < type.width + 18),
        )
        .map((spot) => ({ spot, cost: walkCost(from, spot) }))
        .sort((a, b) => a.cost - b.cost)
        .find(
          ({ spot }) =>
            !treesInTheWay(type, spot).length && isBuildingInView(type, spot, view),
        )?.spot;
    }
    return sitesAround(type, cleared, others)
      .map((spot) => ({ spot, cost: walkCost(from, spot) }))
      .sort((a, b) => a.cost - b.cost)
      .find(
        ({ spot }) =>
          !treesInTheWay(type, spot).length && isBuildingInView(type, spot, view),
      )?.spot;
  }

  function fell(tree) {
    tree.felled = true;
    if (tree.grown) window.manorMap?.uprootTree(layout, tree.id);
    else window.manorMap?.clearTree(layout, tree.id);
  }

  // A grown tree needs open grass or a stump that nothing has been built on.
  function canGrowAt(x, y, half, view) {
    const land = lands[layout];
    if (x < half + 4 || y < half * 2 + 4 || x > land.width - half - 4 || y > land.height - 4) {
      return false;
    }
    if (Math.abs(x - riverX(y)) < half + 18) return false;
    if (!isReachable({ x, y }, view, 0)) return false;
    if (isOnSolid({ x, y })) return false;
    const crown = [x - half, y - half * 2, x + half, y + 2];
    if (land.fields.some((box) => overlaps(crown, box))) return false;
    if (overlaps(crown, land.manorSpace)) return false;
    if (land.pits.some(([px, py]) => overlaps(crown, [px - 16, py - 28, px + 16, py + 8]))) {
      return false;
    }
    if (
      structures.some(
        (item) =>
          item.sites[layout] &&
          overlaps(crown, groundOf({ ...item.type, depth: item.type.height }, item.sites[layout], 8)),
      )
    ) {
      return false;
    }
    if (
      land.trees.some(
        (tree) =>
          !tree.felled &&
          Math.hypot(tree.x - x, tree.y - y) < tree.half + half + 8,
      )
    ) {
      return false;
    }
    return Boolean(window.manorMap?.groundFits(layout, x, y, half));
  }

  function growTree() {
    if (!window.manorMap?.treeSize) return;
    const land = lands[layout];
    const view = mapView();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const size = window.manorMap.treeSize(layout);
      if (!size) return;
      const spots = [];
      for (const tree of land.trees) {
        if (tree.felled && canGrowAt(tree.x, tree.y, size.half, view)) {
          spots.push({ x: tree.x, y: tree.y });
        }
      }
      for (let y = 36; y < land.height - 16; y += 14) {
        for (let x = 24; x < land.width - 24; x += 14) {
          if (canGrowAt(x, y, size.half, view)) spots.push({ x, y });
        }
      }
      if (!spots.length) continue;
      const spot = spots[Math.floor(Math.random() * spots.length)];
      const planted = window.manorMap.plantTree(layout, spot.x, spot.y, size.donor);
      if (!planted) continue;
      land.trees.push({
        id: planted.id,
        x: spot.x,
        y: spot.y,
        half: planted.half,
        chopped: 0,
        felled: false,
        grown: true,
      });
      announce("A new tree has grown on the manor lands.");
      return;
    }
  }

  // A building that already stands keeps its place when the other map comes in,
  // even if that map still has trees there.
  function claimSite(type, from, others) {
    const view = mapView();
    const site = findSite(type, from, others);
    if (site) return site;
    const spots = type.byRiver
      ? bankSites(type, others)
      : sitesAround(type, lands[layout].trees, others);
    const spot =
      nearest(from, spots.filter((item) => isBuildingInView(type, item, view))) ||
      nearest(from, spots) ||
      (type.byRiver
        ? { x: riverX(lands[layout].height * 0.62) + type.width / 2 + 22, y: lands[layout].height * 0.62 }
        : nearest(from, sitesAround(type, lands[layout].trees, others)));
    if (!spot) return findSite(buildings[0], from, others);
    treesInTheWay(type, spot).forEach(fell);
    return spot;
  }

  function besideBuilding({ type, sites }) {
    const site = sites[layout];
    const view = mapView();
    const spots = [-1, 1].map((side) => ({
      x: site.x + side * (type.width / 2 + 14),
      y: site.y + 4,
      facing: -side,
    }));
    return (
      spots.find(
        (spot) =>
          isReachable(spot, view, 0) && Math.abs(spot.x - riverX(spot.y)) > 26,
      ) || spots[0]
    );
  }

  function startProject(villager, type) {
    const site = findSite(type, villager, structures);
    const node = document.createElement(hasMenu(type) ? "button" : "div");
    const art = `<img src="assets/building-${type.name.toLowerCase()}.webp" alt="" />`;
    node.className = "structure is-unfinished";
    node.innerHTML =
      `<span class="structure__plan">${art}</span>` +
      `<span class="structure__art">${art}</span>` +
      '<span class="structure__progress"><span></span></span>' +
      '<span class="structure__time"></span>';
    if (hasMenu(type)) {
      node.type = "button";
      node.disabled = true;
    }
    const structure = {
      type,
      node,
      sites: { [layout]: site },
      worked: 0,
      done: false,
    };
    villager.project = structure;
    structures.push(structure);
    layer.append(node);
    addResources(type.cost, -1);
    drawStructure(structure, mapView());
    syncProgress(structure);
  }

  function abandonProject(villager) {
    const { project } = villager;
    if (!project) return;
    villager.project = null;
    structures = structures.filter((item) => item !== project);
    project.node.remove();
    addResources(project.type.cost, 1);
  }

  function timeLeft(ms) {
    const left = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  }

  function syncProgress({ type, node, worked }) {
    const time = timeLeft(type.seconds * 1000 - worked);
    node.style.setProperty("--built", `${(worked / (type.seconds * 10)).toFixed(1)}%`);
    node.querySelector(".structure__time").textContent = time;
  }

  function drawAt(node, spot, view) {
    node.style.left = `${view.originX + spot.x * view.scale}px`;
    node.style.top = `${view.originY + spot.y * view.scale}px`;
    node.style.zIndex = String(Math.round(spot.y));
  }

  function drawStructure({ type, node, sites }, view) {
    const site = sites[layout];
    drawAt(node, site, view);
    node.style.width = `${type.width * view.scale}px`;
    node.style.height = `${type.height * view.scale}px`;
    // The watermill is painted with its wheel on the left, and it must face the water.
    node.classList.toggle("is-mirrored", Boolean(type.byRiver) && site.x < riverX(site.y));
    // Fields lie flat, so whoever works in one is drawn over it.
    if (type.name === "Farm") node.style.zIndex = String(Math.round(site.y - type.height));
  }

  // Where a monk stands to write or wait: beside the chapel, clear of everyone else.
  function findMonkSpot(monk) {
    const { type, sites } = monk.chapel;
    const site = sites[layout];
    const view = mapView();
    const reach = Math.max(type.width / 2 + 16, 54 / view.scale);
    const spots = [
      [-reach, 8], [reach, 8], [-reach * 0.5, 30], [reach * 0.5, 30],
      [-reach - 34, 22], [reach + 34, 22],
    ].map(([dx, dy]) => ({ x: site.x + dx, y: site.y + dy }));
    const open = spots.filter(
      (spot) =>
        isReachable(spot, view, 0) &&
        Math.abs(spot.x - riverX(spot.y)) > 26 &&
        !isOnSolid(spot),
    );
    const others = [...villagers, ...monks, ...units].filter((other) => other !== monk);
    const height = figureHeight(monk);
    const roomy = open.find((spot) => !isCrowded(spot, others, view, height));
    if (roomy) return { ...roomy, facing: roomy.x < site.x ? 1 : -1 };
    const row = open.length ? open : spots;
    const i = monk.chapel.monks.indexOf(monk);
    const spot = row[i % row.length];
    return {
      x: spot.x,
      y: spot.y + Math.floor(i / row.length) * 12,
      facing: spot.x < site.x ? 1 : -1,
    };
  }

  function prayerPath({ type, sites }) {
    const site = sites[layout];
    return {
      x: site.x,
      y: site.y - type.depth / 2 + 3,
      rx: type.width / 2 + 14,
      ry: type.depth / 2 + 7,
    };
  }

  // Each monk keeps a place of his own on the lap, so they do not bunch up.
  function prayerPlace(monk) {
    return prayerClock / PRAYER_LAP_MS + monk.chapel.monks.indexOf(monk) * 0.618;
  }

  function joinPrayerPath(monk) {
    const path = prayerPath(monk.chapel);
    const angle = Math.atan2((monk.y - path.y) / path.ry, (monk.x - path.x) / path.rx);
    monk.angle = angle;
    return {
      x: path.x + Math.cos(angle) * path.rx,
      y: path.y + Math.sin(angle) * path.ry,
      pose: "praying",
    };
  }

  // He starts at the nearest point of the lap and walks faster until he has
  // caught up with his place on it.
  function circleChapel(monk) {
    if (monk.lag === null) {
      const behind = prayerPlace(monk) - monk.angle / (2 * Math.PI);
      monk.lag = behind - Math.floor(behind);
    }
    monk.lag = Math.max(0, monk.lag - (STEP_MS / PRAYER_LAP_MS) * 0.6);
    const angle = (prayerPlace(monk) - monk.lag) * 2 * Math.PI;
    const path = prayerPath(monk.chapel);
    monk.x = path.x + Math.cos(angle) * path.rx;
    monk.y = path.y + Math.sin(angle) * path.ry;
    face(monk, Math.sin(angle) > 0 ? -1 : 1);
  }

  function pray(monk) {
    circleChapel(monk);
    monk.prayed += STEP_MS;
    if (monk.prayed < PRAYERS_FOR_MIRACLE * 1000) return;
    monk.prayed = 0;
    const rolled = roll(MIRACLES.length);
    const gift = MIRACLES[rolled - 1];
    addResources(gift, 1);
    showMiracle(monk.chapel, rolled, listResources(gift));
    announce(`A miracle! The die shows ${rolled}: +${listResources(gift)}.`);
  }

  function showMiracle(chapel, rolled, gift) {
    chapel.miracle?.remove();
    const node = document.createElement("div");
    node.className = "miracle";
    node.setAttribute("aria-hidden", "true");
    node.innerHTML =
      `<span class="miracle__die">${"<i></i>".repeat(rolled)}</span>` +
      `<span class="miracle__gift">+${gift}</span>`;
    chapel.miracle = node;
    chapel.node.append(node);
    setTimeout(() => node.remove(), MIRACLE_SHOWN_MS);
  }

  function write(monk) {
    monk.written += STEP_MS;
    if (monk.written >= DISCOVER_LIBRARY_MS) discoverLibrary(monk);
  }

  function discoverLibrary(finder) {
    library.undiscovered = false;
    library.item.hidden = false;
    announce(`${finder.name} has discovered how to build a Library.`);
    for (const monk of monks) {
      if (monk.task !== "Scribe") continue;
      monk.task = null;
      chooseMonkTarget(monk);
      syncMonk(monk);
    }
    if (openId) {
      syncMenu();
      positionMenu();
    }
  }

  function libraryHall() {
    return structures.find((item) => item.done && item.type.name === "Library");
  }

  function researchLeft() {
    return buildings.some((type) => type.research && type.undiscovered);
  }

  function hasBuilt(name) {
    return structures.some((item) => item.done && item.type.name === name);
  }

  function showMonk(monk, shown) {
    monk.inside = !shown;
    monk.button.classList.toggle("is-inside", !shown);
    monk.button.toggleAttribute("aria-hidden", !shown);
  }

  function chooseMonkTarget(monk) {
    monk.lag = null;
    monk.arrived = false;
    monk.target = null;
    showMonk(monk, true);
    if (monk.task === "Pray") {
      monk.target = joinPrayerPath(monk);
    } else if (monk.task === "Research" && libraryHall()) {
      monk.target = { ...besideBuilding(libraryHall()), pose: null };
    } else {
      const pose = monk.task === "Scribe" ? "writing" : null;
      monk.target = { ...findMonkSpot(monk), pose };
    }
    if (Math.abs(monk.target.x - monk.x) > 1) {
      face(monk, monk.target.x < monk.x ? -1 : 1);
    }
    setPose(monk, "walking");
  }

  // Puts a monk straight where his task is, without the walk.
  function placeMonk(monk) {
    if (monk.inside && monk.task === "Research" && libraryHall()) {
      const door = besideBuilding(libraryHall());
      Object.assign(monk, { x: door.x, y: door.y, target: { ...door, pose: null }, arrived: true });
      showMonk(monk, false);
      return;
    }
    const { x, y } = monk.chapel.sites[layout];
    Object.assign(monk, { x, y: y + 8, target: null });
    chooseMonkTarget(monk);
    monk.x = monk.target.x;
    monk.y = monk.target.y;
    arrive(monk);
  }

  function research(monk) {
    if (!monk.inside) {
      showMonk(monk, false);
      return;
    }
    monk.researched += STEP_MS;
    if (monk.researched >= RESEARCH_MS) finishResearch(monk);
  }

  function finishResearch(monk) {
    monk.researched = 0;
    monk.task = null;
    const door = libraryHall() ? besideBuilding(libraryHall()) : findMonkSpot(monk);
    Object.assign(monk, { x: door.x, y: door.y, target: null, arrived: true });
    showMonk(monk, true);
    setPose(monk, "idle");
    const left = buildings.filter((type) => type.research && type.undiscovered);
    if (!left.length) {
      announce(`${monk.name} found no new building left to discover.`);
    } else {
      const type = left[Math.floor(Math.random() * left.length)];
      type.undiscovered = false;
      type.item.hidden = false;
      announce(`${monk.name} has discovered how to build a ${type.name}.`);
    }
    syncMonk(monk);
    chooseMonkTarget(monk);
    if (openId) {
      syncMenu();
      positionMenu();
    }
  }

  function openDoors({ type, node }, onOpen) {
    node.disabled = false;
    node.setAttribute("aria-label", `Open the ${type.name.toLowerCase()}`);
    node.setAttribute("aria-haspopup", "dialog");
    node.insertAdjacentHTML(
      "beforeend",
      `<span class="structure__name" aria-hidden="true">${type.name}</span>`,
    );
    node.addEventListener("click", onOpen);
    const view = mapView();
    for (const villager of villagers) {
      const idle = !tasks[villager.id] && !villager.foe;
      if (idle && hidesDoor(villager, view, figureHeight(villager))) chooseTarget(villager);
    }
  }

  function finishProject(villager) {
    const structure = villager.project;
    const { type, node } = structure;
    structure.done = true;
    villager.project = null;
    delete tasks[villager.id];
    node.classList.remove("is-unfinished");
    node.querySelector(".structure__plan").remove();
    node.querySelector(".structure__progress").remove();
    node.querySelector(".structure__time").remove();

    let news = `${villager.name} finished the ${type.name}.`;
    if (type.name === "Cottage") {
      news += ` ${addVillager(structure).name} has joined the village.`;
    } else if (type.name === "Farm") {
      news += " One more villager can farm.";
    } else if (type.name === "Chapel") {
      openDoors(structure, () => openChapelMenu(structure));
      structure.monks = [];
      news += " Click it to train monks.";
    } else if (type.name === "Mine") {
      mineChoice.hidden = false;
      choices.classList.add("has-mine");
      news += " Villagers can now be assigned to Mine.";
    } else if (type.name === "Library") {
      researchChoice.hidden = false;
      news += " Monks can now Research here.";
    } else if (type.name === "Watermill") {
      news += " Food is now produced 1.5 times faster.";
    } else if (type.name === "Sawmill") {
      news += " Wood is now chopped 1.5 times faster.";
    } else if (type.name === "Garrison") {
      openDoors(structure, openGarrisonMenu);
      structure.training = null;
      structure.trained = 0;
      garrison = structure;
      news += " Click it to train military units.";
    }
    announce(news);
    checkLevel();
    syncVillager(villager);
    chooseTarget(villager);
    if (openId) {
      syncMenu();
      positionMenu();
    }
  }

  const restingHint = hint?.textContent;
  let hintTimer = 0;

  function announce(news) {
    if (status) status.textContent = news;
    if (!hint) return;
    hint.textContent = news;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      hint.textContent = restingHint;
    }, NEWS_MS);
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
    const raised = structures
      .filter((item) => item.sites[layout])
      .map((item) => groundOf(item.type, item.sites[layout]));
    return [...lands[layout].solids, ...raised].some(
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

  function walkCost(villager, spot) {
    const distance = Math.hypot(spot.x - villager.x, spot.y - villager.y);
    // There is no bridge, so the far bank is only a last resort.
    return sameBank(villager, spot) ? distance : distance + 10000;
  }

  function nearest(villager, spots) {
    let best = null;
    let bestCost = Infinity;
    for (const spot of spots) {
      const cost = walkCost(villager, spot);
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

  function allFarms() {
    const started = lands[layout].farms.map((spots, id) => ({ spots, plot: id + 1 }));
    const built = structures
      .filter((item) => item.done && item.type.name === "Farm")
      .map((item) => ({
        spots: [[item.sites[layout].x, item.sites[layout].y - item.type.depth * 0.4]],
        plot: item,
      }));
    return [...started, ...built];
  }

  function freeFarms(villager) {
    const taken = new Set(
      villagers.filter((other) => other !== villager).map((other) => other.plot),
    );
    return allFarms().filter((farm) => !taken.has(farm.plot));
  }

  function findPlot(villager) {
    const view = mapView();
    const height = figureHeight(villager);
    const others = villagers.filter((other) => other !== villager);
    const free = freeFarms(villager).flatMap(({ spots, plot }) =>
      spots.map(([x, y]) => ({ x, y, plot, facing: 1, pose: "farming" })),
    );
    const visible = free.filter((spot) => isReachable(spot, view, height));
    const roomy = visible.filter(
      (spot) => sameBank(villager, spot) && !isCrowded(spot, others, view, height),
    );
    return [roomy, visible, free].map((spots) => nearest(villager, spots)).find(Boolean);
  }

  // A figure standing in front of a chapel or garrison would take its clicks.
  function hidesDoor(spot, view, height) {
    const half = 20 / view.scale;
    const figure = [spot.x - half, spot.y - height / view.scale, spot.x + half, spot.y];
    return structures.some(({ type, sites }) => {
      const site = sites[layout];
      if (!hasMenu(type) || !site || spot.y < site.y) return false;
      return overlaps(figure, groundOf({ ...type, depth: type.height }, site));
    });
  }

  // Someone may be working right by a villager's home, so wait where there is room.
  function findRest(villager) {
    const home = homeOf(villager);
    const view = mapView();
    const height = figureHeight(villager);
    const others = [...villagers, ...monks, ...units].filter((other) => other !== villager);
    const step = (ELBOW_ROOM + 4) / view.scale;
    const spots = [home];
    if (villager.cottage) {
      const site = villager.cottage.sites[layout];
      spots.push({ x: 2 * site.x - home.x, y: home.y }, { x: site.x, y: site.y + 30 });
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [1, 1], [-1, 1], [2, 0], [-2, 0]]) {
      spots.push({ x: home.x + dx * step, y: home.y + dy * step });
    }
    return (
      spots.find(
        (spot) =>
          isReachable(spot, view, height) &&
          Math.abs(spot.x - riverX(spot.y)) > 26 &&
          sameBank(spot, home) &&
          (spot === home || !isOnSolid(spot)) &&
          !hidesDoor(spot, view, height) &&
          !isCrowded(spot, others, view, height),
      ) || home
    );
  }

  function findPit(villager) {
    const { pits, mine } = lands[layout];
    const taken = new Set(
      villagers.filter((other) => other !== villager).map((other) => other.pit),
    );
    let pit = 1;
    while (taken.has(pit)) pit += 1;
    const [x, y] = pits[(pit - 1) % pits.length];
    const row = Math.floor((pit - 1) / pits.length);
    return {
      x: x + row * 12,
      y: y + row * 9,
      facing: x > mine[0] ? -1 : 1,
      pit,
      pose: "mining",
    };
  }

  function findWorkOn({ type, sites }) {
    const site = sites[layout];
    const spot =
      type.name === "Farm"
        ? { x: site.x, y: site.y - type.depth * 0.4, facing: 1 }
        : besideBuilding({ type, sites });
    return { ...spot, pose: "building" };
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
          pose: "chopping",
        }))
        .filter(
          (spot) =>
            isReachable(spot, view, height) &&
            isReachable(tree, view, 0) &&
            Math.abs(spot.x - riverX(spot.y)) > 26 &&
            sameBank(spot, tree) &&
            !isOnSolid(spot) &&
            !hidesDoor(spot, view, height) &&
            !isCrowded(spot, others, view, height),
        );
      const spot = nearest(villager, sides);
      if (spot) spots.push(spot);
    }
    return nearest(villager, spots);
  }

  function setPose(villager, pose) {
    if (villager.pose === pose || (villager.foe && pose !== "fighting")) return;
    villager.pose = pose;
    for (const name of POSES) {
      villager.button.classList.toggle(`is-${name}`, name === pose);
    }
  }

  function face(villager, direction) {
    if (!villager.foe) turn(villager, direction);
  }

  function turn(villager, direction) {
    if (villager.facing === direction) return;
    villager.facing = direction;
    villager.button.style.setProperty("--facing", direction);
  }

  function chooseTarget(villager) {
    villager.tree = null;
    villager.plot = null;
    villager.pit = null;
    villager.target = null;
    const task = tasks[villager.id];
    let target = null;
    if (task === "Farm") target = findPlot(villager);
    else if (task === "Chop Wood") target = findTree(villager);
    else if (task === "Mine") target = findPit(villager);
    else if (villager.project) target = findWorkOn(villager.project);
    else target = findRest(villager);
    if (target) {
      villager.target = target;
      villager.tree = target.tree || null;
      villager.plot = target.plot || null;
      villager.pit = target.pit || null;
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
    setPose(villager, villager.target.pose || "idle");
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
    const { pose } = villager.target;
    if (!pose) return;
    villager.worked += STEP_MS;
    const faster =
      (pose === "farming" && hasBuilt("Watermill")) ||
      (pose === "chopping" && hasBuilt("Sawmill"));
    const effort = faster ? STEP_MS * 1.5 : STEP_MS;
    const done = (villager.worked / STEP_MS) * effort;
    for (const [name, amount, every] of YIELDS[pose] || []) {
      if (done % every < effort) addResource(name, amount);
    }
    if (pose === "chopping") {
      const { tree } = villager;
      tree.chopped += effort;
      if (tree.chopped >= FELL_TREE_MS) {
        fell(tree);
        if (!buildMenu.hidden) syncBuildMenu();
        chooseTarget(villager);
      }
    } else if (pose === "building") {
      const { project } = villager;
      project.worked += STEP_MS;
      if (project.worked >= project.type.seconds * 1000) finishProject(villager);
    }
  }

  function cornerPoint(corner, view) {
    const x = corner % 2 ? view.viewW - 34 : 34;
    const y = corner < 2 ? 64 : view.viewH - 6;
    return { x: (x - view.originX) / view.scale, y: (y - view.originY) / view.scale };
  }

  function sendWolf(view) {
    const prey = [...villagers, ...units].filter(
      (person) => !wolves.some((wolf) => wolf.prey === person),
    );
    if (!prey.length) return;
    const node = document.createElement("div");
    node.className = "wolf";
    node.setAttribute("aria-hidden", "true");
    node.innerHTML = '<span class="wolf__body"></span>';
    layer.append(node);
    const corner = roll(4) - 1;
    const wolf = {
      ...cornerPoint(corner, view),
      node,
      corner,
      prey: prey[roll(prey.length) - 1],
      reach: node.offsetWidth * 0.52,
      hitPoints: WOLF_HIT_POINTS,
      fought: 0,
    };
    wolves.push(wolf);
    announce(`A wolf is attacking ${wolf.prey.name}!`);
  }

  // The wolf comes from whichever side it is on, unless that is off the screen.
  function besidePrey({ x, prey, reach }, view) {
    let side = x < prey.x ? -1 : 1;
    const at = view.originX + prey.x * view.scale + side * reach;
    if (at < reach || at > view.viewW - reach) side = -side;
    return { x: prey.x + (side * reach) / view.scale, y: prey.y + 2 };
  }

  function faceWolf(wolf, direction) {
    if (wolf.facing === direction) return;
    wolf.facing = direction;
    wolf.node.style.setProperty("--facing", direction);
  }

  function squareUp(wolf, view) {
    Object.assign(wolf, besidePrey(wolf, view));
    const side = wolf.x < wolf.prey.x ? 1 : -1;
    faceWolf(wolf, side);
    turn(wolf.prey, -side);
  }

  function startFight(wolf, view) {
    const { prey } = wolf;
    prey.foe = wolf;
    squareUp(wolf, view);
    wolf.node.classList.add("is-fighting");
    setPose(prey, "fighting");
    syncVillager(prey);
    if (openId === prey.id) syncMenu();
  }

  // Takes one step towards the goal, or returns false if already there.
  function approach(mover, goal, speed) {
    const dx = goal.x - mover.x;
    const dy = goal.y - mover.y;
    const distance = Math.hypot(dx, dy);
    const stride = (speed * STEP_MS) / 1000;
    if (distance <= stride) return false;
    mover.x += (dx / distance) * stride;
    mover.y += (dy / distance) * stride;
    return true;
  }

  function stepWolf(wolf, view) {
    if (wolf.prey?.foe === wolf) {
      wolf.fought += STEP_MS;
      if (wolf.fought % STRIKE_MS === 0) tradeBlows(wolf, view);
      return;
    }
    const goal = wolf.prey ? besidePrey(wolf, view) : cornerPoint(wolf.corner, view);
    const dx = goal.x - wolf.x;
    if (approach(wolf, goal, WOLF_SPEED)) {
      if (Math.abs(dx) > 1) faceWolf(wolf, dx < 0 ? -1 : 1);
    } else if (wolf.prey) {
      startFight(wolf, view);
    } else {
      wolves = wolves.filter((other) => other !== wolf);
      wolf.node.remove();
    }
  }

  function tradeBlows(wolf, view) {
    const { prey } = wolf;
    if (roll(2) === 2) hurt(prey);
    if (!prey.hitPoints) {
      wolf.prey = null;
      wolf.node.classList.remove("is-fighting");
      if (units.includes(prey)) loseUnit(prey);
      else loseVillager(prey);
    } else if (villagers.includes(prey) && roll(3) <= 2) {
      killWolf(wolf, prey, view);
    }
  }

  function showHit(node, damage) {
    const mark = document.createElement("span");
    mark.className = "villager__hit";
    mark.textContent = `-${damage}`;
    node.append(mark);
    setTimeout(() => mark.remove(), 1000);
  }

  function hurt(person) {
    person.hitPoints -= 1;
    showHealth(person);
    showHit(person.button.querySelector(".villager__figure"), 1);
    if (units.includes(person)) syncUnit(person);
    else if (openId === person.id) syncMenu();
  }

  function showHealth({ button, hitPoints, type }) {
    const most = type?.hitPoints || MAX_HIT_POINTS;
    button.style.setProperty("--health", `${(hitPoints / most) * 100}%`);
  }

  function killWolf(wolf, killer, view) {
    const { node, prey } = wolf;
    wolves = wolves.filter((other) => other !== wolf);
    drawAt(node, wolf, view);
    node.classList.add("is-dead");
    setTimeout(() => node.remove(), WOLF_FALL_MS);
    announce(`${killer.name} killed the wolf.`);
    if (prey.foe !== wolf) return;
    prey.foe = null;
    // Units go back to their post, or on to the next wolf, by themselves.
    if (units.includes(prey)) return;
    if (!prey.target) {
      setPose(prey, "idle");
    } else if (prey.arrived) {
      arrive(prey);
    } else {
      face(prey, prey.target.x < prey.x ? -1 : 1);
      setPose(prey, "walking");
    }
    syncVillager(prey);
    if (openId === prey.id) syncMenu();
  }

  function loseVillager(villager) {
    if (openId === villager.id) closeMenu();
    abandonProject(villager);
    delete tasks[villager.id];
    villagers.splice(villagers.indexOf(villager), 1);
    const { button } = villager;
    button.disabled = true;
    button.classList.add("is-dead");
    setTimeout(() => button.remove(), WOLF_FALL_MS);
    announce(
      villagers.length
        ? `The wolf killed ${villager.name}.`
        : `The wolf killed ${villager.name}. No villagers are left. Reload to start again.`,
    );
    if (openId) syncMenu();
  }

  function trainUnit(type) {
    if (!garrison || garrison.training || missingFor(type.cost)) return;
    garrison.training = type;
    garrison.trained = 0;
    garrison.node.insertAdjacentHTML(
      "beforeend",
      '<span class="structure__progress"><span></span></span>' +
        '<span class="structure__time"></span>',
    );
    syncTraining();
    addResources(type.cost, -1);
    announce(`The Garrison is training a unit: ${type.name}.`);
  }

  function trainingLeft() {
    return timeLeft(garrison.training.seconds * 1000 - garrison.trained);
  }

  function syncTraining() {
    const { training, trained, node } = garrison;
    node.style.setProperty("--built", `${(trained / (training.seconds * 10)).toFixed(1)}%`);
    setText(node.querySelector(".structure__time"), `${training.name} ${trainingLeft()}`);
    if (garrisonOpen) setText(garrisonStatus, `Training: ${training.name}, ${trainingLeft()} left`);
  }

  function train() {
    garrison.trained += STEP_MS;
    if (garrison.trained < garrison.training.seconds * 1000) return;
    const type = garrison.training;
    garrison.training = null;
    garrison.node.querySelector(".structure__progress").remove();
    garrison.node.querySelector(".structure__time").remove();
    addUnit(type);
    if (garrisonOpen) syncGarrisonMenu();
  }

  function addUnit(type) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `villager unit unit--${type.name.toLowerCase()}`;
    button.innerHTML =
      '<span class="villager__figure"><span class="villager__action"></span>' +
      '<span class="villager__health"></span></span>' +
      '<span class="villager__name"></span><span class="villager__task"></span>';
    type.raised = (type.raised || 0) + 1;
    const unit = {
      name: `${type.name} ${type.raised}`,
      type,
      button,
      hitPoints: type.hitPoints,
      target: null,
      arrived: false,
      foe: null,
      quarry: null,
      aimed: 0,
      swing: 0,
    };
    button.querySelector(".villager__name").textContent = unit.name;
    layer.append(button);
    units.push(unit);
    placeUnit(unit);
    draw(unit, mapView());
    syncUnit(unit);
    unit.button.addEventListener("click", (event) => {
      event.stopPropagation();
      chooseUnit(unit);
    });
    announce(`${unit.name} is trained and will guard the manor from wolves. Click them, then click where they should guard.`);
    checkLevel();
  }

  function syncUnit({ button, name, hitPoints, type }) {
    setText(button.querySelector(".villager__task"), `${hitPoints}/${type.hitPoints} HP`);
    button.setAttribute("aria-label", `${name}, ${hitPoints} of ${type.hitPoints} hit points`);
  }

  // Units wait in ranks around the garrison, the nearest free place first, without
  // covering the building or its name.
  function findUnitPost(unit) {
    const { type, sites } = garrison;
    const site = sites[layout];
    const view = mapView();
    const height = figureHeight(unit);
    const column = 76 / view.scale;
    const rank = (height + LABEL_SPACE + 4) / view.scale;
    const others = [...villagers, ...monks, ...units].filter((other) => other !== unit);
    const label = [
      site.x - 40 / view.scale, site.y, site.x + 40 / view.scale, site.y + 24 / view.scale,
    ];
    const spots = [];
    for (let row = -1; row <= 3; row += 1) {
      for (let i = -4; i <= 4; i += 1) {
        const side = Math.sign(i) * (type.width / 2 + 24 / view.scale - column);
        const spot = { x: site.x + side + i * column, y: site.y + 4 + row * rank };
        const figure = [
          spot.x - 24 / view.scale, spot.y - height / view.scale, spot.x + 24 / view.scale, spot.y,
        ];
        if (
          isReachable(spot, view, height) &&
          Math.abs(spot.x - riverX(spot.y)) > 26 &&
          sameBank(spot, site) &&
          !isOnSolid(spot) &&
          !hidesDoor(spot, view, height) &&
          !overlaps(figure, label)
        ) {
          spots.push({ ...spot, facing: spot.x < site.x ? -1 : 1 });
        }
      }
    }
    if (!spots.length) return besideBuilding(garrison);
    return (
      nearest(site, spots.filter((spot) => !isCrowded(spot, others, view, height))) ||
      spots[units.indexOf(unit) % spots.length]
    );
  }

  function chooseUnitPost(unit) {
    unit.target = null;
    unit.target = unit.post?.[layout] || findUnitPost(unit);
    unit.arrived = false;
    if (Math.abs(unit.target.x - unit.x) > 1) face(unit, unit.target.x < unit.x ? -1 : 1);
    setPose(unit, "walking");
  }

  // Puts a unit straight at its post, without the walk.
  function placeUnit(unit) {
    const { x, y } = garrison.sites[layout];
    Object.assign(unit, { x, y, quarry: null });
    chooseUnitPost(unit);
    Object.assign(unit, { x: unit.target.x, y: unit.target.y });
    arrive(unit);
  }

  function loseUnit(unit) {
    units.splice(units.indexOf(unit), 1);
    unit.button.classList.add("is-dead");
    setTimeout(() => unit.button.remove(), WOLF_FALL_MS);
    if (chosen === unit) clearChoice();
    announce(`The wolf killed ${unit.name}.`);
  }

  // Spearmen come at a wolf from the side its prey is not on, one above another.
  function besideWolf(unit, wolf, view) {
    const { x, y, prey, reach } = wolf;
    let side = unit.x < x ? -1 : 1;
    if (prey.foe === wolf) side = prey.x < x ? 1 : -1;
    const at = view.originX + x * view.scale + side * reach;
    if (at < 20 || at > view.viewW - 20) side = -side;
    const row = units
      .filter((other) => other.type === unit.type && nearest(other, hunted()) === wolf)
      .indexOf(unit);
    const lift = Math.ceil(row / 2) * (row % 2 ? 16 : -16);
    return { x: x + (side * reach) / view.scale, y: y + lift / view.scale };
  }

  function hunted() {
    return wolves.filter((wolf) => wolf.prey);
  }

  function stepUnit(unit, view) {
    if (unit.swing) {
      unit.swing -= STEP_MS;
      if (!unit.swing) unit.button.classList.remove("is-striking");
    }
    const wolf = unit.foe || nearest(unit, hunted());
    if (!wolf) {
      unit.quarry = null;
      if (!unit.target) chooseUnitPost(unit);
      if (unit.arrived) return false;
      walk(unit);
      return true;
    }
    unit.target = null;
    const { rangeCm, strikeMs } = unit.type;
    const goal = rangeCm ? wolf : besideWolf(unit, wolf, view);
    const gap = Math.hypot(goal.x - unit.x, goal.y - unit.y) * view.scale;
    const inRange = unit.foe === wolf || gap <= (rangeCm ? rangeCm * CM_PX : 4);
    if (!inRange) {
      unit.quarry = null;
      approach(unit, goal, CHARGE_SPEED);
      if (Math.abs(goal.x - unit.x) > 1) face(unit, goal.x < unit.x ? -1 : 1);
      setPose(unit, "walking");
      return true;
    }
    if (unit.quarry !== wolf) Object.assign(unit, { quarry: wolf, aimed: 0 });
    face(unit, wolf.x < unit.x ? -1 : 1);
    setPose(unit, "fighting");
    unit.aimed += STEP_MS;
    if (unit.aimed % strikeMs === 0) strike(unit, wolf, view);
    return false;
  }

  function strike(unit, wolf, view) {
    const lands = roll(2) === 2;
    unit.swing = SWING_MS;
    unit.button.classList.add("is-striking");
    if (unit.type.rangeCm) looseArrow(unit, wolf, lands, view);
    if (!lands) return;
    wolf.hitPoints -= unit.type.damage;
    showHit(wolf.node, unit.type.damage);
    if (wolf.hitPoints <= 0) killWolf(wolf, unit, view);
  }

  // An arrow that misses sticks in the ground short of the wolf.
  function looseArrow(unit, wolf, hits, view) {
    const node = document.createElement("div");
    if (!node.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const height = figureHeight(unit);
    const side = wolf.x < unit.x ? -1 : 1;
    const from = [
      view.originX + unit.x * view.scale + side * height * 0.45,
      view.originY + unit.y * view.scale - height * 0.8,
    ];
    const to = [
      view.originX + wolf.x * view.scale - (hits ? 0 : side * wolf.reach * 0.7),
      view.originY + wolf.y * view.scale - (hits ? wolf.reach * 0.45 : 2),
    ];
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const at = ([x, y]) => `translate(${x}px, ${y}px) rotate(${angle}rad) translateX(-100%)`;
    node.className = "arrow";
    node.setAttribute("aria-hidden", "true");
    layer.append(node);
    node.animate(
      [
        { transform: at(from), offset: 0 },
        { transform: at(to), offset: hits ? 1 : 0.25 },
        { transform: at(to), offset: 1 },
      ],
      { duration: hits ? ARROW_MS : ARROW_MS * 4, fill: "both" },
    ).onfinish = () => node.remove();
  }

  function draw(villager, view) {
    drawAt(villager.button, villager, view);
  }

  let clock = performance.now();
  let owed = 0;

  function advance() {
    const now = performance.now();
    owed += Math.min(now - clock, MAX_CATCH_UP_MS);
    clock = now;
    const moving = new Set();
    let view = null;
    while (owed >= STEP_MS) {
      owed -= STEP_MS;
      for (const villager of villagers) {
        if (!villager.target || villager.foe) continue;
        if (villager.arrived) {
          work(villager);
        } else {
          walk(villager);
          moving.add(villager);
        }
      }
      prayerClock += STEP_MS;
      for (const monk of monks) {
        if (!monk.arrived) walk(monk);
        else if (monk.task === "Pray") pray(monk);
        else if (monk.task === "Scribe") write(monk);
        else if (monk.task === "Research") research(monk);
        else continue;
        moving.add(monk);
      }
      wolfClock += STEP_MS;
      growClock += STEP_MS;
      if (growClock >= GROW_TREE_MS) {
        growClock -= GROW_TREE_MS;
        growTree();
      }
      const wolfComes = wolfClock % WOLF_CHANCE_MS === 0 && roll(3) === 3;
      if (wolfComes || wolves.length) {
        view ||= mapView();
        if (wolfComes) sendWolf(view);
        for (const wolf of wolves) stepWolf(wolf, view);
      }
      if (garrison?.training) train();
      if (units.length) view ||= mapView();
      for (const unit of units) if (stepUnit(unit, view)) moving.add(unit);
    }
    for (const { project } of villagers) if (project) syncProgress(project);
    monks.forEach(syncMonkProgress);
    if (garrison?.training) syncTraining();
    if (openMonk) syncMonkMenu();
    if (!moving.size && !wolves.length) return;
    view ||= mapView();
    for (const villager of moving) draw(villager, view);
    for (const wolf of wolves) drawAt(wolf.node, wolf, view);
  }

  function frame() {
    advance();
    requestAnimationFrame(frame);
  }

  // Trees differ between the two maps, so clear as many here as were cleared there.
  function matchClearing(count) {
    const view = mapView();
    const trees = lands[layout].trees.filter((tree) => !tree.grown);
    const homes = villagers.filter((villager) => !villager.cottage).map(homeOf);
    const distance = (tree) =>
      Math.min(...homes.map((home) => Math.hypot(home.x - tree.x, home.y - tree.y)));
    const short = count - trees.filter((tree) => tree.felled).length;
    if (short <= 0) return;
    trees
      .filter((tree) => !tree.felled && isReachable(tree, view, 0))
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, short)
      .forEach(fell);
  }

  // The two maps are drawn differently, so everyone resumes at a matching spot.
  function changeLayout() {
    const cleared = lands[layout].trees.filter((tree) => tree.felled && !tree.grown).length;
    layout = portraitQuery.matches ? "portrait" : "landscape";
    matchClearing(cleared);
    structures.forEach((structure, i) => {
      if (structure.sites[layout]) return;
      const others = structures.filter((item) => item !== structure);
      const [x, y] = lands[layout].mine;
      const from = villagers.length ? homeOf(villagers[i % villagers.length]) : { x, y };
      structure.sites[layout] = claimSite(structure.type, from, others);
    });
    for (const villager of villagers) {
      villager.tree = null;
      villager.plot = null;
      villager.pit = null;
      villager.target = null;
      const { x, y } = homeOf(villager);
      Object.assign(villager, { x, y });
    }
    for (const villager of villagers) {
      if (!tasks[villager.id]) {
        const { x, y } = findRest(villager);
        Object.assign(villager, { x, y });
        setPose(villager, "idle");
        continue;
      }
      chooseTarget(villager);
      if (!villager.target) continue;
      villager.x = villager.target.x;
      villager.y = villager.target.y;
      arrive(villager);
    }
    for (const monk of monks) monk.target = null;
    monks.forEach(placeMonk);
    for (const unit of units) {
      unit.target = null;
      const saved = unit.post?.[layout];
      if (saved) {
        Object.assign(unit, { x: saved.x, y: saved.y, quarry: null });
        chooseUnitPost(unit);
        Object.assign(unit, { x: unit.target.x, y: unit.target.y });
        arrive(unit);
      } else {
        placeUnit(unit);
      }
    }
    for (const wolf of wolves) Object.assign(wolf, cornerPoint(wolf.corner, mapView()));
  }

  function placeVillagers() {
    if (portraitQuery.matches !== (layout === "portrait")) changeLayout();
    const view = mapView();
    for (const structure of structures) drawStructure(structure, view);
    for (const wolf of wolves) {
      wolf.reach = wolf.node.offsetWidth * 0.52;
      if (wolf.prey?.foe === wolf) squareUp(wolf, view);
      drawAt(wolf.node, wolf, view);
    }
    for (const person of [...villagers, ...monks, ...units]) draw(person, view);
    positionMenu();
    stage.classList.add("has-villagers");
  }

  function jobLabel({ id, project }) {
    if (project) return `Build ${project.type.name}`;
    return tasks[id] || "Unassigned";
  }

  function taskLabel(villager) {
    return villager.foe ? "Fight Wolf" : jobLabel(villager);
  }

  function syncVillager(villager) {
    const button = layer.querySelector(`[data-villager="${villager.id}"]`);
    if (!button) return;
    const task = taskLabel(villager);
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
    let button = layer.querySelector(`[data-villager="${openId}"]`);
    let dialog = menu;
    if (openChapel) [button, dialog] = [openChapel.node, chapelMenu];
    if (openMonk) [button, dialog] = [openMonk.button, monkMenu];
    if (garrisonOpen) [button, dialog] = [garrison.node, garrisonMenu];
    if (!button) return;
    const panel = dialog.querySelector(".task-menu__panel");
    if (portraitQuery.matches || window.innerWidth <= 700) {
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
    for (const type of buildings) {
      const { option, need } = type;
      const chosen = villager.project?.type === type;
      const obstacle = chosen ? "" : obstacleTo(type, villager);
      option.classList.toggle("is-selected", chosen);
      option.setAttribute("aria-pressed", String(chosen));
      option.setAttribute("aria-disabled", String(Boolean(obstacle)));
      need.hidden = !obstacle;
      need.textContent = obstacle;
    }
  }

  function showBuildMenu(open) {
    buildMenu.hidden = !open;
    buildToggle.setAttribute("aria-expanded", String(open));
    if (open) syncBuildMenu();
    positionMenu();
    if (open) buildMenu.scrollIntoView({ block: "nearest" });
  }

  function syncMenu() {
    const villager = villagers.find((item) => item.id === openId);
    const task = taskLabel(villager);
    title.textContent = villager.name;
    current.textContent = task === "Unassigned" ? "No task yet" : `Currently: ${task}`;
    health.textContent = `Hit points: ${villager.hitPoints} / ${MAX_HIT_POINTS}`;
    for (const choice of menu.querySelectorAll(".task-menu__choice")) {
      const selected = choice.dataset.task === tasks[openId];
      choice.classList.toggle("is-selected", selected);
      choice.setAttribute("aria-pressed", selected ? "true" : "false");
    }
    const total = allFarms().length;
    const free = allFarms().filter(
      (farm) => !villagers.some((other) => other.plot === farm.plot),
    ).length;
    const full = !freeFarms(villager).length;
    farmChoice.setAttribute("aria-disabled", String(full));
    farmNote.textContent = full ? `All ${total} farms in use` : `${free} of ${total} farms free`;
    if (!buildMenu.hidden) syncBuildMenu();
  }

  function openMenu(id) {
    const villager = villagers.find((item) => item.id === id);
    const button = layer.querySelector(`[data-villager="${id}"]`);
    if (!villager || !button) return;
    openId = id;
    lastFocus = button;
    syncMenu();
    menu.hidden = false;
    stage.classList.add("menu-open");
    showBuildMenu(false);
    const selected = menu.querySelector(".task-menu__choice.is-selected");
    (selected || menu.querySelector(".task-menu__choice")).focus();
  }

  function syncChapelMenu() {
    const count = openChapel.monks.length;
    const missing = missingFor(MONK_COST);
    chapelMonks.textContent = count ? `Monks trained here: ${count}` : "No monks yet";
    trainButton.setAttribute("aria-disabled", String(Boolean(missing)));
    trainNeed.hidden = !missing;
    trainNeed.textContent = missing && `Missing: ${missing}`;
  }

  function openChapelMenu(structure) {
    openChapel = structure;
    lastFocus = structure.node;
    syncChapelMenu();
    chapelMenu.hidden = false;
    stage.classList.add("menu-open");
    positionMenu();
    trainButton.focus();
  }

  function syncGarrisonMenu() {
    const { training } = garrison;
    setText(
      garrisonStatus,
      training ? `Training: ${training.name}, ${trainingLeft()} left` : "Ready to train one unit",
    );
    for (const type of unitTypes) {
      const missing = missingFor(type.cost);
      let obstacle = missing && `Missing: ${missing}`;
      if (training) obstacle = training === type ? "In training" : "Trains one unit at a time";
      type.option.setAttribute("aria-disabled", String(Boolean(obstacle)));
      type.need.hidden = !obstacle;
      type.need.textContent = obstacle;
    }
  }

  function openGarrisonMenu() {
    garrisonOpen = true;
    lastFocus = garrison.node;
    syncGarrisonMenu();
    garrisonMenu.hidden = false;
    stage.classList.add("menu-open");
    positionMenu();
    unitTypes[0].option.focus();
  }

  function trainMonk() {
    if (!openChapel || missingFor(MONK_COST)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "villager monk";
    button.setAttribute("aria-haspopup", "dialog");
    button.innerHTML =
      '<span class="villager__figure" aria-hidden="true">' +
      '<img src="assets/monk.webp" alt="" /><span class="villager__action"></span></span>' +
      '<span class="villager__name"></span><span class="villager__task"></span>';
    const monk = {
      name: monks.length ? `Monk ${monks.length + 1}` : "Monk",
      button,
      chapel: openChapel,
      task: null,
      prayed: 0,
      written: 0,
      researched: 0,
      inside: false,
    };
    button.querySelector(".villager__name").textContent = monk.name;
    button.addEventListener("click", () => openMonkMenu(monk));
    layer.append(button);
    openChapel.monks.push(monk);
    monks.push(monk);
    placeMonk(monk);
    draw(monk, mapView());
    syncMonk(monk);
    addResources(MONK_COST, -1);
    announce("A monk has been trained. Click him to choose Pray or Scribe.");
  }

  function monkProgress(monk) {
    if (monk.task === "Pray") {
      return `Pray ${Math.floor(monk.prayed / 1000)}/${PRAYERS_FOR_MIRACLE}`;
    }
    if (monk.task === "Scribe") {
      return `Scribe ${timeLeft(DISCOVER_LIBRARY_MS - monk.written)}`;
    }
    if (monk.task === "Research") {
      return `Research ${timeLeft(RESEARCH_MS - monk.researched)}`;
    }
    return "Unassigned";
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function syncMonkProgress(monk) {
    setText(monk.button.querySelector(".villager__task"), monkProgress(monk));
  }

  function syncMonk(monk) {
    syncMonkProgress(monk);
    monk.button.classList.toggle("is-assigned", Boolean(monk.task));
    monk.button.setAttribute(
      "aria-label",
      monk.task ? `${monk.name}, assigned to ${monk.task}` : `${monk.name}, no task assigned`,
    );
  }

  function syncMonkMenu() {
    const { name, task, prayed, written, researched } = openMonk;
    setText(monkTitle, name);
    setText(monkCurrent, task ? `Currently: ${task}` : "No task yet");
    setText(prayNote, `${Math.floor(prayed / 1000)}/${PRAYERS_FOR_MIRACLE} prayer points`);
    setText(
      scribeNote,
      library.undiscovered
        ? `Library in ${timeLeft(DISCOVER_LIBRARY_MS - written)}`
        : "Library discovered",
    );
    scribeChoice.setAttribute("aria-disabled", String(!library.undiscovered));
    researchChoice.hidden = !libraryHall();
    setText(
      researchNote,
      researchLeft()
        ? `${timeLeft(RESEARCH_MS - researched)} in the Library`
        : "Every building discovered",
    );
    researchChoice.setAttribute(
      "aria-disabled",
      String(!libraryHall() || !researchLeft()),
    );
    for (const choice of monkChoices) {
      const selected = choice.dataset.monkTask === task;
      choice.classList.toggle("is-selected", selected);
      choice.setAttribute("aria-pressed", String(selected));
    }
  }

  function openMonkMenu(monk) {
    openMonk = monk;
    lastFocus = monk.button;
    syncMonkMenu();
    monkMenu.hidden = false;
    stage.classList.add("menu-open");
    positionMenu();
    (monkMenu.querySelector(".is-selected") || monkChoices[0]).focus();
  }

  function assignMonk(task) {
    if (!openMonk || (task === "Scribe" && !library.undiscovered)) return;
    if (task === "Research" && (!libraryHall() || !researchLeft())) return;
    const monk = openMonk;
    if (monk.task !== task) {
      monk.task = task;
      chooseMonkTarget(monk);
      syncMonk(monk);
    }
    if (status) status.textContent = `${monk.name} is assigned to ${task}.`;
    closeMenu();
  }

  function closeMenu() {
    if ([menu, chapelMenu, monkMenu, garrisonMenu].every((dialog) => dialog.hidden)) return;
    menu.hidden = true;
    chapelMenu.hidden = true;
    monkMenu.hidden = true;
    garrisonMenu.hidden = true;
    stage.classList.remove("menu-open");
    openId = null;
    openChapel = null;
    openMonk = null;
    garrisonOpen = false;
    if (lastFocus) lastFocus.focus();
  }

  function assignTask(task, type = null) {
    if (!openId) return;
    const villager = villagers.find((item) => item.id === openId);
    if (task === "Farm" && !freeFarms(villager).length) return;
    if (tasks[openId] !== task || villager.project?.type !== (type || undefined)) {
      if (type && obstacleTo(type, villager)) return;
      abandonProject(villager);
      if (type) startProject(villager, type);
      tasks[openId] = task;
      villager.worked = 0;
      syncVillager(villager);
      chooseTarget(villager);
    }
    if (status) status.textContent = `${villager.name} is assigned to ${jobLabel(villager)}.`;
    closeMenu();
  }

  function setUpVillager(villager, button) {
    button.querySelector(".villager__figure").innerHTML =
      '<img src="assets/villager-peasant.png" alt="" width="78" height="140" />' +
      '<span class="villager__action"></span>' +
      '<span class="villager__health"></span>';
    const { x, y } = homeOf(villager);
    Object.assign(villager, {
      x,
      y,
      button,
      hitPoints: MAX_HIT_POINTS,
      project: null,
      worked: 0,
      target: null,
      tree: null,
      plot: null,
      pit: null,
      arrived: false,
      foe: null,
    });
    syncVillager(villager);
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (openId === villager.id) closeMenu();
      else openMenu(villager.id);
    });
  }

  function addVillager(cottage) {
    const count = newcomers;
    newcomers += 1;
    const round = Math.floor(count / NEW_NAMES.length) + 1;
    const name = NEW_NAMES[count % NEW_NAMES.length] + (round > 1 ? ` ${round}` : "");
    const villager = { id: `newcomer-${count + 1}`, name, cottage };
    const button = villagers[0].button.cloneNode(true);
    button.className = "villager";
    button.removeAttribute("style");
    button.dataset.villager = villager.id;
    button.querySelector(".villager__name").textContent = name;
    layer.append(button);
    villagers.push(villager);
    setUpVillager(villager, button);
    const { x, y } = findRest(villager);
    Object.assign(villager, { x, y });
    draw(villager, mapView());
    return villager;
  }

  for (const villager of villagers) {
    setUpVillager(villager, layer.querySelector(`[data-villager="${villager.id}"]`));
  }

  function addOption(list, type, time, onPick) {
    const item = document.createElement("li");
    item.innerHTML =
      '<button class="build-menu__option" type="button">' +
      '<span class="build-menu__name"></span>' +
      '<span class="build-menu__time"></span>' +
      '<span class="build-menu__cost"></span>' +
      '<span class="build-menu__need" hidden></span>' +
      "</button>";
    type.item = item;
    type.option = item.querySelector("button");
    type.need = item.querySelector(".build-menu__need");
    item.querySelector(".build-menu__name").textContent = type.name;
    item.querySelector(".build-menu__time").textContent = time;
    item.querySelector(".build-menu__cost").textContent = listResources(type.cost);
    type.option.addEventListener("click", onPick);
    list.append(item);
  }

  for (const building of buildings) {
    addOption(buildMenu, building, `${building.seconds} seconds`, () =>
      assignTask("Build", building),
    );
    building.item.hidden = Boolean(building.undiscovered);
    building.option.dataset.building = building.name;
  }

  for (const type of unitTypes) {
    addOption(unitOptions, type, `${type.seconds / 60} minutes`, () => trainUnit(type));
    type.option.dataset.unit = type.name;
    const about = document.createElement("span");
    about.className = "build-menu__cost";
    about.textContent = type.about;
    type.need.before(about);
  }

  for (const choice of menu.querySelectorAll(".task-menu__choice")) {
    if (choice === buildToggle) continue;
    choice.addEventListener("click", () => assignTask(choice.dataset.task));
  }
  buildToggle.addEventListener("click", () => showBuildMenu(buildMenu.hidden));

  trainButton.addEventListener("click", trainMonk);
  closeButton.addEventListener("click", closeMenu);
  for (const choice of monkChoices) {
    choice.addEventListener("click", () => assignMonk(choice.dataset.monkTask));
  }
  for (const dialog of [chapelMenu, monkMenu, garrisonMenu]) {
    dialog.querySelector(".task-menu__close").addEventListener("click", closeMenu);
  }
  for (const backdrop of [menu, chapelMenu, monkMenu, garrisonMenu]) {
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) closeMenu();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      clearChoice();
    }
  });

  window.addEventListener("resize", placeVillagers);
  portraitQuery.addEventListener("change", placeVillagers);
  if ("ResizeObserver" in window) {
    new ResizeObserver(placeVillagers).observe(stage);
  }

  function checkLevel() {
    if (fiefReady || levelLeft().length) return;
    fiefReady = true;
    manor.classList.add("is-calling");
    manor.setAttribute("aria-label", "The manor is calling. Enter the great hall.");
    announce("Your fief is ready. The manor is flashing. Click it.");
  }

  // What still stands between the player and a finished first fief.
  function levelLeft() {
    const left = [];
    for (const type of buildings) {
      if (hasBuilt(type.name)) continue;
      if (type.undiscovered && type.name === "Library") {
        left.push("A monk must finish the Library writings, and then the Library must be built.");
      } else if (type.undiscovered) {
        left.push(`A monk must research the ${type.name}, and then it must be built.`);
      } else {
        left.push(`A ${type.name} must still be built.`);
      }
    }
    if (!unitTypes[0].raised) left.push("A Spearman must still be trained.");
    if (!unitTypes[1].raised) left.push("An Archer must still be trained.");
    return left;
  }

  function counsel(who) {
    if (fiefReady) {
      return "Congratulations. You have built your first successful fief.";
    }
    const left = levelLeft();
    const own = {
      monk: ["Chapel", "Library"],
      merchant: ["Mine", "Watermill"],
      yeoman: ["Farm", "Sawmill", "Cottage"],
      knight: ["Garrison", "Mine"],
    }[who] || [];
    const mine = left.find((line) => own.some((name) => line.includes(name)));
    return mine || left[0] || "Congratulations. You have built your first successful fief.";
  }

  function chooseUnit(unit) {
    if (chosen === unit) {
      clearChoice();
      announce(`${unit.name} will stay where they are.`);
      return;
    }
    clearChoice();
    chosen = unit;
    unit.button.classList.add("is-chosen");
    announce(`Click where ${unit.name} should guard.`);
  }

  function clearChoice() {
    if (!chosen) return;
    chosen.button.classList.remove("is-chosen");
    chosen = null;
  }

  function mapPoint(event) {
    const view = mapView();
    return {
      x: (event.clientX - view.originX) / view.scale,
      y: (event.clientY - view.originY) / view.scale,
    };
  }

  function canGuard(spot) {
    const view = mapView();
    const land = lands[layout];
    return (
      spot.x > 8 &&
      spot.y > 8 &&
      spot.x < land.width - 8 &&
      spot.y < land.height - 8 &&
      isReachable(spot, view, 40) &&
      Math.abs(spot.x - riverX(spot.y)) > 26 &&
      !isOnSolid(spot)
    );
  }

  function orderGuard(event) {
    if (!chosen) return;
    if (event.target.closest("button, .task-menu, .resource-bar, .manor")) return;
    const spot = mapPoint(event);
    if (!canGuard(spot)) {
      announce("They cannot guard there. Click open ground.");
      return;
    }
    const unit = chosen;
    unit.post = unit.post || {};
    unit.post[layout] = { x: spot.x, y: spot.y, facing: 1 };
    clearChoice();
    if (!unit.foe) chooseUnitPost(unit);
    announce(`${unit.name} will guard that place.`);
  }

  window.manorVillage = {
    hasBuilt,
    fiefReady: () => fiefReady,
    counsel,
    acknowledge() {
      if (!fiefReady || hallAnswered) return;
      hallAnswered = true;
      manor.classList.remove("is-calling");
      manor.setAttribute("aria-label", "Enter the manor's great hall");
    },
  };

  stage.addEventListener("click", orderGuard);

  placeVillagers();
  requestAnimationFrame(frame);
  // Animation frames stop in a hidden tab; the timer keeps the work going.
  setInterval(advance, 1000);
})();
