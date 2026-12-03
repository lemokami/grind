import { siCodecrafters, siGithub, siLeetcode } from 'simple-icons'
import type { Source } from '../types'
import { SOURCE_LABELS } from '../data'
import { cx } from './bits'

const SVG: Partial<Record<Source, { path: string; hex: string }>> = {
  leetcode: siLeetcode,
  github: siGithub,
  codecrafters: siCodecrafters,
}
const IMG: Partial<Record<Source, string>> = {
  greatfrontend: '/sources/greatfrontend.png',
  hellointerview: '/sources/hellointerview.png',
  datalemur: '/sources/datalemur.png',
}

/** Small brand mark for where a question lives (LeetCode, GreatFrontEnd, Hello Interview…). */
export function SourceIcon({ source, size = 16, className, mono }: { source: Source; size?: number; className?: string; mono?: boolean }) {
  const svg = SVG[source]
  const label = SOURCE_LABELS[source]
  if (svg)
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={cx('shrink-0', className)} fill={mono ? 'currentColor' : `#${svg.hex}`} role="img" aria-label={label}>
        <path d={svg.path} />
      </svg>
    )
  const img = IMG[source]
  if (img) return <img src={img} width={size} height={size} alt={label} className={cx('shrink-0 rounded-[4px]', className)} loading="lazy" />
  return null
}
