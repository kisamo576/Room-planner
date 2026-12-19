import { polygonAreaMeters } from "./rooms/geometry.js";

export function exportPlanToPng(sourceCanvas, state, filename = "plan.png") {
    if (!sourceCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) {
        return;
    }

    const out = document.createElement("canvas");
    out.width = sourceCanvas.width;
    out.height = sourceCanvas.height;
    const ctx = out.getContext("2d");

    // Гарантируем тёплый фон, чтобы PNG не был прозрачным/чёрным
    ctx.fillStyle = "#ece7de";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(sourceCanvas, 0, 0);

    const scale = state.scalePxPerMeter || 60;
    let livingArea = 0;
    let totalArea = 0;

    ctx.save();
    ctx.font = "700 12px Manrope, Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const room of state.rooms || []) {
        const pts = room.points || [];
        if (pts.length < 2) continue;

        const area = polygonAreaMeters(pts, scale);
        totalArea += area;
        if (room.kind === "living") livingArea += area;

        for (let i = 0; i < pts.length; i++) {
            const a = pts[i];
            const b = pts[(i + 1) % pts.length];
            const lenM = Math.hypot(b.x - a.x, b.y - a.y) / scale;
            if (lenM < 0.25) continue;

            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const label = `${lenM.toFixed(2)} м`;
            const w = ctx.measureText(label).width + 14;

            ctx.fillStyle = "rgba(251, 249, 244, 0.95)";
            ctx.fillRect(mx - w / 2, my - 10, w, 20);
            ctx.strokeStyle = "#1a3532";
            ctx.lineWidth = 1;
            ctx.strokeRect(mx - w / 2, my - 10, w, 20);

            ctx.fillStyle = "#142221";
            ctx.fillText(label, mx, my);
        }

        const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
        const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;
        ctx.fillStyle = "#142221";
        ctx.fillText(`${room.name} · ${area.toFixed(1)} м²`, cx, cy + 16);
    }

    // Плашка итогов в углу экспортного PNG
    const summary = `Жилая: ${livingArea.toFixed(2)} м²  |  Общая: ${totalArea.toFixed(2)} м²`;
    const boxW = ctx.measureText(summary).width + 28;
    ctx.fillStyle = "#1a3532";
    ctx.fillRect(16, out.height - 46, boxW, 30);
    ctx.fillStyle = "#f2f7f6";
    ctx.fillText(summary, 16 + boxW / 2, out.height - 31);

    ctx.restore();

    const safeName = (filename || "flat-plan").replace(/[\\/:*?"<>|]/g, "_");
    const finalName = safeName.endsWith(".png") ? safeName : `${safeName}.png`;

    if (out.toBlob) {
        out.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = finalName;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, "image/png");
    } else {
        const link = document.createElement("a");
        link.href = out.toDataURL("image/png");
        link.download = finalName;
        document.body.appendChild(link);
        link.click();
        link.remove();
    }
}