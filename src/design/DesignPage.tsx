import { useState, type ReactNode } from 'react'
import { Bell, CheckCircle2, Mail, Package, Plus, Search, Trash2, Truck, Users } from 'lucide-react'
import {
  AreaChart, Avatar, Badge, BentoStage, Button, ChangeBadge, ConfirmModal, CopyButton, EmptyState, ErrorBanner, Field,
  GlassPanel, GlowBackground, IconButton, Input, JEMonogram, MiniBars, Modal, PanelHeader, ProgressRows, Ring, SegmentedControl,
  Select, Skeleton, SkeletonList, Sparkline, Spinner, StatPanel, StatusBadge, STATUS_ORDER, Switch, Textarea, THEMES, useTheme, useToast,
  AnimatedNumber, type PanelSpec,
} from './index'

/**
 * Living gallery of the JE Tracking design (route /design, dev only).
 * Numbers here are EXAMPLE data so you can see each component; the app itself only shows real data.
 */
const SECTIONS = ['Foundations', 'Buttons', 'Forms', 'Badges', 'Panels & stats', 'Charts', 'Feedback', 'Layout & motion'] as const

const example = { days: ['Dec 1', 'Dec 2', 'Dec 3', 'Dec 4', 'Dec 5', 'Dec 6', 'Dec 7'], a: [3, 5, 4, 8, 6, 9, 12], b: [1, 3, 4, 5, 6, 6, 9] }

export default function DesignPage() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="relative min-h-screen">
      <GlowBackground spot={3} />
      <div className="relative z-10 mx-auto flex max-w-7xl gap-8 px-4 py-8 sm:px-6">
        <nav className="sticky top-8 hidden h-fit w-52 shrink-0 lg:block" aria-label="Sections">
          <GlassPanel className="space-y-1 !p-3">
            <div className="mb-3 flex items-center gap-2 px-2"><JEMonogram sizePx={28} /><span className="font-bold text-slate-900">JE Design</span></div>
            {SECTIONS.map((s) => (
              <a key={s} href={`#${slug(s)}`} className="block rounded-lg px-2 py-1.5 text-sm text-slate-500 transition hover:bg-white/5 hover:text-slate-900">{s}</a>
            ))}
          </GlassPanel>
        </nav>

        <main className="min-w-0 flex-1 space-y-12">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-900">JE Tracking Design</h1>
              <p className="text-sm text-slate-400">Every reusable component. Import from <code className="text-blue-300">src/design</code>. Numbers on this page are example data.</p>
            </div>
            <div className="flex gap-2" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.id} role="radio" aria-checked={theme === t.id} onClick={() => setTheme(t.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition ${theme === t.id ? 'bg-white/10 text-slate-900 ring-1 ring-white/20' : 'text-slate-400 hover:text-slate-800'}`}>
                  <span className="h-3 w-3 rounded-full" style={{ background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})` }} />{t.label}
                </button>
              ))}
            </div>
          </header>

          <Section title="Foundations">
            <Demo title="Colours" code="var(--accent) · --accent-2 · --accent-3 · --accent-4 · --pos · --neg">
              <div className="flex flex-wrap gap-3">
                {[['--accent', 'Main'], ['--accent-2', 'Cyan'], ['--accent-3', 'Pink'], ['--accent-4', 'Amber'], ['--pos', 'Positive'], ['--neg', 'Negative']].map(([v, n]) => (
                  <div key={v} className="text-center">
                    <div className="h-14 w-20 rounded-xl ring-1 ring-white/10" style={{ background: `var(${v})`, boxShadow: `0 8px 24px -8px var(${v})` }} />
                    <p className="mt-1.5 text-xs text-slate-700">{n}</p><p className="font-mono text-[10px] text-slate-400">{v}</p>
                  </div>
                ))}
              </div>
            </Demo>
            <Demo title="Typography" code={'text-[28px] font-semibold tabular · text-slate-900 headings · text-slate-400 labels'}>
              <p className="text-[28px] leading-none font-semibold text-slate-900 tabular">2,481</p>
              <p className="mt-2 text-[15px] font-semibold text-slate-900">Panel heading</p>
              <p className="text-sm text-slate-600">Body text that is easy to read on glass.</p>
              <p className="text-xs text-slate-400">Muted label</p>
            </Demo>
            <Demo title="Glass panel" code={'<GlassPanel hover>…</GlassPanel>'}>
              <GlassPanel hover className="max-w-xs"><p className="text-sm text-slate-700">Hover me: I lift 2px and my border brightens.</p></GlassPanel>
            </Demo>
          </Section>

          <Section title="Buttons">
            <Demo title="Variants & sizes" code={'<Button variant="primary" icon={Plus}>New order</Button>'}>
              <div className="flex flex-wrap items-center gap-2">
                <Button icon={Plus}>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger" icon={Trash2}>Danger</Button>
                <Button size="sm">Small</Button>
                <Button size="lg">Large</Button>
                <Button loading>Saving</Button>
                <Button disabled>Disabled</Button>
              </div>
            </Demo>
            <Demo title="Icon buttons" code={'<IconButton icon={Bell} label="Notifications" glass />'}>
              <div className="flex gap-2">
                <IconButton icon={Bell} label="Notifications" glass />
                <IconButton icon={Search} label="Search" />
                <CopyButton text="TRK-EXAMPLE1" label="Copy" className="btn-secondary" />
              </div>
            </Demo>
          </Section>

          <Section title="Forms"><FormsDemo /></Section>

          <Section title="Badges">
            <Demo title="Badge tones" code={'<Badge tone="positive" dot>Delivered</Badge>'}>
              <div className="flex flex-wrap gap-2">
                {(['accent', 'cyan', 'pink', 'amber', 'positive', 'negative', 'neutral'] as const).map((t) => <Badge key={t} tone={t} dot>{t}</Badge>)}
              </div>
            </Demo>
            <Demo title="Order status & change" code={'<StatusBadge status="IN_TRANSIT" />  <ChangeBadge change={12.5} />'}>
              <div className="flex flex-wrap items-center gap-2">
                {STATUS_ORDER.map((s) => <StatusBadge key={s} status={s} />)}
                <ChangeBadge change={12.5} /><ChangeBadge change={-4.2} />
              </div>
            </Demo>
            <Demo title="Avatar" code={'<Avatar name="Maya Chen" size="md" />'}>
              <div className="flex items-center gap-2">
                {(['xs', 'sm', 'md', 'lg'] as const).map((s) => <Avatar key={s} name="Maya Chen" size={s} />)}
                <Avatar name="Former Employee" muted />
              </div>
            </Demo>
          </Section>

          <Section title="Panels & stats">
            <div className="grid gap-[14px] md:grid-cols-2 xl:grid-cols-4">
              <GlassPanel hover padded={false}><StatPanel icon={Package} label="Active orders" value={42} change={11.5} spark={example.a} /></GlassPanel>
              <GlassPanel hover padded={false}><StatPanel icon={CheckCircle2} label="Delivered" value={128} change={-3.1} spark={example.b} color="var(--pos)" hint="Example hint" /></GlassPanel>
              <GlassPanel hover padded={false}><StatPanel icon={Truck} label="Avg. delivery" value={5.4} decimals={1} suffix=" h" color="var(--accent-2)" /></GlassPanel>
              <GlassPanel hover padded={false}><StatPanel icon={Users} label="No data yet" value={null} hint="Shows — until data exists" color="var(--accent-4)" /></GlassPanel>
            </div>
            <Code>{'<GlassPanel hover padded={false}>\n  <StatPanel icon={Package} label="Active orders" value={42} change={11.5} spark={[3,5,8]} />\n</GlassPanel>'}</Code>
          </Section>

          <Section title="Charts"><ChartsDemo /></Section>
          <Section title="Feedback"><FeedbackDemo /></Section>
          <Section title="Layout & motion"><StageDemo /></Section>
        </main>
      </div>
    </div>
  )
}

function FormsDemo() {
  const [on, setOn] = useState(true)
  const [seg, setSeg] = useState<'both' | 'created' | 'delivered'>('both')
  return (
    <>
      <Demo title="Fields" code={'<Field label="Email" hint="Only your team sees it"><Input type="email" icon={Mail} /></Field>'}>
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <Field label="Customer name" required><Input placeholder="Jane Doe" /></Field>
          <Field label="Email" hint="Only your team sees it"><Input type="email" icon={Mail} placeholder="jane@example.com" /></Field>
          <Field label="Status"><Select options={STATUS_ORDER.map((s) => ({ value: s, label: s }))} /></Field>
          <Field label="Tracking number" error="No order found with that number"><Input defaultValue="TRK-NOPE" /></Field>
          <Field label="Note" className="sm:col-span-2"><Textarea placeholder="Package arrived at sorting facility…" /></Field>
        </div>
      </Demo>
      <Demo title="Switch & segmented control" code={'<Switch checked={on} onChange={setOn} label="Chat" />\n<SegmentedControl value={v} onChange={setV} label="Series" options={[…]} />'}>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-3 text-sm text-slate-700"><Switch checked={on} onChange={setOn} label="Chat" />Chat is {on ? 'on' : 'off'}</label>
          <SegmentedControl value={seg} onChange={setSeg} label="Series" options={[{ value: 'both', label: 'Both' }, { value: 'created', label: 'Created' }, { value: 'delivered', label: 'Delivered' }]} />
        </div>
      </Demo>
    </>
  )
}

function ChartsDemo() {
  return (
    <div className="grid gap-[14px] lg:grid-cols-3">
      <GlassPanel className="lg:col-span-2">
        <PanelHeader title="Area chart" subtitle="Draws left to right · hover for values" />
        <AreaChart labels={example.days} series={[{ name: 'Created', values: example.a, color: 'var(--accent)' }, { name: 'Delivered', values: example.b, color: 'var(--accent-2)' }]} />
        <Code>{'<AreaChart labels={days} series={[{ name: "Created", values, color: "var(--accent)" }]} />'}</Code>
      </GlassPanel>
      <GlassPanel>
        <PanelHeader title="Ring & bars" subtitle="Sweeps / grows in" />
        <div className="flex items-center gap-5">
          <Ring value={0.86}><span className="text-2xl font-semibold text-slate-900"><AnimatedNumber value={86} suffix="%" /></span></Ring>
          <div className="flex-1"><Sparkline values={example.a} /></div>
        </div>
        <div className="mt-5"><MiniBars values={example.a} labels={example.days} /></div>
        <Code>{'<Ring value={0.86}>…</Ring>\n<MiniBars values={[…]} />\n<Sparkline values={[…]} />'}</Code>
      </GlassPanel>
      <GlassPanel className="lg:col-span-3">
        <PanelHeader title="Progress rows" />
        <ProgressRows rows={[
          { label: 'North region', value: 38, color: 'var(--accent)' },
          { label: 'South region', value: 27, color: 'var(--accent-2)' },
          { label: 'City centre', value: 26, color: 'var(--accent-3)' },
          { label: 'Airport', value: 9, color: 'var(--accent-4)' },
        ]} />
        <Code>{'<ProgressRows rows={[{ label: "North", value: 38, color: "var(--accent)" }]} />'}</Code>
      </GlassPanel>
    </div>
  )
}

function FeedbackDemo() {
  const toast = useToast()
  const [modal, setModal] = useState<'modal' | 'confirm' | null>(null)
  return (
    <>
      <Demo title="Toasts, dialogs" code={'const toast = useToast(); toast("Saved") · toast("Oops", "error")\n<Modal open title="…">…</Modal> · <ConfirmModal open title="Delete?" … />'}>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => toast('Order saved')}>Success toast</Button>
          <Button variant="secondary" onClick={() => toast('Cannot reach the server', 'error')}>Error toast</Button>
          <Button variant="secondary" onClick={() => setModal('modal')}>Open dialog</Button>
          <Button variant="danger" onClick={() => setModal('confirm')}>Confirm dialog</Button>
        </div>
        <Modal open={modal === 'modal'} onClose={() => setModal(null)} title="A dialog" subtitle="Esc or click outside to close">
          <div className="space-y-4 p-5">
            <Field label="Name"><Input placeholder="Type something" /></Field>
            <Button fullWidth onClick={() => setModal(null)}>Done</Button>
          </div>
        </Modal>
        <ConfirmModal open={modal === 'confirm'} onClose={() => setModal(null)} onConfirm={() => { setModal(null); toast('Deleted') }}
          title="Delete order?" message="This can't be undone." />
      </Demo>
      <Demo title="Loading, empty and error states" code={'<SkeletonList count={2} /> · <EmptyState icon={Package} title="No orders yet" /> · <ErrorBanner message="…" />'}>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3"><SkeletonList count={2} /><div className="flex items-center gap-2"><Spinner /><Skeleton className="h-3 w-24" /></div></div>
          <EmptyState icon={Package} title="No orders yet">Create your first order.</EmptyState>
          <ErrorBanner message="Cannot reach the server. Check your connection and try again." />
        </div>
      </Demo>
    </>
  )
}

/** Shows the page transition: switch layouts and watch panels glide with GSAP Flip. */
function StageDemo() {
  const [page, setPage] = useState<'a' | 'b' | 'c'>('a')
  const box = (label: string) => <div className="flex h-full min-h-28 items-center justify-center p-5 text-sm font-medium text-slate-600">{label}</div>
  const layouts: Record<typeof page, PanelSpec[]> = {
    a: [
      { id: '1', span: { lg: 3 }, content: box('Stat') }, { id: '2', span: { lg: 3 }, content: box('Stat') },
      { id: '3', span: { lg: 3 }, content: box('Stat') }, { id: '4', span: { lg: 3 }, content: box('Stat') },
      { id: '5', span: { lg: 8 }, content: box('Wide chart') }, { id: '6', span: { lg: 4 }, content: box('Ring') },
    ],
    b: [
      { id: '1', span: { lg: 4 }, content: box('Summary') }, { id: '2', span: { lg: 8 }, content: box('List') },
      { id: '3', span: { lg: 12, md: 2 }, content: box('Full-width table') },
    ],
    c: [{ id: '1', span: { lg: 12, md: 2 }, className: 'min-h-64', content: box('One big panel (e.g. chat)') }],
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SegmentedControl value={page} onChange={setPage} label="Layout" options={[{ value: 'a', label: 'Dashboard' }, { value: 'b', label: 'List page' }, { value: 'c', label: 'Single panel' }]} />
        <span className="text-xs text-slate-400">Click quickly between layouts: it never freezes.</span>
      </div>
      <BentoStage pageKey={page} panels={layouts[page]} />
      <Code>{'<BentoStage pageKey={tab} panels={[\n  { id: "stat", span: { lg: 3 }, content: <StatPanel … /> },\n  { id: "chart", span: { lg: 8, md: 2 }, content: <AreaChart … /> },\n]} />'}</Code>
    </>
  )
}

// ── page helpers ─────────────────────────────────────────────────────────────

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-')

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section id={slug(title)} className="scroll-mt-8 space-y-4">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  )
}

function Demo({ title, code, children }: { title: string; code: string; children: ReactNode }) {
  return (
    <GlassPanel>
      <p className="mb-4 text-xs font-semibold tracking-wider text-slate-400 uppercase">{title}</p>
      {children}
      <Code>{code}</Code>
    </GlassPanel>
  )
}

function Code({ children }: { children: string }) {
  return (
    <pre className="scrollbar-thin mt-4 overflow-x-auto rounded-xl border border-white/[.06] bg-black/25 px-3 py-2 font-mono text-[11.5px] leading-relaxed text-slate-500">
      {children}
    </pre>
  )
}
