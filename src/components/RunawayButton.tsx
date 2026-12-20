import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Check, Loader2 } from 'lucide-react'

/**
 * A submit button that runs away from the mouse until the form is valid.
 *
 * Parts: a pill-shaped track; a dashed "socket" marking home (shown only when the button is away);
 * a small "knob" ring at the socket centre; a "tether" from the knob to the button (1×5px, origin 0 50%,
 * stretched with scaleX(distance)); the button itself.
 *
 * Motion uses the Web Animations API. The mover (translateX(x)) and the tether (scaleX(x)) get the same
 * keyframes, durations and easing, and scaleX is linear in x, so the two always stay connected — even
 * through overshoot and when crossing home. Tilt and shake run on an inner element so they never disturb x.
 *
 * The button never runs: from keyboard focus, with reduced motion, after `maxDodges`, once `tamed`,
 * or while both fields are valid. Touch: a tap on an incomplete form dodges once, returns, and calls `onBlocked`.
 */

const MINT = '#4DE3B8'
const TETHER = '#3ACBBB'
const RUN_EASE = 'cubic-bezier(.2, 1.3, .4, 1)'
const NEAR = 64 // px between cursor and button edge that triggers a run

export type RunawayPhase = 'idle' | 'submitting' | 'success'

export interface RunawayButtonProps {
  /** How many of the two fields are valid: 0 runs far, 1 shuffles, 2 comes home and glows. */
  validCount: 0 | 1 | 2
  phase: RunawayPhase
  /** Stop running for good (e.g. after a failed login). */
  tamed?: boolean
  /** Change this number to shake the button (e.g. on a login error). */
  shakeKey?: number
  maxDodges?: number
  /** The dodge limit was reached: show which field needs attention. */
  onDodgeLimit?: () => void
  /** A touch tap on an incomplete form (after its one dodge). */
  onBlocked?: () => void
  children?: ReactNode
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const readX = (el: HTMLElement | null) => (el ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 : 0)

export default function RunawayButton({
  validCount, phase, tamed = false, shakeKey = 0, maxDodges = 3, onDodgeLimit, onBlocked, children = 'Log in',
}: RunawayButtonProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const moverRef = useRef<HTMLDivElement>(null)
  const tetherRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const anims = useRef<Animation[]>([])
  const lastStart = useRef(0)
  const running = useRef(false)
  const dodges = useRef(0)
  const kbdFocus = useRef(false)
  const swallowClick = useRef(false)
  const [away, setAway] = useState(false)

  const valid = validCount === 2
  const busy = phase !== 'idle'
  const mayRun = useCallback(() => !valid && !busy && !tamed && !kbdFocus.current && dodges.current < maxDodges && !reducedMotion(), [valid, busy, tamed, maxDodges])

  /** Distance the button may travel either side of home without leaving the track. */
  const limit = () => {
    const t = trackRef.current, b = btnRef.current
    return t && b ? Math.max(0, t.clientWidth / 2 - b.offsetWidth / 2 - 6) : 0
  }

  /** Move mover + tether together from wherever they are now (mid-run safe) through `stops`. */
  const moveTo = useCallback((stops: number[], opts: KeyframeAnimationOptions & { offsets?: number[] }, onDone?: () => void) => {
    const mover = moverRef.current, tether = tetherRef.current
    if (!mover || !tether) return
    const from = readX(mover)
    anims.current.forEach((a) => a.cancel())
    mover.style.transform = `translateX(${from}px)`
    tether.style.transform = `scaleX(${from})`
    const xs = [from, ...stops]
    const at = (i: number) => (opts.offsets ? { offset: i === 0 ? 0 : opts.offsets[i - 1] } : {})
    const timing = { duration: opts.duration, easing: opts.easing, fill: 'forwards' as const }
    const a1 = mover.animate(xs.map((x, i) => ({ transform: `translateX(${x}px)`, ...at(i) })), timing)
    const a2 = tether.animate(xs.map((x, i) => ({ transform: `scaleX(${x})`, ...at(i) })), timing)
    anims.current = [a1, a2]
    const end = stops[stops.length - 1]
    setAway(Math.abs(end) > 1)
    a1.onfinish = () => {
      mover.style.transform = `translateX(${end}px)`
      tether.style.transform = `scaleX(${end})`
      a1.cancel(); a2.cancel()
      onDone?.()
    }
  }, [])

  const tilt = (dir: number, duration: number) => {
    btnRef.current?.animate(
      [{ rotate: '0deg' }, { rotate: `${dir * 4}deg`, offset: 0.35 }, { rotate: '0deg' }],
      { duration: duration * 1.1, easing: 'ease-out' },
    )
  }

  const goHome = useCallback(() => {
    const from = readX(moverRef.current)
    if (Math.abs(from) < 0.5) { setAway(false); return }
    // Springy return (~500ms): overshoot past home, settle back.
    moveTo([-0.16 * from, 0.06 * from, -0.02 * from, 0], { duration: 520, easing: 'cubic-bezier(.3,.7,.4,1)', offsets: [0.5, 0.72, 0.88, 1] })
  }, [moveTo])

  /** Run away from a point (client coordinates). */
  const dodge = useCallback((cursorX: number) => {
    const track = trackRef.current, btn = btnRef.current
    if (!track || !btn) return
    const far = validCount === 0
    const L = limit()
    const reach = Math.min(far ? 162 : 96, L)
    const tr = track.getBoundingClientRect()
    const cursorRel = cursorX - (tr.left + tr.width / 2)
    const cur = readX(moverRef.current)
    let dir = Math.sign(cur - cursorRel) || (cur <= 0 ? 1 : -1)
    let target = Math.max(-L, Math.min(L, cur + dir * reach))
    // Cornered at the end of the track: jump past the cursor to the other side.
    if (Math.abs(target - cur) < reach * 0.45) {
      dir = -dir
      target = Math.max(-L, Math.min(L, cursorRel + dir * (btn.offsetWidth / 2 + 72)))
    }
    // The run's easing overshoots ~8%: keep room for it so the button never pokes outside the track.
    const room = L - Math.abs(target - cur) * 0.1
    target = Math.max(-room, Math.min(room, target))
    if (Math.abs(target - cur) < 2) return
    const duration = far ? 350 : 620
    if (!running.current) dodges.current += 1 // a retarget mid-run isn't a new dodge
    running.current = true
    lastStart.current = performance.now()
    tilt(Math.sign(target - cur), duration)
    moveTo([target], { duration, easing: RUN_EASE }, () => {
      running.current = false
      if (dodges.current >= maxDodges) { goHome(); onDodgeLimit?.() }
    })
  }, [validCount, moveTo, goHome, maxDodges, onDodgeLimit])

  // Mouse proximity: run when the cursor comes near.
  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse' || !mayRun()) return
      const b = btnRef.current?.getBoundingClientRect()
      if (!b) return
      const dx = Math.max(b.left - e.clientX, 0, e.clientX - b.right)
      const dy = Math.max(b.top - e.clientY, 0, e.clientY - b.bottom)
      if (Math.hypot(dx, dy) > NEAR) return
      if (running.current && performance.now() - lastStart.current < 140) return // let a run get going
      dodge(e.clientX)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [mayRun, dodge])

  // Both valid, submitting, tamed or limit reached: come home and stay.
  useLayoutEffect(() => {
    if (valid || busy || tamed) goHome()
  }, [valid, busy, tamed, goHome])

  // Keep inside the track if it shrinks (phone rotation, window resize).
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const x = readX(moverRef.current), L = limit()
      if (Math.abs(x) > L) moveTo([Math.sign(x) * L], { duration: 200, easing: 'ease-out' })
    })
    if (trackRef.current) ro.observe(trackRef.current)
    return () => ro.disconnect()
  }, [moveTo])

  // Gentle shake on a failed login.
  useEffect(() => {
    if (!shakeKey || reducedMotion()) return
    btnRef.current?.animate(
      [{ translate: '0' }, { translate: '-7px' }, { translate: '6px' }, { translate: '-4px' }, { translate: '3px' }, { translate: '0' }],
      { duration: 420, easing: 'ease-in-out' },
    )
  }, [shakeKey])

  useEffect(() => () => anims.current.forEach((a) => a.cancel()), [])

  // Touch (no cursor): a tap on an incomplete form dodges once, comes back, and points at the missing field.
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' || valid || busy) return
    swallowClick.current = true
    if (!tamed && !reducedMotion()) {
      const b = e.currentTarget.getBoundingClientRect()
      const side = e.clientX < b.left + b.width / 2 ? 1 : -1
      const reach = Math.min(90, limit() / 1.1) // leave room for the overshoot
      tilt(side, 300)
      // Report only after the dodge: the page then highlights the field (which also calls the button home).
      moveTo([side * reach], { duration: 300, easing: RUN_EASE }, () => { goHome(); onBlocked?.() })
    } else {
      onBlocked?.()
    }
  }
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (swallowClick.current) { e.preventDefault(); swallowClick.current = false }
  }

  const look = valid || busy
    ? { background: MINT, color: '#03211A', boxShadow: `0 0 0 1px ${MINT}, 0 8px 30px -6px rgba(77,227,184,.65), 0 0 22px rgba(77,227,184,.35)` }
    : { background: 'linear-gradient(180deg,#3a4542,#2a3331)', color: '#C9D6D2', boxShadow: '0 6px 18px -8px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,255,255,.08)' }

  return (
    <div ref={trackRef} className="relative flex h-16 w-full items-center justify-center rounded-full"
      style={{ background: 'linear-gradient(180deg,#050d0b,#08120f)', boxShadow: 'inset 0 1px 3px rgba(0,0,0,.7), inset 0 0 0 1px rgba(255,255,255,.04)' }}>
      {/* Socket + knob: where home is (only when the button is away). */}
      <div aria-hidden="true" className="pointer-events-none absolute h-11 w-[132px] rounded-full transition-opacity duration-200"
        style={{ border: `1.5px dashed ${MINT}`, opacity: away ? 0.55 : 0 }} />
      <div aria-hidden="true" className="pointer-events-none absolute h-2.5 w-2.5 rounded-full transition-opacity duration-200"
        style={{ border: `1.5px solid ${MINT}`, opacity: away ? 1 : 0 }} />
      {/* Tether: anchored at the knob, stretched to the button with scaleX(x). */}
      <div ref={tetherRef} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 -mt-[2.5px] h-[5px] w-px transition-opacity duration-200"
        style={{ transformOrigin: '0 50%', transform: 'scaleX(0)', opacity: away ? 1 : 0, background: `linear-gradient(180deg, transparent, ${TETHER} 35%, ${TETHER} 65%, transparent)` }} />
      {/* No glow filter on the tether: a filter would be stretched by scaleX into a streak across the card. */}

      <div ref={moverRef} className="relative z-10" style={{ transform: 'translateX(0px)' }}>
        <button
          ref={btnRef}
          type="submit"
          onPointerDown={onPointerDown}
          onClick={onClick}
          onFocus={(e) => { kbdFocus.current = e.currentTarget.matches(':focus-visible'); if (kbdFocus.current) goHome() }}
          onBlur={() => { kbdFocus.current = false }}
          disabled={phase === 'success'}
          aria-busy={phase === 'submitting' || undefined}
          className="flex h-11 w-[132px] items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-[background,color,box-shadow] duration-300 focus-visible:outline-2 focus-visible:outline-offset-4"
          style={{ ...look, outlineColor: MINT }}
        >
          {phase === 'submitting' ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /><span className="sr-only">Signing in</span></>
            : phase === 'success' ? <><Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" /><span className="sr-only">Signed in</span></>
            : children}
        </button>
      </div>
    </div>
  )
}
