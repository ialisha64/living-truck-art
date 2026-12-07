/** Shown by <Canvas fallback> when WebGL is unavailable (old browsers, GPU blocklists). */
export default function WebGLFallback() {
  return (
    <div className="absolute inset-0 grid place-items-center p-6 text-center">
      <div className="max-w-sm rounded-2xl border border-white/10 bg-night/70 p-5 text-sm text-ivory/70">
        <p className="font-title text-xs tracking-[0.25em] text-marigold uppercase">3D unavailable</p>
        <p className="mt-2">
          Your browser or device has WebGL turned off, so the living artwork can’t be drawn. Try a recent version of
          Chrome, Edge, Firefox or Safari with hardware acceleration enabled.
        </p>
      </div>
    </div>
  )
}
