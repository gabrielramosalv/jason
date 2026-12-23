/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ACTUATOR = /(?:^|[\s,>+~])(?:\.mi-btn|\.mi-field|\.mi-select|\.mi-switch|\.mi-icon|\.mi-zbtn|\.hd-btn|\.mi-tabbtn|\.mi-menuitem-row|\.mi-lineopt|\.mi-seg button|\.mi-setnav button|\.mi-fbscale button)\b/
const FIXED_HEIGHT = /(?:^|;)\s*(?:min-|max-)?height\s*:\s*\d+(?:\.\d+)?px/
const ROOT = 'src'
/** Exceções documentadas: o link de ciclo dentro de uma linha de texto (console, Life cycle) e o botão de iteração dessas linhas seguem a altura da linha, não a do atuador. */
const INLINE_LINKS = /class="[^"]*\b(?:mi-cyclink|mi-iterbtn)\b/

function files(dir: string, ext: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) files(path, ext, out)
    else if (path.endsWith(ext)) out.push(path)
  }
  return out
}

function rules(css: string): Array<{ selector: string; body: string }> {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: (m[1] ?? '').trim(), body: m[2] ?? '' }))
}

describe('actuator heights come from --ctl-h', () => {
  it('has no fixed pixel height on an actuator in any stylesheet', () => {
    const offenders: string[] = []
    for (const file of files(ROOT, '.css')) {
      for (const r of rules(readFileSync(file, 'utf-8'))) {
        if (r.selector.split(',').some((s) => ACTUATOR.test(` ${s.trim()}`)) && FIXED_HEIGHT.test(r.body)) offenders.push(`${file}: ${r.selector}`)
      }
    }
    for (const file of files(ROOT, '.vue')) {
      const source = readFileSync(file, 'utf-8')
      for (const block of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
        for (const r of rules(block[1] ?? '')) {
          if (r.selector.split(',').some((s) => ACTUATOR.test(` ${s.trim()}`)) && FIXED_HEIGHT.test(r.body)) offenders.push(`${file}: ${r.selector}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('has no fixed pixel height in the inline style of an actuator', () => {
    const offenders: string[] = []
    const tag = /<(?:button|Button|IconButton|TextField|TextArea|Select|MenuItem|Switch)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g
    for (const file of files(ROOT, '.vue')) {
      const template = readFileSync(file, 'utf-8').split('<style')[0] ?? ''
      for (const m of template.matchAll(tag)) {
        if (INLINE_LINKS.test(m[1] ?? '')) continue
        if (/(?:^|[\s;{,"'])(?:min-|max-)?height\s*:\s*['"]?\d+(?:\.\d+)?px/.test(m[1] ?? '')) offenders.push(`${file}: ${(m[0] ?? '').slice(0, 80)}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('defines one control height and derives the bar height from it', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    expect(tokens).toMatch(/--ctl-h:\s*28px/)
    expect(tokens).toMatch(/--bar-h:\s*calc\(var\(--ctl-h\) \+ 2 \* var\(--bar-pad\)\)/)
  })

  it('highlights the selected option of every choice group with the on layer', () => {
    const css = readFileSync('src/assets/styles/components.css', 'utf-8')
    const rule = rules(css).find((r) => r.selector.includes('.mi-tabbtn') && r.selector.includes('[aria-pressed="true"]') && !r.selector.includes(':hover') && r.body.includes('var(--fill-on)'))
    expect(rule, 'a rule that paints the selected state').toBeDefined()
    for (const attr of ['aria-pressed', 'aria-checked', 'aria-selected', 'aria-current']) expect(rule?.selector, attr).toContain(attr)
    for (const el of ['.mi-btn', '.mi-tabbtn', '.mi-setnav button', '.mi-zbtn', '.hd-btn']) expect(rule?.selector, el).toContain(el)
    expect(rule?.body).toContain('!important')
  })

  it('has no solid gray token left for the actuators', () => {
    const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')
    expect(tokens).not.toMatch(/--btn-(bg|hover|press|on|primary)/)
    for (const file of files(ROOT, '.vue').concat(files(ROOT, '.css'))) {
      expect(readFileSync(file, 'utf-8'), file).not.toMatch(/--btn-(bg|hover|press|on|primary)/)
    }
  })

  it('paints every filled actuator over --fill-base, so a textured background never shows through', () => {
    const css = readFileSync('src/assets/styles/components.css', 'utf-8')
    for (const r of rules(css)) {
      if (!ACTUATOR.test(` ${r.selector}`) && !r.selector.includes('.mi-btn')) continue
      const bare = /background:\s*var\(--fill(?:-hover|-on)?\)/.test(r.body)
      expect(bare, `${r.selector} paints a bare translucent layer`).toBe(false)
    }
    expect(css).toMatch(/\.mi-mapbg\{--fill-base:var\(--bg-main\)\}/)
  })
})
