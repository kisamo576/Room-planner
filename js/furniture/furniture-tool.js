import { findFurnitureTemplate } from "./catalog.js";
import { FurnitureItem } from "./furniture-item.js";

export class FurnitureTool {
    constructor(state, { onSelectFurniture, onRefreshUi, onRedraw, onPlaced }) {
        this.state = state;
        this.onSelectFurniture = onSelectFurniture;
        this.onRefreshUi = onRefreshUi;
        this.onRedraw = onRedraw;
        this.onPlaced = onPlaced;
        this.draggingItemId = null;
        this.dragOffset = { x: 0, y: 0 };
        this.hoverPos = null;
    }

    onMouseDown(pos) {
        if (this.state.mode === "furniture_place" && this.state.placementFurnitureType) {
            const tpl = findFurnitureTemplate(this.state.placementFurnitureType);
            if (!tpl) return false;

            const item = new FurnitureItem({
                templateId: tpl.id,
                name: tpl.name,
                widthM: tpl.widthM,
                depthM: tpl.depthM,
                shape: tpl.shape,
                x: pos.x,
                y: pos.y,
                angleRad: 0
            });

            this.state.furniture.push(item);
            this.onSelectFurniture(item.id);
            this.hoverPos = null;
            this.onPlaced?.();
            this.onRefreshUi();
            this.onRedraw();
            return true;
        }

        if (this.state.mode !== "select") return false;

        for (let i = (this.state.furniture || []).length - 1; i >= 0; i--) {
            const item = this.state.furniture[i];
            if (item.containsPoint(pos, this.state.scalePxPerMeter)) {
                this.onSelectFurniture(item.id);
                this.draggingItemId = item.id;
                this.dragOffset = { x: pos.x - item.x, y: pos.y - item.y };
                this.onRefreshUi();
                this.onRedraw();
                return true;
            }
        }

        return false;
    }

    onMouseMove(pos) {
        if (this.state.mode === "furniture_place" && this.state.placementFurnitureType) {
            this.hoverPos = { x: pos.x, y: pos.y };
            this.onRedraw();
            return true;
        }

        if (this.draggingItemId) {
            const item = (this.state.furniture || []).find((f) => f.id === this.draggingItemId);
            if (!item) return false;
            item.x = pos.x - this.dragOffset.x;
            item.y = pos.y - this.dragOffset.y;
            this.onRedraw();
            return true;
        }

        return false;
    }

    onMouseUp() {
        if (this.draggingItemId) {
            this.draggingItemId = null;
            this.onRefreshUi();
            return true;
        }
        return false;
    }
}