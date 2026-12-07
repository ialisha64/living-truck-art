import { Component } from 'react'

/**
 * Keeps a failing 3D scene (no WebGL, lost GPU context, driver error) from
 * taking down the rest of the page: the scene is replaced by `fallback`.
 */
export default class SceneBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn('[LivingTruckArt] 3D scene disabled:', error?.message)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
