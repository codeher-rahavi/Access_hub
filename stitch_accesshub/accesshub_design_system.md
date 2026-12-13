---
name: "Deep Teal Campus"
description: "A crisp, trustworthy academic SaaS design system built around deep sea teal, burnt sienna accents, and flat tonal layers for student-to-student resource sharing."
---

## Overview

AccessHub's visual language is designed for university students who want a fast, reliable, and approachable place to share digital study materials and lend physical textbooks or handwritten notes. The personality is **calm, scholarly, and peer-trusted**—balancing the structure of a modern SaaS catalog with the warmth of a campus library.

The design style pairs **minimalist tonal layering** with **soft tactile surfaces**: crisp 1px hairline outlines, subtle surface-container steps, and restrained burnt sienna highlights that draw attention to due dates, borrowing requests, and reputation signals without visual noise.

## Colors

The palette anchors on **Deep Sea Teal** (`#004349` / `#0F5C63`) for primary actions, active navigation, and institutional trust, paired with **Burnt Sienna** (`#A23E18`) as a warm secondary accent for physical lending states, due-date reminders, and peer highlights.

- **Primary:** Deep sea teal signals reliability, academic focus, and verified campus access.
- **Secondary:** Burnt sienna highlights time-sensitive lending actions, physical book availability, and reputation badges.
- **Surfaces:** Cool-tinted off-white neutrals (`#F8FAFA` to `#ECEEEE`) separate filters, cards, and modals without heavy shadows.
- **Semantic Status:** Emerald green (`#157347`), warm amber (`#B45309`), and crimson (`#BA1A1A`) communicate availability, upcoming return dates, and overdue states—always paired with an icon or text label.

```yaml
colors:
  success: "#157347"
  on-success: "#FFFFFF"
  success-container: "#D1FAE5"
  on-success-container: "#065F46"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#004349"
    on-primary: "#FFFFFF"
    primary-container: "#0F5C63"
    on-primary-container: "#CAF9FF"
    secondary: "#A23E18"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDBCF"
    on-secondary-container: "#6F2000"
    tertiary: "#5C310E"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDCC6"
    on-tertiary-container: "#4E2504"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8FAFA"
    on-background: "#191C1D"
    surface: "#F8FAFA"
    surface-dim: "#D8DADA"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F4F4"
    surface-container: "#ECEEEE"
    surface-container-high: "#E6E8E8"
    surface-container-highest: "#E1E3E3"
    on-surface: "#191C1D"
    surface-variant: "#DBE4E5"
    on-surface-variant: "#3F484A"
    outline: "#6F797A"
    outline-variant: "#BFC8C9"
    inverse-surface: "#2E3131"
    inverse-on-surface: "#EFF1F1"
    inverse-primary: "#90D1D9"
  dark:
    primary: "#90D1D9"
    on-primary: "#00363B"
    primary-container: "#0F5C63"
    on-primary-container: "#CAF9FF"
    secondary: "#FFB59C"
    on-secondary: "#5C1900"
    secondary-container: "#852A03"
    on-secondary-container: "#FFDBCF"
    tertiary: "#FCB88B"
    on-tertiary: "#4E2504"
    tertiary-container: "#784723"
    on-tertiary-container: "#FFDCC6"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111414"
    on-background: "#E1E3E3"
    surface: "#111414"
    surface-dim: "#111414"
    surface-bright: "#363A3A"
    surface-container-lowest: "#0B0F0F"
    surface-container-low: "#191C1D"
    surface-container: "#1D2021"
    surface-container-high: "#272B2B"
    surface-container-highest: "#323536"
    on-surface: "#E1E3E3"
    surface-variant: "#3F484A"
    on-surface-variant: "#BFC8C9"
    outline: "#899294"
    outline-variant: "#3F484A"
    inverse-surface: "#E1E3E3"
    inverse-on-surface: "#2E3131"
    inverse-primary: "#21676F"
```

## Typography

AccessHub pairs **Space Grotesk** for technical, confident headings with **Inter** for high-legibility body copy and UI controls, and **JetBrains Mono** for course codes, ISBNs, file sizes, and return dates. All numeric metrics, reputation scores, and dates use `tabular-nums` for clean vertical scanning.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Space Grotesk"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts use a **Fixed-Max-Width Grid** (max `1360px` centered container) with a sticky top navigation bar (`64px` height), a `240px` left filter rail on discovery views, and a 3-column resource catalog grid (`16px` gutters) that collapses cleanly to 2 columns on tablet (`768px`) and 1 column on mobile (`390px`). A strict `4px` base grid drives all component padding and page rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

AccessHub uses **tonal surface layering** paired with **low-contrast hairline outlines** (`outline-variant` at 1px) instead of drop shadows. The page canvas sits on `surface` (`#F8FAFA`), filter rails and secondary panels sit on `surface-container-low` (`#F2F4F4`), and interactive resource cards sit on `surface-container-lowest` (`#FFFFFF`) with a crisp 1px border. Hovering an interactive card subtly shifts its border to `outline` rather than lifting with heavy shadows.

## Shapes

The system uses **Soft Tactile** geometry: `10px` (`rounded-md`) on resource cards, `12px` (`rounded-lg`) on panels and modals, `8px` (`rounded`) on buttons and inputs, and `9999px` (`rounded-full`) on status chips, format tags, and user avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. Interactive controls (filter chips, buttons, card hover borders) respond within `120ms` using `ease-out`, while panels and drawers enter over `220ms` with a decelerating curve. Nothing loops or bounces. All animations respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and color properties.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, peer-to-peer, and practical—never bureaucratic or overly casual.
- **Capitalisation:** Sentence case for headings, buttons, tabs, and filter labels; uppercase monospace only for official course codes (`CS 301`, `BIO 214`).
- **Terminology:** Always use **Resource** (not "Item" or "Asset"), **Lender** and **Borrower** (not "Seller/Buyer"), **Borrow Request** (not "Order"), and **Reputation** (not "Karma" or "Points").
- **Button and action labels:** Verb-first outcome labels such as `Request Borrow`, `Open PDF`, `Ask AI Tutor`, `Share Resource`, and `Send Message`.
- **Empty & error states:** Explain what is missing and offer one clear next action (e.g., *"No resources match these filters. Clear filters to browse all campus materials."*).
- **Numbers & dates:** Use `tabular-nums` for all dates (`Dec 14`), durations (`7 days`), and reputation scores (`4.9 ★ · 18 loans`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
