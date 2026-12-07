import gsap from 'gsap'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Keep timeline-based animations on schedule even if the first frames are slow
// (e.g. while WebGL shaders compile) instead of letting them crawl.
gsap.ticker.lagSmoothing(0)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
