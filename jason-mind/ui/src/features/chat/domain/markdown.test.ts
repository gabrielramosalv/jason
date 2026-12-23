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
  it('monta tabelas com alinhamento e escapa o HTML das células', () => {
    const html = renderMarkdown('| Agente | Total |\n|:---|---:|\n| `miner1` | <b>17</b> |\n| miner2 | 11 |\n\nfim')
    expect(html).toContain('<table>')
    expect(html).toContain('<th style="text-align:left">Agente</th>')
    expect(html).toContain('<th style="text-align:right">Total</th>')
    expect(html).toContain('<code>miner1</code>')
    expect(html).toContain('&lt;b&gt;17&lt;/b&gt;')
    expect(html).not.toContain('<b>')
    expect(html.match(/<tr>/g)).toHaveLength(3)
    expect(html).toContain('<p>fim</p>')
  })

  it('liga só as referências mind:// exatas e deixa qualquer outro esquema como texto', () => {
    const ok = renderMarkdown('veja [ciclo 42](mind://client_bob/cycle/42) e [crença](mind://leader/entity/b12)')
    expect(ok).toContain('data-mind="mind://client_bob/cycle/42"')
    expect(ok).toContain('data-ent-id="b12"')
    expect(ok).not.toContain('<em>')
    for (const bad of ['javascript:alert(1)', 'mind://a/cycle/1" onclick="x', 'mind://a/entity/x1', 'mind://a/other/1', 'data:text/html,x']) {
      const html = renderMarkdown(`[x](${bad})`)
      expect(html).not.toContain('<a')
      expect(html).not.toContain('onclick="')
    }
  })

  it('aninha listas pela indentação, mantém a numeração e prende a linha recuada ao item', () => {
    const html = renderMarkdown('1. Ela registra os serviços:\n   - clientKate\n   - clientBob\n\n2. Depois avisa\n   continuação do item\n3. Fim')
    expect(html).toBe('<ol><li>Ela registra os serviços:<ul><li>clientKate</li><li>clientBob</li></ul></li><li>Depois avisa<br>continuação do item</li><li>Fim</li></ol>')
    expect(renderMarkdown('- a\n  - b\n    - c\n- d')).toBe('<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>')
    expect(renderMarkdown('- a\n  1. x\n  2. y')).toBe('<ul><li>a<ol><li>x</li><li>y</li></ol></li></ul>')
    const mixed = renderMarkdown('- veja [ciclo 3](mind://bob/cycle/3)\n\ntexto solto\n\n| a | b |\n|---|---|\n| 1 | 2 |')
    expect(mixed).toContain('data-mind="mind://bob/cycle/3"')
    expect(mixed).toContain('</ul><p>texto solto</p><div class="mi-table-wrap">')
  })

  it('nunca deixa passar HTML, imagem nem link de outro esquema', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)> ![logo](https://x.io/a.png) [a](mind://x/../y) [b](data:text/html,x) <a href="javascript:1">c</a>')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<a href')
    expect(html).not.toContain('data-mind')
    expect(html).toContain('&lt;img')
  })
  it('transforma links mind:// validos em chips da entidade', () => {
    const html = renderMarkdown('[cycle 4](mind://leader/cycle/4) e [belief](mind://leader/entity/b12)')
    expect(html).toContain('mi-cycle-slot')
    expect(html).toContain('data-ent-type="belief"')
  })
  it('destaca AgentSpeak e JSON em blocos de codigo com botao de copiar', () => {
    const asl = renderMarkdown('```asl\n+!go <- .print("x").\n```')
    expect(asl).toContain('mi-code-block')
    expect(asl).toContain('data-copy')
    expect(asl).toContain('style="color:var(--hl-')
    expect(renderMarkdown('```json\n{"a": 1}\n```')).toContain('var(--hl-number)')
    expect(renderMarkdown('```\n<b>\n```')).toContain('&lt;b&gt;')
  })
  it('monta titulos, separador, citacao e aviso', () => {
    expect(renderMarkdown('## Titulo')).toContain('mi-h2')
    expect(renderMarkdown('---')).toBe('<hr>')
    expect(renderMarkdown('> dito')).toBe('<blockquote><p>dito</p></blockquote>')
    const callout = renderMarkdown('> [!WARNING]\n> cuidado')
    expect(callout).toContain('mi-callout-warning')
    expect(callout).toContain('cuidado')
  })
  it('marca gatilhos e acoes do AgentSpeak em codigo em linha', () => {
    expect(renderMarkdown('`+!go`')).toContain('mi-chip-goal')
    expect(renderMarkdown('`.print`')).toContain('mi-chip-action')
    expect(renderMarkdown('`valor`')).toBe('<p><code>valor</code></p>')
  })
  it('renderizar por trechos gera o mesmo HTML de um bloco so', () => {
    const text = '# T\n\npara\n\n- a\n- b\n\n```asl\n+!x.\n\n+!y.\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nfim'
    const whole = renderMarkdown(text)
    const growing = Array.from({ length: text.length }, (_, n) => renderMarkdown(text.slice(0, n + 1))).at(-1)
    expect(growing).toBe(whole)
    expect(whole).toContain('<table>')
    expect(whole.match(/<pre>/g)).toHaveLength(1)
  })
})
