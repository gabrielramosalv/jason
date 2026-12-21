import { describe, expect, it } from 'vitest'
import { renderMarkdown } from './markdown'

describe('renderMarkdown', () => {
  it('aplica negrito, itálico e código em linha', () => {
    expect(renderMarkdown('a **b** *c* `d`')).toBe('<p>a <strong>b</strong> <em>c</em> <code>d</code></p>')
  })
  it('monta listas e blocos de código', () => {
    expect(renderMarkdown('- x\n- y')).toBe('<ul><li>x</li><li>y</li></ul>')
    expect(renderMarkdown('```\n<b>\n```')).toContain('&lt;b&gt;')
  })
  it('escapa HTML e só aceita links http(s)', () => {
    expect(renderMarkdown('<script>x</script>')).not.toContain('<script>')
    expect(renderMarkdown('[a](javascript:alert(1))')).not.toContain('<a')
    expect(renderMarkdown('[a](https://x.io)')).toContain('<a href="https://x.io"')
  })
})
