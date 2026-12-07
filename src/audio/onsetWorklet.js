/**
 * AudioWorklet that detects drum onsets on the audio thread, sample-block by
 * sample-block (every 128 samples ≈ 2.7 ms), so beats are caught precisely
 * even when the page renders slowly. Beats are posted to the main thread.
 *
 * Method: low-pass the signal (~150 Hz, two cascaded one-pole filters),
 * follow its energy with a fast and a slow envelope, and report an onset when
 * the fast envelope jumps well above the slow one while rising.
 */
const PROCESSOR_SOURCE = /* js */ `
class OnsetProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    const a = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / sampleRate)
    this.aLow = a(150)
    this.y1 = 0
    this.y2 = 0
    const blockSec = 128 / sampleRate
    this.kFast = 1 - Math.exp(-blockSec / 0.012)
    this.kSlow = 1 - Math.exp(-blockSec / 0.35)
    this.fast = 0
    this.slow = 0
    this.prevFast = 0
    this.last = -1
    this.peak = 0
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (!ch) return true
    let e = 0
    for (let i = 0; i < ch.length; i++) {
      this.y1 += this.aLow * (ch[i] - this.y1)
      this.y2 += this.aLow * (this.y1 - this.y2)
      e += this.y2 * this.y2
    }
    e /= ch.length
    this.fast += (e - this.fast) * this.kFast
    this.slow += (e - this.slow) * this.kSlow
    const rising = this.fast > this.prevFast
    this.prevFast = this.fast
    const t = currentTime
    if (this.peak < this.fast) this.peak = this.fast
    this.peak *= 0.99995
    if (
      rising &&
      this.fast > this.slow * 1.8 &&
      this.fast > this.peak * 0.08 &&
      this.fast > 1e-6 &&
      t - this.last > 0.16
    ) {
      // wait until the hit's peak: report on the next falling block
      this.pending = Math.max(this.pending || 0, this.fast / (this.slow + 1e-9))
    } else if (this.pending && !rising) {
      const ratio = this.pending
      this.pending = 0
      this.last = t
      const strength = Math.min(1, 0.4 + Math.log2(ratio) * 0.18)
      this.port.postMessage({ t, strength })
    }
    return true
  }
}
registerProcessor('lta-onset', OnsetProcessor)
`

/** Create the onset detector node, or null if AudioWorklet is unavailable. */
export async function createOnsetNode(ctx, onBeat) {
  if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return null
  const url = URL.createObjectURL(new Blob([PROCESSOR_SOURCE], { type: 'application/javascript' }))
  try {
    await ctx.audioWorklet.addModule(url)
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
  const node = new AudioWorkletNode(ctx, 'lta-onset', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] })
  node.port.onmessage = (e) => onBeat(e.data.strength, e.data.t)
  return node
}
