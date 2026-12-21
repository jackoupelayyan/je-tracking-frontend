# JE Tracking Design

Every reusable component of the app, importable from one place:

```tsx
import { Button, GlassPanel, StatPanel, BentoStage, useToast } from '../design' // path relative to your file
```

**See them live:** run `npm run dev` and open <http://localhost:5173/design>. The gallery shows every
component working, with the code to copy and a theme switcher. It exists only in development and is
not part of the production build.

Everything follows the active theme (Violet, Ocean, Emerald, Sunset, Mono) through CSS variables, so
new screens get the right colours automatically. Animations respect *reduced motion*.

---

## Building blocks — `primitives.tsx`

| Component | Use it for | Example |
|---|---|---|
| `Button` | Any action. `variant`: primary · secondary · ghost · danger; `size`: sm · md · lg; `icon`, `loading`, `fullWidth` | `<Button icon={Plus} onClick={add}>New order</Button>` |
| `IconButton` | Icon-only action (`label` = tooltip + screen-reader name); `glass` for the top-bar style | `<IconButton icon={Bell} label="Notifications" glass />` |
| `Field` | Label + control + hint/error; wires `id`, `aria-invalid`, `aria-describedby` for you | `<Field label="Email" error={err}><Input type="email" /></Field>` |
| `Input` | Text input; optional leading `icon` | `<Input icon={Search} placeholder="Search…" />` |
| `Textarea`, `Select` | Multi-line text; dropdown (`options` or children) | `<Select options={[{ value: 'a', label: 'A' }]} />` |
| `Switch` | On/off setting | `<Switch checked={on} onChange={setOn} label="Chat" />` |
| `SegmentedControl` | 2–4 mutually exclusive views | `<SegmentedControl value={v} onChange={setV} label="Series" options={[…]} />` |
| `Badge` | Small tinted label; `tone`: accent · cyan · pink · amber · positive · negative · neutral; `dot` | `<Badge tone="positive" dot>Paid</Badge>` |
| `GlassPanel` | A glass card; `hover` lifts 2px; `padded` (default) adds 20px | `<GlassPanel hover>…</GlassPanel>` |

The same looks are available as CSS classes for plain elements: `.btn-primary`, `.btn-secondary`,
`.btn-ghost`, `.btn-danger`, `.input`, `.label`, `.glass`, `.glass-hover`, `.card`, `.skeleton`.

## Data display

| Component | Use it for |
|---|---|
| `StatPanel` | KPI card: icon, label, % change badge, big counting number, sparkline. Put it in a `GlassPanel padded={false}` or a `BentoStage` panel. Pass `value={null}` while there's no data (shows —). |
| `AnimatedNumber` | A number that counts up (0.8s). `decimals`, `prefix`, `suffix`. |
| `ChangeBadge`, `halfChange(values)` | ▲/▼ % badge; `halfChange` compares the second half of a series with the first. |
| `Sparkline` | Tiny line that draws in. |
| `AreaChart` | Wide line/area chart with grid, axis labels, peak label and hover readout. Several `series`. |
| `Ring` | Progress ring that sweeps to `value` (0–1); put text inside as children. |
| `MiniBars` | Small bars that grow upward; optional `labels` for hover. |
| `ProgressRows` | Labelled horizontal bars that grow from the left (shares of a total). |
| `PanelHeader` | Title + subtitle + right-side slot for a panel. |
| `StatusBadge`, `STATUS`, `STATUS_ORDER` | Order status pill and its colours / labels. |
| `Avatar` | Initials in a colour that stays the same per name; `muted` for inactive. |

**Only show real numbers.** If the data has no history, leave out the sparkline and change badge
rather than inventing them.

## Feedback & states

| Component | Use it for |
|---|---|
| `Modal`, `ConfirmModal` | Dialogs (rendered on `<body>`, close with Esc / outside click). |
| `useToast()` | `toast('Saved')`, `toast('Something failed', 'error')`. |
| `Skeleton`, `SkeletonList` | Loading placeholders shaped like the content. |
| `EmptyState` | Nothing here yet, with an icon and a hint. |
| `ErrorBanner` | A readable error (pair with `errorMessage(err)` from `api/client`). |
| `Spinner`, `CopyButton`, `PageHeader`, `StatCard`, `CountUp` | Smaller helpers. |

## Layout & motion

| Component | Use it for |
|---|---|
| `AppShell` | The whole app frame: floating glass sidebar (drawer on phones; on desktop it can be full, shrunk to an icon rail, or hidden — buttons at the top of the sidebar, Ctrl/⌘+B, remembered per browser), top bar, glow background. Give it `nav`, `active`, `onNavigate`, `title`, `subtitle`, optional `range`/`onRange`, `onSearch`, `actions`. |
| `BentoStage` | A page as a grid of glass panels that **stay mounted** across pages and glide with GSAP Flip when `pageKey` changes. See below. |
| `GlowBackground` | The three drifting glows; `spot` picks where they move. |
| `NotificationBell`, `Logo`, `JEMonogram` | Shared pieces of the frame. |
| `IntroSplash`, `BRAND` | Brand intro played on entering the app (after sign-in, or a new tab). `AppShell` already shows it; change the name or tagline in `BRAND`. `resetIntro()` makes it play again next time. |
| `RunawayButton` | The playful login button: runs from the mouse until the form is valid, tethered to its home. Give it `validCount` (0–2), `phase`, `tamed`, `shakeKey`, `onDodgeLimit`, `onBlocked`. Keyboard, autofill, phones, reduced motion and a 3-dodge limit are handled (see `pages/LoginPage.tsx`). |
| `gsap`, `Flip`, `prefersReducedMotion` | GSAP with Flip registered, for custom animation. |
| `ThemeProvider`, `useTheme`, `THEMES` | Theme state (already provided by `App.tsx`). |

### Adding a new page with `BentoStage`

```tsx
const panels: PanelSpec[] = [
  { id: 'stat-1', span: { lg: 3 }, content: <StatPanel icon={Package} label="Orders" value={total} /> },
  { id: 'chart', span: { lg: 8, md: 2 }, content: <div className="p-5"><PanelHeader title="Trend" /><AreaChart … /></div> },
  { id: 'list', span: { lg: 12, md: 2 }, hover: false, content: <MyList /> },
]
<BentoStage pageKey={tab} panels={panels} />
```

- `span.lg` = columns out of 12 on desktop; `span.md` = 1 or 2 columns on tablets; phones are 1 column.
- `hover: false` for big interactive panels (lists, chat); `className` for a fixed height.
- Up to 10 panels per page. A panel's content fades in after the panels settle, so start content
  animations ~0.35s after mount (the chart components already do).
- Content that reads the URL must not *write* the URL while its page is fading out (see the
  `onChatPage` check in `pages/org/ChatTab.tsx`).
- Don't put a CSS `transition` on `transform` on panels: Flip moves them with `transform`. Hover
  lifts use the separate `translate` property.

## Helpers

`formatDate`, `formatDateTime`, `timeAgo`, `isOverdue`, `trackingUrl`, `ROLE_META`, `ORG_ROLES`,
`canManageOrders`, `canManageTeam`, `initials`, `toneColor`.

## Themes

Themes live in `src/index.css` as CSS variables: `--bg`, `--glow-1..3`, `--accent`, `--accent-2`,
`--accent-3`, `--accent-4`, `--pos`, `--neg`. Tailwind's `blue`, `violet`, `emerald`… utilities are
mapped onto them, so `text-blue-300` means "light main accent" in every theme. To add a theme, add a
`[data-theme="name"]` block in `index.css` and an entry in `THEMES` (`src/lib/theme.tsx`).
