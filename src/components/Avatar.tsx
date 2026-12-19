import { initials } from '../lib/roles'

const COLORS = [
  'from-blue-600 to-sky-500', 'from-violet-600 to-fuchsia-500', 'from-emerald-600 to-teal-500',
  'from-amber-500 to-orange-500', 'from-rose-600 to-pink-500', 'from-indigo-600 to-blue-500',
]

/** Initials in a colour that stays the same for the same name. */
export default function Avatar({ name, size = 'md', muted = false }: { name: string; size?: 'xs' | 'sm' | 'md' | 'lg'; muted?: boolean }) {
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const sizes = { xs: 'h-5 w-5 text-[9px]', sm: 'h-7 w-7 text-[10px]', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm' }
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white ${sizes[size]} ${
        muted ? 'from-slate-300 to-slate-400' : COLORS[hash % COLORS.length]
      }`}
    >
      {initials(name)}
    </span>
  )
}
