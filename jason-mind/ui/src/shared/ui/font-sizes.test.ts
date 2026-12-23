/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROLES = ['caption', 'small', 'body', 'lead', 'title', 'display']

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) files(path, out)
    else if (/\.(css|vue|ts)$/.test(path) && !/\.test\.ts$/.test(path) && !path.endsWith('tokens.css')) out.push(path)
  }
  return out
}

describe('font sizes come from the six role tokens', () => {
  const tokens = readFileSync('src/assets/styles/tokens.css', 'utf-8')

  it('defines exactly the six roles, all scaled by --font-scale', () => {
    const defined = [...tokens.matchAll(/--fs-([a-z0-9]+)\s*:\s*calc\((\d+(?:\.\d+)?)px \* var\(--font-scale,1\)\)/g)]
    expect(defined.map((m) => m[1])).toEqual(ROLES)
    expect(defined.map((m) => Number(m[2]))).toEqual([11, 12, 13, 15, 20, 32])
  })

  it('has no font size outside the tokens and uses no unknown token', () => {
    const offenders: string[] = []
    for (const file of files('src')) {
      const source = readFileSync(file, 'utf-8')
      for (const m of source.matchAll(/font-size\s*:\s*([^;}"'\n]+)/g)) {
        const value = (m[1] ?? '').trim()
        if (!/^(inherit|var\(--fs-[a-z]+\)|calc\(.*var\(--fs-[a-z]+\).*\))$/.test(value)) offenders.push(`${file}: font-size ${value}`)
      }
      for (const m of source.matchAll(/fontSize\s*:\s*'([^']*)'/g)) {
        if (!/^var\(--fs-[a-z]+\)$/.test(m[1] ?? '')) offenders.push(`${file}: fontSize ${m[1]}`)
      }
      for (const m of source.matchAll(/font:\s*[^;}"'\n]*\d(?:px|rem|em)/g)) offenders.push(`${file}: ${m[0]}`)
      for (const m of source.matchAll(/var\(--fs-([a-z0-9]+)\)/g)) {
        if (!ROLES.includes(m[1] ?? '')) offenders.push(`${file}: unknown --fs-${m[1]}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
