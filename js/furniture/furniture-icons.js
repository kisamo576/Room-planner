export function getFurnitureIconSvg(shape) {
    switch (shape) {
        case "bed":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="3" y="3" width="30" height="22" rx="2.5"/>
            <rect x="5" y="5" width="26" height="4" rx="1" fill="currentColor" opacity="0.25"/>
            <rect x="6" y="11" width="10" height="6" rx="1.2"/>
            <rect x="20" y="11" width="10" height="6" rx="1.2"/>
            <line x1="3" y1="19" x2="33" y2="19" stroke-dasharray="2 2"/>
          </svg>`;
        case "sofa":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="3" y="6" width="30" height="16" rx="2.5"/>
            <rect x="3" y="6" width="30" height="5" rx="1.5" fill="currentColor" opacity="0.25"/>
            <rect x="3" y="6" width="5" height="16" rx="1.5" fill="currentColor" opacity="0.2"/>
            <rect x="28" y="6" width="5" height="16" rx="1.5" fill="currentColor" opacity="0.2"/>
            <line x1="18" y1="11" x2="18" y2="22" opacity="0.5"/>
          </svg>`;
        case "l_sofa":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M3 5h30v19H22v-10H3V5z" fill="currentColor" opacity="0.12"/>
            <path d="M3 5h30v19H22v-10H3V5z"/>
            <line x1="3" y1="9" x2="33" y2="9" stroke-width="1.4" opacity="0.6"/>
          </svg>`;
        case "armchair":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="8" y="5" width="20" height="18" rx="3"/>
            <rect x="8" y="5" width="20" height="5" rx="1.5" fill="currentColor" opacity="0.25"/>
            <rect x="8" y="5" width="4.5" height="18" rx="1.5" fill="currentColor" opacity="0.2"/>
            <rect x="23.5" y="5" width="4.5" height="18" rx="1.5" fill="currentColor" opacity="0.2"/>
          </svg>`;
        case "table":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="4" y="6" width="28" height="16" rx="2"/>
            <rect x="7" y="9" width="22" height="10" rx="1" opacity="0.35"/>
            <line x1="12" y1="22" x2="24" y2="22" stroke-width="2.4"/>
          </svg>`;
        case "round_table":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <circle cx="18" cy="14" r="10"/>
            <circle cx="18" cy="14" r="6.5" opacity="0.35"/>
          </svg>`;
        case "chair":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="11" y="6" width="14" height="16" rx="2"/>
            <rect x="11" y="6" width="14" height="4" rx="1" fill="currentColor" opacity="0.3"/>
          </svg>`;
        case "wardrobe":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="4" y="7" width="28" height="14" rx="1.5"/>
            <line x1="4" y1="18" x2="32" y2="18" stroke-width="1.4"/>
            <line x1="18" y1="7" x2="18" y2="18" stroke-dasharray="2 2"/>
            <line x1="11" y1="21" x2="16" y2="21" stroke-width="2.2"/>
            <line x1="20" y1="21" x2="25" y2="21" stroke-width="2.2"/>
          </svg>`;
        case "dresser":
        case "rect":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="4" y="7" width="28" height="14" rx="1.5"/>
            <line x1="4" y1="12" x2="32" y2="12" opacity="0.4"/>
            <line x1="14" y1="21" x2="22" y2="21" stroke-width="2.2"/>
          </svg>`;
        case "stove":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="7" y="4" width="22" height="20" rx="2"/>
            <circle cx="13.5" cy="10" r="2.8"/>
            <circle cx="22.5" cy="10" r="2.8"/>
            <circle cx="13.5" cy="18" r="2.8"/>
            <circle cx="22.5" cy="18" r="2.8"/>
          </svg>`;
        case "sink":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="6" y="5" width="24" height="18" rx="2"/>
            <rect x="10" y="9" width="16" height="11" rx="2" fill="currentColor" opacity="0.15"/>
            <circle cx="18" cy="14.5" r="1.4" fill="currentColor"/>
            <line x1="18" y1="5" x2="18" y2="9" stroke-width="2"/>
          </svg>`;
        case "washer":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="7" y="4" width="22" height="20" rx="2"/>
            <circle cx="18" cy="15" r="5.5"/>
            <line x1="10" y1="8" x2="26" y2="8" stroke-dasharray="2 2"/>
          </svg>`;
        case "bath":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="3" y="6" width="30" height="16" rx="4"/>
            <rect x="6" y="9" width="24" height="10" rx="3" fill="currentColor" opacity="0.15"/>
            <circle cx="27" cy="14" r="1.3" fill="currentColor"/>
          </svg>`;
        case "shower":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="8" y="4" width="20" height="20" rx="2"/>
            <line x1="8" y1="4" x2="28" y2="24" opacity="0.45"/>
            <line x1="28" y1="4" x2="8" y2="24" opacity="0.45"/>
            <circle cx="18" cy="14" r="2" fill="currentColor"/>
          </svg>`;
        case "toilet":
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="11" y="3" width="14" height="6" rx="1.2" fill="currentColor" opacity="0.25"/>
            <ellipse cx="18" cy="17" rx="6.5" ry="7.5"/>
          </svg>`;
        default:
            return `
          <svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="1.6">
            <rect x="6" y="6" width="24" height="16" rx="2"/>
          </svg>`;
    }
}