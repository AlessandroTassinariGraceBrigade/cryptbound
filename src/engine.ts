export const HP_MAX = 20
export const FOCUS_MAX = 3
export const MODE_NAMES = { classic: 'Classic', relic: 'Relic Hunt', hex: 'Hexbound' } as const
export type Mode = keyof typeof MODE_NAMES

const names = {
  slime: 'Slime', bat: 'Cave Bat', skeleton: 'Skeleton', wolf: 'Dire Wolf',
  orc: 'Orc', lich: 'Lich', demon: 'Demon', wraith: 'Wraith',
  sword: 'Iron Sword', potion: 'Health Potion', shield: 'Tower Shield',
  whetstone: 'Whetstone', curse: 'Blood Curse', shrine: 'Moon Shrine',
}
export type Art = keyof typeof names
export type Kind = 'monster' | 'weapon' | 'potion' | 'shield' | 'whetstone' | 'curse' | 'shrine'
export interface Card {
  id: string
  art: Art
  name: string
  kind: Kind
  value: number
}

export interface Game {
  mode: Mode
  seed: number
  status: 'playing' | 'won' | 'lost'
  room: number
  slots: (Card | null)[]
  deck: Card[]
  total: number
  hp: number
  weapon: Card | null
  /** A weapon can only strike below this value until it is reset or replaced. */
  limit: number | null
  focus: number
  armor: number
  curse: number
  potionUsed: boolean
  skippedLast: boolean
  taken: number
  stats: { cleared: number, kills: number, skips: number, damage: number, healed: number }
}

export type Action =
  | { type: 'play', slot: number, method?: 'weapon' | 'bare' }
  | { type: 'skip' }
  | { type: 'focus' }

export interface Preview {
  valid: boolean
  label: string
  detail: string
  damage: number
  heal: number
}

function makeDeck(mode: Mode) {
  const cards: Card[] = []
  function add(art: Art, kind: Kind, ...values: number[]) {
    for (const value of values) {
      cards.push({ id: art + '-' + cards.length, name: names[art], art, kind, value })
    }
  }
  add('slime', 'monster', 2, 2, 3)
  add('bat', 'monster', 2, 3, 4)
  add('skeleton', 'monster', 3, 4, 5, 6)
  add('wolf', 'monster', 5, 5, 6)
  add('orc', 'monster', 6, 7, 8)
  add('wraith', 'monster', 7, 8)
  add('lich', 'monster', 9, 10)
  add('demon', 'monster', 11, 12)
  add('sword', 'weapon', 2, 3, 4, 5, 6, 6, 7, 8, 9, 10)
  add('potion', 'potion', 2, 3, 4, 5, 6, 7, 8, 9)

  if (mode === 'relic') {
    add('orc', 'monster', 7)
    add('wraith', 'monster', 8)
    add('lich', 'monster', 9)
    add('demon', 'monster', 10)
    add('shield', 'shield', 6, 8)
    add('whetstone', 'whetstone', 3, 4)
  }
  if (mode === 'hex') {
    add('curse', 'curse', 2, 2, 3, 3)
    add('shrine', 'shrine', 2, 2, 3, 3)
  }
  return cards
}

// A seeded Fisher-Yates shuffle makes retries and shared deals reproducible.
function shuffle(cards: Card[], seed: number) {
  let state = seed
  for (let i = cards.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = Math.floor(state / 0x100000000 * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
}

export function createGame(mode: Mode = 'classic', seed = Math.floor(Math.random() * 0x100000000)): Game {
  const deck = makeDeck(mode)
  shuffle(deck, seed)
  // Give every deal a viable opening and introduce variant cards immediately.
  const draw = (match: (card: Card) => boolean) => deck.splice(deck.findIndex(match), 1)[0]
  const first = draw(c => c.kind === 'monster' && c.value >= 6 && c.value <= 9)
  const weapon = draw(c => c.kind === 'weapon' && c.value >= 5 && c.value <= 9)
  const second = draw(c => c.kind === 'monster' && c.value <= 4 && c.art !== first.art)
  const special = mode === 'hex' ? 'curse' : mode === 'relic' ? 'shield' : 'potion'
  const fourth = draw(c => c.kind === special && (special !== 'potion' || c.value >= 4))
  const slots = [first, weapon, second, fourth]
  return {
    mode, seed, status: 'playing', room: 1, slots, deck, total: slots.length + deck.length,
    hp: HP_MAX, weapon: null, limit: null, focus: 0, armor: 0, curse: 0,
    potionUsed: false, skippedLast: false, taken: 0,
    stats: { cleared: 0, kills: 0, skips: 0, damage: 0, healed: 0 },
  }
}

export function score(game: Game) {
  const bonus = game.status === 'won' ? 100 + game.hp : 0
  return game.stats.cleared * 10 + game.stats.kills * 5 + bonus
}

export function canUseWeapon(game: Game, card: Card) {
  return game.status === 'playing' && game.weapon !== null && card.kind === 'monster'
    && (game.limit === null || card.value < game.limit)
}

export function canFocus(game: Game) {
  return game.status === 'playing' && game.focus === FOCUS_MAX
}

function skipReason(game: Game) {
  if (game.status !== 'playing') return 'This run has ended.'
  if (game.taken) return 'You have already taken a card in this room.'
  if (game.skippedLast) return 'You cannot skip two rooms in a row.'
  if (game.deck.length < 4) return 'Fewer than four cards remain in the deck.'
  return ''
}

export function canSkip(game: Game) {
  return !skipReason(game)
}

/** Refill only empty slots, preserving the position of the card carried forward. */
function finishTurn(next: Game) {
  if (!next.hp) {
    next.status = 'lost'
  } else if (!next.deck.length) {
    if (next.slots.every(slot => slot === null)) next.status = 'won'
  } else if (next.taken === 3) {
    let drawn = 0
    next.slots = next.slots.map(slot => slot ?? next.deck[drawn++] ?? null)
    next.deck = next.deck.slice(drawn)
    next.room++
    next.taken = 0
    next.potionUsed = false
    next.skippedLast = false
  }
}

// Compute predictions and transitions together so the UI always quotes the actual cost.
function resolve(game: Game, action: Action): { next: Game, effect: Preview } {
  const invalid = (detail: string) => ({
    next: game, effect: { valid: false, label: 'Unavailable', detail, damage: 0, heal: 0 },
  })
  if (game.status !== 'playing') return invalid('This run has ended.')

  const next = { ...game, stats: { ...game.stats } }
  const effect: Preview = { valid: true, label: '', detail: '', damage: 0, heal: 0 }
  function heal(amount: number) {
    effect.heal = Math.min(HP_MAX - next.hp, amount)
    next.stats.healed += effect.heal
    next.hp += effect.heal
  }
  function gainFocus() {
    next.focus = Math.min(FOCUS_MAX, next.focus + 1)
  }
  if (action.type === 'skip') {
    const reason = skipReason(game)
    if (reason) return invalid(reason)
    next.slots = game.deck.slice(0, 4)
    next.deck = game.deck.slice(4).concat(game.slots.filter(c => c !== null))
    next.skippedLast = true
    next.stats.skips++
    effect.label = 'Skip room'
    effect.detail = 'Return these four cards to the bottom of the deck and draw four more.'
    return { next, effect }
  }
  if (action.type === 'focus') {
    if (!canFocus(game)) return invalid('Collect 3 focus to use this ability.')
    heal(2)
    next.limit = null
    next.curse = 0
    next.focus = 0
    effect.label = 'Use focus'
    effect.detail = game.mode === 'hex'
      ? 'Restore 2 HP, reset your weapon and lift all curses.'
      : 'Restore 2 HP and reset your weapon limit.'
    return { next, effect }
  }

  const card = game.slots[action.slot]
  if (!card || !Number.isInteger(action.slot)) return invalid('Empty slot.')
  const value = card.value
  switch (card.kind) {
    case 'monster': {
      const armed = canUseWeapon(game, card)
      if (action.method === 'weapon' && !armed) {
        return invalid(!game.weapon ? 'No weapon equipped.' : `Weapon requires a monster below ${game.limit}.`)
      }
      const weapon = armed && action.method !== 'bare' ? game.weapon : null
      const incoming = Math.max(0, value + game.curse - (weapon?.value ?? 0))
      const absorbed = Math.min(incoming, game.armor)
      effect.damage = incoming - absorbed
      next.armor -= absorbed
      next.hp = Math.max(0, next.hp - effect.damage)
      next.stats.damage += game.hp - next.hp
      if (next.hp > 0) {
        next.stats.kills++
        if (weapon) next.limit = value
        else gainFocus()
      }
      effect.label = weapon ? 'Use weapon' : 'Bare hands'
      const loss = effect.damage === 0 ? 'No damage.' : `Lose ${effect.damage} HP.`
      const protection = absorbed > 0 ? ` Armor blocks ${absorbed}.` : ''
      const cost = weapon ? ` Next strike below ${value}.` : game.focus < FOCUS_MAX ? ' Gain 1 focus.' : ''
      effect.detail = loss + protection + (next.hp > 0 ? cost : ' This is fatal.')
      break
    }
    case 'weapon':
      next.weapon = card
      next.limit = null
      effect.label = 'Equip'
      effect.detail = `${game.weapon ? 'Replace your weapon' : 'Equip this weapon'} to block ${value} damage per strike.`
      break
    case 'potion':
      if (game.potionUsed) {
        effect.label = 'Discard'
        effect.detail = 'You already drank a potion in this room.'
      } else {
        heal(value)
        next.potionUsed = true
        effect.label = 'Drink'
        effect.detail = effect.heal > 0
          ? `Restore ${effect.heal} HP. One potion per room.`
          : 'Already at full HP. This uses your potion for the room.'
      }
      break
    case 'shield':
      next.armor += value
      effect.label = 'Take shield'
      effect.detail = `Gain ${value} armor to absorb incoming damage.`
      break
    case 'whetstone':
      if (game.weapon) {
        next.weapon = { ...game.weapon, value: game.weapon.value + value }
        next.limit = null
        effect.label = 'Sharpen'
        effect.detail = `Add ${value} power to your weapon and reset its limit.`
      } else {
        next.armor += value
        effect.label = 'Reinforce'
        effect.detail = `No weapon equipped. Gain ${value} armor instead.`
      }
      break
    case 'curse':
      next.curse += value
      gainFocus()
      effect.label = 'Accept curse'
      effect.detail = `${game.focus < FOCUS_MAX ? 'Gain 1 focus. ' : ''}Monsters gain +${value} power until cleansed.`
      break
    case 'shrine':
      next.curse = 0
      heal(value)
      effect.label = 'Pray'
      effect.detail = `Lift all curses and restore ${effect.heal} HP.`
      break
  }
  next.slots = game.slots.slice()
  next.slots[action.slot] = null
  next.taken++
  next.stats.cleared++
  finishTurn(next)
  return { next, effect }
}

export function play(game: Game, action: Action): Game {
  return resolve(game, action).next
}

export function preview(game: Game, action: Action): Preview {
  return resolve(game, action).effect
}
