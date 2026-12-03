import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { cx } from './bits'

export interface SelectOption<T extends string | number> {
  value: T
  label: string
  /** Small grey text on the right, e.g. a count. */
  hint?: string
  icon?: ReactNode
}
export interface SelectGroup<T extends string | number> {
  label: string
  options: SelectOption<T>[]
}

type Items<T extends string | number> = (SelectOption<T> | SelectGroup<T>)[]
const isGroup = <T extends string | number>(x: SelectOption<T> | SelectGroup<T>): x is SelectGroup<T> => 'options' in x

/**
 * A dropdown that matches the rest of the UI (the native <select> menu can't be styled).
 * Keyboard: Enter/Space/↓ opens, ↑↓ move, Enter picks, Esc closes, typing filters long lists.
 */
export function Select<T extends string | number>({
  value,
  onChange,
  options,
  label,
  className,
  searchable,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: Items<T>
  /** Accessible name. */
  label: string
  className?: string
  /** Show a filter box. Defaults to on for long lists. */
  searchable?: boolean
  size?: 'sm' | 'md'
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<{ up: boolean; right: boolean }>({ up: false, right: false })
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const search = useRef<HTMLInputElement>(null)

  const flat = useMemo(() => options.flatMap((x) => (isGroup(x) ? x.options : [x])), [options])
  const showSearch = searchable ?? flat.length > 12
  const needle = query.trim().toLowerCase()
  // Visible rows, with group headers kept only when they still have matches.
  const rows = useMemo(() => {
    const out: ({ kind: 'group'; label: string } | { kind: 'option'; opt: SelectOption<T>; i: number })[] = []
    let i = 0
    const match = (o: SelectOption<T>) => !needle || o.label.toLowerCase().includes(needle)
    for (const x of options) {
      if (isGroup(x)) {
        const hits = x.options.filter(match)
        if (!hits.length) continue
        out.push({ kind: 'group', label: x.label })
        for (const o of hits) out.push({ kind: 'option', opt: o, i: i++ })
      } else if (match(x)) out.push({ kind: 'option', opt: x, i: i++ })
    }
    return out
  }, [options, needle])
  const visible = rows.flatMap((r) => (r.kind === 'option' ? [r.opt] : []))
  const selected = flat.find((o) => o.value === value)

  const openMenu = () => {
    setQuery('')
    const idx = flat.findIndex((o) => o.value === value)
    setActive(Math.max(0, idx))
    const r = button.current!.getBoundingClientRect()
    setPlace({ up: window.innerHeight - r.bottom < 300 && r.top > window.innerHeight - r.bottom, right: r.left + 280 > window.innerWidth })
    setOpen(true)
  }
  const close = (focus = true) => {
    setOpen(false)
    if (focus) button.current?.focus()
  }
  const pick = (o: SelectOption<T> | undefined) => {
    if (!o) return
    onChange(o.value)
    close()
  }

  // Close on outside press.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useLayoutEffect(() => {
    if (!open) return
    if (showSearch) search.current?.focus()
    else list.current?.focus()
  }, [open, showSearch])

  // Keep the highlighted option in view.
  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const onListKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(visible.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(visible.length - 1)
    else if (e.key === 'Enter') {
      e.preventDefault()
      pick(visible[active])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') close(false)
  }

  return (
    <div ref={root} className={cx('relative', className)}>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${selected?.label ?? ''}`}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            openMenu()
          }
        }}
        className={cx(
          'press flex w-full min-w-0 items-center gap-2 rounded-xl border bg-white text-left outline-none transition-[border-color,box-shadow] duration-150 hover:bg-zinc-50 focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/10',
          size === 'sm' ? 'h-8 rounded-lg px-2.5 text-xs' : 'h-10 px-3 text-sm',
          open ? 'border-brand ring-4 ring-brand/10' : 'border-zinc-200',
        )}
      >
        {selected?.icon}
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? 'Select…'}</span>
        <ChevronDown className={cx('size-4 shrink-0 text-zinc-400 transition-transform duration-200 ease-snappy', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          className={cx(
            'pop-in absolute z-50 w-max min-w-full max-w-[min(320px,calc(100vw-24px))] overflow-hidden rounded-2xl bg-white p-1.5 shadow-[0_12px_40px_-12px_rgba(11,11,15,0.25)] ring-1 ring-zinc-200',
            place.up ? 'bottom-[calc(100%+6px)] origin-bottom' : 'top-[calc(100%+6px)]',
            place.right ? 'right-0' : 'left-0',
          )}
        >
          {showSearch && (
            <label className="mb-1 flex h-9 items-center gap-2 rounded-xl bg-[#f5f6fb] px-2.5">
              <Search className="size-3.5 shrink-0 text-zinc-400" />
              <input
                ref={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(0)
                }}
                onKeyDown={onListKey}
                placeholder="Filter…"
                aria-label={`Filter ${label}`}
                aria-controls={`${id}-list`}
                aria-activedescendant={visible[active] ? `${id}-${active}` : undefined}
                autoComplete="off"
                data-1p-ignore
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-400"
              />
            </label>
          )}
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            tabIndex={-1}
            onKeyDown={onListKey}
            aria-activedescendant={visible[active] ? `${id}-${active}` : undefined}
            className="max-h-72 overflow-y-auto overscroll-contain outline-none"
          >
            {rows.length === 0 && <li className="px-3 py-2 text-sm text-zinc-500">No matches</li>}
            {rows.map((r, k) =>
              r.kind === 'group' ? (
                <li key={`g${k}`} role="presentation" className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                  {r.label}
                </li>
              ) : (
                <li
                  key={`${String(r.opt.value)}-${k}`}
                  id={`${id}-${r.i}`}
                  data-i={r.i}
                  role="option"
                  aria-selected={r.opt.value === value}
                  onPointerMove={() => setActive(r.i)}
                  onClick={() => pick(r.opt)}
                  className={cx('flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm', active === r.i && 'bg-[#f5f6fb]', r.opt.value === value && 'font-semibold')}
                >
                  {r.opt.icon}
                  <span className="min-w-0 flex-1 truncate">{r.opt.label}</span>
                  {r.opt.hint && <span className="shrink-0 text-xs font-normal text-zinc-400 tabular-nums">{r.opt.hint}</span>}
                  <Check className={cx('size-3.5 shrink-0', r.opt.value === value ? 'text-ink' : 'invisible')} />
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
