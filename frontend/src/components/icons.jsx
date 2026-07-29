/**
 * The app's icon vocabulary — one module so size and weight stay consistent.
 *
 * ONE optical stroke weight everywhere. `absoluteStrokeWidth` pins the stroke
 * to a real 1.75px whatever the icon's size, so the 14px check inside a "Seen"
 * tag carries the same visual weight as the 20px icons in the navbar. Plain
 * `strokeWidth` is measured in viewBox units and therefore thins out as an icon
 * shrinks — which is exactly what pushed the old hand-rolled set to four
 * different weights (1.6 / 1.7 / 2.2 / 2.6) trying to compensate by hand.
 *
 * Sizes come from a four-step scale rather than arbitrary numbers:
 *   14  inside tags and pills
 *   18  default — body text, buttons, list rows
 *   20  navbar and standalone touch targets
 *   28  the upload dropzone's large affordance
 *
 * Icons are decorative here: every one is aria-hidden, and the control that
 * wraps it carries the accessible name. Colour comes from `currentColor`, so
 * callers tint with the existing tokens (--muted, --ember-ink, --anchor…).
 */
import {
  ArrowRight,
  Check,
  FileUp,
  Heart,
  Menu,
  Mic,
  Moon,
  Sun,
  User,
  X,
} from 'lucide-react'

const SM = 14
const MD = 18
const LG = 20
const XL = 28

const base = {
  strokeWidth: 1.75,
  absoluteStrokeWidth: true,
  'aria-hidden': true,
  focusable: false,
}

// Each icon is written out rather than produced by a factory: a factory call
// reads as a plain function call to the react-refresh lint rule, which then
// treats every export here as a non-component and fails the file.
// `size` (and `fill`, on the heart) can still be overridden per call site.
export const IconArrow = (props) => <ArrowRight {...base} size={MD} {...props} />
export const IconCheck = (props) => <Check {...base} size={SM} {...props} />
export const IconMark = (props) => <X {...base} size={SM} {...props} />
export const IconClose = (props) => <X {...base} size={LG} {...props} />
export const IconMenu = (props) => <Menu {...base} size={LG} {...props} />
export const IconSun = (props) => <Sun {...base} size={LG} {...props} />
export const IconMoon = (props) => <Moon {...base} size={LG} {...props} />
export const IconUser = (props) => <User {...base} size={MD} {...props} />
export const IconMic = (props) => <Mic {...base} size={MD} {...props} />
export const IconHeart = (props) => <Heart {...base} size={LG} {...props} />
export const IconUpload = (props) => <FileUp {...base} size={XL} {...props} />

/**
 * The Roleflow logo — the thread with its ember dot. Deliberately NOT from the
 * icon set: it's brand, not vocabulary, and it uses fixed token colours rather
 * than currentColor. Previously duplicated in Navbar and Footer at two
 * slightly different sizes.
 */
export const BrandMark = () => (
  <svg width="16" height="24" viewBox="0 0 16 24" fill="none" aria-hidden="true" focusable="false">
    <line x1="4" y1="2" x2="4" y2="22" stroke="var(--line)" strokeWidth="2" strokeLinecap="round" />
    <circle cx="4" cy="12" r="4" fill="var(--ember)" />
  </svg>
)
