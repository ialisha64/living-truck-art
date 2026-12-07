import { FlowerMark } from './Ornaments'

/** Shown over a 3D stage while the browser restores a lost graphics context. */
export default function GpuLostOverlay({ lost }) {
  if (!lost) return null
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-night/80 backdrop-blur-sm" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-center text-sm text-ivory/75">
        <FlowerMark size={44} spin />
        <p>The graphics processor was reset. Restoring the artwork…</p>
      </div>
    </div>
  )
}
