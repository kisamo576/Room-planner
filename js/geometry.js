export function getRectBounds(points) {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys)
    };
  }
  
  export function getSnapDelta(movingEdges, otherRooms, threshold = 8) {
    let dx = 0;
    let dy = 0;
    let bestDx = threshold + 1;
    let bestDy = threshold + 1;
    const guides = [];
  
    const otherBounds = otherRooms
      .filter((r) => r.points.length >= 3)
      .map((r) => getRectBounds(r.points));
  
    for (const b of otherBounds) {
      if (movingEdges.x) {
        for (const mx of movingEdges.x) {
          for (const ox of [b.left, b.right]) {
            const diff = ox - mx;
            const dist = Math.abs(diff);
            if (dist <= threshold && dist < bestDx) {
              bestDx = dist;
              dx = diff;
            }
          }
        }
      }
  
      if (movingEdges.y) {
        for (const my of movingEdges.y) {
          for (const oy of [b.top, b.bottom]) {
            const diff = oy - my;
            const dist = Math.abs(diff);
            if (dist <= threshold && dist < bestDy) {
              bestDy = dist;
              dy = diff;
            }
          }
        }
      }
    }
  
    if (bestDx <= threshold && movingEdges.x) {
      const snappedX = movingEdges.x.map((x) => x + dx);
      for (const b of otherBounds) {
        for (const ox of [b.left, b.right]) {
          if (snappedX.some((sx) => Math.abs(sx - ox) < 0.5)) {
            guides.push({ type: "v", pos: ox });
          }
        }
      }
    }
  
    if (bestDy <= threshold && movingEdges.y) {
      const snappedY = movingEdges.y.map((y) => y + dy);
      for (const b of otherBounds) {
        for (const oy of [b.top, b.bottom]) {
          if (snappedY.some((sy) => Math.abs(sy - oy) < 0.5)) {
            guides.push({ type: "h", pos: oy });
          }
        }
      }
    }
  
    return { dx, dy, guides };
  }
  
  export function polygonAreaMeters(points, scalePxPerMeter) {
    if (!points || points.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const curr = points[i];
      const next = points[(i + 1) % points.length];
      sum += curr.x * next.y - next.x * curr.y;
    }
    const areaPx2 = Math.abs(sum) / 2;
    return areaPx2 / (scalePxPerMeter * scalePxPerMeter);
  }
  
  export function pointInPolygon(pt, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      const intersect =
        yi > pt.y !== yj > pt.y &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }