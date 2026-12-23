# shared/ui and shared/components

Reuse these before writing a new element. The control height is `--ctl-h` (28 px) and a header bar is `--bar-h` (`--ctl-h` + 2 × `--bar-pad`, 36 px).

## shared/ui (controls)

| Component | Use it for |
| --- | --- |
| `Button` | Any text button. `variant`: `default`, `primary`, `soft`, `danger`, `ghost`. Returns a promise from `@click` and it shows the three dots until it ends. |
| `IconButton` | A square icon-only button (toolbars, headers, rails). |
| `RingButton` | The round icon button with a progress ring. |
| `TextField` | One-line text, number or search field. `invalid` marks an error, `bare` removes border and background inside a composite control. |
| `TextArea` | The multi-line version of `TextField`. |
| `Select` | The combobox: button trigger, popover list, keyboard and ARIA. |
| `Segmented` | Single choice among a few options (text size, score 1–5): radiogroup, selected shown with the on step, arrow keys. `fill` makes equal columns. |
| `Switch` | The two-state switch (`v-model`, optional icon on the knob). |
| `MenuItem` | A row of a menu or option list, with the selected background. |
| `Icon` | Every icon (names in `icons.ts`). |
| `Spinner` | Loading that is not AI: three pulsing dots. |
| `AiSparkles` | Only for the AI working (thinking, answering, suggestions). |

`native-controls.test.ts` fails when a new `<input>`, `<select>`, `<textarea>` or `<button>` is written outside this folder. Its lists hold the explained exceptions.

## shared/components (blocks)

| Component | Use it for |
| --- | --- |
| `PanelSection` | A collapsible section of a panel (chevron, icon, label, count). |
| `EmptyState`, `LoadingState` | The empty and loading content of a panel. |
| `EntityChip` | A belief, intention, event, message, action or plan as a chip. |
| `SourceChip` | A file with lines, or a snippet, of an agent's source code (the `<>` chip). |
| `AgentTag`, `CycleLink` | An agent (dot and name) and a cycle number link. |
| `DialogHeader` | The header of a dialog or popover: title, optional icon and count, close button. |
| `Count`, `StatusDot`, `Notice`, `SettingRow` | The small counter, the agent activity dot, the boxed notice (`rounded` when loose) and a settings row (label left, control right). |
| `AgentFilter`, `MoreDialog` | The agent filter and the "more" list dialog. |
| `ConnectionBanner`, `ChangeBadge`, `ResizeHandle`, `AppHeader` | The connection warning, the new/removed badge, the drag handle and the top bar. |

## Still repeated as classes (not components yet)

`mi-ph` panel and window headers with custom content (PanelHeader, chat, Life cycle, Reasoning windows), `mi-pop` popover surfaces (each with its own position and content). Extract when a second place needs the same behavior.

## Actuator rules (size, color, icons)

One height: every actuator (button, icon button, field, select, switch, tab, menu row) is `--ctl-h` tall, **28 px**, the size measured on the sidebar buttons. No component, tab or screen sets its own height: the rule is in the token, `actuator-sizes.test.ts` fails on a fixed pixel height on an actuator, and bars are `--bar-h` = `--ctl-h` + 2 × `--bar-pad` (4 px around).

Neutral scale: **eleven values** per theme, nothing else is a gray of its own (the old names are aliases without a value). Text at least 4.5:1 on every step (`tokens.contrast.test.ts`).

| Group | Token | Light | Dark | Use |
| --- | --- | --- | --- | --- |
| surface | `--bg-main` | #f5f5f5 | #0a0a0a | page, code areas, snippets (`--bg-code`, `--bg-codebox`, `--bg-snippet` are aliases) |
| surface | `--bg-card` | #ffffff | #121212 | panels, header and rails (`--bg-chrome`) |
| surface | `--bg-float` | #ffffff | #1a1a1a | popovers, dialogs |
| border | `--bd` | #ececec | #1b1b1b | structural border: panels, header, rails, separators |
| border | `--bd-float` | #dddddd | #2a2a2a | popovers, menus, dialogs, and the border of a control when it needs one (invalid, focus) |
| text | `--text` | #1b1b1b | #ededed | main text, selected label |
| text | `--text-muted` | #4f4f4f | #b1b1b1 | secondary text (unchanged) |
| text | `--text-subtle` | #646464 | #929292 | placeholder-like, disabled, decorative (`--text-faint`) and the scrollbar thumb |
| layer | `--fill` | black .06 | white .07 | rest of button, select and field; hover of a transparent one |
| layer | `--fill-hover` | black .09 | white .11 | hover of a filled button or field |
| layer | `--fill-on` | black .11 | white .13 | pressed, selected (also with hover), toggle on, switch on, open select |

`--st-hover`, `--st-sel`, `--st-sel-hover`, `--st-press`, `--sel-*` and `--ov-*` are aliases of the three layers. Concept tints (belief, goal, plan...) and the danger tint are outside this scale; the map and graph greys (`--g-*`, `--map-*`) too.

A filled actuator is painted as its layer **over `--fill-base`** (`linear-gradient(layer, layer) var(--fill-base, transparent)`), so on a textured background (welcome screen, the All agents map: `.mi-mapbg` sets `--fill-base: var(--bg-main)`) the same final color is opaque and the dots do not show through, in rest, hover and pressed. Set `--fill-base` on any new container with a texture.

Variants: **default** (every button, select, field: the rest step, no border; the border shows only on keyboard focus and on an invalid field); **primary** is only a name and looks like default; **danger** keeps the red tint (`--danger-tint`, text `--danger`); **ghost / icon** is transparent and gets the rest step on hover (icon buttons in bars, rails and headers, actions inside a row); **disabled** keeps the rest step with `--text-subtle` (#636363 light, #a0a0a0 dark) and the not-allowed cursor.

Selection: any `.mi-btn`, tab, Settings menu item, zoom or header button with `aria-pressed`, `aria-checked`, `aria-selected` or `aria-current` shows the selected step (also on hover) by one CSS rule, soft on purpose: the selected label uses `--text` and the unselected ones in a group `--text-muted`; `Segmented` is the component for single choice (radiogroup, arrows move the choice). A test fails if the rule loses an attribute.

Icons: one size in actuators, `--ic` = 14 px, applied by CSS to any icon inside a button, tab, menu row or select (a `size` prop does not change it there). An icon-only button is a square of `--ctl-h` with the icon centered. A button with text has the side margin `--ctl-pad-x` (12 px) and the gap `--ctl-gap` (4 px) between icon and label, in `Button`, tabs, the Settings menu and menu rows.

Exceptions left: the inline cycle link inside a text line (`mi-cyclink`, `mi-iterbtn`) follows the line height; chips are not actuators; the chat composer and the progress slider are native controls.

## Type scale

Six sizes, all multiplied by `--font-scale` (the Text size setting). `font-sizes.test.ts` fails on any font size outside them.

| Token | px | Use |
| --- | --- | --- |
| `--fs-caption` | 11 | small captions, counters, chip details |
| `--fs-small` | 12 | buttons, fields, chips, most secondary text |
| `--fs-body` | 13 | body text, tabs, menus, the chat |
| `--fs-lead` | 15 | emphasised text, dialog titles |
| `--fs-title` | 20 | headings (welcome and similar) |
| `--fs-display` | 32 | the big hello of the welcome screen |

## Spacing, radius, elevation, layers and weight

Each has a test in `design-tokens.test.ts` that fails on any value outside the tokens.

| Scale | Tokens | Notes |
| --- | --- | --- |
| Spacing | `--sp-4` 4, `--sp-8` 8, `--sp-12` 12, `--sp-16` 16, `--sp-24` 24, `--sp-32` 32 | `--sp-2` (2 px) only for hairlines: the gap of tight rows and thin separators. Negative margins are `calc(var(--sp-N) * -1)`. `--bar-pad`, `--ctl-pad-x` and `--ctl-gap` are derived from these. |
| Radius | `--r-sm` 4, `--r-md` 6 (actuators and chips), `--r-lg` 10 (panels, windows, cards) | Also `0` and `50%` (circles, dots, the switch). No pill (999px). |
| Shadow | `--shadow-float` (menus, popovers, floating windows), `--shadow-dialog` (dialogs) | Rings and bars without blur (focus ring, inset lines, accent bars) are not shadows and are allowed. |
| Layers | `--z-base` 0, `--z-raised` 2, `--z-sticky` 6, `--z-panel` 100, `--z-popover` 200, `--z-dialog` 300, `--z-toast` 400, `--z-tour` 500 | `0` and `-1` for decor below content. A scrim is `calc(var(--z-X) - 1)`. Floating windows add their raise counter: `calc(var(--z-panel) + n)`. |
| Weight | `--fw-regular` 400, `--fw-medium` 500, `--fw-strong` 600 | `b`, `strong` and `th` are strong. |

Exceptions: `margin-top: -6px` on the slider thumb (centres a 14 px thumb on a 2 px track) and `padding: 0.12` of `fitView` (a ratio, not a length).

## Motion, line height, opacity and color

| Scale | Tokens |
| --- | --- |
| Duration | `--dur-fast` 120 ms, `--dur` 200 ms, `--dur-slow` 400 ms, one curve `--ease` |
| Line height | `--lh-none` 1 (icons, counters), `--lh-snug` 1.4, `--lh-body` 1.5 |
| Opacity | `--op-faint` .3, `--op-dim` .6, `--op-soft` .9, plus 0 and 1 |
| Color | Only in `tokens.css`; `#000` and `#fff` stay for SVG masks |
