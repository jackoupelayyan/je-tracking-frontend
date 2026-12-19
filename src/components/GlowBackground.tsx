import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/motion'

/** Positions (as % of the viewport) the three glows move to, picked by page. */
const SPOTS: [number, number][][] = [
  [[-18, -28], [62, -30], [22, 62]],
  [[-8, -20], [55, -12], [35, 58]],
  [[-24, -6], [66, -34], [8, 66]],
  [[-12, -34], [48, -24], [44, 64]],
  [[-20, -14], [70, -16], [16, 56]],
  [[-4, -30], [58, -6], [30, 70]],
]

/**
 * The near-black base with three heavily blurred glows (violet top-left, teal top-right,
 * magenta bottom-centre). Each glow drifts slowly (CSS on the inner span) and glides
 * to a new spot when `spot` changes (GSAP on the outer element).
 */
export default function GlowBackground({ spot = 0 }: { spot?: number }) {
  const refs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const target = SPOTS[spot % SPOTS.length]
    refs.current.forEach((el, i) => {
      if (!el) return
      const [x, y] = target[i]
      if (prefersReducedMotion()) gsap.set(el, { xPercent: 0, left: `${x}%`, top: `${y}%` })
      else gsap.to(el, { left: `${x}%`, top: `${y}%`, duration: 1.6, ease: 'power3.inOut', overwrite: true })
    })
  }, [spot])

  const colors = ['var(--glow-1)', 'var(--glow-2)', 'var(--glow-3)']
  return (
    <div className="glow-layer" aria-hidden="true">
      {colors.map((c, i) => (
        <div
          key={i}
          ref={(el) => { refs.current[i] = el }}
          className="glow"
          style={{ left: `${SPOTS[0][i][0]}%`, top: `${SPOTS[0][i][1]}%` }}
        >
          <span style={{ background: `radial-gradient(circle at center, ${c} 0%, transparent 68%)` }} />
        </div>
      ))}
    </div>
  )
}
