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
