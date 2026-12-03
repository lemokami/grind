import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Repeat, Sparkles, Star, Target } from 'lucide-react'
import { saveSettings, requestPersistentStorage } from '../db/db'
import { LEVELS, type Level, type Question, type Settings } from '../types'
import { defaultSets, inPlan, tracksFromSets } from '../data/sets'
import { COMPANY_BY_ID, COMPANY_SOURCE } from '../data/companies'
import { CompanyLogo, CompanyPicker } from '../components/Companies'
import { SetPicker } from '../components/SetPicker'
import { ContributeLinks, DesignCredit } from '../components/Credit'
import { buildToday } from '../lib/queue'
import { Segmented, cx, questionSubtitle, stagger, trackOf } from '../components/bits'
import { Logo } from '../components/Shell'
import { Num } from '../components/Num'
import { WeeklyPicker } from '../components/WeeklyPicker'
import { formatHours, weeklyMinutes, weeklyTotal, type WeeklyTargets } from '../lib/weekly'
import { DAILY_OPTIONS, INTERVIEW_PRESETS, formatDaily, paceFor } from '../lib/goal'
import { addDays, dayKey, daysBetween, parseDay, startOfDay } from '../lib/dates'
import { format } from 'date-fns'
import { TRACKS } from '../types'

const STEPS = ['Welcome', 'Interview', 'About you', 'Time', 'Companies', 'Your plan'] as const
const S = { welcome: 0, interview: 1, about: 2, time: 3, companies: 4, ready: 5 } as const
type InterviewChoice = (typeof INTERVIEW_PRESETS)[number]['id'] | 'date' | 'none'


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

function Choice({ active, onClick, title, sub, i, children }: { active: boolean; onClick: () => void; title: string; sub?: string; i: number; children?: ReactNode }) {
  return (
    <div
      role="radio"
      aria-checked={active}
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === ' ' ? (e.preventDefault(), onClick()) : undefined)}
      style={stagger(i)}
      className={cx('enter press flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left outline-none focus-visible:ring-4 focus-visible:ring-brand/20', active ? 'border-ink bg-ink text-white' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}
    >
      <span className={cx('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200', active ? 'border-lime bg-lime text-ink' : 'border-zinc-300')}>{active && <Check className="size-3.5" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {sub && <span className={cx('block text-sm', active ? 'text-white/70' : 'text-zinc-500')}>{sub}</span>}
        {children}
      </span>
    </div>
  )
}

export function Onboarding({ settings, questions }: { settings: Settings; questions: Question[] }) {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState<'forward' | 'back'>('forward')
  const [leaving, setLeaving] = useState(false)
  const [name, setName] = useState(settings.name)
  const [level, setLevelState] = useState<Level>(settings.level)
  const [sets, setSets] = useState<string[]>(settings.sets ?? defaultSets(settings.level))
  const [interview, setInterview] = useState<InterviewChoice>('1m')
  const [customDate, setCustomDate] = useState(dayKey(addDays(new Date(), 21)))
  const [dailyMinutes, setDailyMinutes] = useState(settings.dailyMinutes ?? 60)
  // Hand-tuned weekly numbers from "Customise"; null = worked out from the time a day.
  const [weeklyOverride, setWeeklyOverride] = useState<WeeklyTargets | null>(null)
  const [customise, setCustomise] = useState(false)
  // Picking a level pre-selects its sets.
  const setLevel = (l: Level) => {
    setLevelState(l)
    setSets(defaultSets(l))
    setWeeklyOverride(null)
  }
  const [backupIntervalDays, setBackupIntervalDays] = useState(settings.backupIntervalDays)
  const [hidePremium, setHidePremium] = useState(settings.hidePremium)
  const [companies, setCompanies] = useState<string[]>(settings.companies ?? [])
  const nameRef = useRef<HTMLInputElement>(null)

  const today = startOfDay(new Date())
  const finalSets = sets
  const tracks = tracksFromSets(companies.length ? [...sets, 'dsa-company'] : sets)
  const auto = paceFor(level, tracks, dailyMinutes)
  const weekly = weeklyOverride ?? auto
  const perWeek = weeklyTotal(weekly)
  const interviewDate = interview === 'none' ? null : interview === 'date' ? customDate : dayKey(addDays(today, INTERVIEW_PRESETS.find((p) => p.id === interview)!.days))
  const daysLeft = interviewDate ? Math.max(0, daysBetween(today, parseDay(interviewDate))) : null

  const countFor = (setIds: string[]) => {
    const on = new Set(setIds)
    return questions.filter((q) => !q.custom && inPlan(q, on, { hidePremium, companies })).length
  }
  const pool = countFor(finalSets)
  const weeksToAll = perWeek ? Math.ceil(pool / perWeek) : null
  const finishDate = weeksToAll != null ? addDays(today, weeksToAll * 7) : null
  const reachable = daysLeft != null ? Math.min(pool, Math.floor((perWeek * daysLeft) / 7)) : pool
  const paused = TRACKS.filter((t) => tracks.includes(t.id) && !weekly[t.id])
  const draft: Settings = { ...settings, name, level, sets: finalSets, tracks, companies, weekly: weeklyOverride, backupIntervalDays, hidePremium, interviewDate, dailyMinutes, schedule: {}, snoozed: {}, createdAt: new Date().toISOString() }
  const firstPicks = useMemo(() => buildToday(questions, [], draft).fresh, [questions, level, finalSets.join(), companies.join(), JSON.stringify(weekly), hidePremium]) // eslint-disable-line react-hooks/exhaustive-deps

  const canContinue = !(step === S.interview && interview === 'date' && !customDate) && (sets.length > 0 || companies.length > 0)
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
    await saveSettings({ onboarded: true, name: name.trim(), level, sets: finalSets, tracks, companies, weekly: weeklyOverride, backupIntervalDays, hidePremium, interviewDate, dailyMinutes, schedule: {}, snoozed: {}, createdAt: new Date().toISOString() })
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
    if (step === S.about) nameRef.current?.focus()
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

            {step === S.interview && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">When's your interview?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">Grind fits your plan to the time you have, and puts the most important questions first.</p>
                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  {INTERVIEW_PRESETS.map((p, i) => (
                    <Choice key={p.id} active={interview === p.id} onClick={() => setInterview(p.id)} i={i} title={p.label} sub={format(addDays(today, p.days), 'EEE d MMM')} />
                  ))}
                  <Choice active={interview === 'date'} onClick={() => setInterview('date')} i={4} title="I know the date" sub={interview === 'date' ? undefined : 'Pick a day'}>
                    {interview === 'date' && (
                      <input
                        type="date"
                        className="input mt-2 w-full text-ink"
                        value={customDate}
                        min={dayKey(addDays(today, 1))}
                        onChange={(e) => setCustomDate(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Interview date"
                      />
                    )}
                  </Choice>
                  <Choice active={interview === 'none'} onClick={() => setInterview('none')} i={5} title="No date yet" sub="Just keeping sharp" />
                </div>
              </div>
            )}

            {step === S.about && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">A bit about you</h2>
                <p className="mt-2 text-[15px] text-zinc-600">Your level picks the question sets. You can change them on the last step.</p>
                <input ref={nameRef} autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" className="input mt-6 h-12 w-full rounded-2xl px-4 text-base sm:w-80" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name (optional)" aria-label="Your first name" />
                <div className="mt-4 space-y-3">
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

            {step === S.time && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">How much time a day?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">Be realistic: a steady hour beats a burnt-out weekend. About a third goes to reviewing questions you've done.</p>
                <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {DAILY_OPTIONS.map((m, i) => {
                    const n = weeklyTotal(paceFor(level, tracks, m))
                    return (
                      <button key={m} onClick={() => { setDailyMinutes(m); setWeeklyOverride(null) }} style={stagger(i)} className={cx('enter press flex flex-col items-start rounded-2xl border p-4 text-left', dailyMinutes === m ? 'border-ink bg-ink text-white' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}>
                        <span className="text-lg font-semibold">{formatDaily(m)}</span>
                        <span className={cx('mt-0.5 text-xs', dailyMinutes === m ? 'text-white/70' : 'text-zinc-500')}>{n} new a week</span>
                      </button>
                    )
                  })}
                </div>
                <div className="mt-6 rounded-2xl bg-[#f5f6fb] p-4" aria-live="polite">
                  <p className="text-sm font-semibold">Each week that's</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {TRACKS.filter((t) => tracks.includes(t.id)).map((t) => (
                      <li key={t.id} className={cx('rounded-lg px-2.5 py-1 text-sm transition-colors duration-200', auto[t.id] ? 'bg-white ring-1 ring-zinc-200' : 'text-zinc-400 line-through')}>
                        {auto[t.id] ? `${auto[t.id]} ${t.short}` : t.short}
                      </li>
                    ))}
                  </ul>
                  {paused.length > 0 && !weeklyOverride && <p className="mt-2 text-xs text-zinc-500">Not enough time for {paused.map((t) => t.short).join(', ')} yet. Add time, or switch them on later in Settings.</p>}
                </div>
              </div>
            )}

            {step === S.companies && (
              <div>
                <h2 tabIndex={-1} className="text-[30px] font-semibold tracking-tight text-balance outline-none">Where are you interviewing?</h2>
                <p className="mt-2 text-[15px] text-zinc-600">Optional. Questions your target companies ask most go to the front of your queue and are marked with their logo.</p>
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

            {step === S.ready && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-2.5 py-1 text-xs font-semibold">
                  <Check className="size-3" /> Your plan
                </span>
                <h2 tabIndex={-1} className="mt-4 text-[28px] font-semibold leading-tight tracking-tight text-balance outline-none sm:text-[30px]">
                  {daysLeft != null && reachable < pool
                    ? `About ${reachable} questions before your interview`
                    : finishDate
                      ? `All ${pool} questions by ${format(finishDate, 'd MMM')}`
                      : 'Nothing scheduled yet'}
                </h2>
                <p className="mt-2 text-[15px] text-zinc-600">
                  {daysLeft != null && reachable < pool
                    ? `That's ${reachable} of the ${pool} in your plan, at ${formatDaily(dailyMinutes)} a day. The most important ones come first: ${companies.length ? 'your target companies, then ' : ''}the core lists like Blind 75.`
                    : daysLeft != null && finishDate
                      ? `${Math.max(0, daysBetween(finishDate, parseDay(interviewDate!)))} days to spare before your interview, for extra reviews.`
                      : perWeek
                        ? `At ${formatDaily(dailyMinutes)} a day you'll meet every question in your plan once, then keep reviewing.`
                        : 'Add some time a day or pick a set to get questions.'}
                </p>
                {daysLeft != null && reachable < pool && !weeklyOverride && DAILY_OPTIONS.some((m) => m > dailyMinutes) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-zinc-500">More time?</span>
                    {DAILY_OPTIONS.filter((m) => m > dailyMinutes).map((m) => (
                      <button key={m} className="btn btn-sm" onClick={() => setDailyMinutes(m)}>
                        {formatDaily(m)} a day → ~{Math.min(pool, Math.floor((weeklyTotal(paceFor(level, tracks, m)) * daysLeft) / 7))}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    [perWeek, 'new a week'],
                    [formatHours(Math.round(weeklyMinutes(weekly) / 7 / (1 - 0.35))), 'a day, with reviews'],
                    daysLeft != null ? [daysLeft, daysLeft === 1 ? 'day to go' : 'days to go'] : [pool, 'in your plan'],
                  ].map(([v, l], i) => (
                    <div key={String(l)} className="enter dashed p-4" style={stagger(i)}>
                      <p className="text-[26px] font-semibold leading-none sm:text-[30px]">{v}</p>
                      <p className="mt-1.5 text-sm text-zinc-500">{l}</p>
                    </div>
                  ))}
                </div>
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
                {firstPicks.length > 0 && (
                  <>
                    <p className="mt-6 text-sm font-semibold">Today you'll start with</p>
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
                  </>
                )}
                <p className="mt-3 text-sm text-zinc-500">You can move whole sets around on the Plan page, and skip any question to tomorrow.</p>

                <button className="press mt-6 flex w-full items-center justify-between rounded-2xl border border-dashed border-zinc-300 px-4 py-3 text-left hover:bg-zinc-50" onClick={() => setCustomise((c) => !c)} aria-expanded={customise}>
                  <span>
                    <span className="block font-semibold">Customise</span>
                    <span className="block text-sm text-zinc-500">Question sets, per-track pace, premium questions, backups</span>
                  </span>
                  <ChevronDown className={cx('size-4 transition-transform duration-200 ease-snappy', customise && 'rotate-180')} />
                </button>
                {customise && (
                  <div className="enter mt-4 space-y-8">
                    <div>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <p className="font-semibold">
                          Question sets · <Num value={pool} /> questions
                        </p>
                        <button className="btn btn-sm" onClick={() => setSets(defaultSets(level))} disabled={sets.join() === defaultSets(level).join()}>
                          Reset to recommended
                        </button>
                      </div>
                      <div className="mt-3">
                        <SetPicker questions={questions} level={level} value={sets} onChange={setSets} hidePremium={hidePremium} />
                      </div>
                      {sets.length === 0 && <p className="enter mt-3 text-sm text-red-600">Choose at least one set.</p>}
                    </div>
                    <div>
                      <p className="font-semibold">New questions a week</p>
                      <p className="mb-3 text-sm text-zinc-500">Worked out from {formatDaily(dailyMinutes)} a day. Change any track; Reset puts it back.</p>
                      <WeeklyPicker value={weekly} onChange={setWeeklyOverride} tracks={tracks} recommended={auto} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-4">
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
                    <div className="flex items-center justify-between gap-4 border-t border-dashed border-zinc-300 pt-6">
                      <div>
                        <p className="font-semibold">Hide premium questions</p>
                        <p className="text-sm text-zinc-500">Skip ones that need a paid LeetCode, GreatFrontEnd or Hello Interview plan.</p>
                      </div>
                      <Switch checked={hidePremium} onChange={setHidePremium} label="Hide premium questions" />
                    </div>
                  </div>
                )}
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
