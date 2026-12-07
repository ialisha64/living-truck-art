import { motion } from 'framer-motion'
import { Brush, CodeXml, Heart, Music } from 'lucide-react'
import { CornerFlourish, Mandala } from '../ui/Ornaments'
import SectionHeading from '../ui/SectionHeading'

const PILLARS = [
  {
    icon: Brush,
    color: '#ff2e88',
    title: 'Heritage',
    text: 'Inspired by the hand-painted trucks of Pakistan: floral panels, peacocks, reflective chamak patti, chains and calligraphy, created by generations of artisans.',
  },
  {
    icon: CodeXml,
    color: '#18d6c8',
    title: 'Generative Code',
    text: 'There are no images or 3D models. Every petal, bead and feather is built from mathematics in Three.js and React Three Fiber each time the page loads.',
  },
  {
    icon: Music,
    color: '#ffd31a',
    title: 'Sound',
    text: 'Play your own Dhol or Qawwali recordings, our generative pieces, or your microphone. Real-time analysis of bass, melody, beats and voice makes the bloom pulse with drums and flow with song.',
  },
]

const STACK = ['React', 'Three.js', 'React Three Fiber', 'Drei', 'GSAP', 'Framer Motion', 'Web Audio API', 'GLSL', 'WebXR', 'Tailwind CSS']

export default function About() {
  return (
    <section id="about" className="section-pad relative overflow-hidden">
      <Mandala className="pointer-events-none absolute top-1/2 -right-64 w-[640px] -translate-y-1/2 animate-spin-slow opacity-[0.07] max-lg:hidden" />
      <SectionHeading kicker="About the Project" title="A Moving Gallery, Reimagined" urdu="فن، رنگ اور روایت">
        Living Truck Art pays tribute to one of the world&apos;s most joyful folk-art traditions and carries it from
        steel and enamel into code and light.
      </SectionHeading>

      <div className="relative mx-auto mt-16 grid max-w-6xl gap-6 md:grid-cols-3">
        {PILLARS.map((p, i) => (
          <motion.div
            key={p.title}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.8, delay: i * 0.12 }}
            whileHover={{ y: -6 }}
            className="glass relative rounded-[1.75rem] p-7"
          >
            <CornerFlourish className="absolute top-2 left-2 h-10 w-10 opacity-60" color={p.color} />
            <div
              className="grid h-12 w-12 place-items-center rounded-2xl"
              style={{ background: `${p.color}22`, boxShadow: `0 0 30px -8px ${p.color}` }}
            >
              <p.icon size={22} style={{ color: p.color }} />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-ivory">{p.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-ivory/70">{p.text}</p>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9 }}
        className="relative mx-auto mt-16 max-w-4xl text-center"
      >
        <blockquote className="font-serif text-2xl leading-snug text-ivory/90 italic sm:text-3xl">
          “Every truck is a canvas, and every road is an exhibition.”
        </blockquote>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-ivory/60">
          <Heart size={14} className="text-rose" /> Dedicated to the truck artists of Pakistan.
        </p>
        <ul className="mt-10 flex flex-wrap justify-center gap-2">
          {STACK.map((s) => (
            <li key={s} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs tracking-wide text-ivory/70">
              {s}
            </li>
          ))}
        </ul>
      </motion.div>
    </section>
  )
}
