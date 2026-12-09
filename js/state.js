export const state = {
    mode: "select", // "select" | "rect" | "custom"
    scalePxPerMeter: 60,
    rooms: [],
    selectedRoomId: null,
    draggingRoomId: null,
    dragOffset: { x: 0, y: 0 },
    rectStart: null,
    rectCurrent: null,
    customPoints: [],
    customCurrent: null,
    angleGuide: null,
    customGuides: [],
    snapGuides: []
  };