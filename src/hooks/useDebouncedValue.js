import { useEffect, useState } from 'react'

/** Returns `value` after it has stopped changing for `delay` ms. */
export function useDebouncedValue(value, delay = 150) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}
