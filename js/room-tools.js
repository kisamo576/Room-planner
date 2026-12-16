import { buildRoomShapePoints, snapOrthoPoint, snapToReferenceCoords } from "./geometry.js";

export const SHAPE_MODES = ["rect", "triangle", "l_shape", "u_shape", "trapezoid", "corridor"];
const CLOSE_RADIUS_PX = 14;
const MIN_POINT_DIST_PX = 5;

export class RoomTools {
  constructor(state, { snapToRooms, onCreateRoom, onRedraw, onExitToSelect }) {
    this.state = state;
    this.snapToRooms = snapToRooms;
    this.onCreateRoom = onCreateRoom;
    this.onRedraw = onRedraw;
    this.onExitToSelect = onExitToSelect;
  }

  isShapeMode(mode = this.state.mode) {
    return SHAPE_MODES.includes(mode);
  }

  onMouseDown(pos) {
    if (!this.isShapeMode()) return false;
    const snapped = this.snapToRooms(pos);
    this.state.rectStart = snapped.point;
    this.state.rectCurrent = snapped.point;
    this.state.snapGuides = snapped.guides;
    this.onRedraw();
    return true;
  }

  onMouseMove(pos) {
    if (this.isShapeMode() && this.state.rectStart) {
      const snapped = this.snapToRooms(pos);
      this.state.rectCurrent = snapped.point;
      this.state.snapGuides = snapped.guides;
      this.onRedraw();
      return true;
    }

    if (this.state.mode === "custom" && this.state.customPoints.length > 0) {
      const resolved = this.resolveCustomPoint(pos);
      this.state.customCurrent = resolved.point;
      this.state.angleGuide = resolved.angleGuide;
      this.state.customGuides = resolved.refGuides;
      this.onRedraw();
      return true;
    }

    return false;
  }

  onMouseUp(pos) {
    if (!this.isShapeMode() || !this.state.rectStart) return false;

    const endPt = this.snapToRooms(pos).point;
    const x1 = Math.min(this.state.rectStart.x, endPt.x);
    const y1 = Math.min(this.state.rectStart.y, endPt.y);
    const x2 = Math.max(this.state.rectStart.x, endPt.x);
    const y2 = Math.max(this.state.rectStart.y, endPt.y);

    const drawnMode = this.state.mode;
    this.state.rectStart = null;
    this.state.rectCurrent = null;
    this.state.snapGuides = [];

    if (x2 - x1 > 15 && y2 - y1 > 15) {
      const pts = buildRoomShapePoints(drawnMode, x1, y1, x2, y2);
      const name = drawnMode === "corridor" ? "Коридор" : `Комната ${this.state.rooms.length + 1}`;
      const kind = drawnMode === "corridor" ? "non_living" : "living";
      this.onCreateRoom(pts, name, kind, drawnMode);
      this.onExitToSelect();
      return true;
    }

    this.onRedraw();
    return true;
  }

  onClick(pos) {
    if (this.state.mode !== "custom") return false;
    const resolved = this.resolveCustomPoint(pos);

    if (resolved.closes) {
      this.finishCustomRoom();
      return true;
    }

    if (this.state.customPoints.length > 0) {
      const last = this.state.customPoints[this.state.customPoints.length - 1];
      if (Math.hypot(resolved.point.x - last.x, resolved.point.y - last.y) < MIN_POINT_DIST_PX) {
        return true;
      }
    }

    this.state.customPoints.push(resolved.point);
    this.state.customCurrent = resolved.point;
    this.state.angleGuide = resolved.angleGuide;
    this.state.customGuides = resolved.refGuides;
    this.onRedraw();
    return true;
  }

  undoLastCustomPoint() {
    if (this.state.mode !== "custom" || this.state.customPoints.length === 0) return false;
    this.state.customPoints.pop();
    this.state.customCurrent =
      this.state.customPoints.length > 0
        ? { ...this.state.customPoints[this.state.customPoints.length - 1] }
        : null;
    this.state.angleGuide = null;
    this.state.customGuides = [];
    this.onRedraw();
    return true;
  }

  resolveCustomPoint(pos) {
    if (this.state.customPoints.length >= 3) {
      const firstPt = this.state.customPoints[0];
      if (Math.hypot(pos.x - firstPt.x, pos.y - firstPt.y) <= CLOSE_RADIUS_PX) {
        return {
          point: { x: firstPt.x, y: firstPt.y },
          angleGuide: null,
          refGuides: [],
          closes: true
        };
      }
    }

    let candidate = pos;
    let angleGuide = null;

    if (this.state.customPoints.length > 0) {
      const lastPt = this.state.customPoints[this.state.customPoints.length - 1];
      const ortho = snapOrthoPoint(lastPt, pos);
      candidate = ortho.point;
      angleGuide = ortho.guide;
    }

    const refPts = [...this.state.customPoints, ...this.state.rooms.flatMap((r) => r.points)];
    const refSnap = snapToReferenceCoords(candidate, refPts);
    return {
      point: refSnap.point,
      angleGuide,
      refGuides: refSnap.guides,
      closes: false
    };
  }

  finishCustomRoom() {
    if (this.state.customPoints.length >= 3) {
      this.onCreateRoom(
        this.state.customPoints.map((p) => ({ x: p.x, y: p.y })),
        `Комната ${this.state.rooms.length + 1}`,
        "living",
        "custom"
      );
      this.onExitToSelect();
      return;
    }
    this.state.customPoints = [];
    this.state.customCurrent = null;
    this.state.angleGuide = null;
    this.state.customGuides = [];
    this.onRedraw();
  }
}