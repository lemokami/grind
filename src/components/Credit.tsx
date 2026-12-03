/** Credit for the visual design reference. */
export const DESIGN_SHOT = 'https://dribbble.com/shots/27746307-Edu-ai-AI-Co-Teacher-for-K-12-lesson-planning'
export const DESIGNER = 'https://dribbble.com/Nizamudesign'

export function DesignCredit({ className }: { className?: string }) {
  return (
    <p className={className}>
      Design inspired by{' '}
      <a className="underline underline-offset-2 hover:text-ink" href={DESIGN_SHOT} target="_blank" rel="noopener noreferrer">
        Edu.ai · AI Co-Teacher
      </a>{' '}
      by{' '}
      <a className="underline underline-offset-2 hover:text-ink" href={DESIGNER} target="_blank" rel="noopener noreferrer">
        Nizam
      </a>{' '}
      on Dribbble.
    </p>
  )
}

export const TIMELINE_SHOT = 'https://dribbble.com/shots/25349682-Project-Timeline'

/** Credit for the Plan timeline's design reference. */
export function TimelineCredit({ className }: { className?: string }) {
  return (
    <span className={className}>
      Timeline inspired by{' '}
      <a className="underline underline-offset-2 hover:text-ink" href={TIMELINE_SHOT} target="_blank" rel="noopener noreferrer">
        Project Timeline
      </a>{' '}
      on Dribbble
    </span>
  )
}

export const REPO_URL = 'https://github.com/lemokami/grind'
export const SUGGEST_URL = 'https://github.com/lemokami/grind/issues/new?template=question.yml'
export const BUG_URL = 'https://github.com/lemokami/grind/issues/new?template=bug.yml'

/** GitHub mark (lucide no longer ships brand icons). */
export function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  )
}

/** "Open source on GitHub · Suggest a question" line. */
export function ContributeLinks({ className }: { className?: string }) {
  return (
    <p className={className}>
      Grind is open source.{' '}
      <a className="underline underline-offset-2 hover:text-ink" href={REPO_URL} target="_blank" rel="noopener noreferrer">
        Contribute on GitHub
      </a>{' '}
      ·{' '}
      <a className="underline underline-offset-2 hover:text-ink" href={SUGGEST_URL} target="_blank" rel="noopener noreferrer">
        Suggest a question
      </a>{' '}
      ·{' '}
      <a className="underline underline-offset-2 hover:text-ink" href={BUG_URL} target="_blank" rel="noopener noreferrer">
        Report a bug
      </a>
    </p>
  )
}
