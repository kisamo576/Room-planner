export function findBestWallPair(roomA, roomB) {
    if (!roomA || !roomB || roomA.points.length < 2 || roomB.points.length < 2) return null;
  
    let best = null;
    let bestScore = Infinity;
  
    for (let i = 0; i < roomA.points.length; i++) {
      const a1 = roomA.points[i];
      const a2 = roomA.points[(i + 1) % roomA.points.length];
      const midAX = (a1.x + a2.x) / 2;
      const midAY = (a1.y + a2.y) / 2;
      const horizA = Math.abs(a2.y - a1.y) < Math.abs(a2.x - a1.x);
  
      for (let j = 0; j < roomB.points.length; j++) {
        const b1 = roomB.points[j];
        const b2 = roomB.points[(j + 1) % roomB.points.length];
        const midBX = (b1.x + b2.x) / 2;
        const midBY = (b1.y + b2.y) / 2;
        const horizB = Math.abs(b2.y - b1.y) < Math.abs(b2.x - b1.x);
  
        if (horizA !== horizB) continue;
  
        const dist = Math.hypot(midAX - midBX, midAY - midBY);
        if (dist < bestScore) {
          bestScore = dist;
          best = {
            roomAId: roomA.id,
            edgeA: i,
            roomBId: roomB.id,
            edgeB: j,
            horizontal: horizA
          };
        }
      }
    }
  
    return best;
  }
  
  export function alignWallsTogether(roomA, edgeA, roomB, edgeB, horizontal) {
    if (!roomA || !roomB || roomB.locked) return;
    const a1 = roomA.points[edgeA];
    const a2 = roomA.points[(edgeA + 1) % roomA.points.length];
    const b1 = roomB.points[edgeB];
    const b2 = roomB.points[(edgeB + 1) % roomB.points.length];
    if (!a1 || !a2 || !b1 || !b2) return;
  
    if (horizontal) {
      const targetY = (a1.y + a2.y) / 2;
      const currentY = (b1.y + b2.y) / 2;
      const dy = targetY - currentY;
      b1.y += dy;
      b2.y += dy;
    } else {
      const targetX = (a1.x + a2.x) / 2;
      const currentX = (b1.x + b2.x) / 2;
      const dx = targetX - currentX;
      b1.x += dx;
      b2.x += dx;
    }
  }
  
  export function getLinkedPartner(wallLinks, roomId, edgeIndex) {
    if (!Array.isArray(wallLinks)) return null;
    for (const link of wallLinks) {
      if (link.roomAId === roomId && link.edgeA === edgeIndex) {
        return { roomId: link.roomBId, edgeIndex: link.edgeB, link };
      }
      if (link.roomBId === roomId && link.edgeB === edgeIndex) {
        return { roomId: link.roomAId, edgeIndex: link.edgeA, link };
      }
    }
    return null;
  }
  
  export function hasLinkBetweenRooms(wallLinks, id1, id2) {
    if (!Array.isArray(wallLinks)) return false;
    return wallLinks.some(
      (l) =>
        (l.roomAId === id1 && l.roomBId === id2) ||
        (l.roomAId === id2 && l.roomBId === id1)
    );
  }
  
  export function removeLinksForRooms(wallLinks, roomIdsSet) {
    if (!Array.isArray(wallLinks)) return [];
    return wallLinks.filter((l) => !roomIdsSet.has(l.roomAId) && !roomIdsSet.has(l.roomBId));
  }