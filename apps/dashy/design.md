# Design System: LMSTICK Dashboard

**Source**: image (`media_1796228669543_433f29e8.webp`)
**Tokens**: [src/index.css](src/index.css)

## Character

Clean, high clarity school administration portal in a crisp light mode. White structural surfaces (fixed sidebar, top bar, and main student card) sit over a soft cool neutral canvas, anchored by indigo accents for active navigation, tabs, and present codes, plus a deep royal blue pill action button.

## Build mandate

- Keep the exact visual hierarchy of the reference screenshot: left navigation sidebar, sticky top search and user bar, page header with breadcrumb and pill CTA, four tab strip, student identity card, four neutral KPI summary tiles, legend and filter toolbar, and the 31 day by 12 month attendance matrix.
- Source all colors, radii, spacing, and typography from the CSS custom properties in `src/index.css` (`Inter` font, `#f5f6fa` canvas, `#ffffff` surfaces, `#4c4ae6` indigo accent, `#eeedfd` soft accent, `#1338be` deep royal blue pill CTAs).
- Apply this Dashy Official UI design system uniformly across **all** EduManage Pro applications (`apps/dashy`, `apps/desktop`, `apps/admin-portal`, `apps/licensing-portal`, `apps/mobile`, and `apps/marketing`).
- Provide full keyboard accessibility, focus visible rings, and responsive mobile drawer / horizontal table scrolling.
