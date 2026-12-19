import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { gsap, Flip, prefersReducedMotion } from '../lib/motion'

/** Width of a panel: columns of a 12-column grid on desktop, of 2 columns on tablets. Phones are always 1 column. */
export type Span = { lg: 3 | 4 | 5 | 6 | 7 | 8 | 12; md?: 1 | 2 }

export interface PanelSpec {
  /** Stable name of the panel within its page (for keys / debugging). */
  id: string
  span: Span
  /** Extra classes for the panel, e.g. a fixed height. */
  className?: string
  /** Lift on hover (off for big interactive panels such as chat). */
  hover?: boolean
  content: ReactNode
}

// Static class names so Tailwind generates them.
const LG: Record<Span['lg'], string> = {
  3: 'lg:col-span-3', 4: 'lg:col-span-4', 5: 'lg:col-span-5', 6: 'lg:col-span-6', 7: 'lg:col-span-7', 8: 'lg:col-span-8', 12: 'lg:col-span-12',
}
const MD: Record<1 | 2, string> = { 1: 'md:col-span-1', 2: 'md:col-span-2' }

/** Panels kept mounted across pages. More than any page uses. */
const SLOTS = 10

/**
 * A grid of glass panels that stays mounted when the page changes.
 *
 * On a page change:
 *  1. the old content fades out (0.15s) leaving empty glass; panels the new page doesn't need fade and shrink away;
 *  2. the empty panels glide and resize into the new layout with GSAP Flip (0.6s, power3.inOut, stagger 0.02).
 *     Width/height are animated (not scale), so corners and text never stretch;
 *  3. panels the new page adds fade and grow in;
 *  4. the new content fades in and rises 8px (stagger 0.04) while the panels settle.
 * A click during a transition finishes the running one instantly and starts the next, so it never freezes.
 * With reduced motion the content simply cross-fades.
 */
export default function BentoStage({ pageKey, panels, onTransitionStart }: {
  pageKey: string
  panels: PanelSpec[]
  onTransitionStart?: () => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const slotRefs = useRef<(HTMLElement | null)[]>([])
  const contentRefs = useRef<(HTMLDivElement | null)[]>([])
  const [shownKey, setShownKey] = useState(pageKey)
  // Content rendered while the old page fades out (the new page's panels are already in props).
  const lastPanels = useRef<PanelSpec[]>(panels)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const firstRender = useRef(true)

  const settled = shownKey === pageKey
  if (settled) lastPanels.current = panels
  const visible = settled ? panels : lastPanels.current

  // Very first appearance: panels rise in.
  useLayoutEffect(() => {
    if (!firstRender.current) return
    firstRender.current = false
    const slots = slotRefs.current.slice(0, panels.length).filter(Boolean)
    if (prefersReducedMotion()) return
    gsap.fromTo(slots, { opacity: 0, y: 14, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out', stagger: 0.04, clearProps: 'transform,opacity' })
  }, [panels.length])

  const onStartRef = useRef(onTransitionStart)
  onStartRef.current = onTransitionStart
  const countRef = useRef(panels.length)
  countRef.current = panels.length

  // Page change → run the transition.
  useLayoutEffect(() => {
    if (settled) return
    const stage = stageRef.current!
    const slots = () => slotRefs.current.filter(Boolean) as HTMLElement[]
    const contents = (n: number) => contentRefs.current.slice(0, n).filter(Boolean) as HTMLElement[]

    // Puts every panel and its content back to its plain, at-rest state: no leftover transform,
    // position, size or opacity from an animation (including GSAP's cached transform values).
    const normalize = () => {
      gsap.killTweensOf([stage, ...slots(), ...contents(SLOTS)])
      gsap.set([...slots(), ...contents(SLOTS)], { x: 0, y: 0, scale: 1, opacity: 1 })
      gsap.set([...slots(), ...contents(SLOTS)], { clearProps: 'all' })
      gsap.set(stage, { clearProps: 'height' })
    }

    // A click during a running transition: finish any panel movement first (so nothing is left mid-flight
    // or offset), stop the rest, reset everything, then start from the current layout.
    // (Its pending swap never runs, so React state stays consistent.)
    if (tl.current) {
      Flip.killFlipsOf(slots(), true)
      tl.current.kill()
      tl.current = null
      normalize()
    }
    onStartRef.current?.()
    const oldCount = lastPanels.current.length
    const newCount = countRef.current

    if (prefersReducedMotion()) {
      const t = gsap.timeline({ onComplete: () => { tl.current = null; normalize() } })
      tl.current = t
      t.to(contents(oldCount), { opacity: 0, duration: 0.12 })
      t.add(() => {
        flushSync(() => setShownKey(pageKey))
        // Part of the timeline, so the end-of-transition reset runs after the fade, not during it.
        t.fromTo(contents(newCount), { opacity: 0 }, { opacity: 1, duration: 0.2 }, '>')
      })
      return
    }

    // Safety net: every transition ends with all panels at rest, whatever happened during it.
    const t = gsap.timeline({ onComplete: () => { tl.current = null; normalize() } })
    tl.current = t
    const leaving = slots().slice(newCount, oldCount)

    // 1. Old content out; panels the new page doesn't use shrink away.
    t.to(contents(oldCount), { opacity: 0, y: -4, duration: 0.15, ease: 'power1.in' }, 0)
    if (leaving.length) t.to(leaving, { opacity: 0, scale: 0.94, duration: 0.2, ease: 'power2.in' }, 0)

    // 2–4. Swap layout, glide panels, bring new ones and their content in.
    t.add(() => {
      const els = slots()
      const state = Flip.getState(els.slice(0, Math.max(oldCount, newCount)))
      const fromHeight = stage.offsetHeight
      flushSync(() => setShownKey(pageKey))
      const toHeight = stage.offsetHeight
      const fresh = contents(newCount)
      gsap.set(fresh, { opacity: 0, y: 8 })
      // The shrink-away tween may still be running: stop it before resetting those panels.
      gsap.killTweensOf(leaving)
      gsap.set(leaving, { scale: 1, opacity: 1 })
      gsap.set(leaving, { clearProps: 'all' })

      t.fromTo(stage, { height: fromHeight }, { height: toHeight, duration: 0.6, ease: 'power3.inOut', clearProps: 'height' }, '>')
      t.add(Flip.from(state, {
        targets: els.slice(0, newCount),
        duration: 0.6,
        ease: 'power3.inOut',
        stagger: 0.02,
        absolute: true,
        scale: false,
        prune: true,
        onEnter: (enter) => gsap.fromTo(enter, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out', delay: 0.12, clearProps: 'transform,opacity' }),
      }), '<')
      t.to(fresh, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', stagger: 0.04, clearProps: 'transform,opacity' }, '<0.32')
    }, 0.15)
  }, [pageKey, settled])

  return (
    <div ref={stageRef} className="relative grid grid-cols-1 gap-[14px] md:grid-cols-2 lg:grid-cols-12">
      {Array.from({ length: SLOTS }, (_, i) => {
        const p = visible[i]
        return (
          <section
            key={i}
            ref={(el) => { slotRefs.current[i] = el }}
            data-flip-id={`slot-${i}`}
            aria-hidden={!p}
            className={p
              ? `glass min-w-0 ${p.hover === false ? '' : 'glass-hover'} ${LG[p.span.lg]} ${MD[p.span.md ?? (p.span.lg >= 7 ? 2 : 1)]} ${p.className ?? ''}`
              : 'hidden'}
          >
            <div ref={(el) => { contentRefs.current[i] = el }} className="h-full">
              {p?.content}
            </div>
          </section>
        )
      })}
    </div>
  )
}
