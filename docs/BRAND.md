# Dayedes — Brand & Design System

Brand: **Dayedes** — contemporary womenswear. Logo is a fine-line handwritten script wordmark
(`/logo-dayedes.png`, black on transparent/white). The identity is quiet luxury: editorial whitespace,
thin rules, restrained motion, photography does the talking.

## Palette (from the supplied brand template)

| Token | Hex | Use |
|---|---|---|
| `--dyd-indigo` | `#1F2A44` | Primary. Headers, buttons, monogram, admin chrome. |
| `--dyd-indigo-700` | `#2B3959` | Hover on indigo surfaces |
| `--dyd-indigo-900` | `#151D30` | Pressed / deep footer |
| `--dyd-sage` | `#A3B18A` | Accent. Badges, success, subtle highlights. |
| `--dyd-sage-600` | `#8B9B72` | Sage hover |
| `--dyd-sage-100` | `#EDF1E6` | Sage tint surface |
| `--dyd-warm-gray` | `#E6E4E1` | Borders, dividers, muted fills |
| `--dyd-warm-gray-50` | `#F7F6F4` | Page background (off-white) |
| `--dyd-charcoal` | `#555857` | Body text secondary |
| `--dyd-ink` | `#141518` | Primary text |
| `--dyd-white` | `#FFFFFF` | Cards, surfaces |
| `--dyd-danger` | `#B3261E` | Errors, destructive |
| `--dyd-warning` | `#B87A2B` | Low stock, pending |
| `--dyd-success` | `#4C6B45` | Approved, paid |

Semantic aliases every component must use (never raw hex in components):
`--color-bg`, `--color-surface`, `--color-surface-alt`, `--color-border`, `--color-border-strong`,
`--color-text`, `--color-text-muted`, `--color-text-inverse`, `--color-primary`, `--color-primary-hover`,
`--color-accent`, `--color-focus`.

## Typography — San Francisco

Requested font is San Francisco. SF is not web-licensed for redistribution, so use the **native system
stack**, which resolves to SF on Apple devices and to the closest neutral grotesque elsewhere:

```css
--font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display",
             "Helvetica Neue", "Segoe UI", Inter, Roboto, Arial, sans-serif;
--font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display",
             "Helvetica Neue", "Segoe UI", Inter, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
```

Scale (fluid, clamp-based):
| Token | Size | Weight | Tracking |
|---|---|---|---|
| `--fs-display` | clamp(2.75rem, 6vw, 4.5rem) | 300 | -0.02em |
| `--fs-h1` | clamp(2rem, 4vw, 3rem) | 300 | -0.02em |
| `--fs-h2` | clamp(1.5rem, 2.6vw, 2rem) | 400 | -0.01em |
| `--fs-h3` | 1.25rem | 500 | -0.01em |
| `--fs-body` | 1rem / 1.65 | 400 | 0 |
| `--fs-sm` | 0.875rem | 400 | 0 |
| `--fs-xs` | 0.75rem | 500 | 0.08em uppercase |
| `--fs-eyebrow` | 0.6875rem | 600 | 0.18em uppercase |

Headings are **light weight (300)** with tight tracking — that is the luxury signal. Nav links, buttons
and labels are uppercase with wide tracking (`0.12em`).

## Space, radius, elevation
```css
--space-1:4px --space-2:8px --space-3:12px --space-4:16px --space-5:24px
--space-6:32px --space-7:48px --space-8:64px --space-9:96px --space-10:128px
--radius-sm:2px --radius-md:4px --radius-lg:8px --radius-pill:999px
--shadow-sm: 0 1px 2px rgba(20,21,24,.06);
--shadow-md: 0 4px 16px rgba(20,21,24,.08);
--shadow-lg: 0 12px 40px rgba(20,21,24,.12);
--container: 1440px; --container-narrow: 880px; --gutter: clamp(16px, 4vw, 48px);
--transition: 220ms cubic-bezier(.4,0,.2,1);
```
Radii are **near-square** (2–4px) — rounded corners cheapen the look. Pills only for chips/badges.

## Storefront rules
- Off-white page (`--dyd-warm-gray-50`), white product cards, 1px `--dyd-warm-gray` hairlines. No heavy shadows.
- Product images `3:4` portrait, `object-fit: cover`, subtle scale(1.03) on hover over 600ms.
- Primary button: indigo fill, white uppercase text, 0 radius→2px, no shadow. Secondary: 1px indigo outline.
- Announcement bar (indigo, 11px uppercase) → header → nav. Header goes sticky + white on scroll.
- Footer: indigo background, sage hairline dividers, 4 link columns + newsletter + copyright/legal line
  pulled from store settings.
- Motion: fade+8px rise on scroll-in, 400ms. Respect `prefers-reduced-motion`.
- Breakpoints: `480 / 768 / 1024 / 1280 / 1600`. Mobile-first. Drawer nav under 1024.

## Admin rules (brand-themed, per user choice)
- Indigo sidebar (`--dyd-indigo-900`), sage active-item indicator, warm-gray-50 content canvas.
- Dense data tables: 40px rows, 13px text, sticky header, zebra off.
- Status pills: pending=warning tint, approved/paid=sage, cancelled/rejected=danger, draft=warm gray.
- Every module is a self-contained folder under `admin/src/modules/<name>/` exporting a route manifest,
  so modules can be added/removed without touching the shell (Medusa-style).

## Accessibility
WCAG 2.1 AA. Visible focus ring `2px solid var(--color-focus)` + 2px offset. All interactive elements
keyboard reachable. Images require `alt`. Form errors announced via `aria-live="polite"`.
Indigo #1F2A44 on white = 13.4:1 ✓. Sage #A3B18A on white = 2.1:1 ✗ — **never use sage for text on white**;
sage is a surface/border/accent colour only, or text on indigo.

## Logo usage
`/logo-dayedes.png` — the script wordmark. Min width 120px. Clear space = cap height on all sides.
On indigo backgrounds use the CSS-inverted variant (`filter: invert(1) brightness(2)`) or the white PNG.
Favicon/monogram: the interlocked "D" mark rendered as SVG in `components/Monogram.jsx`.
