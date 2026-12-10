import { polygonAreaMeters } from "./geometry.js";

function drawGrid(ctx, width, height, step = 20) {
  ctx.save();
  ctx.strokeStyle = "#eef2f6";
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
    ctx.stroke();
  }

  ctx.restore();
}

export function render(canvas, ctx, state) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid(ctx, canvas.width, canvas.height, 20);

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

    const areaText = `${polygonAreaMeters(room.points, state.scalePxPerMeter).toFixed(1)} м²`;
    const titleText = room.locked ? `🔒 ${room.name}` : room.name;
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(titleText, cx, cy - 4);
    ctx.font = "12px Arial";
    ctx.fillStyle = "#475569";
    ctx.fillText(areaText, cx, cy + 13);
  }

  if (state.mode === "select" && state.selectionBoxStart && state.selectionBoxCurrent) {
    const x = Math.min(state.selectionBoxStart.x, state.selectionBoxCurrent.x);
    const y = Math.min(state.selectionBoxStart.y, state.selectionBoxCurrent.y);
    const w = Math.abs(state.selectionBoxCurrent.x - state.selectionBoxStart.x);
    const h = Math.abs(state.selectionBoxCurrent.y - state.selectionBoxStart.y);

    ctx.save();
    ctx.fillStyle = "rgba(37, 99, 235, 0.08)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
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

    if (state.customCurrent) {
      const lastPt = state.customPoints[state.customPoints.length - 1];
      ctx.save();
      ctx.strokeStyle = "#2563eb";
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
      ctx.font = "bold 12px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = `${lenMeters} м`;
      const padX = 6;
      const textW = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.fillRect(mx - textW / 2 - padX, my - 18, textW + padX * 2, 18);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - textW / 2 - padX, my - 18, textW + padX * 2, 18);
      ctx.fillStyle = "#0f172a";
      ctx.fillText(label, mx, my - 9);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(state.customCurrent.x, state.customCurrent.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#2563eb";
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < state.customPoints.length; i++) {
      const pt = state.customPoints[i];
      const isFirst = i === 0;
      const canClose = isFirst && state.customPoints.length >= 3;

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, canClose ? 7 : 4, 0, Math.PI * 2);
      ctx.fillStyle = canClose ? "#16a34a" : "#2563eb";
      ctx.fill();

      if (canClose) {
        ctx.save();
        ctx.strokeStyle = "#16a34a";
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
    ctx.strokeStyle = "#2563eb";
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
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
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
    ctx.strokeStyle = "#0ea5e9";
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
}