import { ArrowDown } from 'lucide-react'
import { FlowerMark, OrnamentBorder } from '../ui/Ornaments'

const LINKS = [
  { href: '#experience', label: 'The Experience' },
  { href: '#motifs', label: 'Motifs' },
  { href: '#studio', label: 'Pattern Studio' },
  { href: '#immersive', label: 'AR & VR' },
  { href: '#music', label: 'Music' },
  { href: '#about', label: 'About' },
]

export default function Footer() {
  return (
    <footer className="relative mt-10">
      <div className="chamak-stripe" />
      <OrnamentBorder className="opacity-80" />
      <div className="mx-auto grid max-w-7xl 2xl:max-w-[90rem] gap-10 px-5 py-14 sm:px-8 md:grid-cols-3">
        <div>
          <a href="#top" className="flex items-center gap-3">
            <FlowerMark size={42} />
            <span className="font-title text-lg font-bold tracking-[0.2em]">
              LIVING <span className="text-truck">TRUCK ART</span>
            </span>
          </a>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ivory/60">
            Where Pakistani heritage meets generative technology.
          </p>
        </div>

        <nav aria-label="Footer">
          <p className="font-title text-xs tracking-[0.3em] text-turquoise uppercase">Explore</p>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="text-sm text-ivory/70 transition-colors hover:text-marigold">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:text-right">
          <p dir="rtl" lang="ur" className="font-urdu text-2xl leading-loose text-marigold md:text-right">
            دیکھ مگر پیار سے
          </p>
          <p className="mt-1 font-serif text-ivory/60 italic">“Look, but with love” — a favourite truck-art saying.</p>
          <a
            href="#top"
            className="mt-5 inline-flex items-center gap-2 text-xs tracking-[0.25em] text-ivory/50 uppercase hover:text-marigold"
          >
            Back to top <ArrowDown size={14} className="rotate-180" />
          </a>
        </div>
      </div>
      <div className="border-t border-white/5 py-6 text-center text-xs text-ivory/55">
        © {new Date().getFullYear()} Living Truck Art · A generative art experience
      </div>
    </footer>
  )
}
