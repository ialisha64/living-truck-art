/**
 * WebXR capability detection, session options and error messages.
 * Nothing here requests permissions — sessions are only requested after the
 * visitor explicitly presses Start AR / Enter VR.
 */

export const MODES = { AR: 'immersive-ar', VR: 'immersive-vr' }

/**
 * Detect immersive AR and VR support separately.
 * Resolves to { api, secure, ar, vr, reason } where reason explains a missing API.
 */
export async function detectXR() {
  if (typeof window === 'undefined') return { api: false, secure: false, ar: false, vr: false, reason: 'no-window' }
  const secure = window.isSecureContext
  if (!secure) return { api: false, secure, ar: false, vr: false, reason: 'insecure' }
  if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') {
    return { api: false, secure, ar: false, vr: false, reason: 'no-api' }
  }
  const check = async (mode) => {
    try {
      return await navigator.xr.isSessionSupported(mode)
    } catch {
      return false // e.g. blocked by a permissions policy
    }
  }
  const [ar, vr] = await Promise.all([check(MODES.AR), check(MODES.VR)])
  return { api: true, secure, ar, vr, reason: null }
}

/** Why a mode is unavailable, in plain language. */
export function unavailableReason(support, mode) {
  if (!support) return 'Checking your device…'
  if (support.reason === 'insecure') return 'WebXR needs a secure (https) connection. Open this site over https to use it.'
  if (support.reason === 'no-api') {
    return mode === MODES.AR
      ? 'This browser has no WebXR support. Try Chrome on an ARCore-compatible Android phone.'
      : 'This browser has no WebXR support. Try the browser on a Meta Quest headset, or a desktop browser with a connected PC VR headset.'
  }
  return mode === MODES.AR
    ? 'Augmented reality isn’t supported on this device or browser. It needs Chrome on an ARCore-compatible Android phone (iOS Safari does not support WebXR AR yet).'
    : 'No virtual-reality headset is available. Use a WebXR headset such as Meta Quest, or a PC VR headset with a supported desktop browser.'
}

/** Session options. Optional features keep sessions working when a capability is missing. */
export function sessionInit(mode, overlayRoot) {
  if (mode === MODES.AR) {
    return {
      optionalFeatures: ['hit-test', 'local-floor', 'dom-overlay', 'light-estimation'],
      ...(overlayRoot ? { domOverlay: { root: overlayRoot } } : {}),
    }
  }
  return { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] }
}

/** Human-readable message for a failed session request. */
export function xrErrorMessage(error, mode) {
  const what = mode === MODES.AR ? 'AR' : 'VR'
  switch (error?.name) {
    case 'NotSupportedError':
      return `${what} isn’t supported on this device or browser.`
    case 'SecurityError':
    case 'NotAllowedError':
      return `${what} permission was denied. Allow camera / motion access for this site and try again.`
    case 'InvalidStateError':
      return `Another immersive session is already running. Close it and try again.`
    default:
      return `${what} couldn’t start${error?.message ? `: ${error.message}` : '.'}`
  }
}
