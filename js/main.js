import { state } from "./state.js";
import { getRectBounds } from "./rooms/geometry.js";
import { render } from "./rooms/render.js";
import { Room } from "./rooms/room.js";
import { RoomTools } from "./rooms/room-tools.js";
import { SelectTool } from "./rooms/select-tool.js";
import { Viewport } from "./viewport.js";
import {
  dom,
  renderFurniturePicker,
  renderInspector,
  setRightPanelVisible,
  setShapesPopoverVisible,
  updateStats
} from "./ui.js";
import { alignWallsTogether, findBestWallPair, hasLinkBetweenRooms, removeLinksForRooms } from "./rooms/wall-links.js";
import { FURNITURE_CATEGORIES } from "./furniture/catalog.js";
import { FurnitureTool } from "./furniture/furniture-tool.js";
import { buildPresetData, exportPlanJson, parseImportedPlan } from "./presets.js";
import { exportPlanToPng } from "./export-png.js";

const canvas = document.getElementById("planCanvas");
const ctx = canvas.getContext("2d");
const redraw = () => render(canvas, ctx, state);

const viewport = new Viewport(state, {
  onUpdate: () => {
    refreshUi();
    redraw();
  }
});

let shapesOpen = false;

function closeShapesPopover() {
  shapesOpen = false;
  setShapesPopoverVisible(false);
}

function setSelection(ids) {
  state.selectedRoomIds = [...ids];
  state.selectedRoomId = ids.length > 0 ? ids[ids.length - 1] : null;
  if (ids.length > 0) state.selectedFurnitureId = null;
  setRightPanelVisible(ids.length > 0 || Boolean(state.selectedFurnitureId));
}

function selectFurniture(furnId) {
  state.selectedFurnitureId = furnId;
  if (furnId) {
    state.selectedRoomIds = [];
    state.selectedRoomId = null;
  }
  setRightPanelVisible(Boolean(furnId) || (state.selectedRoomIds || []).length > 0);
}

function getSelectedRoomsMovable() {
  const ids = new Set(state.selectedRoomIds || []);
  if (state.selectedRoomId) ids.add(state.selectedRoomId);
  return state.rooms.filter((r) => ids.has(r.id) && !r.locked);
}

function rotateSelectionByAngle(angleRad) {
  const movable = getSelectedRoomsMovable();
  if (movable.length === 0) return;
  const b = getRectBounds(movable.flatMap((r) => r.points));
  const pivot = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
  movable.forEach((r) => r.rotateAround(pivot, angleRad));
  refreshUi();
  redraw();
}

function linkGroupRoomsWalls(selectedRooms) {
  if (!Array.isArray(selectedRooms) || selectedRooms.length < 2) return;

  const candidates = [];
  for (let i = 0; i < selectedRooms.length; i++) {
    for (let j = i + 1; j < selectedRooms.length; j++) {
      const roomA = selectedRooms[i];
      const roomB = selectedRooms[j];
      if (hasLinkBetweenRooms(state.wallLinks, roomA.id, roomB.id)) continue;
      const pair = findBestWallPair(roomA, roomB);
      if (pair) candidates.push({ roomA, roomB, pair });
    }
  }

  candidates.sort((a, b) => a.pair.dist - b.pair.dist);

  for (const { roomA, roomB, pair } of candidates) {
    alignWallsTogether(roomA, pair.edgeA, roomB, pair.edgeB, pair.horizontal);
    state.wallLinks.push({
      roomAId: roomA.id,
      edgeA: pair.edgeA,
      roomBId: roomB.id,
      edgeB: pair.edgeB,
      horizontal: pair.horizontal
    });
  }

  refreshUi();
  redraw();
}

function unlinkGroupRoomsWalls(selectedRooms) {
  if (!Array.isArray(selectedRooms) || selectedRooms.length < 2) return;
  const ids = new Set(selectedRooms.map((r) => r.id));
  state.wallLinks = (state.wallLinks || []).filter(
    (l) => !(ids.has(l.roomAId) && ids.has(l.roomBId))
  );
  refreshUi();
  redraw();
}

function deleteRoomById(roomId) {
  if (!roomId) return;
  state.rooms = state.rooms.filter((r) => r.id !== roomId);
  state.wallLinks = removeLinksForRooms(state.wallLinks, new Set([roomId]));
  setSelection((state.selectedRoomIds || []).filter((id) => id !== roomId));
  if (state.draggingRoomId === roomId) state.draggingRoomId = null;
  refreshUi();
  redraw();
}

function deleteSelectedGroup() {
  const ids = new Set(state.selectedRoomIds || []);
  if (ids.size === 0 && state.selectedRoomId) ids.add(state.selectedRoomId);
  if (ids.size === 0) return;
  state.rooms = state.rooms.filter((r) => !ids.has(r.id));
  state.wallLinks = removeLinksForRooms(state.wallLinks, ids);
  state.draggingRoomId = null;
  setSelection([]);
  refreshUi();
  redraw();
}

function deleteFurnitureById(furnId) {
  state.furniture = (state.furniture || []).filter((f) => f.id !== furnId);
  if (state.selectedFurnitureId === furnId) {
    state.selectedFurnitureId = null;
    setRightPanelVisible((state.selectedRoomIds || []).length > 0);
  }
  refreshUi();
  redraw();
}

function refreshFurniturePickerUi() {
  renderFurniturePicker(state, FURNITURE_CATEGORIES, {
    onClosePicker: () => {
      state.furnitureMenuOpen = false;
      state.placementFurnitureType = null;
      state._furnitureGhostPos = null;
      if (state.mode === "furniture_place") setMode("select");
      dom.btnFurniture?.classList.remove("active");
      refreshFurniturePickerUi();
    },
    onPickTemplate: (templateId) => {
      state.placementFurnitureType = templateId;
      setMode("furniture_place");
      refreshFurniturePickerUi();
    }
  });
}

function refreshUi() {
  updateStats(state);
  refreshFurniturePickerUi();
  renderInspector(state, {
    onRedraw: redraw,
    onStatsOrLayoutChange: () => {
      updateStats(state);
      redraw();
    },
    onWallLengthChange: (room, idx, val) => {
      room.setWallLengthMeters(idx, val, state.scalePxPerMeter);
      refreshUi();
      redraw();
    },
    onDeleteRoom: deleteRoomById,
    onDeleteSelectedGroup: deleteSelectedGroup,
    onRotateSelection: rotateSelectionByAngle,
    onRoomAreaChange: (room, areaVal) => {
      room.setAreaMeters(areaVal, state.scalePxPerMeter);
      refreshUi();
      redraw();
    },
    onLinkGroupWalls: linkGroupRoomsWalls,
    onUnlinkGroupWalls: unlinkGroupRoomsWalls,
    onToggleLockGroup: (roomsList, lockState) => {
      roomsList.forEach((r) => {
        r.locked = lockState;
      });
      refreshUi();
      redraw();
    },
    onRotateFurniture: (item, deltaRad) => {
      item.rotateBy(deltaRad);
      redraw();
    },
    onDeleteFurniture: deleteFurnitureById
  });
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
  state.draggingWall = null;
  state.panningCanvas = false;
  state.rotatingRooms = false;
  state.rotatePivot = null;
  state.rotateAngleDeg = 0;
  state.rotateInitialPoints = null;
  state.snapGuides = [];
  if (newMode !== "furniture_place") {
    state._furnitureGhostPos = null;
  }

  const shapeModes = ["rect", "l_shape", "u_shape", "trapezoid", "corridor", "triangle", "custom"];
  dom.btnRoomMenu?.classList.toggle("active", shapeModes.includes(newMode));
  dom.btnRect?.classList.toggle("active", newMode === "rect");
  dom.btnLShape?.classList.toggle("active", newMode === "l_shape");
  dom.btnUShape?.classList.toggle("active", newMode === "u_shape");
  dom.btnTrapezoid?.classList.toggle("active", newMode === "trapezoid");
  dom.btnCorridor?.classList.toggle("active", newMode === "corridor");
  dom.btnTriangle?.classList.toggle("active", newMode === "triangle");
  dom.btnCustom?.classList.toggle("active", newMode === "custom");

  dom.btnSelect?.classList.toggle("active", newMode === "select");
  dom.btnFurniture?.classList.toggle("active", newMode === "furniture_place" || state.furnitureMenuOpen);
  redraw();
}

function getMousePos(evt) {
  const rect = canvas.getBoundingClientRect();
  return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
}

function snapPointToExistingRooms(pt, excludeRoomId = null, threshold = 10) {
  let x = pt.x;
  let y = pt.y;
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  const guides = [];

  for (const r of state.rooms) {
    if (r.id === excludeRoomId) continue;
    for (const p of r.points) {
      const dx = Math.abs(p.x - pt.x);
      if (dx <= threshold && dx < bestDx) { bestDx = dx; x = p.x; }
      const dy = Math.abs(p.y - pt.y);
      if (dy <= threshold && dy < bestDy) { bestDy = dy; y = p.y; }
    }
  }

  if (bestDx <= threshold) guides.push({ type: "v", pos: x });
  if (bestDy <= threshold) guides.push({ type: "h", pos: y });
  return { point: { x, y }, guides };
}

const roomTools = new RoomTools(state, {
  snapToRooms: (pt) => snapPointToExistingRooms(pt),
  onCreateRoom: (points, name, kind, shapeType) => {
    const room = new Room({ points, name, kind, shapeType });
    state.rooms.push(room);
    setSelection([room.id]);
    refreshUi();
    redraw();
  },
  onRedraw: redraw,
  onExitToSelect: () => setMode("select")
});

const furnitureTool = new FurnitureTool(state, {
  onSelectFurniture: selectFurniture,
  onRefreshUi: refreshUi,
  onRedraw: redraw,
  onPlaced: () => {
    state.placementFurnitureType = null;
    state._furnitureGhostPos = null;
    setMode("select");
  }
});

const selectTool = new SelectTool(state, {
  snapToRooms: snapPointToExistingRooms,
  getMovableRooms: getSelectedRoomsMovable,
  setSelection,
  bringToFront: (roomId) => {
    const idx = state.rooms.findIndex((r) => r.id === roomId);
    if (idx !== -1 && idx !== state.rooms.length - 1) {
      const [room] = state.rooms.splice(idx, 1);
      state.rooms.push(room);
    }
  },
  refreshUi,
  redraw
});

canvas.addEventListener("mousedown", (evt) => {
  closeShapesPopover();
  const pos = getMousePos(evt);
  if (furnitureTool.onMouseDown(pos)) return;
  if (!roomTools.onMouseDown(pos)) selectTool.onMouseDown(pos, evt);
});

canvas.addEventListener("mousemove", (evt) => {
  const pos = getMousePos(evt);
  if (state.mode === "furniture_place" && state.placementFurnitureType) {
    state._furnitureGhostPos = pos;
  }
  if (furnitureTool.onMouseMove(pos)) return;
  if (!roomTools.onMouseMove(pos)) selectTool.onMouseMove(pos);
});

canvas.addEventListener("mouseup", (evt) => {
  if (furnitureTool.onMouseUp()) return;
  if (!roomTools.onMouseUp(getMousePos(evt))) selectTool.onMouseUp();
});

canvas.addEventListener("click", (evt) => roomTools.onClick(getMousePos(evt)));
canvas.addEventListener("dblclick", (evt) => {
  if (state.mode === "custom") evt.preventDefault();
});

window.addEventListener("wheel", (evt) => {
  if (!evt.ctrlKey && !evt.metaKey) return;
  evt.preventDefault();
  viewport.applyPercent(viewport.getPercent() + (evt.deltaY < 0 ? 5 : -5), getMousePos(evt));
}, { passive: false });

let lastPinchDist = null;
canvas.addEventListener("touchstart", (evt) => {
  if (evt.touches.length === 2) {
    const [t1, t2] = evt.touches;
    lastPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }
}, { passive: true });

canvas.addEventListener("touchmove", (evt) => {
  if (evt.touches.length === 2 && lastPinchDist) {
    evt.preventDefault();
    const [t1, t2] = evt.touches;
    const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    const deltaPct = ((dist - lastPinchDist) / lastPinchDist) * viewport.getPercent();
    lastPinchDist = dist;
    const rect = canvas.getBoundingClientRect();
    viewport.applyPercent(viewport.getPercent() + deltaPct, {
      x: (t1.clientX + t2.clientX) / 2 - rect.left,
      y: (t1.clientY + t2.clientY) / 2 - rect.top
    });
  }
}, { passive: false });

canvas.addEventListener("touchend", (evt) => {
  if (evt.touches.length < 2) lastPinchDist = null;
});

document.addEventListener("keydown", (evt) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
  if (evt.key === "Escape") {
    if (shapesOpen) {
      closeShapesPopover();
      return;
    }
    if (state.mode !== "select" || state.furnitureMenuOpen) {
      evt.preventDefault();
      state.furnitureMenuOpen = false;
      state.placementFurnitureType = null;
      setMode("select");
      refreshUi();
      return;
    }
  }
  if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === "z" && roomTools.undoLastCustomPoint()) {
    evt.preventDefault();
    return;
  }
  if ((evt.key === "Delete" || evt.key === "Backspace") && state.selectedFurnitureId) {
    evt.preventDefault();
    deleteFurnitureById(state.selectedFurnitureId);
    return;
  }
  if ((evt.key === "Delete" || evt.key === "Backspace") && (state.selectedRoomIds?.length > 0 || state.selectedRoomId)) {
    evt.preventDefault();
    deleteSelectedGroup();
  }
});

dom.btnSelect?.addEventListener("click", () => {
  closeShapesPopover();
  setMode("select");
});

dom.btnRoomMenu?.addEventListener("click", (evt) => {
  evt.stopPropagation();
  shapesOpen = !shapesOpen;
  setShapesPopoverVisible(shapesOpen);
});

for (const [btn, mode] of [
  [dom.btnRect, "rect"],
  [dom.btnLShape, "l_shape"],
  [dom.btnUShape, "u_shape"],
  [dom.btnTrapezoid, "trapezoid"],
  [dom.btnCorridor, "corridor"],
  [dom.btnTriangle, "triangle"],
  [dom.btnCustom, "custom"]
]) {
  btn?.addEventListener("click", () => {
    closeShapesPopover();
    setMode(mode);
  });
}

dom.btnFurniture?.addEventListener("click", () => {
  closeShapesPopover();
  state.furnitureMenuOpen = !state.furnitureMenuOpen;
  dom.btnFurniture.classList.toggle("active", state.furnitureMenuOpen || state.mode === "furniture_place");
  refreshFurniturePickerUi();
});

dom.btnHideLeft?.addEventListener("click", () => {
  state.furnitureMenuOpen = false;
  state.placementFurnitureType = null;
  state._furnitureGhostPos = null;
  if (state.mode === "furniture_place") setMode("select");
  dom.btnFurniture?.classList.remove("active");
  refreshFurniturePickerUi();
});

dom.btnHideRight?.addEventListener("click", () => setRightPanelVisible(false));

dom.btnExportJson?.addEventListener("click", () => {
  const name = dom.projectNameInput?.value.trim() || "Флэт-проект";
  const blob = new Blob([exportPlanJson(name, state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

dom.btnExportPng?.addEventListener("click", () => {
  const name = dom.projectNameInput?.value.trim() || "flat-plan";
  exportPlanToPng(canvas, state, `${name}.png`);
});

dom.btnClear?.addEventListener("click", () => {
  state.rooms = [];
  state.wallLinks = [];
  state.furniture = [];
  state.selectedFurnitureId = null;
  state.customPoints = [];
  state.panOffset = { x: 0, y: 0 };
  setSelection([]);
  refreshUi();
  redraw();
});

window.addEventListener("resize", () => {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
  redraw();
});

viewport.syncControls();
canvas.width = canvas.clientWidth;
canvas.height = canvas.clientHeight;
closeShapesPopover();

function applyPlanJson(rawOrObj) {
  if (!rawOrObj) return;
  const raw = typeof rawOrObj === "string" ? rawOrObj : JSON.stringify(rawOrObj);
  const imported = parseImportedPlan(raw);
  state.rooms = imported.rooms;
  state.wallLinks = imported.wallLinks;
  state.furniture = imported.furniture;
  if (dom.projectNameInput && imported.projectName) {
    dom.projectNameInput.value = imported.projectName;
  }
  refreshUi();
  redraw();
}

window.__flatExportPlan = () => {
  const name = dom.projectNameInput?.value.trim() || "Флэт-проект";
  return JSON.parse(exportPlanJson(name, state));
};

window.__flatImportPlan = (rawOrObj) => {
  try {
    applyPlanJson(rawOrObj);
  } catch (_) { }
};

const params = new URLSearchParams(window.location.search);
if (params.get("import") === "session") {
  const raw = sessionStorage.getItem("flat_imported_plan");
  if (raw) {
    try { applyPlanJson(raw); } catch (_) { }
    sessionStorage.removeItem("flat_imported_plan");
  }
} else if (params.get("template")) {
  const preset = buildPresetData(params.get("template"), state.scalePxPerMeter);
  if (preset) {
    state.rooms = preset.rooms;
    state.furniture = preset.furniture;
    if (dom.projectNameInput) dom.projectNameInput.value = preset.projectName;
  }
}

refreshUi();
redraw();

if (window.__flatPendingPlan) {
  window.__flatImportPlan(window.__flatPendingPlan);
  window.__flatPendingPlan = null;
}