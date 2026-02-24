# Job Notification App — Design System

Premium B2C design system foundation. Calm, intentional, coherent, confident.

## Philosophy

- No gradients, glassmorphism, neon colors, or animation noise
- Maximum 4 colors across the entire UI
- Spacing scale only: 8px, 16px, 24px, 40px, 64px
- Serif headings, clean sans-serif body
- Porsche-inspired motion: swift, subtle, purposeful

## Files

| File | Purpose |
|------|---------|
| `tokens.css` | Colors, spacing, typography, motion variables |
| `base.css` | Reset and base styles |
| `typography.css` | Heading and body text classes |
| `motion.css` | Transition and animation utilities |
| `layout.css` | Top bar, context header, workspace, footer |
| `components.css` | Buttons, badges, cards, inputs, states |
| `index.css` | Main entry — imports all above |

## Layout Structure

```
[Top Bar]        — App name | Step X / Y | Status badge
[Context Header] — Large serif headline + subtext
[Primary 70%]    — Main workspace
[Secondary 30%]  — Step explanation, prompts, actions
[Proof Footer]   — Checklist: UI Built, Logic, Test, Deployed
```

## Usage

```html
<link rel="stylesheet" href="design-system/index.css">
```

Use classes from `typography.css`, `layout.css`, and `components.css` as documented in each file.
