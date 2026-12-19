import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'

const url = process.env.GAME_URL || new URL('../dist/index.html', import.meta.url).href
const browser = await chromium.launch()
const errors = []
const page = await browser.newPage({ reducedMotion:'reduce' })
page.setDefaultTimeout(4000)
page.on('pageerror', e => errors.push(e.message))
page.on('requestfailed', req => errors.push(req.url().slice(0,120)))
if (url.startsWith('file:')) await page.context().setOffline(true)
const press = key => page.keyboard.press(key)
const click = key => page.locator(`[data-click="${key}"]:visible`).last().click()
const choose = index => page.locator(`[data-select="${index}"]`).click()
const play = key => page.locator(`[data-play="${key}"]`).click()
const mode = name => page.locator(`[data-mode="${name}"]`).click()
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('cryptbound.v1')))
const room = () => page.locator('.room-title h2').innerText()
const heading = () => page.locator('#modal-heading').innerText()
const sizes = [[1440,900], [1280,720], [1024,768], [768,1024], [844,390], [667,375], [415,896], [390,844], [360,740], [320,670]]

async function layout() {
  await page.evaluate(() => document.fonts.ready)
  const issues = await page.evaluate(() => {
    const rect = sel => document.querySelector(sel).getBoundingClientRect()
    const issues = []
    const overlap = (left,right) => {
      if (rect(left).right > rect(right).left + 1) issues.push(left+' overlaps '+right)
    }
    overlap('.brand','#mode')
    overlap('#mode','nav')
    overlap('.deck','.room-title h2')
    overlap('.room-title h2','button.skip')
    const visible = Array.from(document.querySelectorAll('button:not(dialog *), .weapon-state, .meter-title'))
    for (const elem of visible) {
      if (elem.scrollWidth > elem.clientWidth+2) issues.push(elem.className+' overflow '+elem.innerText)
    }
    if (document.documentElement.scrollWidth > innerWidth) issues.push('horizontal overflow')
    if (Array.from(document.images).some(img => !img.naturalWidth)) issues.push('missing art')
    return issues
  })
  assert.deepEqual(issues, [], JSON.stringify([page.viewportSize(),issues]))
}
try {
  await page.goto(url)
  await page.locator('.card').first().waitFor()
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    await layout()
  }
  await click('how')
  assert.equal(await heading(), 'How to play')
  await press('Escape')
  await click('deck')
  assert.match(await page.locator('dialog').innerText(),/36 cards left/)
  await click('close')
  await click('sound')
  await choose(1)
  await play('take')
  await choose(0)
  await play('weapon')
  assert.match(await page.locator('.hp').innerText(), /19/)
  await choose(2)
  await play('bare')
  assert.equal(await room(),'Room 2')
  await click('undo')
  assert.equal(await room(),'Room 1')
  await page.reload()
  assert.equal((await state()).sound, false)
  assert.equal((await state()).games.classic.moves.length, 2)
  await click('modes')
  await mode('hex')
  await layout()
  await choose(3)
  await play('take')
  assert.match(await page.locator('.equipment').innerText(),/\+[23] curse/)
  await click('modes')
  await mode('relic')
  await layout()
  await choose(3)
  await play('take')
  assert.match(await page.locator('.equipment').innerText(),/[68] armor/)
  await click('modes')
  await mode('classic')
  assert.equal(await page.locator('.card').count(),2)
  await click('restart')
  await click('retry')
  await click('skip')
  assert.equal(await page.locator('button.skip').getAttribute('aria-disabled'),'true')
  await click('undo')
  await press('2')
  await press('b')
  await press('Shift+Tab')
  await press('Enter')
  assert.equal((await state()).games.classic.moves.length, 0)
  await press('Escape')
  assert.equal(await page.locator('.selected').count(),0)
  console.log('Passed controls, responsive layout, save, undo and mode switching')

  for (const [name, path, score] of [
    ['classic','213 321 132 124 421 423 423f 243 431 231 213 321 2341',630],
    ['relic','421 341 134 234 143 132 143s 132 321 234 324 123f 241 431 314 213',724],
    ['hex','213 231 312 412f 142 314 321 123f 413 432 421 421 431 243 132f 142',708],
  ]) {
    await page.evaluate(mode => {
      const key = 'cryptbound.v1'
      const profile = JSON.parse(localStorage.getItem(key))
      profile.mode = mode
      profile.games[mode] = {seed:5793, moves:[]}
      localStorage.setItem(key,JSON.stringify(profile))
    },name)
    await page.reload()
    const inputs = path.replaceAll(' ','')
    for (const [index,key] of [...inputs].entries()) {
      if (index === inputs.length-1) {
        assert.equal(await room(),'Final room')
        await page.reload()
        await layout()
        await click('modes')
        await mode(name === 'hex' ? 'classic' : 'hex')
        await click('modes')
        assert.match(await page.locator(`[data-mode="${name}"]`).innerText(), /resume/i)
        await mode(name)
      }
      await press(key)
      if (/\d/.test(key)) await press('Enter')
    }
    assert.equal(await heading(), 'You escaped!')
    const book = (await state()).records[name]
    assert.equal(book.best,score)
    assert.equal(book.wins,1)
    await page.reload()
    assert.equal((await state()).records[name].wins,1)
    await click('modes')
    await click('close')
    assert.equal(await heading(), 'You escaped!')
    console.log('Escaped',name,'with score',score)
  }
  await click('retry')
  for (let n=0; n<48 && !(await page.locator('dialog').isVisible()); n++) {
    const next = page.locator('.card.monster .face').first()
    if (await next.count()) {
      await next.click()
      await play('bare')
    } else {
      await page.locator('.face').first().click()
      await play('take')
    }
  }
  assert.equal(await heading(), 'You fell in battle')
  assert.equal((await state()).records.hex.streak,0)
  await click('new')
  assert.equal(await room(),'Room 1')
  await click('stats')
  assert.equal(await heading(), 'Run records')
  assert.deepEqual(errors,[])
  console.log('Passed defeat and restart, no page or asset errors')
} finally {
  await browser.close()
}
