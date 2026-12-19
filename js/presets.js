import { Room } from "./rooms/room.js";
import { FurnitureItem } from "./furniture/furniture-item.js";

function rectPoints(x, y, wMeters, hMeters, scale) {
    const w = wMeters * scale;
    const h = hMeters * scale;
    return [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h }
    ];
}

export function buildPresetData(templateId, scalePxPerMeter = 60, origin = { x: 180, y: 120 }) {
    const s = scalePxPerMeter;
    const ox = origin.x;
    const oy = origin.y;

    if (templateId === "studio") {
        const room = new Room({
            name: "Студия",
            kind: "living",
            shapeType: "rect",
            points: rectPoints(ox, oy, 6.2, 4.4, s)
        });
        const bath = new Room({
            name: "Санузел",
            kind: "non_living",
            shapeType: "rect",
            points: rectPoints(ox + 6.2 * s, oy, 2.0, 2.4, s)
        });
        return {
            projectName: "Студия",
            rooms: [room, bath],
            furniture: [
                new FurnitureItem({
                    templateId: "bed_15",
                    name: "Кровать 1.5-сп.",
                    widthM: 1.4,
                    depthM: 2.0,
                    shape: "bed",
                    x: ox + 1.2 * s,
                    y: oy + 1.3 * s,
                    angleRad: 0
                }),
                new FurnitureItem({
                    templateId: "sofa_2",
                    name: "Диван 2-мест.",
                    widthM: 1.6,
                    depthM: 0.9,
                    shape: "sofa",
                    x: ox + 4.4 * s,
                    y: oy + 3.4 * s,
                    angleRad: Math.PI
                })
            ]
        };
    }

    if (templateId === "1room") {
        const living = new Room({
            name: "Комната",
            kind: "living",
            shapeType: "rect",
            points: rectPoints(ox, oy, 4.8, 3.8, s)
        });
        const kitchen = new Room({
            name: "Кухня",
            kind: "non_living",
            shapeType: "rect",
            points: rectPoints(ox + 4.8 * s, oy, 3.2, 3.0, s)
        });
        const hall = new Room({
            name: "Прихожая",
            kind: "non_living",
            shapeType: "rect",
            points: rectPoints(ox + 2.4 * s, oy + 3.8 * s, 2.4, 1.8, s)
        });
        const bath = new Room({
            name: "Санузел",
            kind: "non_living",
            shapeType: "rect",
            points: rectPoints(ox + 4.8 * s, oy + 3.0 * s, 2.0, 2.0, s)
        });
        return {
            projectName: "1-комнатная",
            rooms: [living, kitchen, hall, bath],
            furniture: [
                new FurnitureItem({
                    templateId: "bed_double",
                    name: "Кровать 2-сп.",
                    widthM: 1.6,
                    depthM: 2.0,
                    shape: "bed",
                    x: ox + 1.3 * s,
                    y: oy + 1.4 * s,
                    angleRad: 0
                }),
                new FurnitureItem({
                    templateId: "dining_rect",
                    name: "Обеденный стол",
                    widthM: 1.6,
                    depthM: 0.9,
                    shape: "table",
                    x: ox + 6.4 * s,
                    y: oy + 1.6 * s,
                    angleRad: 0
                })
            ]
        };
    }

    if (templateId === "2room") {
        const living = new Room({
            name: "Гостиная",
            kind: "living",
            shapeType: "rect",
            points: rectPoints(ox, oy, 4.6, 3.8, s)
        });
        const bedroom = new Room({
            name: "Спальня",
            kind: "living",
            shapeType: "rect",
            points: rectPoints(ox, oy + 3.8 * s, 3.8, 3.4, s)
        });
        const kitchen = new Room({
            name: "Кухня",
            kind: "non_living",
            shapeType: "rect",
            points: rectPoints(ox + 4.6 * s, oy, 3.4, 3.2, s)
        });
        const bath = new Room({
            name: "Санузел",
            kind: "non_living",
            shapeType: "rect",
            points: rectPoints(ox + 4.6 * s, oy + 3.2 * s, 2.2, 2.2, s)
        });
        return {
            projectName: "2-комнатная",
            rooms: [living, bedroom, kitchen, bath],
            furniture: [
                new FurnitureItem({
                    templateId: "sofa_3",
                    name: "Диван 3-мест.",
                    widthM: 2.2,
                    depthM: 0.95,
                    shape: "sofa",
                    x: ox + 2.3 * s,
                    y: oy + 1.1 * s,
                    angleRad: 0
                }),
                new FurnitureItem({
                    templateId: "bed_double",
                    name: "Кровать 2-сп.",
                    widthM: 1.6,
                    depthM: 2.0,
                    shape: "bed",
                    x: ox + 1.8 * s,
                    y: oy + 5.5 * s,
                    angleRad: 0
                })
            ]
        };
    }

    return null;
}

export function exportPlanJson(projectName, state) {
    return JSON.stringify(
        {
            version: 1,
            name: projectName || "Без названия",
            scalePxPerMeter: state.scalePxPerMeter,
            rooms: state.rooms,
            wallLinks: state.wallLinks,
            furniture: state.furniture
        },
        null,
        2
    );
}

export function parseImportedPlan(rawText) {
    const data = JSON.parse(rawText);
    return {
        projectName: typeof data.name === "string" ? data.name : "Импорт",
        rooms: Array.isArray(data.rooms)
            ? data.rooms.map((r) => new Room(r))
            : [],
        wallLinks: Array.isArray(data.wallLinks) ? data.wallLinks : [],
        furniture: Array.isArray(data.furniture)
            ? data.furniture.map((f) => new FurnitureItem(f))
            : []
    };
}