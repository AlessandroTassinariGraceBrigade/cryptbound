import { createGame, MODE_NAMES, play, score, type Mode, type Game, type Action } from './engine'

export const modes = Object.keys(MODE_NAMES) as Mode[]
type Run = { seed: number, moves: Action[] }
type RecordBook = { runs: number, wins: number, best: number, streak: number }
type Profile = {
  mode: Mode
  sound: boolean
  games: Partial<Record<Mode, Run>>
  records: Record<Mode, RecordBook>
}

const key = 'cryptbound.v1'
const initialDeal = 5793
function emptyRecord(): RecordBook {
  return { runs: 0, wins: 0, best: 0, streak: 0 }
}

function blank(): Profile {
  return {
    mode: 'classic', sound: true,
    games: { classic: { seed: initialDeal, moves: [] } },
    records: { classic: emptyRecord(), relic: emptyRecord(), hex: emptyRecord() },
  }
}

function load(): Profile {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !modes.includes(data.mode)) return blank()
    for (const mode of modes) {
      const save = data.games[mode]
      if (save && (!Number.isInteger(save.seed) || !Array.isArray(save.moves))) return blank()
      const record = data.records[mode]
      if (![record.runs, record.wins, record.best, record.streak].every(Number.isSafeInteger)) return blank()
    }
    return data
  } catch {
    return blank()
  }
}

export const profile = load()
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}

// Save just the seed and inputs. Replay them for undo and when resuming a mode.
export function savedGame(mode: Mode): Game | undefined {
  const run = profile.games[mode]
  if (!run) return
  let game = createGame(mode, run.seed)
  for (const move of run.moves) {
    if (!move || !['play', 'skip', 'focus'].includes(move.type)) return
    const next = play(game, move)
    if (game === next) return
    game = next
  }
  return game
}

export function restore(mode: Mode): Game {
  profile.mode = mode
  return savedGame(mode) ?? start(mode)
}

export function start(mode: Mode, seed?: number) {
  const game = createGame(mode, seed)
  profile.mode = mode
  profile.games[mode] = { seed: game.seed, moves: [] }
  return game
}

export function commit(game: Game, action: Action) {
  const next = play(game, action)
  if (next === game) return game
  profile.games[game.mode]!.moves.push(action)
  if (next.status !== 'playing') {
    const rec = profile.records[game.mode]
    rec.runs++
    rec.streak = next.status === 'won' ? rec.streak + 1 : 0
    if (next.status === 'won') rec.wins++
    rec.best = Math.max(rec.best, score(next))
  }
  return next
}

export function undo(game: Game) {
  if (game.status !== 'playing') return game
  profile.games[game.mode]!.moves.pop()
  return restore(game.mode)
}
