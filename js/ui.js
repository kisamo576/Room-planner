import { polygonAreaMeters } from "./geometry.js";

export const dom = {
  leftPanel: document.getElementById("leftPanel"),
  rightPanel: document.getElementById("rightPanel"),
  btnToggleLeft: document.getElementById("btnToggleLeft"),
  btnHideLeft: document.getElementById("btnHideLeft"),
  btnHideRight: document.getElementById("btnHideRight"),
  btnSelect: document.getElementById("btnSelect"),
  btnRect: document.getElementById("btnRect"),
  btnCustom: document.getElementById("btnCustom"),
  btnClear: document.getElementById("btnClear"),
  scaleInput: document.getElementById("scaleInput"),
  hintText: document.getElementById("hintText"),
  livingAreaEl: document.getElementById("livingArea"),
  totalAreaEl: document.getElementById("totalArea"),
  roomInspector: document.getElementById("roomInspector"),
  presetAreaInput: document.getElementById("presetAreaInput"),
  presetShapeSelect: document.getElementById("presetShapeSelect"),
  presetWidthInput: document.getElementById("presetWidthInput"),
  presetLengthInput: document.getElementById("presetLengthInput"),
  btnCreatePreset: document.getElementById("btnCreatePreset")
};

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

export function renderInspector(state, callbacks) {
  const selectedIds = state.selectedRoomIds || [];

  if (selectedIds.length > 1) {
    const selectedRooms = state.rooms.filter((r) => selectedIds.includes(r.id));
    const groupArea = selectedRooms
      .reduce((sum, r) => sum + polygonAreaMeters(r.points, state.scalePxPerMeter), 0)
      .toFixed(2);

    dom.roomInspector.className = "";
    dom.roomInspector.innerHTML = `
      <div class="room-field">
        <span>Выделено комнат: <strong>${selectedRooms.length}</strong></span>
      </div>
      <div class="room-field">
        <span>Суммарная площадь группы: <strong>${groupArea} м²</strong></span>
      </div>
      <p class="hint-text" style="margin-bottom: 10px;">
        Потяните любую комнату из группы, чтобы сдвинуть их вместе (закреплённые останутся на месте).
      </p>
      <button id="deleteGroupBtn" class="danger-btn" type="button">Удалить выделенные (${selectedRooms.length})</button>
    `;

    document.getElementById("deleteGroupBtn").addEventListener("click", () => {
      callbacks.onDeleteSelectedGroup();
    });
    return;
  }

  const singleId = selectedIds[0] || state.selectedRoomId;
  const room = state.rooms.find((r) => r.id === singleId);
  if (!room) {
    dom.roomInspector.className = "empty-state";
    dom.roomInspector.textContent = "Выберите комнату на плане, чтобы настроить её тип и длины стен.";
    return;
  }

  dom.roomInspector.className = "";
  const area = polygonAreaMeters(room.points, state.scalePxPerMeter).toFixed(2);

  let wallsHtml = "";
  for (let i = 0; i < room.points.length; i++) {
    const a = room.points[i];
    const b = room.points[(i + 1) % room.points.length];
    const lenMeters = (Math.hypot(b.x - a.x, b.y - a.y) / state.scalePxPerMeter).toFixed(2);
    wallsHtml += `
      <div class="wall-item">
        <span>Стена ${i + 1}:</span>
        <input type="number" step="0.1" min="0.3" data-wall-index="${i}" value="${lenMeters}" />
        <span>м</span>
      </div>
    `;
  }

  dom.roomInspector.innerHTML = `
    <div class="room-field">
      <label for="roomNameInput">Название:</label>
      <input id="roomNameInput" type="text" value="${room.name}" />
    </div>
    <div class="room-field">
      <label for="roomKindSelect">Тип помещения:</label>
      <select id="roomKindSelect">
        <option value="living" ${room.kind === "living" ? "selected" : ""}>Жилое</option>
        <option value="non_living" ${room.kind === "non_living" ? "selected" : ""}>Нежилое</option>
      </select>
    </div>
    <div class="room-field">
      <span>Площадь комнаты: <strong>${area} м²</strong></span>
    </div>
    <div class="room-field">
      <label>
        <input id="roomLockInput" type="checkbox" ${room.locked ? "checked" : ""} />
        Закрепить
      </label>
    </div>
    <div class="room-field">
      <span>Длины стен (м):</span>
      <div class="walls-list">${wallsHtml}</div>
    </div>
    <button id="deleteRoomBtn" class="danger-btn" type="button">Удалить комнату</button>
  `;

  document.getElementById("roomNameInput").addEventListener("input", (e) => {
    room.name = e.target.value || "Комната";
    callbacks.onRedraw();
  });

  document.getElementById("roomLockInput").addEventListener("change", (e) => {
    room.locked = e.target.checked;
    callbacks.onRedraw();
  });

  document.getElementById("roomKindSelect").addEventListener("change", (e) => {
    room.kind = e.target.value;
    callbacks.onStatsOrLayoutChange();
  });

  dom.roomInspector.querySelectorAll("input[data-wall-index]").forEach((input) => {
    input.addEventListener("change", (e) => {
      const idx = Number(e.target.dataset.wallIndex);
      const val = parseFloat(e.target.value);
      callbacks.onWallLengthChange(room, idx, val);
    });
  });

  document.getElementById("deleteRoomBtn").addEventListener("click", () => {
    callbacks.onDeleteRoom(room.id);
  });
}