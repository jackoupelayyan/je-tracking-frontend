/**
 * JE Tracking Design — every reusable component, in one place.
 *
 *   import { Button, GlassPanel, StatPanel, BentoStage, useToast } from '../design'
 *
 * Live gallery (dev only): run `npm run dev` and open http://localhost:5173/design
 * Usage guide: src/design/README.md
 */

// Building blocks
export { Button, IconButton, Field, Input, Textarea, Select, Switch, SegmentedControl, Badge, GlassPanel, toneColor } from './primitives'
export type { ButtonProps, ButtonVariant, ButtonSize, Tone } from './primitives'

// Data display: numbers, charts, stat cards
export {
  AnimatedNumber, ChangeBadge, halfChange, Sparkline, AreaChart, Ring, MiniBars, ProgressRows, PanelHeader, StatPanel,
} from '../components/glass/charts'
export type { Series } from '../components/glass/charts'
export { StatusBadge, STATUS, STATUS_ORDER, PROGRESS_STEPS } from '../lib/status'
export { default as Avatar } from '../components/Avatar'

// Feedback & states
export { default as Modal, ConfirmModal } from '../components/Modal'
export { ToastProvider, useToast } from '../components/Toast'
export {
  Spinner, ErrorBanner, EmptyState, Skeleton, SkeletonList, PageHeader, StatCard, CopyButton, CountUp, useCountUp,
} from '../components/ui'

// Layout & motion
export { default as AppShell, RANGES } from '../components/AppShell'
export type { NavItem, Range } from '../components/AppShell'
export { default as BentoStage } from '../components/BentoStage'
export type { PanelSpec, Span } from '../components/BentoStage'
export { default as GlowBackground } from '../components/GlowBackground'
export { default as NotificationBell } from '../components/NotificationBell'
export { default as Logo, JEMonogram } from '../components/Logo'
export { default as IntroSplash, BRAND, shouldPlayIntro, resetIntro } from '../components/IntroSplash'
export { default as RunawayButton } from '../components/RunawayButton'
export type { RunawayButtonProps, RunawayPhase } from '../components/RunawayButton'
export { gsap, Flip, prefersReducedMotion } from '../lib/motion'

// Themes
export { ThemeProvider, useTheme, THEMES } from '../lib/theme'
export type { ThemeId } from '../lib/theme'

// Helpers
export { formatDate, formatDateTime, timeAgo, isOverdue, trackingUrl } from '../lib/format'
export { ROLE_META, ORG_ROLES, canManageOrders, canManageTeam, initials } from '../lib/roles'
