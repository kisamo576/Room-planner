const MIN_PERCENT = 30;
const MAX_PERCENT = 300;
const BASE_SCALE = 60;

export class Viewport {
  constructor(state, { onUpdate }) {
    this.state = state;
    this.onUpdate = onUpdate;
    this.slider = document.getElementById("scaleSlider");
    this.btnIn = document.getElementById("btnZoomIn");
    this.btnOut = document.getElementById("btnZoomOut");
    this.btnReset = document.getElementById("btnZoomReset");
    this.label = document.getElementById("zoomPercentLabel");
    this.bindControls();
  }

  getPercent() {
    return Math.round((this.state.scalePxPerMeter / BASE_SCALE) * 100);
  }

  syncControls() {
    const pct = Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, this.getPercent()));
    if (this.slider) this.slider.value = pct;
    if (this.label) this.label.textContent = `${pct}%`;
  }

  applyPercent(nextPercent, anchorPt = null) {
    const clampedPct = Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, Math.round(nextPercent)));
    const nextScale = (clampedPct / 100) * BASE_SCALE;
    if (Math.abs(nextScale - this.state.scalePxPerMeter) < 1e-6) {
      this.syncControls();
      return;
    }

    const ratio = nextScale / this.state.scalePxPerMeter;
    this.state.scalePxPerMeter = nextScale;

    const transformPt = (pt) => {
      if (!pt) return;
      if (!anchorPt) {
        pt.x *= ratio;
        pt.y *= ratio;
        return;
      }
      pt.x = anchorPt.x + (pt.x - anchorPt.x) * ratio;
      pt.y = anchorPt.y + (pt.y - anchorPt.y) * ratio;
    };

    transformPt(this.state.panOffset);
    for (const room of this.state.rooms) room.points.forEach(transformPt);
    for (const item of this.state.furniture || []) transformPt(item);
    this.state.customPoints.forEach(transformPt);
    [
      this.state.customCurrent,
      this.state.rectStart,
      this.state.rectCurrent,
      this.state.selectionBoxStart,
      this.state.selectionBoxCurrent,
      this.state.dragOffset,
      this.state.rotatePivot
    ].forEach(transformPt);

    this.syncControls();
    this.onUpdate();
  }

  bindControls() {
    this.slider?.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      if (Number.isFinite(val)) this.applyPercent(val);
    });
    this.btnIn?.addEventListener("click", () => this.applyPercent(this.getPercent() + 10));
    this.btnOut?.addEventListener("click", () => this.applyPercent(this.getPercent() - 10));
    this.btnReset?.addEventListener("click", () => this.applyPercent(100));
  }
}