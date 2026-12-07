---
name: "LifeOS — Obsidian Violet"
description: "Dark-first desktop productivity OS featuring an almost-black obsidian canvas, deep violet ambient gradients, crisp white typography, and glowing purple focus accents."
---

## Overview

LifeOS is a calm, high-contrast personal operating system for Windows desktop (1440×900) that unifies daily planning, tasks, projects, study, notes, and AI assistance inside a single obsidian-black workspace. The visual language is strictly dark-first, anchored by an almost-black canvas (`#080809`), low-contrast dark-grey card surfaces, and signature violet-to-purple ambient lighting that draws attention only to what matters right now.

**Do's and Don'ts:**
- **Do** preserve the `#080809` obsidian background, `#141418` dark card surfaces, and signature purple (`#732EE4` / `#9D5CFF`) active highlights across every screen.
- **Do** use subtle hairline borders (`outline`) and soft purple ambient glows around selected or primary AI cards.
- **Do** keep typography crisp, minimal, and uncrowded with generous negative space.
- **Don't** use blue accents, bright colorful charts, white backgrounds, excessive glassmorphism (`backdrop-blur`), or generic SaaS dashboard clutter.

## Colors

The palette is built around an almost-black `#080809` ground and subtle dark-grey card tiers, punctuated by a rich violet primary (`#732EE4`) and luminous purple highlight (`#9D5CFF`). Status colors are reserved strictly for semantic states.

```yaml
colors:
  primary: "#732EE4"
  on-primary: "#FFFFFF"
  primary-bright: "#9D5CFF"
  on-primary-bright: "#080809"
  primary-container: "#2E1065"
  on-primary-container: "#EDE0FF"
  secondary: "#A476FF"
  on-secondary: "#080809"
  background: "#080809"
  on-background: "#F4F3F7"
  surface: "#0F0F12"
  on-surface: "#F4F3F7"
  surface-card: "#141418"
  on-surface-card: "#F4F3F7"
  surface-elevated: "#1B1B21"
  on-surface-elevated: "#F4F3F7"
  surface-subtle: "#222229"
  on-surface-subtle: "#A19EB0"
  on-surface-muted: "#8B8898"
  outline: "#25252D"
  outline-purple: "#5B21B6"
  inverse-surface: "#F4F3F7"
  inverse-on-surface: "#080809"
  error: "#F87171"
  on-error: "#080809"
  success: "#34D399"
  on-success: "#080809"
  warning: "#FBBF24"
  on-warning: "#080809"
```

## Typography

**Red Hat Text** brings geometric clarity to greetings, section titles, and large metric numerals; **Instrument Sans** handles UI labels, schedules, and body copy with clean legibility; **Spline Sans Mono** formats timestamps, durations, and keyboard shortcuts with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Text"
    fontSize: 48px
    fontWeight: 600
    lineHeight: 54px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Red Hat Text"
    fontSize: 36px
    fontWeight: 500
    lineHeight: 42px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Red Hat Text"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

LifeOS targets a 1440×900 Windows desktop shell structured into a compact left navigation rail (`220px` wide) with a prominent circular purple `+` quick-action button, a fluid central workspace, and an optional contextual right panel (`320px`–`340px` wide) for focus summaries, AI prompts, or detail inspection. Spacing follows a strict `4px` / `8px` grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy is established through subtle tonal stepping from the `#080809` canvas to `#141418` cards and `#1B1B21` elevated panels, paired with 1px low-contrast borders (`#25252D`). Selected items, active navigation pills, the current-time indicator, and the AI Summary card use restrained purple ambient glows (`0 0 24px rgba(115, 46, 228, 0.35)`) rather than heavy drop shadows or frosted-glass blurs.

## Shapes

All cards, navigation pills, and input fields use soft, generous rounding to preserve the tactile feel of the mobile reference while scaling cleanly to desktop proportions.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and understated: hover and active states transition in `150ms` with `ease-out`, while panels and drawers enter in `240ms`. Nothing loops or pulses unless representing an active live timer.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is calm, concise, and personal. Headings use sentence case (`Today's focus`, `Meeting with PM`, `Clean the kitchen`). Action buttons name the concrete outcome (`New Task`, `Ask LifeOS`, `Get Started`). Timestamps use 24-hour `HH:MM` format (`07:00 - 08:00`, `11:00 - 12:00`) with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
