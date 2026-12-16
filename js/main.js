import { state } from "./state.js";
import {
  getFractions,
  getRectBounds,
  getSnapDelta,
  pointInPolygon,
  polygonAreaMeters,
  polygonAreaPx2,
  snapOrthoPoint,
  snapToReferenceCoords
} from "./geometry.js";
import { getSelectionRotateHandle, render } from "./render.js";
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
const MIN_PERCENT = 30;
const MAX_PERCENT = 300;
const BASE_SCALE = 60;

const scaleSlider = document.getElementById("scaleSlider");
const btnZoomIn = document.getElementById("btnZoomIn");
const btnZoomOut = document.getElementById("btnZoomOut");
const btnZoomReset = document.getElementById("btnZoomReset");
const zoomPercentLabel = document.getElementById("zoomPercentLabel");

function getPercent() {
  return Math.round((state.scalePxPerMeter / BASE_SCALE) * 100);
}

function syncScaleControls() {
  const pct = Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, getPercent()));
  if (scaleSlider) scaleSlider.value = pct;
  if (zoomPercentLabel) zoomPercentLabel.textContent = `${pct}%`;
}

function applyScalePercent(nextPercent, anchorPt = null) {
  const clampedPct = Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, Math.round(nextPercent)));
  const nextScale = (clampedPct / 100) * BASE_SCALE;
  if (Math.abs(nextScale - state.scalePxPerMeter) < 1e-6) {
    syncScaleControls();
    return;
  }

  const ratio = nextScale / state.scalePxPerMeter;
  state.scalePxPerMeter = nextScale;

  const transformPt = (pt) => {
    if (!pt) return;
    if (!anchorPt) {
      pt.x *= ratio;
      pt.y *= ratio;
      return;
    }
    pt.x = anchorPt.x + (pt.x - anchorPt.x) * ratio;
    pt.y = anchorPt.y + (pt.y - anchorPt.y) * ratio;
  };

  if (state.panOffset) {
    transformPt(state.panOffset);
  }

  for (const room of state.rooms) {
    for (const pt of room.points) {
      transformPt(pt);
    }
  }

  for (const pt of state.customPoints) {
    transformPt(pt);
  }

  transformPt(state.customCurrent);
  transformPt(state.rectStart);
  transformPt(state.rectCurrent);
  transformPt(state.selectionBoxStart);
  transformPt(state.selectionBoxCurrent);
  transformPt(state.dragOffset);
  transformPt(state.rotatePivot);

  syncScaleControls();
  refreshUi();
  render(canvas, ctx, state);
}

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
    onDeleteSelectedGroup: () => deleteSelectedGroup(),
    onRotateSelection: (angleRad) => rotateSelectionByAngle(angleRad),
    onRoomAreaChange: (room, areaVal) => setRoomAreaMeters(room, areaVal)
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
  state.panningCanvas = false;
  state.rotatingRooms = false;
  state.rotatePivot = null;
  state.rotateAngleDeg = 0;
  state.rotateInitialPoints = null;
  state.selectionBoxStart = null;
  state.selectionBoxCurrent = null;
  state.snapGuides = [];

  dom.btnSelect.classList.toggle("active", newMode === "select");
  dom.btnRect.classList.toggle("active", newMode === "rect");
  dom.btnTriangle.classList.toggle("active", newMode === "triangle");
  dom.btnCustom.classList.toggle("active", newMode === "custom");

  render(canvas, ctx, state);
}

function getMousePos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: evt.clientX - rect.left,
    y: evt.clientY - rect.top
  };
}

function getSelectedRoomsMovable() {
  const ids = new Set(state.selectedRoomIds || []);
  if (state.selectedRoomId) ids.add(state.selectedRoomId);
  return state.rooms.filter((r) => ids.has(r.id) && !r.locked);
}

function rotatePointAround(pt, pivot, angleRad) {
  const dx = pt.x - pivot.x;
  const dy = pt.y - pivot.y;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return {
    x: pivot.x + dx * cos - dy * sin,
    y: pivot.y + dx * sin + dy * cos
  };
}

function snapRotationAngleDeg(rawDeg) {
  let norm = ((rawDeg + 180) % 360 + 360) % 360 - 180;
  const keyAngles = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
  for (const ka of keyAngles) {
    if (Math.abs(norm - ka) <= 5) {
      return ka;
    }
  }
  return Math.round(norm / 15) * 15;
}

function rotateSelectionByAngle(angleRad) {
  const movable = getSelectedRoomsMovable();
  if (movable.length === 0) return;

  const allPts = movable.flatMap((r) => r.points);
  const b = getRectBounds(allPts);
  const pivot = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };

  for (const r of movable) {
    r.points = r.points.map((pt) => rotatePointAround(pt, pivot, angleRad));
  }

  refreshUi();
  render(canvas, ctx, state);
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

function setRoomAreaMeters(room, targetAreaMeters) {
  const currentArea = polygonAreaMeters(room.points, state.scalePxPerMeter);
  if (currentArea <= 1e-6 || targetAreaMeters <= 0) return;

  const scaleFactor = Math.sqrt(targetAreaMeters / currentArea);
  const b = getRectBounds(room.points);
  const cx = (b.left + b.right) / 2;
  const cy = (b.top + b.bottom) / 2;

  for (const pt of room.points) {
    pt.x = cx + (pt.x - cx) * scaleFactor;
    pt.y = cy + (pt.y - cy) * scaleFactor;
  }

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
    const rotHandle = getSelectionRotateHandle(state);
    if (rotHandle) {
      const dHandle = Math.hypot(pos.x - rotHandle.handleX, pos.y - rotHandle.handleY);
      if (dHandle <= rotHandle.radius + 5) {
        const movable = getSelectedRoomsMovable();
        if (movable.length > 0) {
          state.rotatingRooms = true;
          state.rotatePivot = { x: rotHandle.cx, y: rotHandle.cy };
          state.rotateStartAngle = Math.atan2(pos.y - rotHandle.cy, pos.x - rotHandle.cx);
          state.rotateAngleDeg = 0;
          state.rotateInitialPoints = movable.map((r) => ({
            id: r.id,
            points: r.points.map((p) => ({ x: p.x, y: p.y }))
          }));
          render(canvas, ctx, state);
          return;
        }
      }
    }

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

      const movableSelected = getSelectedRoomsMovable();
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
    state.panningCanvas = true;
    state.dragOffset = { x: pos.x, y: pos.y };
    refreshUi();
    render(canvas, ctx, state);
  } else if (state.mode === "rect" || state.mode === "triangle") {
    state.rectStart = pos;
    state.rectCurrent = pos;
  }
});

canvas.addEventListener("mousemove", (evt) => {
  const pos = getMousePos(evt);

  if (state.mode === "select" && state.rotatingRooms && state.rotatePivot && state.rotateInitialPoints) {
    const currentAngle = Math.atan2(pos.y - state.rotatePivot.y, pos.x - state.rotatePivot.x);
    const rawDeg = ((currentAngle - state.rotateStartAngle) * 180) / Math.PI;
    const snappedDeg = snapRotationAngleDeg(rawDeg);
    const snappedRad = (snappedDeg * Math.PI) / 180;
    state.rotateAngleDeg = snappedDeg;

    for (const snapRoom of state.rotateInitialPoints) {
      const room = state.rooms.find((r) => r.id === snapRoom.id);
      if (room && !room.locked) {
        room.points = snapRoom.points.map((pt) =>
          rotatePointAround(pt, state.rotatePivot, snappedRad)
        );
      }
    }
    render(canvas, ctx, state);
    return;
  }

  if (state.mode === "select" && state.panningCanvas) {
    const dx = pos.x - state.dragOffset.x;
    const dy = pos.y - state.dragOffset.y;
    state.panOffset.x += dx;
    state.panOffset.y += dy;

    for (const room of state.rooms) {
      for (const pt of room.points) {
        pt.x += dx;
        pt.y += dy;
      }
    }

    for (const pt of state.customPoints) {
      pt.x += dx;
      pt.y += dy;
    }

    if (state.customCurrent) {
      state.customCurrent.x += dx;
      state.customCurrent.y += dy;
    }

    state.dragOffset = { x: pos.x, y: pos.y };
    render(canvas, ctx, state);
    return;
  }

  if (state.mode === "select" && state.draggingRoomId) {
    const movingRooms = getSelectedRoomsMovable();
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
  } else if ((state.mode === "rect" || state.mode === "triangle") && state.rectStart) {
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
    if (state.rotatingRooms) {
      state.rotatingRooms = false;
      state.rotatePivot = null;
      state.rotateAngleDeg = 0;
      state.rotateInitialPoints = null;
      refreshUi();
    }
    state.panningCanvas = false;
    state.draggingRoomId = null;
    state.snapGuides = [];
    render(canvas, ctx, state);
  } else if ((state.mode === "rect" || state.mode === "triangle") && state.rectStart) {
    const pos = getMousePos(evt);
    const x1 = Math.min(state.rectStart.x, pos.x);
    const y1 = Math.min(state.rectStart.y, pos.y);
    const x2 = Math.max(state.rectStart.x, pos.x);
    const y2 = Math.max(state.rectStart.y, pos.y);

    const drawnMode = state.mode;
    state.rectStart = null;
    state.rectCurrent = null;

    if (x2 - x1 > 15 && y2 - y1 > 15) {
      if (drawnMode === "rect") {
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
      } else {
        const side = Math.max(x2 - x1, y2 - y1);
        const height = (side * Math.sqrt(3)) / 2;
        const cx = (x1 + x2) / 2;
        const topY = y1;
        createRoom(
          [
            { x: cx, y: topY },
            { x: cx + side / 2, y: topY + height },
            { x: cx - side / 2, y: topY + height }
          ],
          `Комната ${state.rooms.length + 1}`,
          "living"
        );
      }
      setMode("select");
      return;
    }
    render(canvas, ctx, state);
  }
});

window.addEventListener(
  "wheel",
  (evt) => {
    if (!evt.ctrlKey && !evt.metaKey) return;
    evt.preventDefault();
    const pos = getMousePos(evt);
    const deltaPct = evt.deltaY < 0 ? 5 : -5;
    applyScalePercent(getPercent() + deltaPct, pos);
  },
  { passive: false }
);

let lastPinchDist = null;
canvas.addEventListener(
  "touchstart",
  (evt) => {
    if (evt.touches.length === 2) {
      const [t1, t2] = evt.touches;
      lastPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }
  },
  { passive: true }
);

canvas.addEventListener(
  "touchmove",
  (evt) => {
    if (evt.touches.length === 2 && lastPinchDist) {
      evt.preventDefault();
      const [t1, t2] = evt.touches;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const deltaPct = ((dist - lastPinchDist) / lastPinchDist) * getPercent();
      lastPinchDist = dist;

      const rect = canvas.getBoundingClientRect();
      const center = {
        x: (t1.clientX + t2.clientX) / 2 - rect.left,
        y: (t1.clientY + t2.clientY) / 2 - rect.top
      };
      applyScalePercent(getPercent() + deltaPct, center);
    }
  },
  { passive: false }
);

canvas.addEventListener("touchend", (evt) => {
  if (evt.touches.length < 2) {
    lastPinchDist = null;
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

  if (evt.key === "Escape") {
    if (state.mode !== "select") {
      evt.preventDefault();
      setMode("select");
      return;
    }
  }

  if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === "z" && state.mode === "custom") {
    if (state.customPoints.length > 0) {
      evt.preventDefault();
      state.customPoints.pop();
      state.customCurrent =
        state.customPoints.length > 0
          ? { ...state.customPoints[state.customPoints.length - 1] }
          : null;
      state.angleGuide = null;
      state.customGuides = [];
      render(canvas, ctx, state);
      return;
    }
  }

  if ((evt.key === "Delete" || evt.key === "Backspace") && (state.selectedRoomIds?.length > 0 || state.selectedRoomId)) {
    evt.preventDefault();
    deleteSelectedGroup();
  }
});

scaleSlider?.addEventListener("input", (e) => {
  const val = parseFloat(e.target.value);
  if (Number.isFinite(val)) {
    applyScalePercent(val);
  }
});

btnZoomIn?.addEventListener("click", () => {
  applyScalePercent(getPercent() + 10);
});

btnZoomOut?.addEventListener("click", () => {
  applyScalePercent(getPercent() - 10);
});

btnZoomReset?.addEventListener("click", () => {
  applyScalePercent(100);
});

dom.btnSelect.addEventListener("click", () => setMode("select"));
dom.btnRect.addEventListener("click", () => setMode("rect"));
dom.btnTriangle.addEventListener("click", () => setMode("triangle"));
dom.btnCustom.addEventListener("click", () => setMode("custom"));

dom.btnToggleLeft.addEventListener("click", () => setLeftPanelVisible(true));
dom.btnHideLeft.addEventListener("click", () => setLeftPanelVisible(false));
dom.btnHideRight.addEventListener("click", () => setRightPanelVisible(false));

dom.btnClear.addEventListener("click", () => {
  state.rooms = [];
  state.customPoints = [];
  state.panOffset = { x: 0, y: 0 };
  setSelection([]);
  refreshUi();
  render(canvas, ctx, state);
});

window.addEventListener("resize", syncCanvasSize);
syncScaleControls();
syncCanvasSize();
refreshUi();