import { getRectBounds, isValidRoomPolygon, polygonAreaMeters } from "./geometry.js";

export class Room {
  constructor({ id, name = "Комната", kind = "living", locked = false, points = [], shapeType = "custom" }) {
    this.id = id || "room_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    this.name = name;
    this.kind = kind;
    this.locked = Boolean(locked);
    this.shapeType = shapeType;
    this.points = points.map((p) => ({ x: p.x, y: p.y }));
  }

  getAreaMeters(scalePxPerMeter) {
    return polygonAreaMeters(this.points, scalePxPerMeter);
  }

  getCenter() {
    const b = getRectBounds(this.points);
    return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
  }

  clonePoints() {
    return this.points.map((p) => ({ x: p.x, y: p.y }));
  }

  translate(dx, dy) {
    if (this.locked) return;
    for (const pt of this.points) {
      pt.x += dx;
      pt.y += dy;
    }
  }

  rotateAround(pivot, angleRad, basePoints = null) {
    if (this.locked) return;
    const src = basePoints || this.points;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);

    this.points = src.map((pt) => {
      const dx = pt.x - pivot.x;
      const dy = pt.y - pivot.y;
      return {
        x: pivot.x + dx * cos - dy * sin,
        y: pivot.y + dx * sin + dy * cos
      };
    });
  }

  setAreaMeters(targetAreaMeters, scalePxPerMeter) {
    const currentArea = this.getAreaMeters(scalePxPerMeter);
    if (currentArea <= 1e-6 || targetAreaMeters <= 0) return;

    const factor = Math.sqrt(targetAreaMeters / currentArea);
    const center = this.getCenter();

    for (const pt of this.points) {
      pt.x = center.x + (pt.x - center.x) * factor;
      pt.y = center.y + (pt.y - center.y) * factor;
    }
  }

  setWallLengthMeters(edgeIndex, newLengthMeters, scalePxPerMeter) {
    if (this.locked || newLengthMeters <= 0.2 || !Number.isFinite(newLengthMeters)) return;
    const pts = this.points;
    const i = edgeIndex;
    const j = (edgeIndex + 1) % pts.length;

    const dx = pts[j].x - pts[i].x;
    const dy = pts[j].y - pts[i].y;
    const currentLen = Math.hypot(dx, dy);
    if (currentLen < 1e-6) return;

    const targetLenPx = newLengthMeters * scalePxPerMeter;
    const deltaX = pts[i].x + (dx / currentLen) * targetLenPx - pts[j].x;
    const deltaY = pts[i].y + (dy / currentLen) * targetLenPx - pts[j].y;

    for (let k = j; k < pts.length; k++) {
      pts[k].x += deltaX;
      pts[k].y += deltaY;
    }
  }

  // Для трапеции и треугольника меняем форму по ширине или высоте от той стороны, за которую тянем
  resizeBoxShape(edgeIndex, dx, dy, initialPoints, scalePxPerMeter) {
    const bounds = getRectBounds(initialPoints);
    const minSize = Math.max(24, scalePxPerMeter * 0.5);
    const maxShift = Math.max(120, scalePxPerMeter * 5);

    const clampDelta = (val) => Math.max(-maxShift, Math.min(maxShift, val));
    const cdx = clampDelta(dx);
    const cdy = clampDelta(dy);

    const a = initialPoints[edgeIndex];
    const b = initialPoints[(edgeIndex + 1) % initialPoints.length];
    const hx = (a.x + b.x) / 2;
    const hy = (a.y + b.y) / 2;

    const cx = (bounds.left + bounds.right) / 2;
    const cy = (bounds.top + bounds.bottom) / 2;

    let left = bounds.left;
    let right = bounds.right;
    let top = bounds.top;
    let bottom = bounds.bottom;

    const isHorizontalSide = Math.abs(hy - cy) > Math.abs(hx - cx);

    if (isHorizontalSide) {
      if (hy < cy) {
        top = Math.min(bottom - minSize, top + cdy);
      } else {
        bottom = Math.max(top + minSize, bottom + cdy);
      }
    } else {
      if (hx < cx) {
        left = Math.min(right - minSize, left + cdx);
      } else {
        right = Math.max(left + minSize, right + cdx);
      }
    }

    const oldW = Math.max(1, bounds.right - bounds.left);
    const oldH = Math.max(1, bounds.bottom - bounds.top);
    const newW = right - left;
    const newH = bottom - top;

    this.points = initialPoints.map((pt) => ({
      x: left + ((pt.x - bounds.left) / oldW) * newW,
      y: top + ((pt.y - bounds.top) / oldH) * newH
    }));
    return true;
  }

  dragWall(edgeIndex, rawShiftDist, initialPoints, scalePxPerMeter, snapFn, rawDelta = null) {
    if (this.locked) return false;

    if (this.shapeType === "trapezoid" || this.shapeType === "triangle") {
      const dx = rawDelta ? rawDelta.dx : 0;
      const dy = rawDelta ? rawDelta.dy : 0;
      return this.resizeBoxShape(edgeIndex, dx, dy, initialPoints, scalePxPerMeter);
    }

    const i = edgeIndex;
    const j = (edgeIndex + 1) % initialPoints.length;
    const a = initialPoints[i];
    const b = initialPoints[j];

    const edgeDx = b.x - a.x;
    const edgeDy = b.y - a.y;
    const edgeLen = Math.hypot(edgeDx, edgeDy);
    if (edgeLen < 1e-6) return false;

    const nx = -edgeDy / edgeLen;
    const ny = edgeDx / edgeLen;

    const maxShiftPx = Math.max(80, scalePxPerMeter * 4);
    let shiftDist = Math.max(-maxShiftPx, Math.min(maxShiftPx, rawShiftDist));

    if (snapFn) {
      const probe = { x: a.x + nx * shiftDist, y: a.y + ny * shiftDist };
      const snapped = snapFn(probe);
      const snapShift = (snapped.point.x - probe.x) * nx + (snapped.point.y - probe.y) * ny;
      if (Math.abs(snapShift) <= 10 && Math.abs(shiftDist + snapShift) <= maxShiftPx) {
        shiftDist += snapShift;
      }
    }

    const minEdgePx = Math.max(18, scalePxPerMeter * 0.4);
    const minAreaPx2 = Math.max(300, scalePxPerMeter * scalePxPerMeter * 0.4);

    for (let s = 10; s >= 0; s--) {
      const testShift = (shiftDist * s) / 10;
      const candidate = initialPoints.map((pt, idx) =>
        idx === i || idx === j
          ? { x: pt.x + nx * testShift, y: pt.y + ny * testShift }
          : { x: pt.x, y: pt.y }
      );
      if (isValidRoomPolygon(candidate, minEdgePx, minAreaPx2)) {
        this.points = candidate;
        return true;
      }
    }
    return false;
  }
}