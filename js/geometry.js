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
  
  export function getFractions(min, max) {
    const span = max - min;
    return [
      min,
      min + span / 4,
      min + span / 3,
      min + span / 2,
      min + (span * 2) / 3,
      min + (span * 3) / 4,
      max
    ];
  }
  
  export function getSnapDelta(movingEdges, otherRooms, threshold = 8) {
    let dx = 0;
    let dy = 0;
    let bestDx = threshold + 1;
    let bestDy = threshold + 1;
    const guides = [];
  
    const otherTargets = otherRooms
      .filter((r) => r.points.length >= 3)
      .map((r) => {
        const b = getRectBounds(r.points);
        return {
          xs: getFractions(b.left, b.right),
          ys: getFractions(b.top, b.bottom)
        };
      });
  
    for (const t of otherTargets) {
      if (movingEdges.x) {
        for (const mx of movingEdges.x) {
          for (const ox of t.xs) {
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
          for (const oy of t.ys) {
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
      for (const t of otherTargets) {
        for (const ox of t.xs) {
          if (snappedX.some((sx) => Math.abs(sx - ox) < 0.5)) {
            guides.push({ type: "v", pos: ox });
          }
        }
      }
    }
  
    if (bestDy <= threshold && movingEdges.y) {
      const snappedY = movingEdges.y.map((y) => y + dy);
      for (const t of otherTargets) {
        for (const oy of t.ys) {
          if (snappedY.some((sy) => Math.abs(sy - oy) < 0.5)) {
            guides.push({ type: "h", pos: oy });
          }
        }
      }
    }
  
    return { dx, dy, guides };
  }
  
  export function polygonAreaPx2(points) {
    if (!points || points.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const curr = points[i];
      const next = points[(i + 1) % points.length];
      sum += curr.x * next.y - next.x * curr.y;
    }
    return Math.abs(sum) / 2;
  }
  
  export function polygonAreaMeters(points, scalePxPerMeter) {
    return polygonAreaPx2(points) / (scalePxPerMeter * scalePxPerMeter);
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

  export function snapOrthoPoint(fromPt, toPt, threshold = 10) {
    const dx = Math.abs(toPt.x - fromPt.x);
    const dy = Math.abs(toPt.y - fromPt.y);
  
    if (dx <= threshold && dy > threshold) {
      return {
        point: { x: fromPt.x, y: toPt.y },
        guide: { type: "v", pos: fromPt.x }
      };
    }
  
    if (dy <= threshold && dx > threshold) {
      return {
        point: { x: toPt.x, y: fromPt.y },
        guide: { type: "h", pos: fromPt.y }
      };
    }
  
    return { point: toPt, guide: null };
  }

  export function snapToReferenceCoords(pt, refPoints, threshold = 8) {
    let x = pt.x;
    let y = pt.y;
    let bestDx = threshold + 1;
    let bestDy = threshold + 1;
    const guides = [];
  
    for (const rp of refPoints) {
      const dx = Math.abs(rp.x - pt.x);
      if (dx <= threshold && dx < bestDx) {
        bestDx = dx;
        x = rp.x;
      }
  
      const dy = Math.abs(rp.y - pt.y);
      if (dy <= threshold && dy < bestDy) {
        bestDy = dy;
        y = rp.y;
      }
    }
  
    if (bestDx <= threshold) {
      guides.push({ type: "v", pos: x });
    }
    if (bestDy <= threshold) {
      guides.push({ type: "h", pos: y });
    }
  
    return { point: { x, y }, guides };
  }