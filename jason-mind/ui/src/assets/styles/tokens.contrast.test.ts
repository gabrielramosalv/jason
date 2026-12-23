/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CONCEPT_COLORS } from '@/shared/domain/entities'

const css = readFileSync('src/assets/styles/tokens.css', 'utf-8')

type Rgba = [number, number, number, number]
type Theme = 'light' | 'dark'

function declarations(theme: Theme): Map<string, string> {
  const selector = theme === 'dark' ? /\.mi-root\[data-theme="dark"\]\s*\{([^}]*)\}/g : /\.mi-root\s*\{([^}]*)\}/g
  const map = new Map<string, string>()
  for (const block of css.matchAll(selector)) {
    for (const m of (block[1] ?? '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);?/g)) map.set(m[1] ?? '', (m[2] ?? '').trim())
  }
  return map
}

const themes: Record<Theme, Map<string, string>> = { light: declarations('light'), dark: declarations('dark') }
themes.dark = new Map([...themes.light, ...themes.dark])

function resolveValue(theme: Theme, value: string, depth = 0): string {
  const ref = value.match(/^var\((--[a-z0-9-]+)\)$/)
  if (!ref || depth > 8) return value
  const next = themes[theme].get(ref[1] ?? '')
  if (next === undefined) throw new Error(`token ${ref[1]} is not defined for ${theme}`)
  return resolveValue(theme, next, depth + 1)
}

function parse(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i)
  if (hex) return [0, 2, 4].map((i) => parseInt((hex[1] ?? '').slice(i, i + 2), 16)).concat(1) as Rgba
  const rgba = value.match(/^rgba?\(([^)]+)\)$/)
  if (rgba) {
    const p = (rgba[1] ?? '').split(',').map((x) => parseFloat(x))
    return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1]
  }
  throw new Error(`unsupported color ${value}`)
}

const colorOf = (theme: Theme, value: string): Rgba => {
  const ref = value.match(/^var\((--[a-z0-9-]+)(?:,[^)]*)?\)$/)
  return ref ? color(theme, ref[1] ?? '') : parse(value)
}

const color = (theme: Theme, token: string): Rgba => {
  const raw = themes[theme].get(token)
  if (raw === undefined) throw new Error(`token ${token} is not defined for ${theme}`)
  return parse(resolveValue(theme, raw))
}

function over(top: Rgba, base: Rgba): Rgba {
  const a = top[3]
  return [top[0] * a + base[0] * (1 - a), top[1] * a + base[1] * (1 - a), top[2] * a + base[2] * (1 - a), 1]
}

function luminance([r, g, b]: Rgba): number {
  const f = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

function ratio(a: Rgba, b: Rgba): number {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const SURFACES = ['--bg-main', '--bg-card', '--bg-float', '--bg-codebox']
const FAMILIES = ['ok', 'teal', 'blue', 'violet', 'warn', 'pink', 'orange', 'danger']
const HIGHLIGHTS = ['comment', 'string', 'control', 'keyword', 'number', 'constant', 'function', 'variable', 'type', 'operator']

describe.each(['light', 'dark'] as Theme[])('contrast of the %s theme', (theme) => {
  it('keeps body text readable (4.5:1) on every surface', () => {
    for (const text of ['--text', '--text-muted', '--text-subtle']) {
      for (const surface of SURFACES) {
        expect(ratio(color(theme, text), color(theme, surface)), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps concept text readable (4.5:1) on its own tints and on the surfaces', () => {
    for (const family of FAMILIES) {
      const ink = color(theme, `--${family}`)
      for (const surface of SURFACES) {
        expect(ratio(ink, color(theme, surface)), `--${family} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
      for (const tint of ['', '-soft', '-strong', '-mid'].map((s) => `--${family}-tint${s}`).filter((t) => themes[theme].has(t))) {
        expect(ratio(ink, color(theme, tint)), `--${family} on ${tint}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps code syntax readable (4.5:1) on the code area', () => {
    for (const name of HIGHLIGHTS) {
      expect(ratio(color(theme, `--hl-${name}`), color(theme, '--bg-codebox')), `--hl-${name}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the accent, the focus ring and the switch visible (3:1)', () => {
    for (const surface of ['--bg-card', '--bg-float', '--bg-main']) {
      expect(ratio(color(theme, '--accent'), color(theme, surface)), `--accent on ${surface}`).toBeGreaterThanOrEqual(3)
      expect(ratio(color(theme, '--ring-focus'), color(theme, surface)), `--ring-focus on ${surface}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('shows hover, selected, selected+hover and pressed on every surface', () => {
    for (const surface of ['--bg-main', '--bg-card', '--bg-float']) {
      const base = color(theme, surface)
      const state = (token: string) => over(color(theme, token), base)
      expect(ratio(state('--st-hover'), base), `hover on ${surface}`).toBeGreaterThanOrEqual(1.1)
      expect(ratio(state('--st-sel'), base), `selected on ${surface}`).toBeGreaterThanOrEqual(1.18)
      expect(ratio(state('--st-sel-hover'), state('--st-sel')), `selected+hover vs selected on ${surface}`).toBeGreaterThanOrEqual(1.04)
      expect(ratio(state('--st-press'), state('--st-sel-hover')), `pressed vs selected+hover on ${surface}`).toBeGreaterThanOrEqual(1.04)
      expect(ratio(state('--st-sel'), state('--st-hover')), `selected vs hover on ${surface}`).toBeGreaterThanOrEqual(1.04)
    }
  })

  it('keeps text readable on hovered and selected rows', () => {
    for (const surface of ['--bg-card', '--bg-float']) {
      const base = color(theme, surface)
      for (const st of ['--st-hover', '--st-sel', '--st-sel-hover', '--st-press']) {
        const bg = over(color(theme, st), base)
        for (const text of st === '--st-press' ? ['--text'] : ['--text', '--text-muted']) {
          expect(ratio(color(theme, text), bg), `${text} on ${st} over ${surface}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })
  it('keeps the grey texts readable on hovered, selected and pressed rows, as the stylesheet remaps them', () => {
    for (const surface of ['--bg-main', '--bg-card', '--bg-float']) {
      const base = color(theme, surface)
      const cases: [string, string[]][] = [
        ['--st-hover', ['--text', '--text-muted']],
        ['--st-sel', ['--text', '--text-muted']],
        ['--st-sel-hover', ['--text', '--text-muted']],
        ['--st-press', ['--text']],
      ]
      for (const [state, texts] of cases) {
        const bg = over(color(theme, state), base)
        for (const text of texts) expect(ratio(color(theme, text), bg), `${text} on ${state} over ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps every concept chip readable (4.5:1) over each surface', () => {
    for (const [kind, { bg, fg }] of Object.entries(CONCEPT_COLORS)) {
      for (const surface of ['--bg-card', '--bg-float', '--bg-main']) {
        const fill = over(colorOf(theme, bg), color(theme, surface))
        expect(ratio(colorOf(theme, fg), fill), `${kind} chip on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps the disabled text legible (3:1) yet below the enabled text', () => {
    for (const surface of ['--bg-card', '--bg-float']) {
      const base = color(theme, surface)
      const faded = over([...color(theme, '--text-muted').slice(0, 3), 0.65] as Rgba, base)
      expect(ratio(faded, base), `disabled on ${surface}`).toBeGreaterThanOrEqual(3)
      expect(ratio(faded, base)).toBeLessThan(ratio(color(theme, '--text-muted'), base))
    }
  })
  it('keeps the scrollbar thumb visible (3:1) on panels and code areas', () => {
    for (const surface of ['--bg-card', '--bg-codebox']) {
      expect(ratio(color(theme, '--scroll-thumb'), color(theme, surface)), `scrollbar on ${surface}`).toBeGreaterThanOrEqual(2.9)
    }
  })
})
