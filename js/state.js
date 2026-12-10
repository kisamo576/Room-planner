export const state = {
    mode: "select", // "select" | "rect" | "custom"
    scalePxPerMeter: 60,
    rooms: [],
    selectedRoomId: null,
    selectedRoomIds: [],
    draggingRoomId: null,
    dragOffset: { x: 0, y: 0 },
    selectionBoxStart: null,
    selectionBoxCurrent: null,
    rectStart: null,
    rectCurrent: null,
    customPoints: [],
    customCurrent: null,
    angleGuide: null,
    customGuides: [],
    snapGuides: []
  };