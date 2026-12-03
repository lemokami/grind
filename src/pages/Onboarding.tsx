import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Minus, Plus, Repeat, Sparkles, Star, Target } from 'lucide-react'
import { saveSettings, requestPersistentStorage } from '../db/db'
import { LEVELS, TRACKS, type Level, type Question, type Settings } from '../types'
import { SET_BY_ID, defaultSets, inPlan, tracksFromSets } from '../data/sets'
import { COMPANY_BY_ID, COMPANY_SOURCE, companyScore } from '../data/companies'
import { AskedAt, CompanyLogo, CompanyPicker } from '../components/Companies'
import { seedCalibration } from '../lib/actions'
import { SetPicker } from '../components/SetPicker'
import { ContributeLinks, DesignCredit } from '../components/Credit'
import { buildToday } from '../lib/queue'
import { Segmented, cx, questionSubtitle, stagger, trackOf } from '../components/bits'
import { Logo } from '../components/Shell'
import { Num } from '../components/Num'

const STEPS = ['Welcome', 'Name', 'Level', 'Target companies', 'What to practise', 'Quick check', 'Pace', 'Ready'] as const
const S = { welcome: 0, name: 1, level: 2, companies: 3, sets: 4, check: 5, pace: 6, ready: 7 } as const

type Feel = 'new' | 'hard' | 'okay' | 'easy'
const FEEL: [Feel, string][] = [
  ['new', 'Never seen'],
  ['hard', 'Hard'],
  ['okay', 'Okay'],
  ['easy', 'Easy'],
]
const FEEL_GRADE: Record<Exclude<Feel, 'new'>, 2 | 3 | 4> = { hard: 2, okay: 3, easy: 4 }

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('press relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200', checked ? 'bg-ink' : 'bg-zinc-300')}
    >
      <span className={cx('absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-snappy', checked && 'translate-x-5')} />
    </button>
  )
}

export function Onboarding({ settings, questions }: { settings: Settings; questions: Question[] }) {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState<'forward' | 'back'>('forward')
  const [leaving, setLeaving] = useState(false)
  const [name, setName] = useState(settings.name)
  const [level, setLevelState] = useState<Level>(settings.level)
  const [sets, setSets] = useState<string[]>(settings.sets ?? defaultSets(settings.level))
  // Picking a level pre-selects its sets; the next step lets people change any of them.
  const setLevel = (l: Level) => {
    setLevelState(l)
    setSets(defaultSets(l))
  }
  const tracks = tracksFromSets(sets)
  const [newPerDay, setNewPerDay] = useState(settings.newPerDay)
  const [backupIntervalDays, setBackupIntervalDays] = useState(settings.backupIntervalDays)
  const [hidePremium, setHidePremium] = useState(settings.hidePremium)
  const [companies, setCompanies] = useState<string[]>(settings.companies ?? [])
  const [feel, setFeel] = useState<Record<string, Feel>>({})
  const [keepSets, setKeepSets] = useState<string[]>([])
  const nameRef = useRef<HTMLInputElement>(null)

  // Quick check: one representative question per chosen set (target-company favourites first).
  const samples = useMemo(() => {
    const out: Question[] = []
    for (const id of sets) {
      const pick = questions
        .filter((q) => q.set === id && !(hidePremium && q.premium))
        .sort((a, b) => companyScore(b, companies) - companyScore(a, companies) || a.order - b.order)[0]
      if (pick) out.push(pick)
    }
    return out.slice(0, 24)
  }, [questions, sets, companies, hidePremium])
  // Sets whose sample felt easy are suggested to drop (people can keep them on the last step).
  const easySets = samples.filter((q) => feel[q.id] === 'easy').map((q) => q.set!)
  const droppedSets = easySets.filter((id) => !keepSets.includes(id))
  const finalSets = sets.filter((id) => !droppedSets.includes(id))

  const countFor = (setIds: string[]) => {
    const on = new Set(setIds)
    return questions.filter((q) => !q.custom && inPlan(q, on, { hidePremium, companies })).length
  }
  const pool = countFor(step >= S.check ? finalSets : sets)
  const draft: Settings = { ...settings, name, level, sets: finalSets, tracks: tracksFromSets(finalSets), companies, newPerDay, backupIntervalDays, hidePremium }
  const firstPicks = useMemo(() => buildToday(questions, [], draft).fresh, [questions, level, finalSets.join(), companies.join(), newPerDay, hidePremium]) // eslint-disable-line react-hooks/exhaustive-deps
  const minutesPerDay = Math.round((newPerDay * TRACKS.filter((t) => tracks.includes(t.id)).reduce((s, t) => s + t.minutes, 0)) / Math.max(1, tracks.length))

  const canContinue = step !== S.sets || sets.length > 0 || companies.length > 0
  const last = step === STEPS.length - 1

  const go = (to: number) => {
    if (to < 0 || to >= STEPS.length) return
    setDir(to > step ? 'forward' : 'back')
    setStep(to)
  }

  const finish = async () => {
    setLeaving(true)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    await new Promise((r) => setTimeout(r, reduce ? 0 : 220))
    await seedCalibration(
      samples.filter((q) => feel[q.id] && feel[q.id] !== 'new').map((q) => ({ questionId: q.id, grade: FEEL_GRADE[feel[q.id] as Exclude<Feel, 'new'>] })),
    )
    await saveSettings({ onboarded: true, name: name.trim(), level, sets: finalSets, tracks: tracksFromSets(finalSets), companies, newPerDay, backupIntervalDays, hidePremium, createdAt: new Date().toISOString() })
    requestPersistentStorage()
  }

  const next = () => {
    if (!canContinue) return
    if (last) finish()
    else go(step + 1)
  }

  const stepRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    // Move focus to the new step so keyboard and screen-reader users land on it.
    if (step === S.name) nameRef.current?.focus()
    else stepRef.current?.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true })
  }, [step])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })


  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-3 py-6 sm:py-10" style={leaving ? { animation: 'dialog-out 220ms ease-in both' } : undefined}>
      <div className="w-full max-w-2xl">
        <div className="enter mb-5 flex items-center justify-between px-2">
          <Logo />
          <span className="text-sm text-zinc-500 tabular-nums">
            {step > 0 ? `Step ${step} of ${STEPS.length - 1} · ${STEPS[step]}` : 'Takes about a minute'}
          </span>
        </div>

        <div className="enter panel flex min-h-[560px] flex-col overflow-x-clip p-6 pb-0 sm:p-10 sm:pb-0" style={stagger(1)}>
          {/* progress */}
          <div className="flex gap-1.5" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={STEPS.length - 1} aria-valuenow={step} aria-valuetext={`Step ${step} of ${STEPS.length - 1}: ${STEPS[step]}`}>
            {STEPS.slice(1).map((s, i) => (
              <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                <span className={cx('block h-full origin-left rounded-full bg-ink transition-transform duration-500 ease-snappy', i < step ? 'scale-x-100' : 'scale-x-0')} />
              </span>
            ))}
          </div>

          <div key={step} ref={stepRef} className={cx('flex-1 pt-8', dir === 'forward' ? 'step-forward' : 'step-back')}>
            {step === 0 && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-2.5 py-1 text-xs font-semibold">
                  <Sparkles className="size-3" /> Daily interview reps
                </span>
                <h1 tabIndex={-1} className="mt-4 text-[34px] outline-none font-semibold leading-tight tracking-tight sm:text-[42px]">
                  Practise a little every day.
                  <br />
                  <span className="text-zinc-400">Remember it on interview day.</span>
                </h1>
                <p className="mt-3 max-w-lg text-[15px] text-zinc-600">Grind uses spaced repetition: questions you find hard come back sooner, and the ones you've nailed fade out. Your progress stays in this browser.</p>
                <ol className="mt-8 grid gap-3 sm:grid-cols-3">
                  {[
                    { icon: Target, title: 'Solve', body: 'Open a question on LeetCode, GreatFrontEnd or Hello Interview and solve it.' },
                    { icon: Star, title: 'Rate it', body: 'Again, Hard, Good or Easy. Be honest, it shapes your schedule.' },
                    { icon: Repeat, title: 'It comes back', body: 'Right before you would forget it. Hard ones sooner, easy ones later.' },
                  ].map((c, i) => (
                    <li key={c.title} className="enter dashed p-4" style={stagger(i + 2)}>
                      <span className="flex size-9 items-center justify-center rounded-xl bg-ink text-lime">
                        <c.icon className="size-4" />
                      </span>
                      <p className="mt-3 font-semibold">
                        {i + 1}. {c.title}
                      </p>
                      <p className="mt-1 text-sm text-zinc-500">{c.body}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {step === S.name && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">What should we call you?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">Used for your greeting. Optional: leave it blank and continue.</p>
                <input ref={nameRef} className="input mt-8 h-14 w-full rounded-2xl px-4 text-lg sm:w-96" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" aria-label="Your first name" />
                {name.trim() && <p className="enter mt-4 text-zinc-500">Good to meet you, {name.trim().split(' ')[0]} 👋</p>}
              </div>
            )}

            {step === S.level && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">Which level are you aiming for?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">This pre-selects your question sets. You can change any of them on the next step.</p>
                <div className="mt-7 space-y-3">
                  {LEVELS.map((l, i) => {
                    const active = level === l.id
                    const n = countFor(defaultSets(l.id))
                    return (
                      <button key={l.id} onClick={() => setLevel(l.id)} style={stagger(i)} className={cx('enter press flex w-full items-center gap-4 rounded-2xl border p-4 text-left', active ? 'border-ink bg-ink text-white' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}>
                        <span className={cx('flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200', active ? 'border-lime bg-lime text-ink' : 'border-zinc-300')}>{active && <Check className="size-3.5" />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{l.label}</span>
                          <span className={cx('block text-sm', active ? 'text-white/70' : 'text-zinc-500')}>{l.blurb}</span>
                        </span>
                        <span className={cx('text-sm tabular-nums', active ? 'text-white/80' : 'text-zinc-500')}>{n} Qs</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {step === S.companies && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">Where are you interviewing?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">Pick your target companies. Questions they ask most go to the front of your queue and are marked with their logo. Skip this if you're not sure yet.</p>
                <p className="mt-4 text-sm font-medium" aria-live="polite">
                  {companies.length ? `${companies.length} selected` : 'None selected'}
                </p>
                <div className="mt-3">
                  <CompanyPicker value={companies} onChange={setCompanies} questions={questions} />
                </div>
                <p className="mt-4 text-xs text-zinc-500">
                  Company questions come from a{' '}
                  <a className="underline" href={COMPANY_SOURCE} target="_blank" rel="noopener noreferrer">
                    community-maintained list
                  </a>
                  ; how often each was asked is approximate.
                </p>
              </div>
            )}

            {step === S.sets && (
              <div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="max-w-lg">
                    <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">What do you want to practise?</h2>
                    <p className="mt-2 text-[15px] text-zinc-600">
                      We pre-selected what fits a {LEVELS.find((l) => l.id === level)?.label.toLowerCase()} engineer. Weaker at frontend or backend? Switch those sets on too.
                    </p>
                  </div>
                  <button className="btn btn-sm" onClick={() => setSets(defaultSets(level))} disabled={sets.join() === defaultSets(level).join()}>
                    Reset to recommended
                  </button>
                </div>
                <p className="mt-4 text-sm font-medium tabular-nums" aria-live="polite">
                  <Num value={pool} /> questions in {sets.length} {sets.length === 1 ? 'set' : 'sets'}
                </p>
                <div className="mt-4">
                  <SetPicker questions={questions} level={level} value={sets} onChange={setSets} hidePremium={hidePremium} />
                </div>
                {sets.length === 0 && <p className="enter mt-4 text-sm text-red-600">Choose at least one set to continue.</p>}
              </div>
            )}

            {step === S.check && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">Quick check: how do these feel?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">One question from each set you picked. Don't solve them, just be honest. Sets that feel easy get skipped so your plan stays small; anything hard comes up sooner.</p>
                <ul className="mt-6 space-y-2">
                  {samples.map((q, i) => (
                    <li key={q.id} className="enter row flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:pl-4" style={stagger(Math.min(i, 10))}>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium">{q.title}</span>
                          {q.companies && <AskedAt q={q} targets={companies} max={2} size={16} />}
                        </span>
                        <span className="block truncate text-xs text-zinc-500">
                          {trackOf(q.track).code} · {SET_BY_ID.get(q.set!)?.label}
                        </span>
                      </span>
                      <span className="grid shrink-0 grid-cols-4 gap-1 rounded-xl bg-white p-1 ring-1 ring-zinc-200" role="radiogroup" aria-label={`How does ${q.title} feel?`}>
                        {FEEL.map(([f, label]) => (
                          <button
                            key={f}
                            type="button"
                            role="radio"
                            aria-checked={feel[q.id] === f}
                            onClick={() => setFeel((cur) => ({ ...cur, [q.id]: f }))}
                            className={cx('press whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium sm:text-[13px]', feel[q.id] === f ? (f === 'easy' ? 'bg-lime text-ink' : f === 'hard' ? 'bg-amber-100 text-amber-900' : 'bg-ink text-white') : 'text-zinc-600 hover:bg-zinc-100')}
                          >
                            {label}
                          </button>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-zinc-500" aria-live="polite">
                  {Object.keys(feel).length} of {samples.length} answered{easySets.length ? ` · ${easySets.length} ${easySets.length === 1 ? 'set' : 'sets'} you can skip` : ''}. Unanswered is fine.
                </p>
              </div>
            )}

            {step === S.pace && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">Set your daily pace</h2>
                <p className="mt-2 text-[15px] text-zinc-600">New questions per day, rotated across your tracks. Reviews of earlier questions come on top.</p>
                <div className="mt-7 flex flex-wrap items-center gap-5 rounded-2xl bg-[#f5f6fb] p-5">
                  <div className="flex items-center gap-2">
                    <button className="btn size-12 rounded-2xl p-0" onClick={() => setNewPerDay((n) => Math.max(1, n - 1))} aria-label="Fewer" disabled={newPerDay <= 1}>
                      <Minus className="size-4" />
                    </button>
                    <span className="w-16 text-center text-[40px] font-semibold leading-none">
                      <Num value={newPerDay} />
                    </span>
                    <button className="btn size-12 rounded-2xl p-0" onClick={() => setNewPerDay((n) => Math.min(10, n + 1))} aria-label="More" disabled={newPerDay >= 10}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <div>
                    <p className="font-semibold">
                      new questions a day {newPerDay === 3 && <span className="ml-1 rounded-md bg-lime px-1.5 py-0.5 text-xs font-semibold">Recommended</span>}
                    </p>
                    <p className="text-sm text-zinc-500">
                      about <Num value={minutesPerDay} /> min a day, plus reviews
                    </p>
                  </div>
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">Backup reminder</p>
                    <p className="text-sm text-zinc-500">Your progress only lives in this browser.</p>
                  </div>
                  <Segmented<string>
                    value={String(backupIntervalDays)}
                    onChange={(v) => setBackupIntervalDays(Number(v))}
                    options={[
                      ['3', 'Every 3 days'],
                      ['5', '5 days'],
                      ['7', '7 days'],
                    ]}
                  />
                </div>
                <div className="mt-6 flex items-center justify-between gap-4 border-t border-dashed border-zinc-300 pt-6">
                  <div>
                    <p className="font-semibold">Hide premium questions</p>
                    <p className="text-sm text-zinc-500">Skip ones that need a paid LeetCode, GreatFrontEnd or Hello Interview plan.</p>
                  </div>
                  <Switch checked={hidePremium} onChange={setHidePremium} label="Hide premium questions" />
                </div>
              </div>
            )}

            {step === S.ready && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-2.5 py-1 text-xs font-semibold">
                  <Check className="size-3" /> All set
                </span>
                <h2 tabIndex={-1} className="mt-4 text-[30px] font-semibold tracking-tight outline-none">{name.trim() ? `You're ready, ${name.trim().split(' ')[0]}.` : "You're ready."}</h2>
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    [pool, 'questions in your pool'],
                    [sets.length, sets.length === 1 ? 'set' : 'sets'],
                    [newPerDay, 'new a day'],
                  ].map(([v, l], i) => (
                    <div key={String(l)} className="enter dashed p-4" style={stagger(i)}>
                      <p className="text-[30px] font-semibold leading-none">{v}</p>
                      <p className="mt-1.5 text-sm text-zinc-500">{l}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-sm text-zinc-500">
                  At {newPerDay} new a day that's about {Math.max(1, Math.ceil(pool / newPerDay / 7))} weeks to see every question once. Too much? Go back and switch off sets, or rate more as easy.
                </p>
                <p className="mt-3 text-[15px] text-zinc-600">Open a question, solve it on its site, then come back and rate how hard it was. Grind schedules the next review for you.</p>
                {easySets.length > 0 && (
                  <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 p-4">
                    <p className="text-sm font-semibold">Skipping what you already know</p>
                    <p className="text-sm text-zinc-500">These felt easy, so they're out of your plan. Keep any you still want.</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {easySets.map((id) => {
                        const kept = keepSets.includes(id)
                        return (
                          <li key={id}>
                            <button type="button" onClick={() => setKeepSets((cur) => (kept ? cur.filter((x) => x !== id) : [...cur, id]))} className={cx('press rounded-lg px-3 py-1.5 text-sm', kept ? 'bg-ink text-white' : 'bg-zinc-100 text-zinc-500 line-through')}>
                              {SET_BY_ID.get(id)?.label} {kept ? '· kept' : '· keep?'}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
                {companies.length > 0 && (
                  <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-zinc-600">
                    Targeting
                    {companies.map((id) => (
                      <span key={id} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 py-1 pl-1 pr-2">
                        <CompanyLogo id={id} size={18} /> {COMPANY_BY_ID.get(id)?.name}
                      </span>
                    ))}
                  </p>
                )}
                <p className="mt-6 text-sm font-semibold">Your first questions</p>
                <ul className="mt-2 space-y-2">
                  {firstPicks.map((q, i) => (
                    <li key={q.id} className="enter row flex items-center gap-3 px-4 py-3" style={stagger(i + 3)}>
                      <span className="w-10 text-sm font-semibold">{trackOf(q.track).code}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{q.title}</span>
                        <span className="block truncate text-xs text-zinc-500">{questionSubtitle(q)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="sticky bottom-0 z-10 -mx-6 mt-8 flex flex-col-reverse gap-2 rounded-b-[28px] border-t border-zinc-100 bg-white/90 px-6 py-4 backdrop-blur-md sm:-mx-10 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-10 sm:py-6">
            {step > 0 ? (
              <button className="btn h-12 w-full px-5 sm:w-auto" onClick={() => go(step - 1)}>
                <ArrowLeft className="size-4" /> Back
              </button>
            ) : (
              <button className="btn h-12 w-full border-transparent px-2 text-zinc-600 hover:bg-transparent hover:text-ink sm:w-auto sm:px-4" onClick={() => go(STEPS.length - 1)}>
                Use recommended setup
              </button>
            )}
            <div className="flex w-full items-center gap-3 sm:w-auto">
              <button className={cx('btn h-12 w-full px-6 text-[15px] sm:w-auto', last ? 'btn-lime' : 'btn-primary')} onClick={next} disabled={!canContinue || leaving}>
                {step === 0 ? 'Set up my plan' : last ? 'Start grinding' : 'Continue'}
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
        <p className="mt-4 hidden text-center text-xs text-zinc-500 sm:block">
          Press <kbd className="rounded bg-white px-1.5 py-0.5">Enter</kbd> to continue
        </p>
        <DesignCredit className="mt-2 text-center text-xs text-zinc-400" />
        <ContributeLinks className="mt-1 text-center text-xs text-zinc-400" />
      </div>
    </div>
  )
}
