// Auditoria do tema claro: em cada tela e estado mede o contraste de todo texto visível contra o fundo de verdade
// (compondo as camadas), aponta cores fixas fora do tema e guarda uma captura de cada estado para a revisão visual.
//   node e2e/light-audit.mjs <url da UI> <pasta das capturas> [dark]
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const out = process.argv[3] ?? '.'
const theme = process.argv[4] === 'dark' ? 'dark' : 'light'
mkdirSync(out, { recursive: true })
const executablePath = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const b = await chromium.launch({ executablePath, headless: true })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript((t) => localStorage.setItem('mind-inspector:theme', t), theme)
const errors = []
p.on('pageerror', (e) => errors.push(String(e)))
await p.goto(base, { waitUntil: 'networkidle' })
await p.waitForTimeout(2500)

/** Mede no navegador: contraste de cada texto e cores fixas fora das variáveis do tema. */
async function measure(label) {
  return p.evaluate((label) => {
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/)
      if (!m) return null
      const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x))
      return { r, g, b, a }
    }
    const over = (top, bottom) => {
      const a = top.a + bottom.a * (1 - top.a)
      if (a === 0) return { r: 0, g: 0, b: 0, a: 0 }
      const k = (t, u) => (t * top.a + u * bottom.a * (1 - top.a)) / a
      return { r: k(top.r, bottom.r), g: k(top.g, bottom.g), b: k(top.b, bottom.b), a }
    }
    const rootBg = parse(getComputedStyle(document.querySelector('.mi-root')).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 }
    const bgOf = (el) => {
      const chain = []
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(parse(getComputedStyle(n).backgroundColor))
      let acc = { ...rootBg, a: 1 }
      for (let i = chain.length - 1; i >= 0; i--) if (chain[i] && chain[i].a > 0) acc = over(chain[i], acc)
      return acc
    }
    const lum = ({ r, g, b }) => {
      const f = (v) => {
        v /= 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const ratio = (a, b2) => {
      const x = lum(a)
      const y = lum(b2)
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
    }
    const visible = (el) => {
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return false
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const cs = getComputedStyle(n)
        if (cs.display === 'none' || cs.visibility === 'hidden') return false
        if (parseFloat(cs.opacity) < 0.05) return false
      }
      return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth
    }
    const opacityOf = (el) => {
      let o = 1
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity)
      return o
    }
    const path = (el) => {
      const parts = []
      for (let n = el; n && n.nodeType === 1 && parts.length < 4; n = n.parentElement) {
        const cls = [...n.classList].slice(0, 2).join('.')
        parts.unshift(n.tagName.toLowerCase() + (cls ? '.' + cls : ''))
      }
      return parts.join(' > ')
    }
    const low = []
    const seen = new Set()
    for (const el of document.querySelectorAll('.mi-root *')) {
      const own = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).map((c) => c.textContent.trim()).join(' ')
      const hasIcon = el.tagName === 'svg' && el.closest('button, [role="img"], span, div')
      if (!own && !hasIcon) continue
      if (!visible(el)) continue
      const cs = getComputedStyle(el)
      const fg0 = parse(cs.color)
      if (!fg0) continue
      const bg = bgOf(el)
      const o = opacityOf(el)
      const fg = over({ ...fg0, a: fg0.a * o }, bg)
      const r = ratio(fg, bg)
      const size = parseFloat(cs.fontSize)
      const need = el.tagName === 'svg' ? 3 : size >= 18 ? 3 : 4.5
      if (r < need) {
        const key = path(el) + own.slice(0, 20)
        if (seen.has(key)) continue
        seen.add(key)
        low.push({ ratio: Math.round(r * 100) / 100, need, text: own.slice(0, 40) || '(ícone)', where: path(el), fg: cs.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, opacity: Math.round(o * 100) / 100, disabled: !!el.closest(':disabled') })
      }
    }
    // cores fixas fora do tema: valores literais em estilo inline que não vêm de variável
    const hard = []
    for (const el of document.querySelectorAll('.mi-root [style]')) {
      const st = el.getAttribute('style') ?? ''
      const m = st.match(/(?:color|background|border[a-z-]*|box-shadow|fill|stroke)\s*:[^;]*#[0-9a-fA-F]{3,8}/g)
      if (m && visible(el)) hard.push({ where: path(el), css: m.join(' ; ').slice(0, 90) })
    }
    return { label, low, hard: hard.slice(0, 15) }
  }, label)
}

const results = []
async function state(label, setup) {
  try {
    await setup?.()
    await p.waitForTimeout(700)
    results.push(await measure(label))
    await p.screenshot({ path: `${out}/${theme}-${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png` })
  } catch (e) {
    results.push({ label, error: String(e).split('\n')[0] })
  }
}
const closeAll = async () => {
  await p.keyboard.press('Escape')
  await p.mouse.click(720, 4)
  await p.waitForTimeout(200)
}
const setCycle = async (n) => {
  await p.locator('.mi-cyc .mi-cyclink').click()
  await p.locator('.mi-cycinput').fill(String(n))
  await p.keyboard.press('Enter')
  await p.waitForTimeout(600)
}

await p.locator('aside button').filter({ hasText: 'pizzeria' }).first().click().catch(() => {})
await state('01 padrão pizzeria')
await setCycle(14)
await state('02 ciclo 14 com intenção e código')
const tab = (name) => p.locator('section .mi-tabbtn', { hasText: name }).first().click().catch(() => {})
await tab('Reasoning')
await state('03 reasoning ciclo 14')
await p.locator('.mi-stepbox button.mi-tchip', { has: p.locator('.mi-badges') }).first().click().catch(() => {})
await state('04 life cycle com destaque', async () => p.waitForTimeout(1200))
await p.locator('[role="dialog"][aria-label="Life cycle"] [aria-label="Close"]').click().catch(() => {})
await setCycle(34)
await state('05 reasoning ciclo 34 com planos')
await p.locator('.mi-stepbox button.mi-tchip[title="Chosen"], .mi-stepbox button.mi-tchip[title="Not chosen"]').first().click().catch(() => {})
await state('06 explanation')
await closeAll()
await p.locator('.mi-stepbox button:has-text("Show more")').first().click().catch(() => {})
await state('07 show more')
await closeAll()
await tab('Messages')
await state('08 messages')
await p.locator('.mi-ct').nth(1).click().catch(() => {})
await state('08b messages com um contato')
await tab('Console')
await state('09 console')
await p.locator('section [aria-label="Filter agents"]').first().click().catch(() => {})
await state('10 filtro do console')
await closeAll()
await p.locator('.hd-btn[aria-label="Settings"]').click().catch(() => {})
await state('11 settings')
await closeAll()
await p.locator('.hd-btn[aria-label="Help"]').click().catch(() => {})
await state('12 menu help')
await p.locator('[role="menuitem"]:has-text("Legend")').click().catch(() => {})
await state('13 legend')
await p.locator('[aria-label="Close legend"]').click().catch(() => {})
await p.locator('.mi-egut:has(svg)').first().click().catch(() => {})
await state('14 busca por deed')
await p.locator('[role="search"] [aria-label="Clear search"]').click().catch(() => {})
await p.locator('[data-tour="view-toggle"]').click().catch(() => {})
await state('15 timeline')
await p.locator('[data-tour="tools"] button').first().click().catch(() => {})
await state('16 timeline com busca')
await p.locator('[data-tour="view-toggle"]').click().catch(() => {})

let total = 0
for (const r of results) {
  if (r.error) {
    console.log(`\n== ${r.label}: ERRO ${r.error}`)
    continue
  }
  console.log(`\n== ${r.label}: ${r.low.length} texto(s) abaixo do contraste, ${r.hard.length} cor(es) fixa(s) em estilo inline`)
  for (const l of r.low) console.log(`   ${String(l.ratio).padStart(5)} (mín ${l.need}) "${l.text}"  ${l.fg} sobre ${l.bg}${l.opacity < 1 ? ` op=${l.opacity}` : ''}${l.disabled ? ' [desativado]' : ''}  ${l.where}`)
  for (const h of r.hard) console.log(`   fixa: ${h.css}  ${h.where}`)
  total += r.low.length
}
console.log(errors.length ? `\nerros de página: ${errors[0]}` : '\nsem erro de página')
console.log(`\n${total} texto(s) abaixo do contraste no tema ${theme}`)
await b.close()
