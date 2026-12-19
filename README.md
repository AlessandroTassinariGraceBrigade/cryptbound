# Cryptbound

[Play Cryptbound on GitHub Pages](https://alessandrotassinarigracebrigade.github.io/cryptbound/)

A single-player dungeon solitaire game with original pixel art. For offline play, build the game and open `dist/index.html` in a browser. The file includes the game, illustrations, fonts, licenses and sound effects.

## Play

Select a card to see what it does, then select an action on the card. Resolve three cards in any order and carry the fourth into the next room. Clear every card in the final room while staying above zero health.

A sword blocks damage equal to its power. After a sword strike, the next target must have a lower printed value. Barehanded kills earn Focus without changing that limit. Spend three Focus to restore two health and refresh the sword. You can drink one potion per room.

Use the mode selector beside the title to switch games. Each mode saves its own deal and moves in local browser storage. The first Classic game has a fixed introductory deal. New deals are randomized, and you can replay a deal from the beginning. Saves are local to the browser and site. A downloaded copy and a hosted copy may have separate saves.

| Mode | Deck | Rooms | Special rules |
| --- | --- | --- | --- |
| Classic | 40 | 13 | Manage weapons, potions and Focus. |
| Relic Hunt | 48 | 16 | Shields absorb damage. Whetstones sharpen swords or grant armor when unarmed. |
| Hexbound | 48 | 16 | Curses give Focus and strengthen monsters. Shrines or spending Focus lift curses. |

The deck counter shows undrawn cards. Select it to inspect their values without learning their order. You can send a fresh room to the bottom of the deck if there are at least four cards to draw. You cannot skip consecutive rooms.

| Key | Action |
| --- | --- |
| 1 through 4 | Select a card. Repeat its number to play it. |
| Enter | Use the selected card’s suggested action or activate the focused button. |
| B | Fight a selected monster barehanded. |
| F | Spend Focus when full. |
| S | Skip the room if allowed. |
| U | Undo while the run is active. |
| Escape | Cancel a selection or close a menu. |

## Development

Use Node.js 24 or newer. The game uses TypeScript, Vite, Web Audio and browser storage.

```sh
npm ci
npm run dev
npm test
npm run build
```

The build produces a self-contained HTML file. Every push to `main` runs the game engine tests, builds the game and publishes the contents of `dist/` to GitHub Pages.

To run the browser checks, install Playwright's Chromium shell once and run the test command.

```sh
npx playwright install chromium --only-shell
npm run test:browser
```

The browser tests play through all three modes, check a loss, retry, undo, switching modes and saving, and measure layouts at phone, tablet and desktop sizes. By default they run the built file with networking disabled. Set the GAME_URL environment variable to test a hosted copy.

## Artwork

All sprites and backgrounds are already in `art/`. To redraw them after editing the Python sources, run these commands from the project root.

```sh
uv run --with pillow python tools/sprites.py
uv run --with pillow python tools/scene.py
```

Fonts are Jersey 10, Silkscreen and DM Sans under the SIL Open Font License. UI icons include Pixelarticons by Gerrit Halfmann under the MIT license. The build embeds their license texts.
