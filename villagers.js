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
      tunic: "#b5523a",
      landscape: { x: 0.368, y: 0.418 },
      portrait: { x: 0.318, y: 0.386 },
    },
    {
      id: "bram",
      name: "Bram",
      tunic: "#3d6ea8",
      landscape: { x: 0.338, y: 0.518 },
      portrait: { x: 0.222, y: 0.502 },
    },
    {
      id: "cora",
      name: "Cora",
      tunic: "#c4892d",
      landscape: { x: 0.408, y: 0.578 },
      portrait: { x: 0.268, y: 0.628 },
    },
    {
      id: "dunstan",
      name: "Dunstan",
      tunic: "#3f7d45",
      landscape: { x: 0.582, y: 0.348 },
      portrait: { x: 0.655, y: 0.338 },
    },
    {
      id: "edith",
      name: "Edith",
      tunic: "#7a4e86",
      landscape: { x: 0.592, y: 0.482 },
      portrait: { x: 0.692, y: 0.466 },
    },
  ];

  const tasks = Object.create(null);
  let openId = null;
  let lastFocus = null;

  function figureSvg(tunic) {
    return `
      <svg viewBox="0 0 40 52" width="40" height="52" focusable="false">
        <ellipse cx="20" cy="48.5" rx="9" ry="2.4" fill="rgba(18, 36, 16, 0.35)"/>
        <path d="M14 30c0-2 2.2-4 6-4s6 2 6 4v12.5c0 1.4-1.2 2.2-2.6 2.2h-1.2V36h-4.4v8.7h-1.2c-1.4 0-2.6-.8-2.6-2.2V30z" fill="#3c2a1c"/>
        <path d="M12.5 22.5c1.2-4.2 4.2-6.2 7.5-6.2s6.3 2 7.5 6.2l1.6 8.2c.3 1.5-.8 2.6-2.2 2.6H13.1c-1.4 0-2.5-1.1-2.2-2.6l1.6-8.2z" fill="${tunic}"/>
        <path d="M15.2 23.2h9.6" stroke="rgba(255,255,255,0.28)" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="20" cy="13.2" r="6.1" fill="#e2b48a"/>
        <path d="M13.8 12.2c.4-4.2 3.2-6.4 6.2-6.4 3.2 0 5.8 2.3 6.2 6.2-.8-1.5-2.4-2.3-4-1.7-1.4.5-2.6.4-4-.3-1.5-.8-3.2-.2-4.4 2.2z" fill="#4a3424"/>
        <circle cx="17.8" cy="13.4" r="0.7" fill="#3a2718"/>
        <circle cx="22.2" cy="13.4" r="0.7" fill="#3a2718"/>
      </svg>
    `;
  }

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
    let left = rect.right + 10;
    let top = rect.top - 8;
    if (left + panelRect.width > window.innerWidth - margin) {
      left = rect.left - panelRect.width - 10;
    }
    if (left < margin) left = margin;
    if (top + panelRect.height > window.innerHeight - margin) {
      top = window.innerHeight - panelRect.height - margin;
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
    button.querySelector(".villager__figure").innerHTML = figureSvg(villager.tunic);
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
