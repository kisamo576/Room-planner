const canvas = document.getElementById("planCanvas");
const ctx = canvas.getContext("2d");

const btnSelect = document.getElementById("btnSelect");
const btnRect = document.getElementById("btnRect");
const btnCustom = document.getElementById("btnCustom");
const btnClear = document.getElementById("btnClear");
const scaleInput = document.getElementById("scaleInput");
const hintText = document.getElementById("hintText");
const livingAreaEl = document.getElementById("livingArea");
const totalAreaEl = document.getElementById("totalArea");
const roomInspector = document.getElementById("roomInspector");
const presetAreaInput = document.getElementById("presetAreaInput");
const presetShapeSelect = document.getElementById("presetShapeSelect");
const presetWidthInput = document.getElementById("presetWidthInput");
const presetLengthInput = document.getElementById("presetLengthInput");
const btnCreatePreset = document.getElementById("btnCreatePreset");

const state = {
  mode: "select", // "select" | "rect" | "custom"
  scalePxPerMeter: 60,
  rooms: [],
  selectedRoomId: null,
  draggingRoomId: null,
  dragOffset: { x: 0, y: 0 },
  rectStart: null,
  rectCurrent: null,
  customPoints: []
};

function setMode(newMode) {
  state.mode = newMode;
  state.rectStart = null;
  state.rectCurrent = null;
  state.customPoints = [];

  btnSelect.classList.toggle("active", newMode === "select");
  btnRect.classList.toggle("active", newMode === "rect");
  btnCustom.classList.toggle("active", newMode === "custom");

  if (newMode === "select") {
    hintText.textContent = "Режим выбора: кликните по комнате, чтобы выделить и перетащить её.";
  } else if (newMode === "rect") {
    hintText.textContent = "Прямоугольник: зажмите левую кнопку мыши и потяните, чтобы задать комнату.";
  } else {
    hintText.textContent =
      "Свой формат: кликайте вершины по часовой/против часовой стрелки. Двойной клик завершает комнату (нужно минимум 3 точки).";
  }

  render();
}

function getMousePos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: evt.clientX - rect.left,
    y: evt.clientY - rect.top
  };
}

// Формула площади многоугольника (формула шнуровка / Гаусса), перевод из px^2 в м^2
function polygonAreaMeters(points) {
  if (!points || points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    sum += curr.x * next.y - next.x * curr.y;
  }
  const areaPx2 = Math.abs(sum) / 2;
  return areaPx2 / (state.scalePxPerMeter * state.scalePxPerMeter);
}

// Проверка попадания точки внутрь многоугольника (ray casting)
function pointInPolygon(pt, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function createRoom(points, name = "Комната", kind = "living") {
  const room = {
    id: "room_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    name,
    kind, // "living" | "non_living"
    points
  };
  state.rooms.push(room);
  state.selectedRoomId = room.id;
  updateStats();
  renderInspector();
  render();
}

// Изменение длины одной стороны многоугольника путём сдвига следующей вершины вдоль направления ребра
function setWallLengthMeters(room, edgeIndex, newLengthMeters) {
  if (newLengthMeters <= 0.2 || !Number.isFinite(newLengthMeters)) return;
  const pts = room.points;
  const i = edgeIndex;
  const j = (edgeIndex + 1) % pts.length;

  const dx = pts[j].x - pts[i].x;
  const dy = pts[j].y - pts[i].y;
  const currentLen = Math.hypot(dx, dy);
  if (currentLen < 1e-6) return;

  const targetLenPx = newLengthMeters * state.scalePxPerMeter;
  const ux = dx / currentLen;
  const uy = dy / currentLen;

  const deltaX = pts[i].x + ux * targetLenPx - pts[j].x;
  const deltaY = pts[i].y + uy * targetLenPx - pts[j].y;

  // Сдвигаем вершину j и последующие вершины, чтобы сохранить связность контура
  for (let k = j; k < pts.length; k++) {
    pts[k].x += deltaX;
    pts[k].y += deltaY;
  }

  updateStats();
  renderInspector();
  render();
}

function updateStats() {
  let living = 0;
  let total = 0;

  for (const room of state.rooms) {
    const area = polygonAreaMeters(room.points);
    total += area;
    if (room.kind === "living") {
      living += area;
    }
  }

  livingAreaEl.textContent = `${living.toFixed(2)} м²`;
  totalAreaEl.textContent = `${total.toFixed(2)} м²`;
}

function renderInspector() {
  const room = state.rooms.find((r) => r.id === state.selectedRoomId);
  if (!room) {
    roomInspector.className = "empty-state";
    roomInspector.textContent = "Выберите комнату на плане, чтобы настроить её тип и длины стен.";
    return;
  }

  roomInspector.className = "";
  const area = polygonAreaMeters(room.points).toFixed(2);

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

  roomInspector.innerHTML = `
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
      <span>Длины стен (м):</span>
      <div class="walls-list">${wallsHtml}</div>
    </div>
    <button id="deleteRoomBtn" class="danger-btn">Удалить комнату</button>
  `;

  document.getElementById("roomNameInput").addEventListener("input", (e) => {
    room.name = e.target.value || "Комната";
    render();
  });

  document.getElementById("roomKindSelect").addEventListener("change", (e) => {
    room.kind = e.target.value;
    updateStats();
    render();
  });

  roomInspector.querySelectorAll("input[data-wall-index]").forEach((input) => {
    input.addEventListener("change", (e) => {
      const idx = Number(e.target.dataset.wallIndex);
      const val = parseFloat(e.target.value);
      setWallLengthMeters(room, idx, val);
    });
  });

  document.getElementById("deleteRoomBtn").addEventListener("click", () => {
    state.rooms = state.rooms.filter((r) => r.id !== room.id);
    state.selectedRoomId = null;
    updateStats();
    renderInspector();
    render();
  });
}

function drawGrid() {
  const step = 20;
  ctx.strokeStyle = "#f1f5f9";
  ctx.lineWidth = 1;

  for (let x = 0; x <= canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  for (const room of state.rooms) {
    if (room.points.length < 3) continue;
    const isSelected = room.id === state.selectedRoomId;

    ctx.beginPath();
    ctx.moveTo(room.points[0].x, room.points[0].y);
    for (let i = 1; i < room.points.length; i++) {
      ctx.lineTo(room.points[i].x, room.points[i].y);
    }
    ctx.closePath();

    ctx.fillStyle =
      room.kind === "living"
        ? "rgba(59, 130, 246, 0.16)"
        : "rgba(16, 185, 129, 0.16)";
    ctx.fill();

    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeStyle = isSelected ? "#1d4ed8" : "#334155";
    ctx.stroke();

    const minX = Math.min(...room.points.map((p) => p.x));
    const maxX = Math.max(...room.points.map((p) => p.x));
    const minY = Math.min(...room.points.map((p) => p.y));
    const maxY = Math.max(...room.points.map((p) => p.y));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const areaText = `${polygonAreaMeters(room.points).toFixed(1)} м²`;
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(room.name, cx, cy - 4);
    ctx.font = "12px Arial";
    ctx.fillStyle = "#475569";
    ctx.fillText(areaText, cx, cy + 13);
  }

  if (state.mode === "rect" && state.rectStart && state.rectCurrent) {
    const x = Math.min(state.rectStart.x, state.rectCurrent.x);
    const y = Math.min(state.rectStart.y, state.rectCurrent.y);
    const w = Math.abs(state.rectCurrent.x - state.rectStart.x);
    const h = Math.abs(state.rectCurrent.y - state.rectStart.y);

    ctx.strokeStyle = "#2563eb";
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
  }

  if (state.mode === "custom" && state.customPoints.length > 0) {
    ctx.beginPath();
    ctx.moveTo(state.customPoints[0].x, state.customPoints[0].y);
    for (let i = 1; i < state.customPoints.length; i++) {
      ctx.lineTo(state.customPoints[i].x, state.customPoints[i].y);
    }
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const pt of state.customPoints) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#2563eb";
      ctx.fill();
    }
  }
}

canvas.addEventListener("mousedown", (evt) => {
  const pos = getMousePos(evt);

  if (state.mode === "select") {
    for (let i = state.rooms.length - 1; i >= 0; i--) {
      const room = state.rooms[i];
      if (pointInPolygon(pos, room.points)) {
        state.selectedRoomId = room.id;
        state.draggingRoomId = room.id;
        state.dragOffset = { x: pos.x, y: pos.y };
        renderInspector();
        render();
        return;
      }
    }
    state.selectedRoomId = null;
    renderInspector();
    render();
  } else if (state.mode === "rect") {
    state.rectStart = pos;
    state.rectCurrent = pos;
  }
});

canvas.addEventListener("mousemove", (evt) => {
  const pos = getMousePos(evt);

  if (state.mode === "select" && state.draggingRoomId) {
    const room = state.rooms.find((r) => r.id === state.draggingRoomId);
    if (!room) return;
    const dx = pos.x - state.dragOffset.x;
    const dy = pos.y - state.dragOffset.y;
    for (const pt of room.points) {
      pt.x += dx;
      pt.y += dy;
    }
    state.dragOffset = pos;
    render();
  } else if (state.mode === "rect" && state.rectStart) {
    state.rectCurrent = pos;
    render();
  }
});

canvas.addEventListener("mouseup", (evt) => {
  if (state.mode === "select") {
    state.draggingRoomId = null;
  } else if (state.mode === "rect" && state.rectStart) {
    const pos = getMousePos(evt);
    const x1 = Math.min(state.rectStart.x, pos.x);
    const y1 = Math.min(state.rectStart.y, pos.y);
    const x2 = Math.max(state.rectStart.x, pos.x);
    const y2 = Math.max(state.rectStart.y, pos.y);

    state.rectStart = null;
    state.rectCurrent = null;

    if (x2 - x1 > 15 && y2 - y1 > 15) {
      createRoom(
        [
          { x: x1, y: y1 },
          { x: x2, y: y1 },
          { x: x2, y: y2 },
          { x: x1, y: y2 }
        ],
        `Комната ${state.rooms.length + 1}`,
        "living"
      );
    }
    render();
  }
});

canvas.addEventListener("click", (evt) => {
  if (state.mode !== "custom") return;
  const pos = getMousePos(evt);
  state.customPoints.push(pos);
  render();
});

canvas.addEventListener("dblclick", () => {
  if (state.mode !== "custom") return;
  if (state.customPoints.length >= 3) {
    createRoom(
      [...state.customPoints],
      `Комната ${state.rooms.length + 1}`,
      "living"
    );
  }
  state.customPoints = [];
  render();
});

  scaleInput.addEventListener("change", (e) => {
  const val = parseFloat(e.target.value);
  if (val >= 20 && val <= 200 && val !== state.scalePxPerMeter) {
    const ratio = val / state.scalePxPerMeter;
    state.scalePxPerMeter = val;

    for (const room of state.rooms) {
      for (const pt of room.points) {
        pt.x *= ratio;
        pt.y *= ratio;
      }
    }

    for (const pt of state.customPoints) {
      pt.x *= ratio;
      pt.y *= ratio;
    }

    if (state.rectStart) {
      state.rectStart.x *= ratio;
      state.rectStart.y *= ratio;
    }
    if (state.rectCurrent) {
      state.rectCurrent.x *= ratio;
      state.rectCurrent.y *= ratio;
    }

    updateStats();
    renderInspector();
    render();
  }
});

btnSelect.addEventListener("click", () => setMode("select"));
btnRect.addEventListener("click", () => setMode("rect"));
btnCustom.addEventListener("click", () => setMode("custom"));

btnClear.addEventListener("click", () => {
  state.rooms = [];
  state.selectedRoomId = null;
  state.customPoints = [];
  updateStats();
  renderInspector();
  render();
});

function recalculatePresetSizes() {
  const area = parseFloat(presetAreaInput.value);
  if (!area || area <= 0) return;

  const shape = presetShapeSelect.value;
  let ratio = 1; // квадратная
  if (shape === "wide") ratio = 1.5; // обычная прямоугольная
  if (shape === "narrow") ratio = 2.2; // узкая вытянутая

  const width = Math.sqrt(area / ratio);
  const length = width * ratio;

  presetWidthInput.value = width.toFixed(1);
  presetLengthInput.value = length.toFixed(1);
}

  presetAreaInput.addEventListener("input", recalculatePresetSizes);
  presetShapeSelect.addEventListener("change", recalculatePresetSizes);

  btnCreatePreset.addEventListener("click", () => {
    const widthM = parseFloat(presetWidthInput.value);
    const lengthM = parseFloat(presetLengthInput.value);

    if (!widthM || !lengthM || widthM < 0.5 || lengthM < 0.5) return;

    const wPx = widthM * state.scalePxPerMeter;
    const hPx = lengthM * state.scalePxPerMeter;

    const offset = (state.rooms.length % 6) * 25;
    const startX = 60 + offset;
    const startY = 60 + offset;

    createRoom(
      [
        { x: startX, y: startY },
        { x: startX + wPx, y: startY },
        { x: startX + wPx, y: startY + hPx },
        { x: startX, y: startY + hPx }
      ],
      `Комната ${state.rooms.length + 1}`,
      "living"
    );

    setMode("select");
  });

updateStats();
renderInspector();
render();