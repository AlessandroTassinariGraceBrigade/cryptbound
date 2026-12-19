import { MODE_NAMES, score, type Mode, type Game, type Card } from './engine'
import { profile, modes, savedGame } from './session'
import { sprite, icon } from './art'

const details: Record<Mode, { art: string, rules: string, rooms: string }> = {
  classic: { art: 'sword', rooms: '13 rooms', rules: 'Outlast the monsters with swords, potions and your bare hands.' },
  relic: { art: 'shield', rooms: '16 rooms', rules: 'Build up armor and sharpen your sword to face four extra monsters.' },
  hex: { art: 'curse', rooms: '16 rooms', rules: 'Trade curses for Focus. Find moon shrines to break the spell.' },
}
const specialRules = {
  classic: '',
  relic: `<h3>Relic Hunt</h3>
    <p>Shields add armor that absorbs damage before you lose health. Leftover armor carries into the next room.</p>
    <p>Whetstones add their value to your weapon and reset its limit. If unarmed, you get that much armor instead.</p>`,
  hex: `<h3>Hexbound</h3>
    <p>Blood curses grant 1 Focus and add their value to every monster’s attack. Curses stack. Your weapon limit still uses the card’s printed value.</p>
    <p>Moon shrines heal you and remove all curses without using a potion. Spending Focus also removes all curses.</p>`,
}
export function how(game: Game) {
  return `<h2 id="modal-heading">How to play</h2>
    <p class="lead">Clear the deck before you run out of health.</p>
    <p>Pick <b>3 of 4 cards</b> in any order. Select a card to see your options, then choose an action. The leftover card stays for the next room. In the last room, take every remaining card.</p>
    ${specialRules[game.mode]}
    <div class="rule">${sprite('sword')}<p><b>Equip a sword</b> to reduce damage by its power. After a strike, it can only hit a <b>lower</b> monster value. A new sword resets this limit.</p></div>
    <div class="rule">${sprite('skeleton')}<p><b>Fight monsters</b> with a sword or bare hands. Fighting barehanded costs the full attack value but earns 1 Focus and preserves your sword.</p></div>
    <div class="rule">${sprite('potion')}<p><b>Drink one potion per room</b> to recover health, up to 20. Any others you take that room are discarded.</p></div>
    <div class="rule">${sprite('focus')}<p><b>Spend 3 Focus</b> by selecting the Focus meter. Restore 2 HP and reset your weapon limit. This costs no card.</p></div>
    <div class="rule">${sprite('deck')}<p><b>Skip a room</b> before choosing a card to move all four to the bottom of the deck. You need at least four cards in the deck and can’t skip twice in a row.</p></div>
    <details><summary>Scoring and keyboard controls</summary>
      <p>Earn 10 points per card and 5 per monster slain. Escaping adds 100 plus your remaining health. Only finished runs count toward your records.</p>
      <p>Press <b>1–4</b> to select a card. Repeat the number or press <b>Enter</b> to confirm the suggested action. Press <b>B</b> for bare hands, <b>F</b> for Focus, <b>S</b> to skip and <b>U</b> to undo. <b>Esc</b> cancels a selection.</p>
    </details>
    <button class="primary" data-click="close">Got it</button>`
}
export function modePicker(game: Game) {
  return `<h2 id="modal-heading">Game mode</h2>
    <p>Each mode keeps its own run on this device.</p>
    ${modes.map(mode => {
      const current = game.mode === mode
      const info = details[mode]
      const resume = profile.games[mode]?.moves.length && savedGame(mode)?.status === 'playing'
      const status = current && game.status === 'playing' ? 'Playing' : resume ? 'Resume' : info.rooms
      return `<button data-mode="${mode}" class="mode-choice ${current ? 'active' : ''}">
        ${sprite(info.art)}
        <span><span class="mode-title">${MODE_NAMES[mode]} <small>${status}</small></span>
        ${info.rules}</span>
        ${icon(status === 'Playing' ? 'tick' : 'arrow')}
      </button>`
    }).join('')}`
}
export function records() {
  return `<h2 id="modal-heading">Run records</h2>
    <p>Your finished runs on this device.</p>
    ${modes.map(mode => {
      const r = profile.records[mode]
      return `<div class="record"><h3>${sprite(details[mode].art)}${MODE_NAMES[mode]}</h3>
        <div class="numbers">
          ${stat('Runs',r.runs)}${stat('Wins',r.wins)}${stat('Streak',r.streak)}${stat('Best',r.best)}
        </div></div>`
    }).join('')}`
}
function stat(label: string, value: number) {
  return `<div><strong>${value}</strong><span>${label}</span></div>`
}
export function deck(game: Game) {
  const groups = new Map<string, Card[]>()
  for (const card of game.deck) {
    if (!groups.has(card.art)) groups.set(card.art, [])
    groups.get(card.art)!.push(card)
  }
  return `<h2 id="modal-heading">Dungeon deck</h2>
    <p>${game.deck.length ? `${game.deck.length} cards left to draw, grouped by type.` : 'The deck is empty. Clear the last room to escape.'}</p>
    <div class="card-list">${Array.from(groups.values()).sort((a,b) => a[0].name.localeCompare(b[0].name)).map(cards => {
      const first = cards[0]
      return `<div>${sprite(first.art)} <span>${first.name}</span><b>${cards.map(c => c.value).sort((a,b) => a-b).join(' · ')}</b></div>`
    }).join('')}</div>`
}

const options = `<button class="primary" data-click="new">New deal</button>
  <button class="secondary" data-click="retry">Replay this deal</button>`

export function restart(game: Game) {
  return `<h2 id="modal-heading">New run?</h2>
    <p>Starting over will replace your current ${MODE_NAMES[game.mode]} run. Your records and other modes are safe.</p>
    ${options}<button class="link" data-click="close">Keep playing</button>`
}
export function ending(game: Game) {
  const won = game.status === 'won'
  return `<div class="result">
    ${sprite(won ? 'logo' : 'demon')}
    <small>${MODE_NAMES[game.mode]} · Room ${game.room}</small>
    <h2 id="modal-heading">${won ? 'You escaped!' : 'You fell in battle'}</h2>
    <p>${won ? `You cleared all ${game.total} cards with ${game.hp} HP left.` : `You cleared ${game.stats.cleared} of ${game.total} cards.`}</p>
    <div class="numbers">
      ${stat('Slain',game.stats.kills)}${stat('Healed',game.stats.healed)}${stat('Score',score(game))}${stat('Best',profile.records[game.mode].best)}
    </div>
    ${options}<button class="link" data-click="modes">Change mode</button>
  </div>`
}
