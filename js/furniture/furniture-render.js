export function drawFurnitureItem(ctx, item, scalePxPerMeter, isSelected = false, isGhost = false) {
    const w = Math.max(12, item.widthM * scalePxPerMeter);
    const d = Math.max(12, item.depthM * scalePxPerMeter);

    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angleRad || 0);
    if (isGhost) ctx.globalAlpha = 0.65;

    const strokeMain = isSelected ? "#1b7a75" : "#1e293b";
    const fillBase = "#e2e8f0";
    const fillAccent = "#cbd5e1";

    ctx.lineWidth = isSelected ? 2.4 : 1.6;
    ctx.strokeStyle = strokeMain;
    ctx.fillStyle = fillBase;

    if (item.shape === "round_table") {
        const r = Math.min(w, d) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(30, 41, 59, 0.28)";
        ctx.lineWidth = 1;
        ctx.stroke();
    } else if (item.shape === "bed") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 4);
        ctx.fill();
        ctx.stroke();

        // Изголовье
        const headH = Math.min(10, d * 0.14);
        ctx.fillStyle = fillAccent;
        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, w - 4, headH);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, headH);

        // Подушки
        const pillowH = Math.min(15, d * 0.19);
        const pillowY = -d / 2 + headH + 4;
        ctx.fillStyle = "#f8fafc";
        if (w >= 46) {
            const pillowW = (w - 14) / 2;
            ctx.fillRect(-w / 2 + 5, pillowY, pillowW, pillowH);
            ctx.strokeRect(-w / 2 + 5, pillowY, pillowW, pillowH);
            ctx.fillRect(2, pillowY, pillowW, pillowH);
            ctx.strokeRect(2, pillowY, pillowW, pillowH);
        } else {
            ctx.fillRect(-w / 2 + 5, pillowY, w - 10, pillowH);
            ctx.strokeRect(-w / 2 + 5, pillowY, w - 10, pillowH);
        }

        // Одеяло (отворот)
        const blanketY = pillowY + pillowH + 4;
        if (blanketY < d / 2 - 4) {
            ctx.beginPath();
            ctx.moveTo(-w / 2 + 2, blanketY);
            ctx.lineTo(w / 2 - 2, blanketY);
            ctx.strokeStyle = "rgba(30, 41, 59, 0.35)";
            ctx.setLineDash([4, 3]);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    } else if (item.shape === "sofa") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 4);
        ctx.fill();
        ctx.stroke();

        const backH = Math.min(11, d * 0.25);
        const armW = Math.min(10, w * 0.11);

        ctx.fillStyle = fillAccent;
        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, w - 4, backH);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, backH);

        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, armW, d - 4);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, armW, d - 4);
        ctx.fillRect(w / 2 - armW - 2, -d / 2 + 2, armW, d - 4);
        ctx.strokeRect(w / 2 - armW - 2, -d / 2 + 2, armW, d - 4);

        // Секции подушек
        ctx.beginPath();
        ctx.moveTo(0, -d / 2 + backH + 2);
        ctx.lineTo(0, d / 2 - 2);
        ctx.strokeStyle = "rgba(30, 41, 59, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
    } else if (item.shape === "l_sofa") {
        const chaiseW = w * 0.35;
        const seatH = d * 0.44;
        ctx.beginPath();
        ctx.moveTo(-w / 2, -d / 2);
        ctx.lineTo(w / 2, -d / 2);
        ctx.lineTo(w / 2, d / 2);
        ctx.lineTo(w / 2 - chaiseW, d / 2);
        ctx.lineTo(w / 2 - chaiseW, -d / 2 + seatH);
        ctx.lineTo(-w / 2, -d / 2 + seatH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Линия спинки сверху
        const backH = Math.min(10, seatH * 0.28);
        ctx.fillStyle = fillAccent;
        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, w - 4, backH);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, backH);
    } else if (item.shape === "armchair") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 6);
        ctx.fill();
        ctx.stroke();

        const backH = d * 0.24;
        const armW = w * 0.16;
        ctx.fillStyle = fillAccent;
        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, w - 4, backH);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, backH);
        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, armW, d - 4);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, armW, d - 4);
        ctx.fillRect(w / 2 - armW - 2, -d / 2 + 2, armW, d - 4);
        ctx.strokeRect(w / 2 - armW - 2, -d / 2 + 2, armW, d - 4);
    } else if (item.shape === "wardrobe") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 2);
        ctx.fill();
        ctx.stroke();

        // Направляющая раздвижных дверей (перед)
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 2, d / 2 - 5);
        ctx.lineTo(w / 2 - 2, d / 2 - 5);
        ctx.strokeStyle = strokeMain;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Разделение секций
        ctx.beginPath();
        ctx.moveTo(0, -d / 2 + 2);
        ctx.lineTo(0, d / 2 - 5);
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
    } else if (item.shape === "stove") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 3);
        ctx.fill();
        ctx.stroke();

        const ox = w * 0.22;
        const oy = d * 0.22;
        const r = Math.max(3, Math.min(w, d) * 0.12);
        for (const [bx, by] of [[-ox, -oy], [ox, -oy], [-ox, oy], [ox, oy]]) {
            ctx.beginPath();
            ctx.arc(bx, by, r, 0, Math.PI * 2);
            ctx.stroke();
        }
    } else if (item.shape === "sink") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 4);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(-w * 0.3, -d * 0.22, w * 0.6, d * 0.52, 4);
        ctx.fillStyle = fillAccent;
        ctx.fill();
        ctx.stroke();

        // Слив и смеситель
        ctx.beginPath();
        ctx.arc(0, d * 0.04, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = strokeMain;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -d / 2 + 2);
        ctx.lineTo(0, -d * 0.22);
        ctx.lineWidth = 2;
        ctx.stroke();
    } else if (item.shape === "washer") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 3);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, d * 0.06, Math.min(w, d) * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-w * 0.32, -d * 0.28);
        ctx.lineTo(w * 0.32, -d * 0.28);
        ctx.setLineDash([3, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
    } else if (item.shape === "shower") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 3);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-w / 2 + 3, -d / 2 + 3);
        ctx.lineTo(w / 2 - 3, d / 2 - 3);
        ctx.moveTo(w / 2 - 3, -d / 2 + 3);
        ctx.lineTo(-w / 2 + 3, d / 2 - 3);
        ctx.strokeStyle = "rgba(30, 41, 59, 0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fillStyle = strokeMain;
        ctx.fill();
    } else if (item.shape === "toilet") {
        const tankH = d * 0.28;
        ctx.fillStyle = fillAccent;
        ctx.fillRect(-w / 2 + 2, -d / 2 + 2, w - 4, tankH);
        ctx.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, tankH);

        ctx.beginPath();
        ctx.ellipse(0, d * 0.14, w * 0.44, d * 0.34, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.stroke();
    } else if (item.shape === "bath") {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 8);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(-w / 2 + 6, -d / 2 + 6, w - 12, d - 12, 6);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(w * 0.28, 0, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = strokeMain;
        ctx.fill();
    } else {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -d / 2, w, d, 3);
        ctx.fill();
        ctx.stroke();

        // Тонкая полоса фасада спереди
        ctx.beginPath();
        ctx.moveTo(-w * 0.28, d / 2 - 3);
        ctx.lineTo(w * 0.28, d / 2 - 3);
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    if (isSelected) {
        ctx.strokeStyle = "#2da69f";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(-w / 2 - 3, -d / 2 - 3, w + 6, d + 6);
        ctx.setLineDash([]);
    }

    ctx.restore();
}