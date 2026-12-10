import { state } from "./state.js";
import {
  getFractions,
  getRectBounds,
  getSnapDelta,
  pointInPolygon,
  polygonAreaPx2,
  snapOrthoPoint,
  snapToReferenceCoords
} from "./geometry.js";
import { render } from "./render.js";
import {
  dom,
  renderInspector,
  setLeftPanelVisible,
  setRightPanelVisible,
  updateStats
} from "./ui.js";

const canvas = document.getElementById("planCanvas");
const ctx = canvas.getContext("2d");
const CLOSE_RADIUS_PX = 14;
const MIN_POINT_DIST_PX = 5;

function syncCanvasSize() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
  render(canvas, ctx, state);
}

function refreshUi() {
  updateStats(state);
  renderInspector(state, {
    onRedraw: () => render(canvas, ctx, state),
    onStatsOrLayoutChange: () => {
      updateStats(state);
      render(canvas, ctx, state);
    },
    onWallLengthChange: (room, idx, val) => setWallLengthMeters(room, idx, val),
    onDeleteRoom: (roomId) => deleteRoomById(roomId),
    onDeleteSelectedGroup: () => deleteSelectedGroup()
  });
}

function setSelection(ids) {
  state.selectedRoomIds = [...ids];
  state.selectedRoomId = ids.length > 0 ? ids[ids.length - 1] : null;
  setRightPanelVisible(ids.length > 0);
}

function setMode(newMode) {
  state.mode = newMode;
  state.rectStart = null;
  state.rectCurrent = null;
  state.customPoints = [];
  state.customCurrent = null;
  state.angleGuide = null;
  state.customGuides = [];
  state.draggingRoomId = null;
  state.selectionBoxStart = null;
  state.selectionBoxCurrent = null;
  state.snapGuides = [];

  dom.btnSelect.classList.toggle("active", newMode === "select");
  dom.btnRect.classList.toggle("active", newMode === "rect");
  dom.btnCustom.classList.toggle("active", newMode === "custom");

  if (newMode === "select") {
    dom.hintText.textContent =
      "Выбор: клик или рамка по пустому месту, Shift+клик — добавить в группу. Delete — удалить.";
  } else if (newMode === "rect") {
    dom.hintText.textContent =
      "Прямоугольник: зажмите левую кнопку мыши и потяните, чтобы задать комнату.";
  } else {
    dom.hintText.textContent =
      "Свой формат: ставьте точки кликом. Кликните по первой точке (от 3 точек), чтобы замкнуть комнату.";
  }

  render(canvas, ctx, state);
}

function getMousePos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: evt.clientX - rect.left,
    y: evt.clientY - rect.top
  };
}

function resolveCustomPoint(pos) {
  if (state.customPoints.length >= 3) {
    const firstPt = state.customPoints[0];
    if (Math.hypot(pos.x - firstPt.x, pos.y - firstPt.y) <= CLOSE_RADIUS_PX) {
      return {
        point: { x: firstPt.x, y: firstPt.y },
        angleGuide: null,
        refGuides: [],
        closes: true
      };
    }
  }

  let candidate = pos;
  let angleGuide = null;

  if (state.customPoints.length > 0) {
    const lastPt = state.customPoints[state.customPoints.length - 1];
    const ortho = snapOrthoPoint(lastPt, pos);
    candidate = ortho.point;
    angleGuide = ortho.guide;
  }

  const refSnap = snapToReferenceCoords(candidate, state.customPoints);
  return {
    point: refSnap.point,
    angleGuide,
    refGuides: refSnap.guides,
    closes: false
  };
}

function finishCustomRoom() {
  if (state.customPoints.length >= 3) {
    createRoom(
      state.customPoints.map((p) => ({ x: p.x, y: p.y })),
      `Комната ${state.rooms.length + 1}`,
      "living"
    );
    setMode("select");
    return;
  }
  state.customPoints = [];
  state.customCurrent = null;
  state.angleGuide = null;
  state.customGuides = [];
  render(canvas, ctx, state);
}

function bringRoomToFront(roomId) {
  const idx = state.rooms.findIndex((r) => r.id === roomId);
  if (idx !== -1 && idx !== state.rooms.length - 1) {
    const [room] = state.rooms.splice(idx, 1);
    state.rooms.push(room);
  }
}

function deleteRoomById(roomId) {
  if (!roomId) return;
  state.rooms = state.rooms.filter((r) => r.id !== roomId);
  const nextIds = (state.selectedRoomIds || []).filter((id) => id !== roomId);
  setSelection(nextIds);
  if (state.draggingRoomId === roomId) {
    state.draggingRoomId = null;
  }
  refreshUi();
  render(canvas, ctx, state);
}

function deleteSelectedGroup() {
  const ids = new Set(state.selectedRoomIds || []);
  if (ids.size === 0 && state.selectedRoomId) ids.add(state.selectedRoomId);
  if (ids.size === 0) return;

  state.rooms = state.rooms.filter((r) => !ids.has(r.id));
  state.draggingRoomId = null;
  setSelection([]);
  refreshUi();
  render(canvas, ctx, state);
}

function createRoom(points, name = "Комната", kind = "living") {
  const room = {
    id: "room_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    name,
    kind,
    locked: false,
    points
  };
  state.rooms.push(room);
  setSelection([room.id]);
  refreshUi();
  render(canvas, ctx, state);
}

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

  for (let k = j; k < pts.length; k++) {
    pts[k].x += deltaX;
    pts[k].y += deltaY;
  }

  refreshUi();
  render(canvas, ctx, state);
}

canvas.addEventListener("mousedown", (evt) => {
  const pos = getMousePos(evt);

  if (state.mode === "select") {
    const hits = [];
    for (let i = state.rooms.length - 1; i >= 0; i--) {
      const room = state.rooms[i];
      if (pointInPolygon(pos, room.points)) {
        hits.push({ room, area: polygonAreaPx2(room.points) });
      }
    }

    if (hits.length > 0) {
      hits.sort((a, b) => a.area - b.area);
      const targetRoom = hits[0].room;

      if (evt.shiftKey) {
        const current = new Set(state.selectedRoomIds || []);
        if (current.has(targetRoom.id)) {
          current.delete(targetRoom.id);
        } else {
          current.add(targetRoom.id);
        }
        setSelection([...current]);
        state.draggingRoomId = null;
        refreshUi();
        render(canvas, ctx, state);
        return;
      }

      if (!state.selectedRoomIds.includes(targetRoom.id)) {
        bringRoomToFront(targetRoom.id);
        setSelection([targetRoom.id]);
      } else {
        state.selectedRoomId = targetRoom.id;
      }

      const movableSelected = state.rooms.filter(
        (r) => state.selectedRoomIds.includes(r.id) && !r.locked
      );
      state.draggingRoomId = movableSelected.length > 0 ? targetRoom.id : null;
      state.dragOffset = { x: pos.x, y: pos.y };
      refreshUi();
      render(canvas, ctx, state);
      return;
    }

    if (!evt.shiftKey) {
      setSelection([]);
    }
    state.draggingRoomId = null;
    state.selectionBoxStart = pos;
    state.selectionBoxCurrent = pos;
    refreshUi();
    render(canvas, ctx, state);
  } else if (state.mode === "rect") {
    state.rectStart = pos;
    state.rectCurrent = pos;
  }
});

canvas.addEventListener("mousemove", (evt) => {
  const pos = getMousePos(evt);

  if (state.mode === "select" && state.selectionBoxStart) {
    state.selectionBoxCurrent = pos;
    render(canvas, ctx, state);
  } else if (state.mode === "select" && state.draggingRoomId) {
    const movingRooms = state.rooms.filter(
      (r) => state.selectedRoomIds.includes(r.id) && !r.locked
    );
    if (movingRooms.length === 0) return;

    const dx = pos.x - state.dragOffset.x;
    const dy = pos.y - state.dragOffset.y;

    for (const r of movingRooms) {
      for (const pt of r.points) {
        pt.x += dx;
        pt.y += dy;
      }
    }

    const movingIds = new Set(movingRooms.map((r) => r.id));
    const others = state.rooms.filter((r) => !movingIds.has(r.id));
    const groupPoints = movingRooms.flatMap((r) => r.points);
    const bounds = getRectBounds(groupPoints);

    const snap = getSnapDelta(
      {
        x: getFractions(bounds.left, bounds.right),
        y: getFractions(bounds.top, bounds.bottom)
      },
      others
    );

    if (snap.dx !== 0 || snap.dy !== 0) {
      for (const r of movingRooms) {
        for (const pt of r.points) {
          pt.x += snap.dx;
          pt.y += snap.dy;
        }
      }
      state.dragOffset = { x: pos.x + snap.dx, y: pos.y + snap.dy };
    } else {
      state.dragOffset = pos;
    }
    state.snapGuides = snap.guides;

    render(canvas, ctx, state);
  } else if (state.mode === "rect" && state.rectStart) {
    state.rectCurrent = pos;
    render(canvas, ctx, state);
  } else if (state.mode === "custom" && state.customPoints.length > 0) {
    const resolved = resolveCustomPoint(pos);
    state.customCurrent = resolved.point;
    state.angleGuide = resolved.angleGuide;
    state.customGuides = resolved.refGuides;
    render(canvas, ctx, state);
  }
});

canvas.addEventListener("mouseup", (evt) => {
  if (state.mode === "select") {
    if (state.selectionBoxStart && state.selectionBoxCurrent) {
      const x1 = Math.min(state.selectionBoxStart.x, state.selectionBoxCurrent.x);
      const y1 = Math.min(state.selectionBoxStart.y, state.selectionBoxCurrent.y);
      const x2 = Math.max(state.selectionBoxStart.x, state.selectionBoxCurrent.x);
      const y2 = Math.max(state.selectionBoxStart.y, state.selectionBoxCurrent.y);

      state.selectionBoxStart = null;
      state.selectionBoxCurrent = null;

      if (x2 - x1 > 6 || y2 - y1 > 6) {
        const hitIds = state.rooms
          .filter((r) => {
            const b = getRectBounds(r.points);
            return b.right >= x1 && b.left <= x2 && b.bottom >= y1 && b.top <= y2;
          })
          .map((r) => r.id);

        if (evt.shiftKey) {
          const merged = new Set([...(state.selectedRoomIds || []), ...hitIds]);
          setSelection([...merged]);
        } else {
          setSelection(hitIds);
        }
        refreshUi();
      }
    }

    state.draggingRoomId = null;
    state.snapGuides = [];
    render(canvas, ctx, state);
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
    render(canvas, ctx, state);
  }
});

canvas.addEventListener("click", (evt) => {
  if (state.mode !== "custom") return;
  const pos = getMousePos(evt);
  const resolved = resolveCustomPoint(pos);

  if (resolved.closes) {
    finishCustomRoom();
    return;
  }

  if (state.customPoints.length > 0) {
    const lastPt = state.customPoints[state.customPoints.length - 1];
    if (Math.hypot(resolved.point.x - lastPt.x, resolved.point.y - lastPt.y) < MIN_POINT_DIST_PX) {
      return;
    }
  }

  state.customPoints.push(resolved.point);
  state.customCurrent = resolved.point;
  state.angleGuide = resolved.angleGuide;
  state.customGuides = resolved.refGuides;
  render(canvas, ctx, state);
});

canvas.addEventListener("dblclick", (evt) => {
  if (state.mode !== "custom") return;
  evt.preventDefault();
});

document.addEventListener("keydown", (evt) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

  if ((evt.key === "Delete" || evt.key === "Backspace") && (state.selectedRoomIds?.length > 0 || state.selectedRoomId)) {
    evt.preventDefault();
    deleteSelectedGroup();
  }
});

dom.scaleInput.addEventListener("change", (e) => {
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

    refreshUi();
    render(canvas, ctx, state);
  }
});

dom.btnSelect.addEventListener("click", () => setMode("select"));
dom.btnRect.addEventListener("click", () => setMode("rect"));
dom.btnCustom.addEventListener("click", () => setMode("custom"));

dom.btnToggleLeft.addEventListener("click", () => setLeftPanelVisible(true));
dom.btnHideLeft.addEventListener("click", () => setLeftPanelVisible(false));
dom.btnHideRight.addEventListener("click", () => setRightPanelVisible(false));

dom.btnClear.addEventListener("click", () => {
  state.rooms = [];
  state.customPoints = [];
  setSelection([]);
  refreshUi();
  render(canvas, ctx, state);
});

function recalculatePresetSizes() {
  const area = parseFloat(dom.presetAreaInput.value);
  if (!area || area <= 0) return;

  const shape = dom.presetShapeSelect.value;
  let ratio = 1;
  if (shape === "wide") ratio = 1.5;
  if (shape === "narrow") ratio = 2.2;

  const width = Math.sqrt(area / ratio);
  const length = width * ratio;

  dom.presetWidthInput.value = width.toFixed(1);
  dom.presetLengthInput.value = length.toFixed(1);
}

dom.presetAreaInput.addEventListener("input", recalculatePresetSizes);
dom.presetShapeSelect.addEventListener("change", recalculatePresetSizes);

dom.btnCreatePreset.addEventListener("click", () => {
  const widthM = parseFloat(dom.presetWidthInput.value);
  const lengthM = parseFloat(dom.presetLengthInput.value);

  if (!widthM || !lengthM || widthM < 0.5 || lengthM < 0.5) return;

  const wPx = widthM * state.scalePxPerMeter;
  const hPx = lengthM * state.scalePxPerMeter;

  const offset = (state.rooms.length % 6) * 25;
  const startX = 120 + offset;
  const startY = 80 + offset;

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

window.addEventListener("resize", syncCanvasSize);
syncCanvasSize();
refreshUi();