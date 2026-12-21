import { cloneElement, forwardRef, isValidElement, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Loader2, type LucideIcon } from 'lucide-react'

/* Building blocks of the JE Tracking design. They wrap the CSS classes in src/index.css
   (.btn-*, .input, .label, .glass) so every screen looks the same and follows the theme. */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ── Button ──────────────────────────────────────────────────────────────────

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger',
}
const SIZE: Record<ButtonSize, string> = { sm: 'px-3 py-1.5 text-xs', md: '', lg: 'px-5 py-3 text-[15px]' }

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Icon shown before the text. */
  icon?: LucideIcon
  /** Shows a spinner and disables the button. */
  loading?: boolean
  fullWidth?: boolean
}

/** `<Button variant="primary" icon={Plus}>New order</Button>` */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon: Icon, loading = false, fullWidth = false, className, children, disabled, type = 'button', ...rest }, ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={cx(VARIANT[variant], SIZE[size], fullWidth && 'w-full', className)} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  )
})

/** Square icon-only button. `label` is required: it is the accessible name and the tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'icon' | 'children'> & { icon: LucideIcon; label: string; glass?: boolean }>(
  function IconButton({ icon: Icon, label, glass = false, variant = 'ghost', className, type = 'button', ...rest }, ref) {
    return (
      <button ref={ref} type={type} aria-label={label} title={label}
        className={cx(glass ? 'glass flex h-10 w-10 items-center justify-center text-slate-500 transition hover:text-slate-900' : cx(VARIANT[variant], 'p-2'), className)} {...rest}>
        <Icon className="h-[18px] w-[18px]" />
      </button>
    )
  },
)

// ── Form fields ─────────────────────────────────────────────────────────────

/**
 * Label + control + hint/error, wired for accessibility (the control gets the id, aria-invalid
 * and aria-describedby automatically).
 * `<Field label="Email" hint="We never share it"><Input type="email" /></Field>`
 */
export function Field({ label, hint, error, required, children, className }: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; required?: boolean }>
  className?: string
}) {
  const id = useId()
  const noteId = `${id}-note`
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id ?? id,
        required: children.props.required ?? required,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': hint || error ? noteId : undefined,
      })
    : children
  return (
    <div className={className}>
      <label className="label" htmlFor={children.props.id ?? id}>{label}{required && ' *'}</label>
      {control}
      {(error || hint) && (
        <p id={noteId} className={cx('mt-1 text-xs', error ? 'font-medium' : 'text-slate-400')} style={error ? { color: 'var(--neg)' } : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }>(
  function Input({ icon: Icon, className, ...rest }, ref) {
    if (!Icon) return <input ref={ref} className={cx('input', className)} {...rest} />
    return (
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input ref={ref} className={cx('input pl-9', className)} {...rest} />
      </div>
    )
  },
)

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cx('input resize-none', className)} {...rest} />
  },
)

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { options?: { value: string; label: string }[] }>(
  function Select({ className, options, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cx('input', className)} {...rest}>
        {options ? options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>) : children}
      </select>
    )
  },
)

/** On/off toggle. `<Switch checked={on} onChange={setOn} label="Chat" />` */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={(e) => { e.preventDefault(); onChange(!checked) }}
      className={cx('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50', checked ? 'bg-blue-600' : 'bg-slate-300')}>
      <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(.2,.9,.3,1.2)]', checked ? 'translate-x-[22px]' : 'translate-x-0.5')}
        style={{ backgroundColor: '#fff' }} />
    </button>
  )
}

/** Small pill switcher, e.g. Both / Created / Delivered. */
export function SegmentedControl<T extends string>({ value, onChange, options, label }: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  /** Accessible name of the group. */
  label: string
}) {
  return (
    <div className="flex w-fit rounded-xl border border-white/[.08] bg-white/[.03] p-0.5 text-xs font-medium" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-[10px] px-2.5 py-1 transition', value === o.value ? 'bg-white/10 text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-700')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ── Badges & surfaces ───────────────────────────────────────────────────────

export type Tone = 'accent' | 'cyan' | 'pink' | 'amber' | 'positive' | 'negative' | 'neutral'
const TONE: Record<Tone, string> = {
  accent: 'var(--accent)', cyan: 'var(--accent-2)', pink: 'var(--accent-3)', amber: 'var(--accent-4)',
  positive: 'var(--pos)', negative: 'var(--neg)', neutral: '#AEB4CF',
}

/** Small tinted pill. `<Badge tone="positive" dot>Paid</Badge>` */
export function Badge({ tone = 'accent', dot = false, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  const c = TONE[tone]
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', className)}
      style={{ color: `color-mix(in oklab, ${c} 75%, white)`, background: `color-mix(in srgb, ${c} 15%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c} 28%, transparent)` }}>
      {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />}
      {children}
    </span>
  )
}

/** A glass panel. Use `hover` for a 2px lift, `padded` for the standard 20px padding. */
export function GlassPanel({ children, className, hover = false, padded = true, as: Tag = 'section' }: {
  children: ReactNode
  className?: string
  hover?: boolean
  padded?: boolean
  as?: 'section' | 'div' | 'article' | 'aside'
}) {
  return <Tag className={cx('glass', hover && 'glass-hover', padded && 'p-5', className)}>{children}</Tag>
}

/** Colour of a tone as a CSS value, for charts or custom styles. */
export const toneColor = (tone: Tone) => TONE[tone]
