import { MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import About from './components/sections/About'
import Experience from './components/sections/Experience'
import Footer from './components/sections/Footer'
import Hero from './components/sections/Hero'
import Motifs from './components/sections/Motifs'
import Navbar from './components/sections/Navbar'
import SectionPlaceholder from './components/ui/SectionPlaceholder'
import Toaster from './components/ui/Toaster'
import { ArtProvider } from './context/ArtContext'

// Heavier, below-the-fold sections load on demand (and are prefetched when the browser is idle).
const loadStudio = () => import('./components/studio/PatternStudio')
const loadMusic = () => import('./components/sections/Music')
const loadImmersive = () => import('./components/sections/Immersive')
const PatternStudio = lazy(loadStudio)
const MusicSection = lazy(loadMusic)
const Immersive = lazy(loadImmersive)

function usePrefetchSections() {
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 1500))
    const cancel = window.cancelIdleCallback ?? clearTimeout
    const handle = idle(() => {
      loadStudio()
      loadMusic()
      loadImmersive()
    })
    return () => cancel(handle)
  }, [])
}

/** Fade out the static loading screen from index.html once React has painted. */
function useHideSplash() {
  useEffect(() => {
    const el = document.getElementById('splash')
    if (!el) return
    const t = setTimeout(() => {
      el.classList.add('splash-hide')
      setTimeout(() => el.remove(), 700)
    }, 350)
    return () => clearTimeout(t)
  }, [])
}

/**
 * In-page links must land with the section heading clear of the fixed navbar.
 * Lazy sections change height as they load, and a smooth scroll can be cut
 * short by those layout shifts, so after a link click keep the target aligned
 * (on layout changes and when the scroll ends) until the page settles. Any
 * scrolling by the visitor (wheel, touch, keys) hands control straight back.
 */
function useAnchorRealign() {
  useEffect(() => {
    let target = null
    let timer = 0
    const release = () => {
      target = null
      clearTimeout(timer)
    }
    const align = () => {
      if (!target) return
      const el = document.querySelector(target)
      if (!el) return
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
      const off = el.getBoundingClientRect().top - margin
      // A section near the end of the page may be unable to reach the top.
      const atBottom = window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1
      if (Math.abs(off) > 4 && !(off > 0 && atBottom)) el.scrollIntoView({ block: 'start' })
    }
    const onClick = (e) => {
      const a = e.target.closest?.('a[href^="#"]')
      const href = a?.getAttribute('href')
      if (!href || href.length < 2) return
      target = href
      clearTimeout(timer)
      timer = setTimeout(release, 10000)
    }
    const ro = new ResizeObserver(align)
    const main = document.getElementById('main')
    if (main) ro.observe(main)
    const userScroll = (e) => {
      // Keys that activate a link are not the visitor taking over the scroll.
      if (e.type === 'keydown' && (e.key === 'Enter' || e.key === 'Tab')) return
      release()
    }
    document.addEventListener('click', onClick)
    window.addEventListener('scrollend', align)
    window.addEventListener('wheel', userScroll, { passive: true })
    window.addEventListener('touchmove', userScroll, { passive: true })
    window.addEventListener('keydown', userScroll)
    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('scrollend', align)
      window.removeEventListener('wheel', userScroll)
      window.removeEventListener('touchmove', userScroll)
      window.removeEventListener('keydown', userScroll)
      ro.disconnect()
      clearTimeout(timer)
    }
  }, [])
}

export default function App() {
  usePrefetchSections()
  useAnchorRealign()
  useHideSplash()
  return (
    <ArtProvider>
      {/* honour the OS "reduce motion" setting for every Framer Motion animation */}
      <MotionConfig reducedMotion="user">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Navbar />
        <main id="main" tabIndex={-1}>
          <Hero />
          <Experience />
          <Motifs />
          <Suspense fallback={<SectionPlaceholder id="studio" label="the Pattern Studio" />}>
            <PatternStudio />
          </Suspense>
          <Suspense fallback={<SectionPlaceholder id="immersive" label="AR & VR" />}>
            <Immersive />
          </Suspense>
          <Suspense fallback={<SectionPlaceholder id="music" label="the music studio" />}>
            <MusicSection />
          </Suspense>
          <About />
        </main>
        <Footer />
        <Toaster />
      </MotionConfig>
    </ArtProvider>
  )
}
