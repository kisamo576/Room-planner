export function drawDoorOrWindow(ctx, item, scalePxPerMeter, isSelected = false, isGhost = false) {
    const len = Math.max(18, (item.widthM || 0.9) * scalePxPerMeter);
    const thick = Math.max(6, (item.depthM || 0.16) * scalePxPerMeter);

    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angleRad || 0);
    if (isGhost) ctx.globalAlpha = 0.6;

    const stroke = isSelected ? "#0e8a93" : "#1d2c2a";
    ctx.strokeStyle = stroke;
    ctx.lineWidth = isSelected ? 2.4 : 1.8;

    if (item.kind === "window") {
        ctx.fillStyle = "#e6f4f7";
        ctx.fillRect(-len / 2, -thick / 2, len, thick);
        ctx.strokeRect(-len / 2, -thick / 2, len, thick);
        ctx.beginPath();
        ctx.moveTo(-len / 2, 0);
        ctx.lineTo(len / 2, 0);
        ctx.stroke();
    } else if (item.kind === "door_sliding") {
        ctx.fillStyle = "#fbf9f4";
        ctx.fillRect(-len / 2, -thick / 2, len, thick);
        ctx.strokeRect(-len / 2, -thick / 2, len, thick);
        ctx.beginPath();
        ctx.moveTo(-len * 0.35, 0);
        ctx.lineTo(len * 0.35, 0);
        ctx.stroke();
    } else if (item.kind === "door_double") {
        const half = len / 2;
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.lineTo(-half, -half);
        ctx.moveTo(half, 0);
        ctx.lineTo(half, -half);
        ctx.stroke();

        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(-half, 0, half, -Math.PI / 2, 0);
        ctx.arc(half, 0, half, Math.PI, Math.PI * 1.5);
        ctx.stroke();
        ctx.setLineDash([]);
    } else {
        // Распашная дверь
        ctx.beginPath();
        ctx.moveTo(-len / 2, 0);
        ctx.lineTo(-len / 2, -len);
        ctx.stroke();

        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(-len / 2, 0, len, -Math.PI / 2, 0);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    if (isSelected) {
        ctx.strokeStyle = "#2da69f";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(-len / 2 - 4, -thick / 2 - 4, len + 8, thick + 8);
        ctx.setLineDash([]);
    }

    ctx.restore();
}

export function drawDoors(ctx, doors, scalePxPerMeter, selectedDoorId = null) {
    for (const item of doors || []) {
        drawDoorOrWindow(ctx, item, scalePxPerMeter, item.id === selectedDoorId, false);
    }
}