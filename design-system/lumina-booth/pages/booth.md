# Booth Page Overrides

> **PROJECT:** Lumina Booth
> **Generated:** 2026-12-04 21:36:52
> **Page Type:** General

> ⚠️ **IMPORTANT:** Rules in this file **override** the Master file (`design-system/MASTER.md`).
> Only deviations from the Master are documented here. For all other rules, refer to the Master.

---

## Page-Specific Rules

### Layout Overrides

- **Max Width:** 1200px (standard)
- **Layout:** Full-width sections, centered content

### Spacing Overrides

- No overrides — use Master spacing

### Typography Overrides

- No overrides — use Master typography

### Color Overrides

- No overrides — use Master colors

### Component Overrides

- Avoid: Mark decorative flights essential: true or start a requestAnimationFrame camera loop regardless of the motion setting

---

## Page-Specific Components

- No unique components for this page

---

## Recommendations

- Effects: Large sections (48px+ gaps), animated patterns, bold hover (color shift), scroll-snap, large type (32px+), 200-300ms
- Maps: Keep MapLibre and Mapbox camera moves non-essential so the library skips them under prefers-reduced-motion; check prefers-reduced-motion yourself for custom loops (globe spin, Leaflet flyTo, deck.gl or Cesium flights) and jump instead of fly; give continuous map animation a pause control
