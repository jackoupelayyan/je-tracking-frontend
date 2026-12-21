import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { gsap, prefersReducedMotion } from '../lib/motion'

/** Name shown under the logo. Change it here. */
export const BRAND = { name: 'JE TRACKING', tagline: 'Real-time order tracking' }

const SEEN_KEY = 'je-intro-seen'

/** True when the intro should play: after sign-in, or the first time the app opens in this browser tab. */
export const shouldPlayIntro = () => typeof window !== 'undefined' && !sessionStorage.getItem(SEEN_KEY)

/** Call on sign-in / sign-out so the intro plays again next time the app opens. */
export const resetIntro = () => sessionStorage.removeItem(SEEN_KEY)

/**
 * Brand intro (~2.8s, GSAP):
 *  1. the logo badge spins and scales in; the J and the three E bars slide in one after another;
 *  2. the tracking beacon pops and sends out radar ripples; a light sweep crosses the badge;
 *  3. the name's letters rise into focus one by one, then the tagline and a loading line;
 *  4. exit: the logo flies into the sidebar logo (`[data-logo-target]`) while the backdrop dissolves
 *     and the dashboard rises in behind it. Where the sidebar is hidden (phones) it scales away.
 * Click / Enter / Esc skips straight to the exit. Reduced motion: a short fade.
 */
export default function IntroSplash({ onReveal, onDone }: {
  /** Called when the exit starts: mount the page now so it animates in behind the logo. */
  onReveal: () => void
  /** Called when the intro has fully gone. */
  onDone: () => void
}) {
  const uid = useId().replace(/:/g, '')
  const root = useRef<HTMLDivElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const cb = useRef({ onReveal, onDone })
  cb.current = { onReveal, onDone }

  useLayoutEffect(() => {
    sessionStorage.setItem(SEEN_KEY, '1')
    const el = root.current!
    const q = gsap.utils.selector(el)
    let revealed = false
    let exitTl: gsap.core.Timeline | null = null
    const reveal = () => { if (!revealed) { revealed = true; cb.current.onReveal() } }

    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        const t = gsap.timeline({ onComplete: () => cb.current.onDone() })
        t.from(q('[data-stage]'), { opacity: 0, duration: 0.25 })
          .add(reveal, '+=0.6')
          .to(el, { opacity: 0, duration: 0.3 })
        tl.current = t
        return
      }

      // The intro timeline ends at the `exit` label; the exit runs as its own timeline, which reports completion.
      const t = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.current = t
      gsap.set(q('[data-letter]'), { transformPerspective: 600, transformOrigin: '50% 100%' })

      t.from(q('[data-backdrop-glow]'), { opacity: 0, scale: 0.6, duration: 1.2, ease: 'power2.out' }, 0)
        // 1. badge + glyphs
        .from(q('[data-badge]'), { scale: 0.35, rotation: -14, opacity: 0, duration: 0.8, ease: 'back.out(1.7)', transformOrigin: '50% 50%' }, 0.1)
        .from(q('[data-sheen]'), { opacity: 0, duration: 0.6 }, 0.45)
        .from(q('[data-j]'), { y: 34, opacity: 0, duration: 0.55 }, 0.4)
        .from(q('[data-e]'), { x: 46, opacity: 0, duration: 0.5, stagger: 0.09, ease: 'power4.out' }, 0.5)
        // 2. beacon + ripples, light sweep
        .from(q('[data-beacon]'), { scale: 0, duration: 0.45, ease: 'back.out(3.5)', transformOrigin: '43px 27px' }, 0.85)
        .fromTo(q('[data-ripple]'), { scale: 1, opacity: 0.9 }, { scale: 3.2, opacity: 0, duration: 1.1, stagger: 0.28, ease: 'power2.out', transformOrigin: '43px 27px' }, 0.95)
        .fromTo(q('[data-sweep]'), { x: -140 }, { x: 160, duration: 0.9, ease: 'power2.inOut' }, 1.15)
        .from(q('[data-halo]'), { opacity: 0, scale: 0.7, duration: 0.9, ease: 'power2.out' }, 0.9)
        // 3. name, tagline, loading line
        .from(q('[data-letter]'), { opacity: 0, y: 26, rotationX: -80, filter: 'blur(10px)', duration: 0.7, stagger: 0.045 }, 0.95)
        .from(q('[data-tagline]'), { opacity: 0, y: 10, letterSpacing: '0.5em', duration: 0.7 }, 1.45)
        .fromTo(q('[data-progress]'), { scaleX: 0 }, { scaleX: 1, duration: 1.05, ease: 'power2.inOut', transformOrigin: 'left' }, 1.45)
        .addLabel('exit', 2.55)

      // 4. exit — measured when it starts, so it targets wherever the sidebar logo is at that moment.
      t.add(() => {
        reveal()
        const badge = q('[data-badge-wrap]')[0] as HTMLElement
        // Only a logo actually on screen (not the hidden sidebar or the closed phone menu).
        const target = [...document.querySelectorAll<HTMLElement>('[data-logo-target]')]
          .find((n) => n.offsetParent !== null && !n.closest('[inert]') && n.getBoundingClientRect().right > 0)
        const exit = gsap.timeline({ defaults: { ease: 'power3.inOut' }, onComplete: () => cb.current.onDone() })
        exitTl = exit
        exit.to(q('[data-letter]'), { opacity: 0, y: -14, filter: 'blur(6px)', duration: 0.35, stagger: 0.02, ease: 'power2.in' }, 0)
          .to(q('[data-tagline], [data-progress-track]'), { opacity: 0, y: -8, duration: 0.3, ease: 'power2.in' }, 0)
          .to(q('[data-halo], [data-backdrop-glow]'), { opacity: 0, duration: 0.5 }, 0.05)
          .to(q('[data-backdrop]'), { opacity: 0, duration: 0.75, ease: 'power2.inOut' }, 0.15)
        if (target) {
          const from = badge.getBoundingClientRect()
          const to = target.getBoundingClientRect()
          gsap.set(target, { opacity: 0 })
          exit.to(badge, {
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
            scale: to.width / from.width,
            rotation: 360,
            duration: 0.85,
          }, 0.12)
            .set(target, { opacity: 1 })
            .to(badge, { opacity: 0, duration: 0.15 }, '-=0.05')
        } else {
          exit.to(badge, { scale: 0.6, opacity: 0, duration: 0.55, ease: 'power3.in' }, 0.1)
        }
      }, 'exit')
    }, el)

    const skip = () => {
      const t = tl.current
      if (t && t.time() < (t.labels.exit ?? Infinity)) t.seek('exit', false)
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') skip() }
    el.addEventListener('click', skip)
    window.addEventListener('keydown', key)
    return () => {
      el.removeEventListener('click', skip)
      window.removeEventListener('keydown', key)
      exitTl?.kill()
      ctx.revert()
      document.querySelectorAll<HTMLElement>('[data-logo-target]').forEach((n) => { n.style.opacity = '' })
    }
  }, [])

  // While the intro covers the app, keep page scroll still.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  const letters = [...BRAND.name]
  return createPortal(
    <div ref={root} className="fixed inset-0 z-[100] cursor-pointer select-none" role="dialog" aria-label={`${BRAND.name} — loading`} aria-live="polite">
      <div data-backdrop className="absolute inset-0" style={{ background: 'var(--bg)' }}>
        <div data-backdrop-glow className="absolute top-1/2 left-1/2 h-[80vmax] w-[80vmax] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--glow-1) 55%, transparent) 0%, color-mix(in srgb, var(--glow-2) 25%, transparent) 35%, transparent 65%)', filter: 'blur(40px)' }} />
      </div>

      <div data-stage className="relative flex h-full flex-col items-center justify-center px-6">
        <div className="relative">
          <div data-halo className="absolute -inset-10 rounded-full" style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--accent) 45%, transparent), transparent 70%)', filter: 'blur(24px)' }} />
          <div data-badge-wrap className="relative h-28 w-28 sm:h-32 sm:w-32" style={{ willChange: 'transform' }}>
            <svg data-badge viewBox="0 0 120 120" className="h-full w-full overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id={`bg${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1E3A8A" /><stop offset="50%" stopColor="#2563EB" /><stop offset="100%" stopColor="#0284C7" />
                </linearGradient>
                <linearGradient id={`ac${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38BDF8" /><stop offset="100%" stopColor="#34D399" />
                </linearGradient>
                <linearGradient id={`sh${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" /><stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id={`sw${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" /><stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.55" /><stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <clipPath id={`cl${uid}`}><rect x="6" y="6" width="108" height="108" rx="30" /></clipPath>
              </defs>
              <rect x="6" y="6" width="108" height="108" rx="30" fill={`url(#bg${uid})`} style={{ filter: 'drop-shadow(0 18px 40px rgba(37,99,235,.45))' }} />
              <path data-sheen d="M 6 36 C 6 19.43 19.43 6 36 6 H 84 C 100.57 6 114 19.43 114 36 V 52 C 75 64 45 42 6 52 Z" fill={`url(#sh${uid})`} />
              <g clipPath={`url(#cl${uid})`}>
                <rect data-sweep x="-20" y="-10" width="40" height="140" fill={`url(#sw${uid})`} transform="rotate(18 60 60)" />
              </g>
              <circle data-ripple cx="43" cy="27" r="7.5" fill="none" stroke="#38BDF8" strokeWidth="1.5" />
              <circle data-ripple cx="43" cy="27" r="7.5" fill="none" stroke="#38BDF8" strokeWidth="1.2" />
              <g data-beacon>
                <circle cx="43" cy="27" r="4.5" fill="#38BDF8" />
                <circle cx="43" cy="27" r="7.5" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.6" fill="none" />
              </g>
              <path data-j d="M 36 36 H 50 V 71 C 50 80.5 43.5 86 33 86 C 24 86 18.5 81 18.5 81 L 22.5 70 C 22.5 70 26 73.5 30.5 73.5 C 34.5 73.5 36 71 36 67 Z" fill="#FFFFFF" />
              <path data-e d="M 59 36 H 92 C 94.5 36 96 38 95 40.5 L 93 45.5 C 92.5 47 91 48 89 48 H 59 V 36 Z" fill="#FFFFFF" />
              <path data-e d="M 59 53 H 84 C 86 53 87 54.5 86.5 56.5 L 85 61.5 C 84.5 63 83 64 81 64 H 59 V 53 Z" fill={`url(#ac${uid})`} />
              <path data-e d="M 59 69 H 93 C 95 69 96.5 70.5 96 72.5 L 94 78.5 C 93.5 80 91.5 81 89.5 81 H 59 V 69 Z" fill="#FFFFFF" />
            </svg>
          </div>
        </div>

        <h1 className="mt-9 flex text-[34px] font-semibold tracking-[0.18em] sm:text-[46px]" aria-label={BRAND.name}>
          {letters.map((ch, i) => (
            <span key={i} data-letter aria-hidden="true" className={ch === ' ' ? 'inline-block w-[0.45em]' : 'inline-block'}
              style={i < 2
                ? { color: '#fff' }
                : { background: 'linear-gradient(180deg, color-mix(in oklab, var(--accent) 45%, white), var(--accent-2))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </h1>
        <p data-tagline className="mt-3 text-[13px] font-medium tracking-[0.3em] text-slate-400 uppercase">{BRAND.tagline}</p>
        <div data-progress-track className="mt-8 h-[3px] w-48 overflow-hidden rounded-full bg-white/[.08]">
          <div data-progress className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, var(--accent), var(--accent-2))', boxShadow: '0 0 12px var(--accent)' }} />
        </div>
        <p className="absolute bottom-8 text-[11px] text-slate-400/70">Click or press Esc to skip</p>
      </div>
    </div>,
    document.body,
  )
}
