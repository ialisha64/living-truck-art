import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ArrowDown, Flower2, Sparkles } from 'lucide-react'
import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { useArt } from '../../context/ArtContext'
import SceneBoundary from '../ui/SceneBoundary'
import { useInView } from '../../hooks/useInView'
import { usePageVisible } from '../../hooks/usePageVisible'
import { useIsMobile } from '../../hooks/useMediaQuery'
import GlassButton from '../ui/GlassButton'
import { OrnamentBorder } from '../ui/Ornaments'

const HeroScene = lazy(() => import('../../three/HeroScene'))

const TITLE = ['LIVING', 'TRUCK ART']

export default function Hero() {
  const { preset, engine, visualStyle } = useArt()
  const sectionRef = useRef()
  const titleRef = useRef()
  const inView = useInView(sectionRef, '0px')
  const pageVisible = usePageVisible()
  const isMobile = useIsMobile()

  // GSAP letter-by-letter cinematic reveal
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return // letters appear immediately
    const ctx = gsap.context(() => {
      gsap.from('.hero-letter', {
        yPercent: 120,
        rotateX: -80,
        opacity: 0,
        duration: 1.2,
        ease: 'expo.out',
        stagger: 0.045,
        delay: 0.4,
      })
    }, titleRef)
    return () => ctx.revert()
  }, [])

  return (
    <section ref={sectionRef} id="top" className="relative flex min-h-[100svh] items-center overflow-hidden">
      {/* background washes */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_45%,rgba(255,46,136,0.18),transparent_55%),radial-gradient(ellipse_at_20%_80%,rgba(24,214,200,0.12),transparent_50%),radial-gradient(ellipse_at_10%_10%,rgba(47,91,255,0.15),transparent_45%)]" />

      {/* 3D ornament */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <SceneBoundary fallback={null}>
<Suspense fallback={null}>
          <HeroScene preset={preset} getLevels={() => engine.getLevels()} active={inView && pageVisible} visible={pageVisible} isMobile={isMobile} look={visualStyle} />
        </Suspense>
</SceneBoundary>
      </div>

      {/* legibility gradient */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night via-night/70 to-transparent max-md:bg-gradient-to-t max-md:from-night max-md:via-night/80 max-md:to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-night to-transparent" />

      <div className="relative z-10 mx-auto w-full max-w-7xl 2xl:max-w-[90rem] px-5 pt-[38vh] pb-24 sm:px-8 md:pt-28">
        <div className="max-w-2xl">
          <motion.p
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2, duration: 0.8 }}
            className="glass mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold tracking-[0.25em] text-turquoise uppercase"
          >
            <Sparkles size={14} /> A generative art exhibition
          </motion.p>

          <h1 ref={titleRef} className="font-display leading-[0.95] font-black [perspective:600px]" aria-label="Living Truck Art">
            {TITLE.map((line, li) => (
              <span key={line} className={`block overflow-hidden pb-2 ${li === 1 ? '' : 'text-ivory'}`} aria-hidden="true">
                {line.split('').map((ch, i) => (
                  <span
                    key={i}
                    className={`hero-letter inline-block text-[13vw] sm:text-7xl lg:text-8xl ${li === 1 ? 'text-truck' : ''}`}
                  >
                    {ch === ' ' ? ' ' : ch}
                  </span>
                ))}
              </span>
            ))}
          </h1>

          <motion.p
            dir="rtl"
            lang="ur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.4, duration: 1 }}
            className="mt-2 font-urdu text-2xl text-marigold/90 sm:text-3xl"
            style={{ textAlign: 'left' }}
          >
            زندہ ٹرک آرٹ
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.1, duration: 1, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mt-6 font-serif text-2xl leading-snug text-ivory italic sm:text-3xl">
              Where Pakistani Heritage Meets Generative Technology.
            </p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ivory/70 sm:text-lg">
              An evolving digital celebration of Pakistan&apos;s vibrant truck-art culture, powered by sound, code, and
              creativity.
            </p>

            <div className="mt-9 flex flex-wrap gap-3 sm:gap-4">
              <GlassButton href="#experience" variant="primary" size="lg">
                <Flower2 size={18} /> ENTER THE EXPERIENCE
              </GlassButton>
              <GlassButton href="#motifs" variant="glass" size="lg">
                EXPLORE THE ART
              </GlassButton>
            </div>
          </motion.div>
        </div>
      </div>

      <motion.a
        href="#experience"
        aria-label="Scroll to the experience"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.2 }}
        className="absolute bottom-10 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] tracking-[0.3em] text-ivory/50 uppercase hover:text-marigold md:flex"
      >
        Scroll
        <ArrowDown size={16} className="animate-float" />
      </motion.a>

      <OrnamentBorder className="absolute bottom-0 left-0 opacity-60" height={26} />
    </section>
  )
}
