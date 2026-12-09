import { polygonAreaMeters } from "./geometry.js";

function drawGrid(canvas, ctx) {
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

export function render(canvas, ctx, state) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid(canvas, ctx);

  if (state.snapGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = "#f59e0b";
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