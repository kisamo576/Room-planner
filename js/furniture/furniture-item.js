export class FurnitureItem {
    constructor({
        id,
        templateId,
        name = "Мебель",
        widthM = 0.8,
        depthM = 0.6,
        shape = "rect",
        x = 0,
        y = 0,
        angleRad = 0
    }) {
        this.id = id || "furn_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
        this.templateId = templateId;
        this.name = name;
        this.widthM = widthM;
        this.depthM = depthM;
        this.shape = shape;
        this.x = x;
        this.y = y;
        this.angleRad = angleRad;
    }

    toLocal(pt) {
        const dx = pt.x - this.x;
        const dy = pt.y - this.y;
        const cos = Math.cos(-this.angleRad);
        const sin = Math.sin(-this.angleRad);
        return {
            x: dx * cos - dy * sin,
            y: dx * sin + dy * cos
        };
    }

    containsPoint(pt, scalePxPerMeter) {
        const w = this.widthM * scalePxPerMeter;
        const d = this.depthM * scalePxPerMeter;
        const loc = this.toLocal(pt);
        return Math.abs(loc.x) <= w / 2 && Math.abs(loc.y) <= d / 2;
    }

    translate(dx, dy) {
        this.x += dx;
        this.y += dy;
    }

    rotateBy(deltaRad) {
        this.angleRad += deltaRad;
    }
}