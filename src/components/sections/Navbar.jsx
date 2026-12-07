import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FlowerMark } from '../ui/Ornaments'

const LINKS = [
  { href: '#experience', label: 'Experience' },
  { href: '#motifs', label: 'Motifs' },
  { href: '#studio', label: 'Studio' },
  { href: '#immersive', label: 'AR / VR' },
  { href: '#music', label: 'Music' },
  { href: '#about', label: 'About' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Highlight the section currently in view (scroll-position based, so it also
  // works for sections that are lazy-loaded after mount).
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const line = window.innerHeight * 0.45
      let current = ''
      for (const l of LINKS) {
        const el = document.querySelector(l.href)
        if (el && el.getBoundingClientRect().top <= line) current = l.href
      }
      // At the very bottom the last section may never reach the line (short page end).
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      if (atBottom) {
        const last = document.querySelector(LINKS[LINKS.length - 1].href)
        if (last && last.getBoundingClientRect().top < window.innerHeight) current = LINKS[LINKS.length - 1].href
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.9, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4"
    >
      {/* Soft scrim so content fades out beneath the bar instead of colliding with it */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-[calc(100%+1.5rem)] bg-gradient-to-b from-night/90 via-night/55 to-transparent transition-opacity duration-500 ${
          scrolled ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <nav
        aria-label="Main"
        className={`mx-auto flex max-w-7xl 2xl:max-w-[90rem] items-center justify-between gap-2 rounded-full px-3 py-2.5 transition-all duration-500 sm:px-6 ${
          scrolled ? 'glass-nav' : 'border border-transparent'
        }`}
      >
        <a href="#top" className="group flex items-center gap-2.5" aria-label="Living Truck Art — back to top">
          <FlowerMark size={30} className="shrink-0 transition-transform duration-700 group-hover:rotate-180 sm:h-[34px] sm:w-[34px]" />
          <span className="font-title text-[12px] font-bold tracking-[0.08em] whitespace-nowrap text-ivory sm:text-base sm:tracking-[0.2em]">
            LIVING <span className="text-truck">TRUCK ART</span>
          </span>
        </a>

        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={`relative rounded-full px-3 py-2 text-sm font-medium tracking-wide whitespace-nowrap xl:px-4 transition-colors hover:text-marigold ${
                  active === l.href ? 'text-marigold' : 'text-ivory/75'
                }`}
              >
                {l.label}
                {active === l.href && (
                  <motion.span
                    layoutId="nav-dot"
                    className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-marigold shadow-[0_0_8px_#ffd31a]"
                  />
                )}
              </a>
            </li>
          ))}
        </ul>

        <a
          href="#experience"
          className="hidden rounded-full bg-gradient-to-r from-rose to-saffron px-5 py-2 text-sm font-semibold text-night transition-shadow hover:shadow-[0_0_25px_-4px_#ff2e88] lg:inline-block"
        >
          Enter
        </a>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full text-ivory lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.ul
            id="mobile-menu"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25 }}
            className="glass-nav mx-auto mt-2 flex max-w-7xl 2xl:max-w-[90rem] flex-col gap-1 rounded-3xl p-3 lg:hidden"
          >
            {LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-2xl px-4 py-3 font-title tracking-widest text-ivory/90 hover:bg-white/5 hover:text-marigold"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
