import { buildRoomShapePoints, getRectBounds, polygonAreaMeters } from "./geometry.js";
import { drawFurnitureItem } from "../furniture/furniture-render.js";
import { findFurnitureTemplate } from "../furniture/catalog.js";
import { drawDoors, drawDoorOrWindow } from "../doors/door-render.js";

function drawCleanGrid(ctx, width, height, scalePxPerMeter, panOffset) {
  const step = Math.max(18, scalePxPerMeter);

  ctx.save();
  ctx.strokeStyle = "rgba(45, 75, 92, 0.22)";
  ctx.lineWidth = 1;

  const startX = ((panOffset.x % step) + step) % step;
  for (let x = startX; x <= width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
    ctx.stroke();
  }

  const startY = ((panOffset.y % step) + step) % step;
  for (let y = startY; y <= height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
    ctx.stroke();
  }

  ctx.restore();
}

export function getWallHandlesForRoom(room) {
  if (!room || !room.points || room.points.length < 3 || room.locked) return [];
  const handles = [];
  for (let i = 0; i < room.points.length; i++) {
    const a = room.points[i];
    const b = room.points[(i + 1) % room.points.length];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    handles.push({
      roomId: room.id,
      edgeIndex: i,
      x: mx,
      y: my,
      angle,
      radius: 7
    });
  }
  return handles;
}

export function getSelectionRotateHandle(state) {
  const ids = new Set(state.selectedRoomIds || []);
  if (state.selectedRoomId) ids.add(state.selectedRoomId);
  const selectedRooms = state.rooms.filter((r) => ids.has(r.id));
  if (selectedRooms.length === 0) return null;

  const pts = selectedRooms.flatMap((r) => r.points);
  if (pts.length < 3) return null;

  const bounds = getRectBounds(pts);
  const cx = (bounds.left + bounds.right) / 2;
  const cy = (bounds.top + bounds.bottom) / 2;
  const handleX = cx;
  const handleY = bounds.top - 28;

  return { cx, cy, handleX, handleY, radius: 9, bounds };
}

export function render(canvas, ctx, state) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCleanGrid(
    ctx,
    canvas.width,
    canvas.height,
    state.scalePxPerMeter,
    state.panOffset || { x: 0, y: 0 }
  );

  const selectedSet = new Set(state.selectedRoomIds || []);
  if (state.selectedRoomId) selectedSet.add(state.selectedRoomId);

  for (const room of state.rooms) {
    if (!room.points || room.points.length < 3) continue;

    const isSelected = selectedSet.has(room.id);

    ctx.beginPath();
    ctx.moveTo(room.points[0].x, room.points[0].y);
    for (let i = 1; i < room.points.length; i++) {
      ctx.lineTo(room.points[i].x, room.points[i].y);
    }
    ctx.closePath();

    ctx.fillStyle =
      room.kind === "living"
        ? "rgba(27, 122, 117, 0.18)"
        : "rgba(37, 99, 235, 0.15)";
    ctx.fill();

    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeStyle = isSelected ? "#1b7a75" : "#1e293b";
    ctx.stroke();

    const minX = Math.min(...room.points.map((p) => p.x));
    const maxX = Math.max(...room.points.map((p) => p.x));
    const minY = Math.min(...room.points.map((p) => p.y));
    const maxY = Math.max(...room.points.map((p) => p.y));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const areaText = `${polygonAreaMeters(room.points, state.scalePxPerMeter).toFixed(1)} м²`;
    const titleText = room.locked ? `🔒 ${room.name}` : room.name;
    ctx.fillStyle = "#182026";
    ctx.font = "bold 13px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(titleText, cx, cy - 4);
    ctx.font = "12px Segoe UI, Arial, sans-serif";
    ctx.fillStyle = "#475569";
    ctx.fillText(areaText, cx, cy + 13);
  }

  // Ручки перетаскивания стен для одиночной выбранной комнаты
  if (state.mode === "select" && selectedSet.size === 1) {
    const singleId = [...selectedSet][0];
    const singleRoom = state.rooms.find((r) => r.id === singleId);
    const wallHandles = getWallHandlesForRoom(singleRoom);

    for (const h of wallHandles) {
      const isActiveWall =
        state.draggingWall &&
        state.draggingWall.roomId === h.roomId &&
        state.draggingWall.edgeIndex === h.edgeIndex;

      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.fillStyle = isActiveWall ? "#2da69f" : "#182026";
      ctx.strokeStyle = "#2da69f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-10, -4.5, 20, 9, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  const rotHandle = getSelectionRotateHandle(state);
  if (rotHandle && state.mode === "select") {
    ctx.save();
    ctx.strokeStyle = "#1b7a75";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(
      rotHandle.bounds.left - 4,
      rotHandle.bounds.top - 4,
      rotHandle.bounds.right - rotHandle.bounds.left + 8,
      rotHandle.bounds.bottom - rotHandle.bounds.top + 8
    );
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(rotHandle.cx, rotHandle.bounds.top - 4);
    ctx.lineTo(rotHandle.handleX, rotHandle.handleY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rotHandle.handleX, rotHandle.handleY, rotHandle.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#182026";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#2da69f";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rotHandle.handleX, rotHandle.handleY, 4.5, -Math.PI * 0.8, Math.PI * 0.65);
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 1.7;
    ctx.stroke();

    if (state.rotatingRooms) {
      const degLabel = `${Math.round(state.rotateAngleDeg || 0)}°`;
      ctx.font = "bold 12px Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const tw = ctx.measureText(degLabel).width + 12;
      const bx = rotHandle.handleX;
      const by = rotHandle.handleY - 22;
      ctx.fillStyle = "#182026";
      ctx.fillRect(bx - tw / 2, by - 10, tw, 20);
      ctx.strokeStyle = "#2da69f";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - tw / 2, by - 10, tw, 20);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(degLabel, bx, by);
    }

    ctx.restore();
  }

  const shapeModes = ["rect", "triangle", "l_shape", "u_shape", "trapezoid", "corridor"];
  if (shapeModes.includes(state.mode) && state.rectStart && state.rectCurrent) {
    const x1 = Math.min(state.rectStart.x, state.rectCurrent.x);
    const y1 = Math.min(state.rectStart.y, state.rectCurrent.y);
    const x2 = Math.max(state.rectStart.x, state.rectCurrent.x);
    const y2 = Math.max(state.rectStart.y, state.rectCurrent.y);
    const pts = buildRoomShapePoints(state.mode, x1, y1, x2, y2);

    ctx.save();
    ctx.strokeStyle = "#1b7a75";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  if (state.mode === "custom" && state.customPoints.length > 0) {
    ctx.beginPath();
    ctx.moveTo(state.customPoints[0].x, state.customPoints[0].y);
    for (let i = 1; i < state.customPoints.length; i++) {
      ctx.lineTo(state.customPoints[i].x, state.customPoints[i].y);
    }
    ctx.strokeStyle = "#1b7a75";
    ctx.lineWidth = 2;
    ctx.stroke();

    if (state.customCurrent) {
      const lastPt = state.customPoints[state.customPoints.length - 1];
      ctx.save();
      ctx.strokeStyle = "#1b7a75";
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(lastPt.x, lastPt.y);
      ctx.lineTo(state.customCurrent.x, state.customCurrent.y);
      ctx.stroke();
      ctx.restore();

      const lenPx = Math.hypot(
        state.customCurrent.x - lastPt.x,
        state.customCurrent.y - lastPt.y
      );
      const lenMeters = (lenPx / state.scalePxPerMeter).toFixed(2);
      const mx = (lastPt.x + state.customCurrent.x) / 2;
      const my = (lastPt.y + state.customCurrent.y) / 2;

      ctx.save();
      ctx.font = "bold 12px Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = `${lenMeters} м`;
      const padX = 6;
      const textW = ctx.measureText(label).width;
      ctx.fillStyle = "#182026";
      ctx.fillRect(mx - textW / 2 - padX, my - 18, textW + padX * 2, 18);
      ctx.strokeStyle = "#2da69f";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - textW / 2 - padX, my - 18, textW + padX * 2, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, mx, my - 9);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(state.customCurrent.x, state.customCurrent.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#1b7a75";
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < state.customPoints.length; i++) {
      const pt = state.customPoints[i];
      const isFirst = i === 0;
      const canClose = isFirst && state.customPoints.length >= 3;

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, canClose ? 7 : 4, 0, Math.PI * 2);
      ctx.fillStyle = canClose ? "#2563eb" : "#1b7a75";
      ctx.fill();

      if (canClose) {
        ctx.save();
        ctx.strokeStyle = "#2563eb";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  if (state.mode === "custom" && state.angleGuide) {
    ctx.save();
    ctx.strokeStyle = "#1b7a75";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    if (state.angleGuide.type === "v") {
      ctx.moveTo(state.angleGuide.pos, 0);
      ctx.lineTo(state.angleGuide.pos, canvas.height);
    } else {
      ctx.moveTo(0, state.angleGuide.pos);
      ctx.lineTo(canvas.width, state.angleGuide.pos);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (state.snapGuides && state.snapGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = "#2da69f";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    for (const g of state.snapGuides) {
      ctx.beginPath();
      if (g.type === "v") {
        ctx.moveTo(g.pos, 0);
        ctx.lineTo(g.pos, canvas.height);
      } else {
        ctx.moveTo(0, g.pos);
        ctx.lineTo(canvas.width, g.pos);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  if (state.mode === "custom" && state.customGuides && state.customGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const g of state.customGuides) {
      ctx.beginPath();
      if (g.type === "v") {
        ctx.moveTo(g.pos, 0);
        ctx.lineTo(g.pos, canvas.height);
      } else {
        ctx.moveTo(0, g.pos);
        ctx.lineTo(canvas.width, g.pos);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const item of state.furniture || []) {
    drawFurnitureItem(
      ctx,
      item,
      state.scalePxPerMeter,
      item.id === state.selectedFurnitureId,
      false
    );
  }

  if (state.mode === "furniture_place" && state.placementFurnitureType && state._furnitureGhostPos) {
    const tpl = findFurnitureTemplate(state.placementFurnitureType);
    if (tpl) {
      drawFurnitureItem(
        ctx,
        {
          ...tpl,
          x: state._furnitureGhostPos.x,
          y: state._furnitureGhostPos.y,
          angleRad: 0
        },
        state.scalePxPerMeter,
        false,
        true
      );
    }
  }

  drawDoors(ctx, state.doors || [], state.scalePxPerMeter, state.selectedDoorId);

  if (state.mode === "door_place" && state._doorGhostPos) {
    const kind = state.placementDoorKind || "door_single";
    drawDoorOrWindow(
      ctx,
      {
        kind,
        widthM: kind === "window" ? 1.4 : kind === "door_double" ? 1.4 : 0.9,
        depthM: kind === "window" ? 0.2 : 0.16,
        x: state._doorGhostPos.x,
        y: state._doorGhostPos.y,
        angleRad: 0
      },
      state.scalePxPerMeter,
      false,
      true
    );
  }
}