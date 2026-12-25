(() => {
  const stage = document.querySelector(".game");
  const layer = document.getElementById("villagers");
  const menu = document.getElementById("task-menu");
  const title = document.getElementById("task-menu-title");
  const current = document.getElementById("task-menu-current");
  const status = document.getElementById("task-status");
  const closeButton = menu?.querySelector(".task-menu__close");
  if (!stage || !layer || !menu || !title || !current || !closeButton) return;

  const portraitQuery = window.matchMedia("(max-width: 700px)");
  const villagers = [
    {
      id: "alda",
      name: "Alda",
      landscape: { x: 0.372, y: 0.392 },
      portrait: { x: 0.292, y: 0.352 },
    },
    {
      id: "bram",
      name: "Bram",
      landscape: { x: 0.312, y: 0.548 },
      portrait: { x: 0.198, y: 0.518 },
    },
    {
      id: "cora",
      name: "Cora",
      landscape: { x: 0.398, y: 0.702 },
      portrait: { x: 0.248, y: 0.688 },
    },
    {
      id: "dunstan",
      name: "Dunstan",
      landscape: { x: 0.578, y: 0.328 },
      portrait: { x: 0.668, y: 0.312 },
    },
    {
      id: "edith",
      name: "Edith",
      landscape: { x: 0.628, y: 0.500 },
      portrait: { x: 0.718, y: 0.492 },
    },
  ];

  const tasks = Object.create(null);
  let openId = null;
  let lastFocus = null;

  function coverPoint(mapX, mapY) {
    const portrait = portraitQuery.matches;
    const mapW = portrait ? 720 : 1280;
    const mapH = portrait ? 1280 : 720;
    const viewW = stage.clientWidth || window.innerWidth;
    const viewH = stage.clientHeight || window.innerHeight;
    const scale = Math.max(viewW / mapW, viewH / mapH);
    const originX = (viewW - mapW * scale) / 2;
    const originY = (viewH - mapH * scale) / 2;
    return {
      x: originX + mapX * mapW * scale,
      y: originY + mapY * mapH * scale,
    };
  }

  function placeVillagers() {
    const portrait = portraitQuery.matches;
    for (const villager of villagers) {
      const button = layer.querySelector(`[data-villager="${villager.id}"]`);
      if (!button) continue;
      const spot = portrait ? villager.portrait : villager.landscape;
      const point = coverPoint(spot.x, spot.y);
      button.style.left = `${point.x}px`;
      button.style.top = `${point.y}px`;
    }
    if (openId) positionMenu();
    stage.classList.add("has-villagers");
  }

  function taskLabel(id) {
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
      return;
    }
    const rect = button.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const margin = 12;
    const bar = document.querySelector(".resource-bar");
    const floor = bar
      ? bar.getBoundingClientRect().top - margin
      : window.innerHeight - margin;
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

  function openMenu(id) {
    const villager = villagers.find((item) => item.id === id);
    const button = layer.querySelector(`[data-villager="${id}"]`);
    if (!villager || !button) return;
    openId = id;
    lastFocus = button;
    title.textContent = villager.name;
    const task = taskLabel(id);
    current.textContent = task === "Unassigned" ? "No task yet" : `Currently: ${task}`;
    for (const choice of menu.querySelectorAll(".task-menu__choice")) {
      const selected = choice.dataset.task === tasks[id];
      choice.classList.toggle("is-selected", selected);
      choice.setAttribute("aria-pressed", selected ? "true" : "false");
    }
    menu.hidden = false;
    stage.classList.add("menu-open");
    positionMenu();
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

  function assignTask(task) {
    if (!openId) return;
    const villager = villagers.find((item) => item.id === openId);
    tasks[openId] = task;
    syncVillager(villager);
    if (status) status.textContent = `${villager.name} is assigned to ${task}.`;
    closeMenu();
  }

  for (const villager of villagers) {
    const button = layer.querySelector(`[data-villager="${villager.id}"]`);
    if (!button) continue;
    button.querySelector(".villager__figure").innerHTML =
      '<img src="assets/villager-peasant.png" alt="" width="78" height="140" />';
    syncVillager(villager);
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (openId === villager.id) closeMenu();
      else openMenu(villager.id);
    });
  }

  for (const choice of menu.querySelectorAll(".task-menu__choice")) {
    choice.addEventListener("click", () => assignTask(choice.dataset.task));
  }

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
})();
