import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { gsap, prefersReducedMotion } from '../../lib/motion'

/** Content fades in ~0.35s after a page change; start drawing then. */
const DELAY = 0.35

// ── Numbers ──────────────────────────────────────────────────────────────────

/** Counts up from 0 (first time) or from the previous value, in 0.8s. */
export function AnimatedNumber({ value, decimals = 0, prefix = '', suffix = '' }: { value: number; decimals?: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const current = useRef({ v: 0 })
  const fmt = (n: number) => `${prefix}${n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) { current.current.v = value; el.textContent = fmt(value); return }
    const first = current.current.v === 0
    const tween = gsap.to(current.current, {
      v: value, duration: 0.8, ease: 'power2.out', delay: first ? DELAY : 0,
      onUpdate: () => { el.textContent = fmt(current.current.v) },
    })
    return () => { tween.kill() }
  }, [value, decimals, prefix, suffix])
  return <span ref={ref} className="tabular">{fmt(0)}</span>
}

export function ChangeBadge({ change }: { change: number | null | undefined }) {
  if (change == null || !Number.isFinite(change)) return null
  const up = change >= 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular"
      style={{
        color: up ? 'var(--pos)' : 'var(--neg)',
        background: `color-mix(in srgb, ${up ? 'var(--pos)' : 'var(--neg)'} 14%, transparent)`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${up ? 'var(--pos)' : 'var(--neg)'} 25%, transparent)`,
      }}
      title="Compared with the previous period of the same length"
    >
      <Icon className="h-3 w-3" />{Math.abs(change).toFixed(change !== 0 && Math.abs(change) < 10 ? 1 : 0)}%
    </span>
  )
}

/** % change between the last half of a series and the half before it; null when there's nothing to compare. */
export function halfChange(values: number[]): number | null {
  if (values.length < 4) return null
  const h = Math.floor(values.length / 2)
  const prev = values.slice(0, h).reduce((a, b) => a + b, 0)
  const cur = values.slice(-h).reduce((a, b) => a + b, 0)
  if (prev === 0) return cur === 0 ? 0 : null
  return ((cur - prev) / prev) * 100
}

// ── Paths ────────────────────────────────────────────────────────────────────

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return ''
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    const t = 0.18
    const lo = Math.min(p1[1], p2[1]), hi = Math.max(p1[1], p2[1])
    const clamp = (v: number) => Math.min(hi, Math.max(lo, v))
    // Flat neighbours keep the segment flat; otherwise clamp so the curve never overshoots the data.
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] === p0[1] ? p1[1] : clamp(p1[1] + (p2[1] - p0[1]) * t)]
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] === p3[1] ? p2[1] : clamp(p2[1] - (p3[1] - p1[1]) * t)]
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`
  }
  return d
}

/** Draws a stroked path from left to right; the fill underneath fades in after it. */
function useDraw(deps: unknown[]) {
  const line = useRef<SVGPathElement>(null)
  const area = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    const l = line.current
    if (!l) return
    if (prefersReducedMotion()) return
    const len = l.getTotalLength()
    gsap.fromTo(l, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut', delay: DELAY, clearProps: 'strokeDasharray,strokeDashoffset' })
    if (area.current) gsap.fromTo(area.current, { opacity: 0 }, { opacity: 1, duration: 0.8, delay: DELAY + 0.35 })
  }, deps)
  return { line, area }
}

export function Sparkline({ values, color = 'var(--accent)' }: { values: number[]; color?: string }) {
  const id = useId()
  const w = 120, h = 36
  const max = Math.max(1, ...values)
  const pts: [number, number][] = values.map((v, i) => [values.length > 1 ? (i / (values.length - 1)) * w : w, h - 3 - (v / max) * (h - 8)])
  const d = smoothPath(pts)
  const { line, area } = useDraw([d])
  if (values.length < 2) return null
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-[120px] overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`sg${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".35" /><stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path ref={area} d={`${d} L ${w} ${h} L 0 ${h} Z`} fill={`url(#sg${id})`} />
      <path ref={line} d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      <circle cx={last[0]} cy={last[1]} r="2.5" fill={color} />
    </svg>
  )
}

export interface Series { name: string; values: number[]; color: string }

/** Wide area chart with grid, axis labels and a hover readout. */
export function AreaChart({ labels, series, height = 230, format = (n: number) => String(n) }: {
  labels: string[]
  series: Series[]
  height?: number
  format?: (n: number) => string
}) {
  const id = useId()
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const padL = 34, padB = 22, padT = 18
  const max = Math.max(1, ...series.flatMap((s) => s.values))
  const niceMax = Math.ceil(max / 4) * 4 || 4
  const n = labels.length
  const x = (i: number) => padL + (n > 1 ? (i / (n - 1)) * (width - padL - 6) : 0)
  const y = (v: number) => padT + (1 - v / niceMax) * (height - padT - padB)
  const paths = useMemo(() => series.map((s) => smoothPath(s.values.map((v, i) => [x(i), y(v)] as [number, number]))),
    [series, width, height, niceMax])
  const peak = series[0] ? series[0].values.indexOf(Math.max(...series[0].values)) : -1
  const every = Math.ceil(n / Math.max(2, Math.floor(width / 70)))

  return (
    <div ref={wrap} className="relative w-full" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={height} className="block overflow-visible"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const i = Math.round(((e.clientX - r.left - padL) / (width - padL - 6)) * (n - 1))
          setHover(i >= 0 && i < n ? i : null)
        }}>
        <defs>
          {series.map((s, k) => (
            <linearGradient key={k} id={`ag${id}${k}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity=".32" /><stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={width} y1={y(niceMax * f)} y2={y(niceMax * f)} stroke="rgba(255,255,255,.06)" strokeDasharray="3 5" />
            <text x={padL - 8} y={y(niceMax * f) + 3} textAnchor="end" className="fill-slate-400 text-[10px] tabular">{format(Math.round(niceMax * f))}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % every === 0 || i === n - 1) && (
          <text key={i} x={x(i)} y={height - 4} textAnchor="middle" className="fill-slate-400 text-[10px]">{l}</text>
        ))}
        {/* Keyed by the data, not the path: resizing reshapes the line without replaying the draw-in. */}
        {series.map((s, k) => <DrawnArea key={`${k}-${s.name}-${s.values.join(',')}`} d={paths[k]} color={s.color} gradient={`url(#ag${id}${k})`} bottom={y(0)} left={x(0)} right={x(n - 1)} />)}
        {peak > 0 && series[0].values[peak] > 0 && hover == null && (
          <g>
            <circle cx={x(peak)} cy={y(series[0].values[peak])} r="4" fill={series[0].color} stroke="var(--bg)" strokeWidth="2" />
            <text x={x(peak)} y={y(series[0].values[peak]) - 10} textAnchor={x(peak) > width - 60 ? 'end' : x(peak) < padL + 50 ? 'start' : 'middle'}
              className="fill-slate-700 text-[10px] font-semibold">Peak · {labels[peak]}</text>
          </g>
        )}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={height - padB} stroke="rgba(255,255,255,.18)" />
            {series.map((s, k) => <circle key={k} cx={x(hover)} cy={y(s.values[hover])} r="4" fill={s.color} stroke="var(--bg)" strokeWidth="2" />)}
          </g>
        )}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute top-1 z-10 rounded-xl border border-white/10 px-3 py-2 text-xs shadow-xl"
          style={{ left: Math.min(Math.max(x(hover) - 70, 0), width - 150), background: 'var(--surface)', backdropFilter: 'blur(12px)' }}>
          <p className="mb-1 font-semibold text-slate-900">{labels[hover]}</p>
          {series.map((s) => (
            <p key={s.name} className="flex items-center gap-2 text-slate-600">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}<b className="ml-auto pl-3 text-slate-900 tabular">{format(s.values[hover])}</b>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function DrawnArea({ d, color, gradient, bottom, left, right }: { d: string; color: string; gradient: string; bottom: number; left: number; right: number }) {
  // Draw in once when mounted (the parent remounts it when the data changes).
  const { line, area } = useDraw([])
  if (!d) return null
  return (
    <>
      <path ref={area} d={`${d} L ${right} ${bottom} L ${left} ${bottom} Z`} fill={gradient} />
      <path ref={line} d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
    </>
  )
}

/** Progress ring that sweeps to `value` (0..1). */
export function Ring({ value, size = 132, stroke = 12, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const id = useId()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const arc = useRef<SVGCircleElement>(null)
  useLayoutEffect(() => {
    const el = arc.current
    if (!el) return
    const target = c * (1 - Math.max(0, Math.min(1, value)))
    if (prefersReducedMotion()) { el.style.strokeDashoffset = String(target); return }
    gsap.fromTo(el, { strokeDashoffset: c }, { strokeDashoffset: target, duration: 1.1, ease: 'power3.out', delay: DELAY })
  }, [value, c])
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`rg${id}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-2)" /><stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={stroke} />
        <circle ref={arc} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#rg${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c} style={{ filter: 'drop-shadow(0 0 8px color-mix(in srgb, var(--accent) 60%, transparent))' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/** Small bars that grow upward one after another. */
export function MiniBars({ values, labels, highlightLast = true }: { values: number[]; labels?: string[]; highlightLast?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const max = Math.max(1, ...values)
  useLayoutEffect(() => {
    const bars = ref.current?.querySelectorAll('[data-bar]')
    if (!bars?.length || prefersReducedMotion()) return
    gsap.fromTo(bars, { scaleY: 0 }, { scaleY: 1, duration: 0.7, ease: 'power3.out', stagger: 0.03, delay: DELAY, transformOrigin: 'bottom' })
  }, [values.join(',')])
  return (
    <div ref={ref} className="flex h-16 items-end gap-1">
      {values.map((v, i) => (
        <div key={i} className="group relative flex h-full flex-1 items-end">
          <div data-bar className="w-full rounded-t-[4px]"
            style={{
              height: `${Math.max(6, (v / max) * 100)}%`,
              background: i === values.length - 1 && highlightLast
                ? 'linear-gradient(180deg, var(--accent-2), var(--accent))'
                : 'linear-gradient(180deg, color-mix(in srgb, var(--accent) 85%, white), color-mix(in srgb, var(--accent) 45%, transparent))',
              opacity: v ? 1 : 0.25,
            }} />
          {labels && (
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 rounded-md px-1.5 py-0.5 text-[10px] whitespace-nowrap text-slate-900 group-hover:block" style={{ background: 'var(--surface)' }}>
              {labels[i]}: {v}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

/** Labelled horizontal bars that grow from the left. */
export function ProgressRows({ rows }: { rows: { label: ReactNode; value: number; display?: ReactNode; color: string }[] }) {
  const ref = useRef<HTMLUListElement>(null)
  const total = Math.max(1, rows.reduce((n, r) => n + r.value, 0))
  useLayoutEffect(() => {
    const bars = ref.current?.querySelectorAll('[data-fill]')
    if (!bars?.length || prefersReducedMotion()) return
    gsap.fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power3.out', stagger: 0.06, delay: DELAY, transformOrigin: 'left' })
  }, [rows.map((r) => r.value).join(',')])
  return (
    <ul ref={ref} className="space-y-3">
      {rows.map((r, i) => (
        <li key={i}>
          <div className="mb-1.5 flex items-center justify-between text-[13px]">
            <span className="text-slate-600">{r.label}</span>
            <span className="font-semibold text-slate-900 tabular">{r.display ?? `${Math.round((r.value / total) * 100)}%`}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[.06]">
            <div data-fill className="h-full rounded-full" style={{ width: `${(r.value / total) * 100}%`, background: r.color, boxShadow: `0 0 10px ${r.color}` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// ── Panel parts ─────────────────────────────────────────────────────────────

export function PanelHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="truncate text-[15px] font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

export function StatPanel({ icon: Icon, label, value, decimals = 0, suffix = '', change, spark, color = 'var(--accent)', hint, onClick }: {
  icon: LucideIcon
  label: string
  value: number | null | undefined
  decimals?: number
  suffix?: string
  change?: number | null
  spark?: number[] | null
  color?: string
  hint?: ReactNode
  onClick?: () => void
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={`flex h-full w-full flex-col p-5 text-left ${onClick ? 'cursor-pointer' : ''}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px]"
          style={{ color, background: `color-mix(in srgb, ${color} 16%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 28%, transparent)` }}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="flex-1 truncate text-[13px] font-medium text-slate-500">{label}</span>
        <ChangeBadge change={change} />
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[28px] leading-none font-semibold tracking-tight text-slate-900">
            {value == null ? <span className="text-slate-400">—</span> : <AnimatedNumber value={value} decimals={decimals} suffix={suffix} />}
          </p>
          {hint && <p className="mt-2 truncate text-xs text-slate-400">{hint}</p>}
        </div>
        {spark && spark.length > 1 && <Sparkline values={spark} color={color} />}
      </div>
    </Tag>
  )
}
