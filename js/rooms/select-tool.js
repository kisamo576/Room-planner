import { getFractions, getRectBounds, getSnapDelta, pointInPolygon, polygonAreaPx2 } from "./geometry.js";
import { getSelectionRotateHandle, getWallHandlesForRoom } from "./render.js";
import { getLinkedPartner } from "./wall-links.js";

function snapRotationAngleDeg(rawDeg) {
  const norm = ((((rawDeg + 180) % 360) + 360) % 360) - 180;
  const keyAngles = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
  for (const ka of keyAngles) {
    if (Math.abs(norm - ka) <= 5) return ka;
  }
  return Math.round(norm / 15) * 15;
}

export class SelectTool {
  constructor(state, { snapToRooms, getMovableRooms, setSelection, bringToFront, refreshUi, redraw }) {
    this.state = state;
    this.snapToRooms = snapToRooms;
    this.getMovableRooms = getMovableRooms;
    this.setSelection = setSelection;
    this.bringToFront = bringToFront;
    this.refreshUi = refreshUi;
    this.redraw = redraw;
  }

  onMouseDown(pos, evt) {
    if (this.state.mode !== "select") return false;

    const selectedIds = new Set(this.state.selectedRoomIds || []);
    if (this.state.selectedRoomId) selectedIds.add(this.state.selectedRoomId);

    if (selectedIds.size === 1) {
      const singleRoom = this.state.rooms.find((r) => r.id === [...selectedIds][0]);
      for (const h of getWallHandlesForRoom(singleRoom)) {
        if (Math.hypot(pos.x - h.x, pos.y - h.y) <= h.radius + 5) {
          const partner = getLinkedPartner(this.state.wallLinks, singleRoom.id, h.edgeIndex);
          const partnerRoom = partner ? this.state.rooms.find((r) => r.id === partner.roomId) : null;

          this.state.selectedWallIndex = h.edgeIndex;
          this.state.draggingWall = {
            roomId: singleRoom.id,
            edgeIndex: h.edgeIndex,
            startMouse: { x: pos.x, y: pos.y },
            initialPoints: singleRoom.clonePoints(),
            partnerRoomId: partnerRoom ? partnerRoom.id : null,
            partnerEdgeIndex: partner ? partner.edgeIndex : null,
            partnerInitialPoints: partnerRoom ? partnerRoom.clonePoints() : null
          };
          this.refreshUi();
          this.redraw();
          return true;
        }
      }
    }

    const rotHandle = getSelectionRotateHandle(this.state);
    if (rotHandle && Math.hypot(pos.x - rotHandle.handleX, pos.y - rotHandle.handleY) <= rotHandle.radius + 5) {
      const movable = this.getMovableRooms();
      if (movable.length > 0) {
        this.state.rotatingRooms = true;
        this.state.rotatePivot = { x: rotHandle.cx, y: rotHandle.cy };
        this.state.rotateStartAngle = Math.atan2(pos.y - rotHandle.cy, pos.x - rotHandle.cx);
        this.state.rotateAngleDeg = 0;
        this.state.rotateInitialPoints = movable.map((r) => ({ id: r.id, points: r.clonePoints() }));
        this.redraw();
        return true;
      }
    }

    const hits = [];
    for (let i = this.state.rooms.length - 1; i >= 0; i--) {
      const room = this.state.rooms[i];
      if (pointInPolygon(pos, room.points)) {
        hits.push({ room, area: polygonAreaPx2(room.points) });
      }
    }

    if (hits.length > 0) {
      hits.sort((a, b) => a.area - b.area);
      const targetRoom = hits[0].room;

      if (evt.shiftKey) {
        const next = new Set(this.state.selectedRoomIds || []);
        next.has(targetRoom.id) ? next.delete(targetRoom.id) : next.add(targetRoom.id);
        this.setSelection([...next]);
        this.state.draggingRoomId = null;
        this.refreshUi();
        this.redraw();
        return true;
      }

      if (!this.state.selectedRoomIds.includes(targetRoom.id)) {
        this.bringToFront(targetRoom.id);
        this.setSelection([targetRoom.id]);
      } else {
        this.state.selectedRoomId = targetRoom.id;
      }

      this.state.draggingRoomId = this.getMovableRooms().length > 0 ? targetRoom.id : null;
      this.state.dragOffset = { x: pos.x, y: pos.y };
      this.refreshUi();
      this.redraw();
      return true;
    }

    if (!evt.shiftKey) this.setSelection([]);
    this.state.draggingRoomId = null;
    this.state.panningCanvas = true;
    this.state.dragOffset = { x: pos.x, y: pos.y };
    this.refreshUi();
    this.redraw();
    return true;
  }

  onMouseMove(pos) {
    if (this.state.mode !== "select") return false;

    if (this.state.draggingWall) {
      const { roomId, edgeIndex, startMouse, initialPoints, partnerRoomId, partnerEdgeIndex, partnerInitialPoints } =
        this.state.draggingWall;
      const room = this.state.rooms.find((r) => r.id === roomId);
      if (!room || room.locked) return true;

      const i = edgeIndex;
      const j = (edgeIndex + 1) % initialPoints.length;
      const edgeDx = initialPoints[j].x - initialPoints[i].x;
      const edgeDy = initialPoints[j].y - initialPoints[i].y;
      const edgeLen = Math.hypot(edgeDx, edgeDy);
      if (edgeLen < 1e-6) return true;

      const nx = -edgeDy / edgeLen;
      const ny = edgeDx / edgeLen;
      const dx = pos.x - startMouse.x;
      const dy = pos.y - startMouse.y;
      const shiftDist = dx * nx + dy * ny;

      const ok = room.dragWall(
        edgeIndex,
        shiftDist,
        initialPoints,
        this.state.scalePxPerMeter,
        (pt) => this.snapToRooms(pt, room.id, 10),
        { dx, dy }
      );
      if (!ok) return true;

      if (partnerRoomId && partnerInitialPoints) {
        const pRoom = this.state.rooms.find((r) => r.id === partnerRoomId);
        if (pRoom && !pRoom.locked) {
          const pI = partnerEdgeIndex;
          const pJ = (partnerEdgeIndex + 1) % partnerInitialPoints.length;
          const dAx = room.points[i].x - initialPoints[i].x;
          const dAy = room.points[i].y - initialPoints[i].y;
          const dBx = room.points[j].x - initialPoints[j].x;
          const dBy = room.points[j].y - initialPoints[j].y;

          pRoom.points = partnerInitialPoints.map((pt, idx) => {
            if (idx === pI) return { x: pt.x + dAx, y: pt.y + dAy };
            if (idx === pJ) return { x: pt.x + dBx, y: pt.y + dBy };
            return { x: pt.x, y: pt.y };
          });
        }
      }

      const movedMid = {
        x: (room.points[i].x + room.points[j].x) / 2,
        y: (room.points[i].y + room.points[j].y) / 2
      };
      this.state.snapGuides = this.snapToRooms(movedMid, room.id, 4).guides;
      this.refreshUi();
      this.redraw();
      return true;
    }

    if (this.state.rotatingRooms && this.state.rotatePivot && this.state.rotateInitialPoints) {
      const currentAngle = Math.atan2(pos.y - this.state.rotatePivot.y, pos.x - this.state.rotatePivot.x);
      const snappedDeg = snapRotationAngleDeg(((currentAngle - this.state.rotateStartAngle) * 180) / Math.PI);
      this.state.rotateAngleDeg = snappedDeg;
      const rad = (snappedDeg * Math.PI) / 180;

      for (const snapRoom of this.state.rotateInitialPoints) {
        const room = this.state.rooms.find((r) => r.id === snapRoom.id);
        if (room) room.rotateAround(this.state.rotatePivot, rad, snapRoom.points);
      }
      this.redraw();
      return true;
    }

    if (this.state.panningCanvas) {
      const dx = pos.x - this.state.dragOffset.x;
      const dy = pos.y - this.state.dragOffset.y;
      this.state.panOffset.x += dx;
      this.state.panOffset.y += dy;
      this.state.rooms.forEach((r) => r.points.forEach((pt) => { pt.x += dx; pt.y += dy; }));
      this.state.customPoints.forEach((pt) => { pt.x += dx; pt.y += dy; });
      (this.state.furniture || []).forEach((item) => { item.x += dx; item.y += dy; });
      if (this.state.customCurrent) {
        this.state.customCurrent.x += dx;
        this.state.customCurrent.y += dy;
      }
      this.state.dragOffset = { x: pos.x, y: pos.y };
      this.redraw();
      return true;
    }

    if (this.state.draggingRoomId) {
      const movingRooms = this.getMovableRooms();
      if (movingRooms.length === 0) return true;

      const dx = pos.x - this.state.dragOffset.x;
      const dy = pos.y - this.state.dragOffset.y;
      movingRooms.forEach((r) => r.translate(dx, dy));

      const movingIds = new Set(movingRooms.map((r) => r.id));
      const others = this.state.rooms.filter((r) => !movingIds.has(r.id));
      const bounds = getRectBounds(movingRooms.flatMap((r) => r.points));

      const snap = getSnapDelta(
        { x: getFractions(bounds.left, bounds.right), y: getFractions(bounds.top, bounds.bottom) },
        others
      );

      if (snap.dx !== 0 || snap.dy !== 0) {
        movingRooms.forEach((r) => r.translate(snap.dx, snap.dy));
        this.state.dragOffset = { x: pos.x + snap.dx, y: pos.y + snap.dy };
      } else {
        this.state.dragOffset = pos;
      }
      this.state.snapGuides = snap.guides;
      this.redraw();
      return true;
    }

    return false;
  }

  onMouseUp() {
    if (this.state.mode !== "select") return false;
    if (this.state.draggingWall || this.state.rotatingRooms) {
      this.state.draggingWall = null;
      this.state.rotatingRooms = false;
      this.state.rotatePivot = null;
      this.state.rotateAngleDeg = 0;
      this.state.rotateInitialPoints = null;
      this.refreshUi();
    }
    this.state.panningCanvas = false;
    this.state.draggingRoomId = null;
    this.state.snapGuides = [];
    this.redraw();
    return true;
  }
}