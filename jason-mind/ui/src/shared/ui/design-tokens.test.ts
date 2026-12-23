/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Valores fora dos tokens que o produto aceita de propósito, por arquivo.
 * `margin-top: -6px` do thumb do slider centra o polegar de 14 px na trilha de 2 px (geometria exata, não espaçamento).
 */
const EXCEPTIONS: Record<string, string[]> = {
  'AllAgentsView.vue': ['-6px'],
  'GraphTools.vue': ['0.12'],
}

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) files(path, out)
    else if (/\.(css|vue|ts)$/.test(path) && !/\.test\.ts$/.test(path) && !path.endsWith('tokens.css')) out.push(path)
  }
  return out
}

const SOURCES = files('src').map((path) => ({ path, name: path.split(/[\\/]/).pop() ?? path, source: readFileSync(path, 'utf-8') }))

function declarations(property: string): { where: string; value: string }[] {
  const css = new RegExp(`(?<![\\w-])${property}\\s*:\\s*([^;}"'\`\\n]+)`, 'g')
  const camel = property.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
  const js = new RegExp(`\\b${camel}\\s*:\\s*(['\`])(.*?)\\1`, 'g')
  const found: { where: string; value: string }[] = []
  for (const { path, name, source } of SOURCES) {
    if (!path.endsWith('.ts')) {
      for (const m of source.matchAll(css)) {
        const value = (m[1] ?? '').split(/,\s*\w+\s*:/)[0]?.trim() ?? ''
        if (value && !value.endsWith('?')) found.push({ where: path, value })
      }
    }
    for (const m of source.matchAll(js)) found.push({ where: path, value: (m[2] ?? '').trim() })
    void name
  }
  return found
}

function offenders(properties: string[], allowed: (value: string) => boolean): string[] {
  const out: string[] = []
  for (const property of properties) {
    for (const { where, value } of declarations(property)) {
      const name = where.split(/[\\/]/).pop() ?? where
      if (allowed(value) || (EXCEPTIONS[name] ?? []).includes(value)) continue
      out.push(`${where}: ${property}: ${value}`)
    }
  }
  return out
}

const SPACE_TOKEN = String.raw`(?:0|auto|var\(--(?:bar-pad|ctl-pad-x|ctl-gap)\)|var\(--sp-(?:2|4|8|12|16|24|32)\)|calc\(var\(--sp-(?:2|4|8|12|16|24|32)\) \* -1\)|\d+%|inherit|initial)`
const SPACE_VALUE = new RegExp(`^${SPACE_TOKEN}(?: ${SPACE_TOKEN}){0,3}(?: !important)?$`)

describe('spacing comes from the --sp scale', () => {
  it('defines 2 (hairlines only), 4, 8, 12, 16, 24 and 32', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    const defined = [...tokens.matchAll(/--sp-(\d+):(\d+)px/g)].map((m) => `${m[1]}:${m[2]}`)
    expect(defined).toEqual(['2:2', '4:4', '8:8', '12:12', '16:16', '24:24', '32:32'])
  })

  it('has no padding, margin or gap outside the tokens', () => {
    const props = ['padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right', 'padding-inline', 'padding-block', 'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'margin-inline', 'margin-block', 'gap', 'row-gap', 'column-gap']
    expect(offenders(props, (v) => SPACE_VALUE.test(v) || /^\$\{/.test(v))).toEqual([])
  })
})

describe('radius comes from three tokens', () => {
  it('defines 4, 6 and 10', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    expect([...tokens.matchAll(/--r-([a-z]+):(\d+)px/g)].map((m) => `${m[1]}:${m[2]}`)).toEqual(['sm:4', 'md:6', 'lg:10'])
  })

  it('has no border-radius outside the tokens, 0 and 50%', () => {
    const part = String.raw`(?:0|50%|var\(--r-(?:sm|md|lg)\))`
    const ok = new RegExp(`^${part}(?: ${part}){0,3}$`)
    expect(offenders(['border-radius', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius'], (v) => ok.test(v))).toEqual([])
  })
})

describe('elevation has two shadows', () => {
  it('defines float and dialog in both themes', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    expect([...tokens.matchAll(/--shadow-([a-z]+):/g)].map((m) => m[1])).toEqual(['float', 'dialog', 'float', 'dialog'])
  })

  it('allows only the two tokens, none, and blur-free rings or bars (focus ring, inset line, accent bar)', () => {
    const blurFree = (value: string) => {
      const shadows = [...value.matchAll(/(?:inset\s+)?(-?\d+)(?:px)?\s+(-?\d+)(?:px)?\s+(\d+)(?:px)?/g)]
      return shadows.length > 0 && shadows.every((m) => Number(m[3]) === 0)
    }
    expect(offenders(['box-shadow', 'boxShadow'], (v) => v === 'none' || /^var\(--shadow-(float|dialog)\)$/.test(v) || blurFree(v))).toEqual([])
    expect(offenders(['text-shadow', 'filter'], (v) => !/shadow/.test(v))).toEqual([])
  })
})

describe('stacking uses named layers', () => {
  it('defines base, raised, sticky, panel, popover, dialog, toast and tour in ascending order', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    const layers = [...tokens.matchAll(/--z-([a-z]+):(\d+)/g)].map((m) => [m[1], Number(m[2])] as const)
    expect(layers.map(([name]) => name)).toEqual(['base', 'raised', 'sticky', 'panel', 'popover', 'dialog', 'toast', 'tour'])
    const values = layers.map(([, value]) => value)
    expect(values).toEqual([...values].sort((a, b) => a - b))
  })

  it('has no z-index outside the layers, 0 and -1', () => {
    const layer = /^(?:0|-1|var\(--z-[a-z]+\)|calc\(var\(--z-[a-z]+\) [+-] (?:\d+|\$\{[^}]+\})\))$/
    expect(offenders(['z-index', 'zIndex'], (v) => layer.test(v.replace(/ !important$/, '')))).toEqual([])
  })
})

describe('font weight has three values', () => {
  it('defines 400, 500 and 600', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    expect([...tokens.matchAll(/--fw-([a-z]+):(\d+)/g)].map((m) => `${m[1]}:${m[2]}`)).toEqual(['regular:400', 'medium:500', 'strong:600'])
  })

  it('has no font-weight outside the tokens', () => {
    expect(offenders(['font-weight', 'fontWeight'], (v) => /^var\(--fw-(regular|medium|strong)\)$/.test(v) || v === 'inherit')).toEqual([])
  })
})

describe('motion, line height, opacity and color use tokens', () => {
  const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')

  it('defines three durations, three line heights and three opacities', () => {
    expect([...tokens.matchAll(/--dur(-[a-z]+)?:(\d+)ms/g)].map((m) => `${m[1] ?? ''}:${m[2]}`).sort()).toEqual(['-fast:120', '-slow:400', ':200'])
    expect([...tokens.matchAll(/--lh-([a-z]+):([\d.]+)/g)].map((m) => `${m[1]}:${m[2]}`)).toEqual(['none:1', 'snug:1.4', 'body:1.5'])
    expect([...tokens.matchAll(/--op-([a-z]+):([\d.]+)/g)].map((m) => `${m[1]}:${m[2]}`)).toEqual(['faint:.3', 'dim:.6', 'soft:.9'])
  })

  it('has no transition with a raw time or curve', () => {
    expect(offenders(['transition'], (v) => v.startsWith('none') || !/(?<![\w-])\d*\.?\d+m?s\b|cubic-bezier|(?<![\w-])ease(?:-in|-out|-in-out)?(?![\w-])/.test(v.replace(/var\([^)]*\)/g, '')))).toEqual([])
  })

  it('has no line-height outside the three tokens', () => {
    expect(offenders(['line-height', 'lineHeight'], (v) => /^var\(--lh-(none|snug|body)\)$/.test(v) || v === 'inherit')).toEqual([])
  })

  it('has no opacity outside 0, 1 and the three tokens', () => {
    expect(offenders(['opacity'], (v) => /^(?:0|1|var\(--op-(?:faint|dim|soft)\))$/.test(v) || !/^[\d.]+$/.test(v.split(/[\s,;]/)[0] ?? ''))).toEqual([])
  })

  it('has no hex color outside tokens.css, except the #000 and #fff of masks', () => {
    const found: string[] = []
    for (const { path, source } of SOURCES) {
      if (path.endsWith('icons.ts')) continue
      for (const m of source.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
        if (!/^#(?:000|fff)$/i.test(m[0])) found.push(`${path}: ${m[0]}`)
      }
    }
    expect(found).toEqual([])
  })
})

