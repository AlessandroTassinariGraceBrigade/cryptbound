import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  canFocus, canSkip, canUseWeapon, createGame, play, preview, score,
  type Action, type Game,
} from '../src/engine.ts'

const take = (g: Game, slot: number, method?: 'weapon' | 'bare') =>
  play(g, { type: 'play', slot, method })

test('all seeds deal a playable introduction without removing cards from the run', () => {
  for (const mode of ['classic', 'relic', 'hex'] as const) {
    for (let seed = 0; seed < 100; ++seed) {
      const g = createGame(mode, seed)
      const [a, sword, b, item] = g.slots
      assert.equal(a?.kind, 'monster')
      assert.equal(b?.kind, 'monster')
      assert.notEqual(a?.art, b?.art)
      assert.equal(sword?.kind, 'weapon')
      assert.equal(item?.kind, { classic: 'potion', relic: 'shield', hex: 'curse' }[mode])
      assert.equal(g.total, mode === 'classic' ? 40 : 48)
      assert.equal(new Set([...g.slots, ...g.deck].map(c => c!.id)).size, g.total)
      assert.deepEqual(g, createGame(mode, seed))
    }
  }
})

test('the first deal is stable and three actions refill only empty slots', () => {
  const g = createGame('classic', 5793)
  assert.deepEqual(g.slots.map(c => [c!.art, c!.value]), [
    ['skeleton', 6], ['sword', 5], ['bat', 3], ['potion', 8],
  ])
  const equipped = take(g, 1)
  assert.equal(equipped.slots[1], null)
  assert.equal(equipped.weapon, g.slots[1])
  assert.equal(take(equipped, 1), equipped)
  assert.equal(take(equipped, -1), equipped)
  const struck = take(equipped, 0)
  assert.equal(struck.hp, 19)
  assert.equal(struck.limit, 6)
  const refill = take(struck, 2)
  assert.equal(refill.hp, 19)
  assert.equal(refill.limit, 3)
  assert.equal(refill.room, 2)
  assert.equal(refill.taken, 0)
  assert.deepEqual(refill.slots, [...g.deck.slice(0, 3), g.slots[3]])
  assert.deepEqual(refill.deck, g.deck.slice(3))
  assert.deepEqual(g, createGame('classic', 5793))
})

test('weapon attacks must be strictly descending, bare kills preserve the limit', () => {
  const g = createGame('classic', 5793)
  assert.equal(take(g, 0, 'weapon'), g)
  const equipped = take(g, 1)
  const bare = take(equipped, 2, 'bare')
  assert.equal(bare.hp, 17)
  assert.equal(bare.focus, 1)
  assert.equal(bare.limit, null)
  const low = take(equipped, 2, 'weapon')
  assert.equal(canUseWeapon(low, { ...g.slots[0]!, value: 3 }), false)
  assert.equal(canUseWeapon(low, { ...g.slots[0]!, value: 2 }), true)
  assert.equal(preview(low, { type: 'play', slot: 0, method: 'weapon' }).valid, false)
  assert.equal(take(low, 0, 'weapon'), low)
  const forced = take(low, 0)
  assert.equal(forced.hp, 14)
  assert.equal(forced.limit, 3)
  assert.equal(forced.focus, 1)
  assert.equal(take(forced, 2).limit, null) // newly drawn sword
})

test('focus caps at three and restores health and weapon readiness without taking a slot', () => {
  const g = createGame('classic', 5793)
  assert.equal(play(g, { type: 'focus' }), g)
  const low = take(take(g, 1), 2)
  const full = take({ ...low, focus: 3 }, 0)
  assert.equal(full.focus, 3)
  assert.equal(canFocus(full), true)
  const restored = play(full, { type: 'focus' })
  assert.equal(restored.focus, 0)
  assert.equal(restored.hp, 16)
  assert.equal(restored.limit, null)
  assert.deepEqual(restored.slots, full.slots)
  assert.equal(restored.taken, full.taken)
})

test('potions respect the health cap, full-health use and one drink per room', () => {
  const g = createGame('classic', 5793)
  const another = g.deck.find(card => card.kind === 'potion')!
  const two = { ...g, slots: [g.slots[0], another, g.slots[2], g.slots[3]] }
  assert.equal(take(take(two, 2), 3).stats.healed, 3)
  const full = take(two, 3)
  assert.equal(full.potionUsed, true)
  const hurt = take(full, 0)
  assert.equal(preview(hurt, { type: 'play', slot: 1 }).label, 'Discard')
  const next = take(hurt, 1)
  assert.equal(next.hp, 14)
  assert.equal(next.stats.healed, 0)
  assert.equal(next.potionUsed, false)
})

test('skip rotates four untouched cards once and requires four fresh cards', () => {
  const g = createGame('classic', 5793)
  assert.equal(canSkip(take(g, 1)), false)
  assert.equal(canSkip({ ...g, deck: g.deck.slice(0, 3) }), false)
  assert.equal(canSkip({ ...g, deck: g.deck.slice(0, 4) }), true)
  const skipped = play(g, { type: 'skip' })
  assert.deepEqual(skipped.slots, g.deck.slice(0, 4))
  assert.deepEqual(skipped.deck, [...g.deck.slice(4), ...g.slots])
  assert.equal(play(skipped, { type: 'skip' }), skipped)
  assert.equal(skipped.stats.skips, 1)
  const next = take(take(take(skipped, 0), 1), 2)
  assert.equal(canSkip(next), true)
})

test('armor carries over and whetstones sharpen or grant armor when unarmed', () => {
  const g = createGame('relic', 5793)
  const shielded = take(g, 3)
  const protectedHit = take(shielded, 2)
  assert.equal(protectedHit.hp, 20)
  assert.equal(protectedHit.armor, 4)
  assert.equal(preview(protectedHit, { type: 'play', slot: 0 }).damage, 4)
  const unprotected = take(protectedHit, 0)
  assert.equal(unprotected.hp, 16)
  assert.equal(unprotected.armor, 0)
  const stone = g.deck.find(card => card.kind === 'whetstone')!
  const room = { ...g, slots: [g.slots[0], g.slots[1], g.slots[2], stone] }
  assert.equal(take(room, 3).armor, stone.value)
  const restricted = take(take(room, 1), 0)
  const sharpened = take(restricted, 3)
  assert.equal(sharpened.weapon!.value, 9 + stone.value)
  assert.equal(sharpened.limit, null)
  assert.equal(restricted.weapon!.value, 9)
})

test('curses raise power before defense, preserving printed strike limits', () => {
  const g = createGame('hex', 5793)
  const cursed = take(g, 3)
  assert.equal(cursed.curse, 3)
  assert.equal(cursed.focus, 1)
  const hit = take(take(cursed, 1), 0)
  assert.equal(hit.hp, 18)
  assert.equal(hit.limit, 8)
  const cleansed = play({ ...hit, focus: 3 }, { type: 'focus' })
  assert.equal(cleansed.curse, 0)
  assert.equal(cleansed.hp, 20)
  const shrine = g.deck.find(card => card.kind === 'shrine')!
  const prayed = take({ ...hit, slots: [shrine, ...hit.slots.slice(1)], potionUsed: true }, 0)
  assert.equal(prayed.curse, 0)
  assert.equal(prayed.hp, 20)
  assert.equal(prayed.potionUsed, true)
})

test('a fatal final hit takes precedence over victory', () => {
  const g = createGame('classic', 5793)
  const last = { ...g, hp: 4, deck: [], slots: [g.slots[0], null, null, null] }
  const dead = take(last, 0)
  assert.equal(dead.status, 'lost')
  assert.equal(dead.hp, 0)
  assert.equal(dead.stats.damage, 4)
  assert.equal(dead.stats.kills, 0)
  assert.equal(take(dead, 0), dead)
  assert.equal(canSkip(dead), false)
})

// Each digit is a 1-based slot. 's' skips a room and 'f' spends focus.
for (const [mode, actions, finalScore] of [
  ['classic', '213 321 132 124 421 423 423f 243 431 231 213 321 2341', 630],
  ['relic', '421 341 134 234 143 132 143s 132 321 234 324 123f 241 431 314 213', 724],
  ['hex', '213 231 312 412f 142 314 321 123f 413 432 421 421 431 243 132f 142', 708],
] as const) {
  test(`${mode} can be completed across save and reload, with accurate action previews`, () => {
    let g = createGame(mode, 5793)
    for (const key of actions.replaceAll(' ', '')) {
      const action: Action = key === 'f' ? { type: 'focus' }
        : key === 's' ? { type: 'skip' } : { type: 'play', slot: Number(key) - 1 }
      const state = JSON.stringify(g)
      const effect = preview(g, action)
      const next = play(g, action)
      assert.equal(effect.valid, true)
      assert.equal(JSON.stringify(g), state)
      assert.equal(next.hp, g.hp + effect.heal - effect.damage)
      assert.equal(next.stats.cleared + next.deck.length + next.slots.filter(Boolean).length, g.total)
      g = JSON.parse(JSON.stringify(next))
    }
    assert.equal(g.status, 'won')
    assert.equal(g.room, mode === 'classic' ? 13 : 16)
    assert.equal(g.stats.cleared, g.total)
    assert.equal(score(g), finalScore)
    assert.equal(play(g, { type: 'skip' }), g)
  })
}
