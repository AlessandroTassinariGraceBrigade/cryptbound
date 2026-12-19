import '@fontsource/jersey-10/latin-400.css'
import '@fontsource/silkscreen/latin-400.css'
import '@fontsource-variable/dm-sans'
import './style.css'
import { MODE_NAMES, canFocus, canSkip, canUseWeapon, preview, type Action, type Card, type Mode } from './engine'
import { profile, commit, undo, restore, start, save } from './session'
import { icon, sprite, asset } from './art'
import { setSoundEnabled, playSound } from './sound'
import { how, records, deck, ending, restart, modePicker } from './dialogs'

const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!
const button = (key: string) => $<HTMLButtonElement>(`[data-click="${key}"]`)
const modal = $<HTMLDialogElement>('dialog')
const slots = $('#slots')
const hud = $('#hud')
const labels = {
  weapon: 'Weapon', potion: 'Potion', monster: 'Monster', shield: 'Relic',
  whetstone: 'Relic', curse: 'Curse', shrine: 'Shrine',
}

let game = restore(profile.mode)
let selected = -1
let lastEvent = ''
let noticeTimer = 0

function flash(message: string) {
  const box = $('#notice')
  box.innerText = message
  box.classList.add('visible')
  clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => box.classList.remove('visible'), 2600)
}

function writeSave() {
  if (!save()) flash('Storage unavailable. This run will only last until you reload.')
}

function soundToggle() {
  setSoundEnabled(profile.sound)
  const sound = button('sound')
  sound.title = profile.sound ? 'Mute sound' : 'Enable sound'
  sound.setAttribute('aria-label', sound.title)
  sound.innerHTML = icon(profile.sound ? 'audio' : 'mute')
}

function setUp() {
  $('.embers').innerHTML = Array.from({ length: 28 }, (_, i) =>
    `<i style="left:${i % 2 ? 5 : 92}.${(i*7)%10}%;--drift:${(i*31)%82 - 41}px;animation-delay:-${i*.47}s;animation-duration:${2+i%4}s"></i>`).join('')
  button('how').innerHTML = icon('guide') + '<span>How to play</span>'
  button('stats').innerHTML = icon('trophy')
  button('skip').innerHTML = 'Skip room' + icon('skip')
  button('undo').innerHTML = icon('undo') + 'Undo'
  button('restart').innerHTML = icon('reload') + 'New run'
  soundToggle()
  update()
  writeSave()
}

function update(previous?: typeof game) {
  selected = -1
  const playing = game.status === 'playing'
  const remaining = game.deck.length ? 3 - game.taken : game.slots.filter(Boolean).length
  button('modes').innerHTML = MODE_NAMES[game.mode] + icon('down')
  button('modes').setAttribute('aria-label', 'Game mode, ' + MODE_NAMES[game.mode])
  button('deck').innerHTML = sprite('deck') + `<span><b>${game.deck.length}</b> cards left</span>`
  button('deck').title = 'View remaining cards'
  $('.room-title').classList.toggle('final', !game.deck.length)
  $('.room-title').innerHTML = `<h2><i></i>${game.deck.length ? 'Room ' + game.room : 'Final room'}<i></i></h2>
    <p>${!playing ? (game.status === 'won' ? 'Dungeon cleared' : 'Run ended') :
      `Choose <strong>${remaining}</strong>${game.taken ? ' more' : ''} card${remaining === 1 ? '' : 's'}`}</p>`
  button('skip').setAttribute('aria-disabled', String(!canSkip(game)))
  button('skip').title = preview(game, { type: 'skip' }).detail
  button('undo').disabled = !playing || !profile.games[game.mode]?.moves.length
  slots.innerHTML = game.slots.map((card, i) => {
    const changed = card && card.id !== previous?.slots[i]?.id
    const base = `<span class="space">${icon('tick')}</span>`
    if (!card) return `<div class="slot">${base}</div>`
    const label = labels[card.kind].toLowerCase()
    return `<div class="slot" data-slot="${i}" style="--i:${i}">
      ${base}
      <div class="piece ${changed ? 'deal' : ''}">
        <div class="card ${label}" style="--frame:url('${asset('frame-'+label)}')">
          <button class="face" data-select="${i}" aria-label="${card.name}, ${card.value} ${label}" aria-expanded="false">
            <span class="value">${card.value}</span>${icon(card.kind)}
            ${sprite(card.art,'art')}
            <span class="name">${card.name}</span>
            <span class="kind">${label}</span>
          </button>
          <div class="choices"></div>
        </div>
      </div>
    </div>`
  }).join('')
  const weapon = game.weapon
  const power = weapon ? weapon.value + ' power' : 'Unarmed'
  const limit = game.limit === null ? '' : game.limit === 2 ? ' · Spent' : ' · Below ' + game.limit
  const armor = game.mode === 'relic' ? `<span class="buff">${icon('shield')}${game.armor} armor</span>` : ''
  const curse = game.mode === 'hex' ? `<span class="buff curse">${icon('curse')}+${game.curse} curse</span>` : ''
  hud.innerHTML = `
    <div class="hud-item hp">
      ${sprite('heart')}
      <div><div class="meter-title">Health <span>${game.hp}<em> / 20</em></span></div>
        <div class="meter"><div style="width:${game.hp * 5}%"></div></div></div>
    </div>
    <div class="hud-item equipment">
      ${weapon ? sprite('sword') : '<span class="unarmed">' + sprite('sword') + '</span>'}
      <div><div class="meter-title">Weapon${armor}${curse}</div>
        <div class="weapon-state ${weapon ? 'armed' : ''}">${power}${limit}</div></div>
    </div>
    <button class="hud-item focus ${canFocus(game) ? 'ready' : ''}" data-click="focus">
      ${sprite('focus')}
      <span><span class="meter-title">${canFocus(game) ? 'Use Focus' : 'Focus'}<span>${game.focus}<em> / 3</em></span></span>
        <span class="pips">${[1,2,3].map(n => `<i class="${n <= game.focus ? 'on' : ''}"></i>`).join('')}</span></span>
    </button>`
  if (previous && game.hp !== previous.hp) {
    const diff = game.hp - previous.hp
    $('.hp').insertAdjacentHTML('beforeend', `<b class="change ${diff > 0 ? 'heal' : ''}">${diff > 0 ? '+' : ''}${diff} HP</b>`)
    if (diff < 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hud.animate([{ transform: 'translateX(-4px)' }, { transform:'translateX(5px)' }, { transform:'translateX(-3px)' }, {}], 230)
    }
  }
  showMessage()
  if (!playing) openModal(ending(game), false)
}

function showMessage(message?: string) {
  if (!message && game.slots[selected]?.kind === 'monster') {
    message = preview(game, { type: 'play', slot: selected }).detail
  }
  $('#message').textContent = message || lastEvent
}

function choices(card: Card, slot: number) {
  const action = { type: 'play', slot } as const
  const effect = preview(game, action)
  function attack(method: 'weapon' | 'bare') {
    const { valid, damage, label, detail } = preview(game, { ...action, method })
    const fatal = damage >= game.hp
    const text = valid ? label : game.weapon ? `Only below ${game.limit}` : 'No sword'
    return `<button data-play="${method}" title="${detail}" ${valid ? '' : 'disabled'} class="${fatal ? 'fatal' : ''}">
      ${text}${valid ? `<span>${fatal ? 'Fatal' : damage ? '−' + damage + ' HP' : '0 HP'}</span>` : ''}
    </button>`
  }
  if (card.kind === 'monster') return attack('weapon') + attack('bare')
  return `<span class="effect">${effect.detail}</span><button data-play="take">${effect.label}</button>`
}

function select(slot: number) {
  const wasSelected = slots.querySelector('.selected')
  if (wasSelected) {
    wasSelected.classList.remove('selected')
    wasSelected.querySelector('.face')!.setAttribute('aria-expanded', 'false')
    wasSelected.querySelector('.choices')!.innerHTML = ''
  }
  const card = game.slots[slot]
  selected = card && selected !== slot ? slot : -1
  if (card && selected !== -1) {
    const target = $(`[data-slot="${slot}"]`)
    target.classList.add('selected')
    target.querySelector('.face')!.setAttribute('aria-expanded', 'true')
    target.querySelector('.choices')!.innerHTML = choices(card, slot)
  }
  showMessage()
}

function perform(action: Action) {
  const effect = preview(game, action)
  if (!effect.valid) {
    flash(effect.detail)
    return
  }
  const keyboardPlay = slots.contains(document.activeElement) && document.activeElement?.matches(':focus-visible')
  const previous = game
  game = commit(game, action)
  if (action.type === 'play') {
    const card = previous.slots[action.slot]!
    if (card.kind === 'monster') {
      lastEvent = game.status === 'lost' ? `Defeated by ${card.name}` :
        `${card.name} slain · ${effect.damage ? '−' + effect.damage + ' HP' : 'No damage'}`
      if (game.focus > previous.focus) lastEvent += ' · +1 Focus'
      playSound(effect.damage ? 'hurt' : 'attack')
    } else if (card.kind === 'weapon') {
      lastEvent = `${card.name} equipped · ${card.value} power`
      playSound('equip')
    } else if (card.kind === 'potion') {
      lastEvent = effect.label === 'Discard' ? 'Extra potion discarded' : 'Health Potion · +' + effect.heal + ' HP'
      playSound('potion')
    } else {
      lastEvent = {
        shield: `Tower Shield · +${card.value} armor`,
        whetstone: previous.weapon ? `Sword sharpened · +${card.value} power` : `Whetstone · +${card.value} armor`,
        curse: `Blood Curse · Monsters gain ${card.value} power`,
        shrine: `Curses lifted · +${effect.heal} HP`,
      }[card.kind]
      playSound('special')
    }
    const source = $(`[data-slot="${action.slot}"] .art`)
    const destination = {
      weapon: '.equipment', shield: '.equipment', whetstone: '.equipment',
      monster: '.hp', potion: '.hp', shrine: '.hp', curse: '.focus',
    }[card.kind]
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = source.getBoundingClientRect()
      const end = $(destination).getBoundingClientRect()
      const ghost = source.cloneNode() as HTMLImageElement
      Object.assign(ghost.style, { position:'fixed', zIndex:4, left:start.left+'px', top:start.top+'px', width:start.width+'px', pointerEvents:'none' })
      document.body.append(ghost)
      ghost.animate([{}, { opacity:0, transform:`translate(${end.left+end.width/2-start.left-start.width/2}px, ${end.top-start.top}px) scale(.25) rotate(14deg)` }], {duration:320,easing:'ease-in'}).onfinish = () => ghost.remove()
    }
  } else {
    lastEvent = action.type === 'skip' ? 'Room skipped · Four new cards drawn' : 'Focus used · +' + effect.heal + ' HP'
    playSound(action.type)
  }
  if (game.status !== 'playing') {
    playSound(game.status === 'won' ? 'win' : 'lose')
  } else if (game.room !== previous.room) {
    playSound('deal')
  }
  writeSave()
  update(previous)
  if (keyboardPlay && game.status === 'playing') {
    const next = action.type === 'play' && game.room === previous.room
      ? game.slots.findIndex((card, index) => card && index > action.slot) : -1
    const target = next === -1 ? '.face' : `[data-select="${next}"]`
    slots.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true })
  }
}

function openModal(html: string, dismissible = true) {
  modal.innerHTML = `<div class="paper">${html}
    ${dismissible ? `<button class="dismiss" data-click="close" aria-label="Close">${icon('close')}</button>` : ''}
  </div>`
  if (!modal.open) modal.showModal()
  const title = $('#modal-heading')
  title.tabIndex = -1
  title.focus({ preventScroll: true })
  modal.scrollTop = 0
}

function closeModal() {
  if (game.status === 'playing') modal.close()
  else if (!modal.querySelector('.result')) openModal(ending(game), false)
}

function switchGame(mode: Mode, fresh = false, retry = false) {
  if (fresh) game = start(mode, retry ? game.seed : undefined)
  else {
    game = restore(mode)
    if (game.status !== 'playing') game = start(mode)
  }
  lastEvent = ''
  modal.close()
  writeSave()
  update()
  playSound('deal')
}

const focusHint = () => canFocus(game) ? preview(game, { type: 'focus' }).detail :
  'Defeat monsters barehanded to earn Focus. Spend 3 to heal 2 HP and reset your sword.'
function command(key: string) {
  switch (key) {
    case 'modes': return openModal(modePicker(game))
    case 'how': return openModal(how(game))
    case 'stats': return openModal(records())
    case 'deck': return openModal(deck(game))
    case 'restart': return openModal(restart(game))
    case 'close': return closeModal()
    case 'new': return switchGame(game.mode, true)
    case 'retry': return switchGame(game.mode, true, true)
    case 'skip': return perform({ type: 'skip' })
    case 'focus':
      if (!canFocus(game)) return flash(focusHint())
      return perform({ type: 'focus' })
    case 'undo': {
      if (button('undo').disabled) return
      const previous = game
      game = undo(game)
      lastEvent = 'Move undone'
      playSound('undo')
      writeSave()
      return update(previous)
    }
    case 'sound':
      profile.sound = !profile.sound
      soundToggle()
      writeSave()
      if (profile.sound) playSound('click')
      break
  }
}

document.addEventListener('click', event => {
  const target = event.target as Element
  const btn = target.closest('button')
  if (!btn) {
    if (target === modal) closeModal()
    else if (!modal.open && !target.closest('.card')) select(-1)
    return
  }
  const { click, mode, select: number, play } = btn.dataset
  if (play && selected >= 0) {
    perform({ type:'play', slot:selected, method: play === 'take' ? undefined : play as 'weapon'|'bare' })
    return
  }
  if (mode) return switchGame(mode as Mode)
  if (click !== 'sound') playSound('click')
  if (number) select(Number(number))
  if (click) command(click)
})

slots.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return
  const target = event.target as Element
  const index = target.closest<HTMLElement>('[data-slot]')?.dataset.slot
  if (index === undefined) return showMessage()
  if (selected === Number(index) && game.slots[selected]?.kind !== 'monster') return showMessage()
  const method = target.closest('button')?.dataset.play
  const effect = preview(game, { type:'play', slot:Number(index), method: method === 'bare' || method === 'weapon' ? method : undefined })
  showMessage(effect.detail)
})
slots.addEventListener('pointerleave', () => showMessage())
hud.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return
  const target = event.target as Element
  if (target.closest('.focus')) showMessage(focusHint())
  else if (target.closest('.equipment')) showMessage(game.weapon ? 'Strike weaker monsters in descending order. Replace or reset the sword to start over.' : 'Equip a sword to block damage from monsters.')
  else if (target.closest('.hp')) showMessage(game.potionUsed ? 'Potion used this room.' : 'You can drink one potion this room.')
})
hud.addEventListener('pointerleave', () => showMessage())
modal.addEventListener('cancel', e => { e.preventDefault(); closeModal() })
document.addEventListener('keydown', e => {
  if (modal.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const k = e.key.toLowerCase()
  if (k === 'escape') {
    select(-1)
  } else if (/^[1-4]$/.test(k)) {
    const index = Number(k)-1
    if (index === selected) perform({ type:'play', slot:selected })
    else {
      select(index)
      slots.querySelector<HTMLButtonElement>(`[data-select="${index}"]`)?.focus({ preventScroll: true })
    }
  } else if ((k === 'enter' || k === 'b') && selected !== -1) {
    if (k === 'enter' && !(e.target as Element).matches('.selected .face')) return
    if (k === 'b' && game.slots[selected]?.kind !== 'monster') return
    e.preventDefault()
    perform({ type:'play', slot:selected, method:k === 'b' ? 'bare' : undefined })
  } else if (k === 'u') command('undo')
  else if (k === 's') command('skip')
  else if (k === 'f') command('focus')
})
setUp()
