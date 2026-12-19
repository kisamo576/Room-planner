import { polygonAreaMeters } from "./rooms/geometry.js";
import { getFurnitureIconSvg } from "./furniture/furniture-icons.js";

export const dom = {
  leftPanel: document.getElementById("leftPanel"),
  rightPanel: document.getElementById("rightPanel"),
  furniturePicker: document.getElementById("furniturePicker"),
  furnitureSearchInput: document.getElementById("furnitureSearchInput"),
  furnitureCategoryChips: document.getElementById("furnitureCategoryChips"),
  roomShapesPopover: document.getElementById("roomShapesPopover"),
  projectNameInput: document.getElementById("projectNameInput"),
  saveStatus: document.getElementById("saveStatus"),
  btnExportJson: document.getElementById("btnExportJson"),
  btnExportPng: document.getElementById("btnExportPng"),
  btnHideLeft: document.getElementById("btnHideLeft"),
  btnHideRight: document.getElementById("btnHideRight"),
  btnSelect: document.getElementById("btnSelect"),
  btnRoomMenu: document.getElementById("btnRoomMenu"),
  btnRect: document.getElementById("btnRect"),
  btnLShape: document.getElementById("btnLShape"),
  btnUShape: document.getElementById("btnUShape"),
  btnTrapezoid: document.getElementById("btnTrapezoid"),
  btnCorridor: document.getElementById("btnCorridor"),
  btnTriangle: document.getElementById("btnTriangle"),
  btnCustom: document.getElementById("btnCustom"),
  btnFurniture: document.getElementById("btnFurniture"),
  btnDoor: document.getElementById("btnDoor"),
  btnClear: document.getElementById("btnClear"),
  livingAreaEl: document.getElementById("livingArea"),
  totalAreaEl: document.getElementById("totalArea"),
  roomInspector: document.getElementById("roomInspector")
};

let wallsDropdownOpen = false;
let activeCategoryId = "all";
let searchQuery = "";
let chipsInitialized = false;

function radToDeg(rad) {
  const deg = Math.round(((rad || 0) * 180) / Math.PI);
  const norm = ((deg + 180) % 360 + 360) % 360 - 180;
  return norm === -180 && deg > 0 ? 180 : norm;
}

export function setRightPanelVisible(visible) {
  dom.rightPanel?.classList.toggle("hidden", !visible);
}

export function setLeftPanelVisible(visible) {
  dom.leftPanel?.classList.toggle("hidden", !visible);
}

export function setShapesPopoverVisible(visible) {
  dom.roomShapesPopover?.classList.toggle("hidden", !visible);
}

export function updateStats(state) {
  let living = 0;
  let total = 0;

  for (const room of state.rooms) {
    const area = polygonAreaMeters(room.points, state.scalePxPerMeter);
    total += area;
    if (room.kind === "living") living += area;
  }

  if (dom.livingAreaEl) dom.livingAreaEl.textContent = `${living.toFixed(2)} м²`;
  if (dom.totalAreaEl) dom.totalAreaEl.textContent = `${total.toFixed(2)} м²`;
}

function hasAnyGroupWallLink(wallLinks, selectedRooms) {
  const ids = new Set(selectedRooms.map((r) => r.id));
  return (wallLinks || []).some((l) => ids.has(l.roomAId) && ids.has(l.roomBId));
}

export function renderFurniturePicker(state, categories, callbacks) {
  const el = dom.furniturePicker;
  if (!el) return;

  setLeftPanelVisible(Boolean(state.furnitureMenuOpen));
  if (!state.furnitureMenuOpen) {
    el.innerHTML = "";
    return;
  }

  if (dom.furnitureCategoryChips && !chipsInitialized) {
    chipsInitialized = true;
    const chipDefs = [{ id: "all", title: "Все" }, ...categories.map((c) => ({ id: c.id, title: c.title }))];
    dom.furnitureCategoryChips.innerHTML = chipDefs
      .map(
        (c) => `<button type="button" class="chip-btn ${c.id === activeCategoryId ? "active" : ""}" data-cat="${c.id}">${c.title}</button>`
      )
      .join("");

    dom.furnitureCategoryChips.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategoryId = btn.getAttribute("data-cat");
        dom.furnitureCategoryChips.querySelectorAll("[data-cat]").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-cat") === activeCategoryId);
        });
        renderFurniturePicker(state, categories, callbacks);
      });
    });

    dom.furnitureSearchInput?.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderFurniturePicker(state, categories, callbacks);
    });
  }

  const filteredCats = categories
    .filter((cat) => activeCategoryId === "all" || cat.id === activeCategoryId)
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => !searchQuery || item.name.toLowerCase().includes(searchQuery))
    }))
    .filter((cat) => cat.items.length > 0);

  el.innerHTML = filteredCats.length
    ? filteredCats
      .map(
        (cat) => `
          <div class="furniture-group">
            <div class="section-label">${cat.title}</div>
            <div class="furniture-items-grid">
              ${cat.items
            .map(
              (item) => `
                  <button
                    type="button"
                    class="furniture-item-btn ${state.placementFurnitureType === item.id ? "active" : ""}"
                    data-furn-id="${item.id}"
                  >
                    ${getFurnitureIconSvg(item.shape)}
                    <span>${item.name}</span>
                    <small>${item.widthM}×${item.depthM} м</small>
                  </button>
                `
            )
            .join("")}
            </div>
          </div>
        `
      )
      .join("")
    : `<div class="empty-state">Ничего не найдено</div>`;

  el.querySelectorAll("[data-furn-id]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onPickTemplate(btn.getAttribute("data-furn-id")));
  });
}

export function renderInspector(state, callbacks) {
  const selectedIds = state.selectedRoomIds || [];

  if (selectedIds.length > 1) {
    const selectedRooms = state.rooms.filter((r) => selectedIds.includes(r.id));
    const groupArea = selectedRooms
      .reduce((sum, r) => sum + polygonAreaMeters(r.points, state.scalePxPerMeter), 0)
      .toFixed(2);
    const allLocked = selectedRooms.length > 0 && selectedRooms.every((r) => r.locked);
    const canLinkGroup = selectedRooms.length >= 2;
    const isLinked = canLinkGroup && hasAnyGroupWallLink(state.wallLinks, selectedRooms);

    dom.roomInspector.className = "";
    dom.roomInspector.innerHTML = `
      <div class="room-field"><span>Комнат: <strong>${selectedRooms.length}</strong></span></div>
      <div class="room-field"><span>Площадь: <strong>${groupArea} м²</strong></span></div>
      ${canLinkGroup
        ? `<div class="room-field"><button id="toggleWallLinkBtn" type="button">${isLinked ? "Развязать стены" : "Связать стены"}</button></div>`
        : ""
      }
      <div class="room-field">
        <span>Поворот группы</span>
        <div class="rotate-row">
          <button id="rotGroupLeftBtn" type="button">−90°</button>
          <button id="rotGroupRightBtn" type="button">+90°</button>
        </div>
      </div>
      <div class="room-field">
        <button id="lockGroupBtn" type="button">${allLocked ? "Открепить" : "Закрепить"}</button>
      </div>
      <button id="deleteGroupBtn" class="danger-btn" type="button">Удалить (${selectedRooms.length})</button>
    `;

    if (canLinkGroup) {
      document.getElementById("toggleWallLinkBtn").addEventListener("click", () => {
        isLinked ? callbacks.onUnlinkGroupWalls(selectedRooms) : callbacks.onLinkGroupWalls(selectedRooms);
      });
    }
    document.getElementById("rotGroupLeftBtn").addEventListener("click", () => callbacks.onRotateSelection(-Math.PI / 2));
    document.getElementById("rotGroupRightBtn").addEventListener("click", () => callbacks.onRotateSelection(Math.PI / 2));
    document.getElementById("lockGroupBtn").addEventListener("click", () => callbacks.onToggleLockGroup(selectedRooms, !allLocked));
    document.getElementById("deleteGroupBtn").addEventListener("click", () => callbacks.onDeleteSelectedGroup());
    return;
  }

  const singleId = selectedIds[0] || state.selectedRoomId;
  const room = state.rooms.find((r) => r.id === singleId);
  if (room) {
    dom.roomInspector.className = "";
    const areaVal = polygonAreaMeters(room.points, state.scalePxPerMeter);
    const wallCount = room.points.length;
    const activeWallIdx = Math.max(0, Math.min(wallCount - 1, state.selectedWallIndex || 0));
    state.selectedWallIndex = activeWallIdx;

    const wallOptionsHtml = room.points
      .map((_, idx) => `<option value="${idx}" ${idx === activeWallIdx ? "selected" : ""}>Стена ${idx + 1}</option>`)
      .join("");
    const a = room.points[activeWallIdx];
    const b = room.points[(activeWallIdx + 1) % wallCount];
    const currentWallLen = (Math.hypot(b.x - a.x, b.y - a.y) / state.scalePxPerMeter).toFixed(2);

    dom.roomInspector.innerHTML = `
      <div class="room-field">
        <label for="roomNameInput">Название</label>
        <input id="roomNameInput" type="text" value="${room.name}" />
      </div>
      <div class="room-field">
        <label for="roomKindSelect">Тип помещения</label>
        <select id="roomKindSelect">
          <option value="living" ${room.kind === "living" ? "selected" : ""}>Жилое</option>
          <option value="non_living" ${room.kind === "non_living" ? "selected" : ""}>Нежилое</option>
        </select>
      </div>
      <div class="room-field">
        <label for="roomAreaInput">Площадь (м²)</label>
        <input id="roomAreaInput" type="number" step="0.5" min="0.5" max="1000" value="${areaVal.toFixed(2)}" />
      </div>
      <div class="room-field">
        <span>Поворот</span>
        <div class="rotate-row">
          <button id="rotLeftBtn" type="button">−90°</button>
          <button id="rotRightBtn" type="button">+90°</button>
        </div>
      </div>
      <div class="room-field">
        <button id="roomLockBtn" type="button">${room.locked ? "Закреплено" : "Закрепить"}</button>
      </div>
      <div class="room-field">
        <button id="toggleWallsBtn" type="button">${wallsDropdownOpen ? "▲ Длины стен" : "▼ Длины стен"}</button>
        ${wallsDropdownOpen
        ? `<div class="wall-editor-box">
                <select id="wallSelect">${wallOptionsHtml}</select>
                <div class="wall-editor-row">
                  <span>Длина</span>
                  <input id="wallLengthInput" type="number" step="0.1" min="0.3" value="${currentWallLen}" />
                  <span>м</span>
                </div>
              </div>`
        : ""
      }
      </div>
      <button id="deleteRoomBtn" class="danger-btn" type="button">Удалить</button>
    `;

    document.getElementById("roomNameInput").addEventListener("input", (e) => {
      room.name = e.target.value || "Комната";
      callbacks.onRedraw();
    });
    document.getElementById("roomKindSelect").addEventListener("change", (e) => {
      room.kind = e.target.value;
      callbacks.onStatsOrLayoutChange();
    });
    document.getElementById("roomAreaInput").addEventListener("change", (e) => {
      const targetArea = parseFloat(e.target.value);
      if (Number.isFinite(targetArea) && targetArea >= 0.5) callbacks.onRoomAreaChange(room, targetArea);
    });
    document.getElementById("rotLeftBtn").addEventListener("click", () => callbacks.onRotateSelection(-Math.PI / 2));
    document.getElementById("rotRightBtn").addEventListener("click", () => callbacks.onRotateSelection(Math.PI / 2));
    document.getElementById("roomLockBtn").addEventListener("click", () => {
      room.locked = !room.locked;
      callbacks.onRedraw();
      renderInspector(state, callbacks);
    });
    document.getElementById("toggleWallsBtn").addEventListener("click", () => {
      wallsDropdownOpen = !wallsDropdownOpen;
      renderInspector(state, callbacks);
    });
    if (wallsDropdownOpen) {
      document.getElementById("wallSelect").addEventListener("change", (e) => {
        state.selectedWallIndex = Number(e.target.value) || 0;
        renderInspector(state, callbacks);
      });
      document.getElementById("wallLengthInput").addEventListener("change", (e) => {
        callbacks.onWallLengthChange(room, state.selectedWallIndex || 0, parseFloat(e.target.value));
      });
    }
    document.getElementById("deleteRoomBtn").addEventListener("click", () => callbacks.onDeleteRoom(room.id));
    return;
  }

  const furnItem = (state.furniture || []).find((f) => f.id === state.selectedFurnitureId);
  if (furnItem) {
    const angleDeg = radToDeg(furnItem.angleRad);
    dom.roomInspector.className = "";
    dom.roomInspector.innerHTML = `
      <div class="room-field">
        <label for="furnNameInput">Название</label>
        <input id="furnNameInput" type="text" value="${furnItem.name}" />
      </div>
      <div class="room-field">
        <label for="furnWidthInput">Ширина (м)</label>
        <input id="furnWidthInput" type="number" step="0.05" min="0.2" max="10" value="${furnItem.widthM.toFixed(2)}" />
      </div>
      <div class="room-field">
        <label for="furnDepthInput">Глубина (м)</label>
        <input id="furnDepthInput" type="number" step="0.05" min="0.2" max="10" value="${furnItem.depthM.toFixed(2)}" />
      </div>
      <div class="room-field">
        <span>Поворот</span>
        <div class="rotate-row">
          <button id="rotFurnLeftBtn" type="button">−90°</button>
          <button id="rotFurnRightBtn" type="button">+90°</button>
        </div>
        <div class="wall-editor-row" style="margin-top:6px">
          <input id="furnAngleSlider" type="range" min="-180" max="180" step="1" value="${angleDeg}" />
          <input id="furnAngleInput" type="number" min="-180" max="180" step="1" value="${angleDeg}" />
          <span>°</span>
        </div>
      </div>
      <button id="deleteFurnBtn" class="danger-btn" type="button">Удалить</button>
    `;

    const applyAngleDeg = (degVal) => {
      if (!Number.isFinite(degVal)) return;
      const clamped = Math.max(-180, Math.min(180, degVal));
      furnItem.angleRad = (clamped * Math.PI) / 180;
      const slider = document.getElementById("furnAngleSlider");
      const num = document.getElementById("furnAngleInput");
      if (slider) slider.value = String(clamped);
      if (num) num.value = String(clamped);
      callbacks.onRedraw();
    };

    document.getElementById("furnNameInput").addEventListener("input", (e) => {
      furnItem.name = e.target.value || "Мебель";
      callbacks.onRedraw();
    });
    document.getElementById("furnWidthInput").addEventListener("change", (e) => {
      const val = parseFloat(e.target.value);
      if (Number.isFinite(val) && val >= 0.2) {
        furnItem.widthM = val;
        callbacks.onRedraw();
      }
    });
    document.getElementById("furnDepthInput").addEventListener("change", (e) => {
      const val = parseFloat(e.target.value);
      if (Number.isFinite(val) && val >= 0.2) {
        furnItem.depthM = val;
        callbacks.onRedraw();
      }
    });
    document.getElementById("rotFurnLeftBtn").addEventListener("click", () => {
      callbacks.onRotateFurniture?.(furnItem, -Math.PI / 2);
      renderInspector(state, callbacks);
    });
    document.getElementById("rotFurnRightBtn").addEventListener("click", () => {
      callbacks.onRotateFurniture?.(furnItem, Math.PI / 2);
      renderInspector(state, callbacks);
    });
    document.getElementById("furnAngleSlider").addEventListener("input", (e) => {
      applyAngleDeg(parseFloat(e.target.value));
    });
    document.getElementById("furnAngleInput").addEventListener("change", (e) => {
      applyAngleDeg(parseFloat(e.target.value));
    });
    document.getElementById("deleteFurnBtn").addEventListener("click", () => callbacks.onDeleteFurniture?.(furnItem.id));
    return;
  }

  dom.roomInspector.className = "empty-state";
  dom.roomInspector.textContent = "";
}