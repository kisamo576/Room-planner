export const FURNITURE_CATEGORIES = [
    {
        id: "bedroom",
        title: "Спальня",
        items: [
            { id: "bed_single", name: "Кровать 1-сп.", widthM: 0.9, depthM: 2.0, shape: "bed" },
            { id: "bed_15", name: "Кровать 1.5-сп.", widthM: 1.4, depthM: 2.0, shape: "bed" },
            { id: "bed_double", name: "Кровать 2-сп.", widthM: 1.6, depthM: 2.0, shape: "bed" },
            { id: "nightstand", name: "Тумба прикр.", widthM: 0.45, depthM: 0.4, shape: "rect" }
        ]
    },
    {
        id: "living",
        title: "Гостиная",
        items: [
            { id: "sofa_2", name: "Диван 2-мест.", widthM: 1.6, depthM: 0.9, shape: "sofa" },
            { id: "sofa_3", name: "Диван 3-мест.", widthM: 2.2, depthM: 0.95, shape: "sofa" },
            { id: "sofa_bed", name: "Диван-кровать", widthM: 2.0, depthM: 1.05, shape: "sofa" },
            { id: "sofa_corner", name: "Угловой диван", widthM: 2.6, depthM: 1.65, shape: "l_sofa" },
            { id: "armchair", name: "Кресло", widthM: 0.85, depthM: 0.85, shape: "armchair" },
            { id: "tv_stand", name: "Тумба под ТВ", widthM: 1.6, depthM: 0.42, shape: "rect" },
            { id: "tv_wall", name: "ТВ-зона", widthM: 1.8, depthM: 0.35, shape: "rect" }
        ]
    },
    {
        id: "tables_chairs",
        title: "Столы и стулья",
        items: [
            { id: "desk", name: "Письменный стол", widthM: 1.2, depthM: 0.65, shape: "table" },
            { id: "desk_corner", name: "Угловой стол", widthM: 1.4, depthM: 1.2, shape: "table" },
            { id: "bar_counter", name: "Барная стойка", widthM: 1.4, depthM: 0.45, shape: "rect" },
            { id: "dining_rect", name: "Обеденный стол", widthM: 1.6, depthM: 0.9, shape: "table" },
            { id: "dining_round", name: "Круглый стол", widthM: 1.1, depthM: 1.1, shape: "round_table" },
            { id: "coffee_round", name: "Журнальный круг", widthM: 0.65, depthM: 0.65, shape: "round_table" },
            { id: "chair", name: "Стул", widthM: 0.45, depthM: 0.45, shape: "chair" }
        ]
    },
    {
        id: "storage",
        title: "Хранение",
        items: [
            { id: "wardrobe_sliding", name: "Шкаф-купе", widthM: 1.8, depthM: 0.6, shape: "wardrobe" },
            { id: "wardrobe", name: "Шкаф", widthM: 1.0, depthM: 0.6, shape: "wardrobe" },
            { id: "hanger", name: "Вешалка/шкаф", widthM: 0.7, depthM: 0.45, shape: "wardrobe" },
            { id: "shoe_rack", name: "Обувница", widthM: 0.8, depthM: 0.3, shape: "rect" },
            { id: "dresser", name: "Комод", widthM: 1.2, depthM: 0.45, shape: "rect" },
            { id: "rack", name: "Стеллаж", widthM: 0.8, depthM: 0.35, shape: "rect" }
        ]
    },
    {
        id: "kitchen",
        title: "Кухня и техника",
        items: [
            { id: "kitchen_base", name: "Шкаф кухонный", widthM: 0.6, depthM: 0.6, shape: "rect" },
            { id: "sink_kitchen", name: "Мойка", widthM: 0.6, depthM: 0.6, shape: "sink" },
            { id: "stove", name: "Плита", widthM: 0.6, depthM: 0.6, shape: "stove" },
            { id: "fridge", name: "Холодильник", widthM: 0.6, depthM: 0.65, shape: "rect" },
            { id: "washer", name: "Стиральная маш.", widthM: 0.6, depthM: 0.55, shape: "washer" }
        ]
    },
    {
        id: "bathroom",
        title: "Санузел",
        items: [
            { id: "bath", name: "Ванна", widthM: 1.7, depthM: 0.75, shape: "bath" },
            { id: "shower", name: "Душ", widthM: 0.9, depthM: 0.9, shape: "shower" },
            { id: "toilet", name: "Унитаз", widthM: 0.38, depthM: 0.65, shape: "toilet" },
            { id: "washbasin", name: "Раковина", widthM: 0.6, depthM: 0.48, shape: "sink" }
        ]
    }
];

export function findFurnitureTemplate(templateId) {
    for (const cat of FURNITURE_CATEGORIES) {
        const found = cat.items.find((item) => item.id === templateId);
        if (found) return { ...found, categoryId: cat.id, categoryTitle: cat.title };
    }
    return null;
}