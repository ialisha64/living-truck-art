import { motion } from 'framer-motion'
import { OrnamentDivider } from './Ornaments'

/** Centered section title with kicker, Urdu accent and ornamental divider. */
export default function SectionHeading({ kicker, title, urdu, children, align = 'center' }) {
  const center = align === 'center'
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      className={`mx-auto max-w-3xl ${center ? 'text-center' : ''}`}
    >
      {kicker && <p className="mb-4 font-title text-xs tracking-[0.35em] text-turquoise uppercase">{kicker}</p>}
      <h2 className="font-display text-3xl leading-tight font-bold text-ivory sm:text-4xl md:text-5xl">{title}</h2>
      {urdu && (
        <p dir="rtl" lang="ur" className={`mt-4 font-urdu text-xl leading-loose text-marigold/90 sm:text-2xl ${center ? "" : "text-left"}`}>
          {urdu}
        </p>
      )}
      <OrnamentDivider className={`mt-6 ${center ? '' : 'justify-start'}`} />
      {children && <div className="mt-6 font-serif text-lg leading-relaxed text-ivory/75 sm:text-xl">{children}</div>}
    </motion.div>
  )
}
