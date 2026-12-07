/**
 * Small status chip shown on a 3D stage while new artwork is being prepared
 * (the previous artwork stays visible underneath). Matches the Studio's
 * "Generating pattern…" chip.
 */
export default function PreparingChip({ show, label = 'Preparing artwork…', className = '' }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={`pointer-events-none flex items-center gap-1.5 rounded-full bg-night/60 px-3 py-1 text-[10px] tracking-[0.2em] text-marigold uppercase backdrop-blur-sm transition-opacity duration-300 ${
        show ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-marigold" aria-hidden="true" />
      {show ? label : ''}
    </span>
  )
}
