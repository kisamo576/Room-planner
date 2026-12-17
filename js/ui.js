import { polygonAreaMeters } from "./geometry.js";

export const dom = {
  leftPanel: document.getElementById("leftPanel"),
  rightPanel: document.getElementById("rightPanel"),
  btnToggleLeft: document.getElementById("btnToggleLeft"),
  btnHideLeft: document.getElementById("btnHideLeft"),
  btnHideRight: document.getElementById("btnHideRight"),
  btnSelect: document.getElementById("btnSelect"),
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

export function setRightPanelVisible(visible) {
  dom.rightPanel.classList.toggle("hidden", !visible);
}

export function setLeftPanelVisible(visible) {
  dom.leftPanel.classList.toggle("hidden", !visible);
}

export function updateStats(state) {
  let living = 0;
  let total = 0;

  for (const room of state.rooms) {
    const area = polygonAreaMeters(room.points, state.scalePxPerMeter);
    total += area;
    if (room.kind === "living") {
      living += area;
    }
  }

  dom.livingAreaEl.textContent = `${living.toFixed(2)} м²`;
  dom.totalAreaEl.textContent = `${total.toFixed(2)} м²`;
}

function hasAnyGroupWallLink(wallLinks, selectedRooms) {
  const ids = new Set(selectedRooms.map((r) => r.id));
  return (wallLinks || []).some((l) => ids.has(l.roomAId) && ids.has(l.roomBId));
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
      <div class="room-field">
        <span>Комнат: <strong>${selectedRooms.length}</strong></span>
      </div>
      <div class="room-field">
        <span>Площадь: <strong>${groupArea} м²</strong></span>
      </div>
      ${canLinkGroup
        ? `
          <div class="room-field">
            <button id="toggleWallLinkBtn" type="button">
              ${isLinked ? "✂️ Развязать стены" : "🔗 Связать стены"}
            </button>
          </div>
        `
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
        <button id="lockGroupBtn" class="lock-toggle-btn ${allLocked ? "locked" : ""}" type="button">
          ${allLocked ? "🔓 Открепить" : "🔒 Закрепить"}
        </button>
      </div>
      <button id="deleteGroupBtn" class="danger-btn" type="button">Удалить (${selectedRooms.length})</button>
    `;

    if (canLinkGroup) {
      document.getElementById("toggleWallLinkBtn").addEventListener("click", () => {
        if (isLinked) {
          callbacks.onUnlinkGroupWalls(selectedRooms);
        } else {
          callbacks.onLinkGroupWalls(selectedRooms);
        }
      });
    }

    document.getElementById("rotGroupLeftBtn").addEventListener("click", () => {
      callbacks.onRotateSelection(-Math.PI / 2);
    });

    document.getElementById("rotGroupRightBtn").addEventListener("click", () => {
      callbacks.onRotateSelection(Math.PI / 2);
    });

    document.getElementById("lockGroupBtn").addEventListener("click", () => {
      callbacks.onToggleLockGroup(selectedRooms, !allLocked);
    });

    document.getElementById("deleteGroupBtn").addEventListener("click", () => {
      callbacks.onDeleteSelectedGroup();
    });
    return;
  }

  const singleId = selectedIds[0] || state.selectedRoomId;
  const room = state.rooms.find((r) => r.id === singleId);
  if (!room) {
    dom.roomInspector.className = "empty-state";
    dom.roomInspector.textContent = "";
    return;
  }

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
      <button id="roomLockBtn" class="lock-toggle-btn ${room.locked ? "locked" : ""}" type="button">
        ${room.locked ? "🔒 Закреплено" : "🔓 Закрепить"}
      </button>
    </div>
    <div class="room-field">
      <button id="toggleWallsBtn" type="button">
        ${wallsDropdownOpen ? "▲ Длины стен" : "▼ Длины стен"}
      </button>
      ${wallsDropdownOpen
      ? `
          <div class="wall-editor-box">
            <select id="wallSelect">
              ${wallOptionsHtml}
            </select>
            <div class="wall-editor-row">
              <span>Длина</span>
              <input id="wallLengthInput" type="number" step="0.1" min="0.3" value="${currentWallLen}" />
              <span>м</span>
            </div>
          </div>
        `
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
    if (Number.isFinite(targetArea) && targetArea >= 0.5) {
      callbacks.onRoomAreaChange(room, targetArea);
    }
  });

  document.getElementById("rotLeftBtn").addEventListener("click", () => {
    callbacks.onRotateSelection(-Math.PI / 2);
  });

  document.getElementById("rotRightBtn").addEventListener("click", () => {
    callbacks.onRotateSelection(Math.PI / 2);
  });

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
      const val = parseFloat(e.target.value);
      callbacks.onWallLengthChange(room, state.selectedWallIndex || 0, val);
    });
  }

  document.getElementById("deleteRoomBtn").addEventListener("click", () => {
    callbacks.onDeleteRoom(room.id);
  });
}