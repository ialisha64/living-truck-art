import { motion } from 'framer-motion'

const VARIANTS = {
  primary:
    'bg-gradient-to-r from-rose via-saffron to-marigold text-night shadow-[0_0_30px_-4px_rgba(255,46,136,0.7)] hover:shadow-[0_0_45px_-2px_rgba(255,211,26,0.8)]',
  glass: 'glass text-ivory hover:border-marigold/60 hover:text-marigold',
  ghost: 'text-ivory/80 hover:text-marigold hover:bg-white/5',
}

/**
 * Button / link with truck-art styling and a springy hover.
 * Renders an <a> when `href` is given, otherwise a <button>.
 */
export default function GlassButton({ as, href, variant = 'glass', size = 'md', className = '', children, active, ...props }) {
  const Comp = href ? motion.a : as || motion.button
  const sizes = {
    sm: 'h-9 px-3 text-xs gap-1.5',
    md: 'h-11 px-5 text-sm gap-2',
    lg: 'h-13 px-7 text-sm sm:text-base gap-2.5',
    icon: 'h-10 w-10 justify-center',
  }
  return (
    <Comp
      href={href}
      whileHover={{ y: -2, scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
      className={`inline-flex cursor-pointer items-center rounded-full font-semibold tracking-wide transition-[color,box-shadow,border-color,background-color] duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${sizes[size]} ${
        active ? '!border-marigold/70 !text-marigold shadow-[0_0_20px_-6px_rgba(255,211,26,0.9)]' : ''
      } ${className}`}
      {...(href ? {} : { type: 'button' })}
      {...props}
    >
      {children}
    </Comp>
  )
}
