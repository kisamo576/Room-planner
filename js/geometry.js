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

export function buildRoomShapePoints(shapeType, x1, y1, x2, y2) {
  const w = x2 - x1;
  const h = y2 - y1;

  if (shapeType === "rect") {
    return [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 }
    ];
  }

  if (shapeType === "corridor") {
    const ch = Math.max(24, Math.min(h, w * 0.35));
    const cy = (y1 + y2) / 2;
    return [
      { x: x1, y: cy - ch / 2 },
      { x: x2, y: cy - ch / 2 },
      { x: x2, y: cy + ch / 2 },
      { x: x1, y: cy + ch / 2 }
    ];
  }

  if (shapeType === "triangle") {
    const side = Math.max(w, h);
    const height = (side * Math.sqrt(3)) / 2;
    const cx = (x1 + x2) / 2;
    return [
      { x: cx, y: y1 },
      { x: cx + side / 2, y: y1 + height },
      { x: cx - side / 2, y: y1 + height }
    ];
  }

  if (shapeType === "trapezoid") {
    const inset = w * 0.22;
    return [
      { x: x1 + inset, y: y1 },
      { x: x2 - inset, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 }
    ];
  }

  if (shapeType === "l_shape") {
    const midX = x1 + w * 0.48;
    const midY = y1 + h * 0.52;
    return [
      { x: x1, y: y1 },
      { x: midX, y: y1 },
      { x: midX, y: midY },
      { x: x2, y: midY },
      { x: x2, y: y2 },
      { x: x1, y: y2 }
    ];
  }

  if (shapeType === "u_shape") {
    const leftX = x1 + w * 0.3;
    const rightX = x2 - w * 0.3;
    const innerY = y1 + h * 0.48;
    return [
      { x: x1, y: y1 },
      { x: leftX, y: y1 },
      { x: leftX, y: innerY },
      { x: rightX, y: innerY },
      { x: rightX, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 }
    ];
  }

  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 }
  ];
}

function segmentsIntersect(a, b, c, d) {
  const ccw = (p1, p2, p3) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);

  const d1 = ccw(a, c, d);
  const d2 = ccw(b, c, d);
  const d3 = ccw(a, b, c);
  const d4 = ccw(a, b, d);

  return d1 !== d2 && d3 !== d4;
}

export function isValidRoomPolygon(points, minEdgePx = 20, minAreaPx2 = 400) {
  if (!Array.isArray(points) || points.length < 3) return false;
  if (polygonAreaPx2(points) < minAreaPx2) return false;

  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (Math.hypot(b.x - a.x, b.y - a.y) < minEdgePx) {
      return false;
    }
  }

  // Проверяем несмежные рёбра на пересечение
  for (let i = 0; i < n; i++) {
    const a1 = points[i];
    const a2 = points[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      // Соседние рёбра и первое/последнее в замкнутом контуре пропускаем
      if (Math.abs(i - j) <= 1) continue;
      if (i === 0 && j === n - 1) continue;

      const b1 = points[j];
      const b2 = points[(j + 1) % n];
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return false;
      }
    }
  }

  return true;
}