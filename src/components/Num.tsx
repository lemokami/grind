import { useEffect, useState } from 'react'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'

// Same strong ease-out as the rest of the UI, so digits settle like everything else.
const transformTiming = { duration: 650, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
const spinTiming = { duration: 650, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
const opacityTiming = { duration: 300, easing: 'ease-out' }

/** Starts at 0 and rolls up to the real value once, on mount. */
function useRollUp(value: number, rollUp: boolean) {
  const [shown, setShown] = useState(rollUp ? 0 : value)
  useEffect(() => {
    // Defer one frame so NumberFlow sees a change and animates it.
    const id = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(id)
  }, [value])
  return shown
}

/** Animated number: digits roll when the value changes (NumberFlow). */
export function Num({ value, rollUp = false, className, suffix }: { value: number; rollUp?: boolean; className?: string; suffix?: string }) {
  const shown = useRollUp(value, rollUp)
  return (
    <NumberFlow
      value={shown}
      suffix={suffix}
      className={className}
      transformTiming={transformTiming}
      spinTiming={spinTiming}
      opacityTiming={opacityTiming}
      willChange
    />
  )
}

/** "3h 42m" / "42m" with hours and minutes rolling together. */
export function Duration({ minutes, rollUp = false, className }: { minutes: number; rollUp?: boolean; className?: string }) {
  const shown = useRollUp(minutes, rollUp)
  const h = Math.floor(shown / 60)
  const m = shown % 60
  return (
    <NumberFlowGroup>
      <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {h > 0 && (
          <>
            <NumberFlow value={h} suffix="h" transformTiming={transformTiming} spinTiming={spinTiming} opacityTiming={opacityTiming} />{' '}
          </>
        )}
        <NumberFlow value={m} suffix="m" format={h > 0 ? { minimumIntegerDigits: 2 } : undefined} transformTiming={transformTiming} spinTiming={spinTiming} opacityTiming={opacityTiming} />
      </span>
    </NumberFlowGroup>
  )
}
