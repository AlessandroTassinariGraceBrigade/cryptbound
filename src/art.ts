import guide from 'pixelarticons/svg/book-open.svg?raw'
import trophy from 'pixelarticons/svg/trophy.svg?raw'
import audio from 'pixelarticons/svg/volume-2.svg?raw'
import mute from 'pixelarticons/svg/volume-x.svg?raw'
import undo from 'pixelarticons/svg/undo.svg?raw'
import reload from 'pixelarticons/svg/reload.svg?raw'
import down from 'pixelarticons/svg/chevron-down.svg?raw'
import close from 'pixelarticons/svg/close.svg?raw'
import tick from 'pixelarticons/svg/check.svg?raw'
import arrow from 'pixelarticons/svg/chevron-right.svg?raw'
import shield from 'pixelarticons/svg/shield.svg?raw'
import magic from 'pixelarticons/svg/sparkles.svg?raw'
import skull from 'pixelarticons/svg/skull.svg?raw'
import heart from 'pixelarticons/svg/heart.svg?raw'
import moon from 'pixelarticons/svg/moon.svg?raw'
import zap from 'pixelarticons/svg/zap.svg?raw'

function glyph(path: string) {
  return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${path}"/></svg>`
}
const icons = {
  guide, trophy, audio, mute, undo, reload, down, close, tick, arrow, shield, magic,
  monster: skull, potion: heart, whetstone: magic, shrine: moon, curse: zap,
  skip: glyph('M2 5h3v2h2v2h2v2h2v2H9v2H7v2H5v2H2v-3h2v-2h2v-4H4V8H2zm10 0h3v2h2v2h2v2h2v2h-2v2h-2v2h-2v2h-3v-3h2v-2h2v-4h-2V8h-2z'),
  weapon: glyph('M18 2h4v5h-2v2h-2v2h-2v2h-2v2h-2v2h2v3h-3v-2H9v-2H7v2H5v2h-3v-3h2v-2h2v-2h2v-2H6V9H4V6h3v2h2v2h2V8h2V6h2V4h3zm1 3h-2v2h-2v2h-2v2h-2v2h2v-2h2V9h2V7h2z'),
}
export function icon(name: keyof typeof icons) {
  return `<span aria-hidden="true" class="icon icon-${name}">${icons[name]}</span>`
}
const images = import.meta.glob<string>(["/art/*.png", "!/art/dungeon.png", "!/art/fire*.png"], { import: "default", query: "?url", eager: true })

export function asset(name: string) {
  return images[`/art/${name}.png`]
}

export function sprite(name: string, style = '') {
  return `<img draggable="false" class="sprite ${style}" src="${asset(name)}" alt="">`
}
