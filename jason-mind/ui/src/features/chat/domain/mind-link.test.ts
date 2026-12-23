import { describe, expect, it } from 'vitest'
import { parseMindLink } from './mind-link'
import { renderMarkdown } from './markdown'

describe('parseMindLink de funcionalidades', () => {
  it('aceita um id da lista com agente e ciclo opcionais', () => {
    expect(parseMindLink('mind://view/reasoning')).toEqual({ kind: 'view', view: 'reasoning', agent: null, cycle: null })
    expect(parseMindLink('mind://view/reasoning?agent=leader')).toEqual({ kind: 'view', view: 'reasoning', agent: 'leader', cycle: null })
    expect(parseMindLink('mind://view/source?agent=leader&cycle=42')).toEqual({ kind: 'view', view: 'source', agent: 'leader', cycle: 42 })
  })

  it('recusa id fora da lista, ciclo sem agente e qualquer formato diferente', () => {
    for (const bad of ['mind://view/delete-history', 'mind://view/', 'mind://view/reasoning?cycle=4', 'mind://view/reasoning?agent=a&cycle=x', 'mind://view/reasoning?agent=a b', 'mind://view/Reasoning', 'mind://view/reasoning/extra', 'mind://view/reasoning?agent=a&cycle=1&x=1']) {
      expect(parseMindLink(bad)).toBeNull()
    }
  })

  it('desenha o cartão com o texto do catálogo e ignora o texto do modelo', () => {
    const html = renderMarkdown('[<b>abra isto</b>](mind://view/timeline)')
    expect(html).toContain('class="mi-view-card"')
    expect(html).toContain('Timeline view')
    expect(html).not.toContain('abra isto')
    expect(renderMarkdown('[x](mind://view/nope)')).not.toContain('mi-view-card')
  })

  it('tira o id cru e a palavra de tipo escritos ao lado do chip da entidade', () => {
    const plain = (html: string) => html.replace(/<[^>]+>/g, '')
    expect(plain(renderMarkdown('a message m233 [m](mind://leader/entity/m233) chegou'))).toBe('a m chegou')
    const paren = renderMarkdown('a resposta (m290 [m](mind://leader/entity/m290)) chegou')
    expect(plain(paren)).toBe('a resposta m chegou')
    const poss = renderMarkdown("o pedido do Bob m379 [m](mind://leader/entity/m379) veio")
    expect(plain(poss)).toBe('o pedido do Bob m veio')
    expect(poss).toContain('data-ent-id="m379"')
    expect(plain(renderMarkdown('chegou [m](mind://leader/entity/m233) (m233)'))).toBe('chegou m')
  })

  it('não repete o nome da entidade antes do link com o mesmo nome', () => {
    const plain = (html: string) => html.replace(/<[^>]+>/g, '')
    expect(plain(renderMarkdown('the time(2000) belief [time(2000)](mind://bob/entity/b4) holds'))).toBe('time(2000) holds')
  })

  it('só um agente que existe vira chip de agente, e o ciclo vira um ponto para o chip de ciclo', () => {
    const html = renderMarkdown('`bob` falou com alice e com carol; [ciclo 3](mind://bob/cycle/3) e <b>bobby</b>', ['bob', 'alice'])
    expect(html.match(/mi-agent-slot/g)).toHaveLength(2)
    expect(html).toContain('data-agent-name="bob"')
    expect(html).toContain('data-agent-name="alice"')
    expect(html).not.toContain('data-agent-name="carol"')
    expect(html).not.toContain('data-agent-name="bobby"')
    expect(html).toContain('class="mi-cycle-slot" data-mind="mind://bob/cycle/3"')
    expect(renderMarkdown('bob', [])).not.toContain('mi-agent-slot')
    expect(renderMarkdown('[bob](https://bob.example/bob)', ['bob'])).toContain('href="https://bob.example/bob"')
  })

  it('deixa um ponto para o chip da entidade, sem o id cru escrito pelo modelo', () => {
    const html = renderMarkdown('[message m243](mind://leader/entity/m243)')
    expect(html).toContain('data-ent-id="m243"')
    expect(html).toContain('data-ent-type="message"')
  })

  it('lê as referências ao código-fonte com uma linha ou um intervalo', () => {
    expect(parseMindLink('mind://leader/source/leader.asl:55-58')).toEqual({ kind: 'source', agent: 'leader', file: 'leader.asl', from: 55, to: 58 })
    expect(parseMindLink('mind://leader/source/leader.asl:55')).toEqual({ kind: 'source', agent: 'leader', file: 'leader.asl', from: 55, to: 55 })
    for (const bad of ['mind://leader/source/leader.asl:0', 'mind://leader/source/leader.asl:9-3', 'mind://leader/source/leader.txt:3', 'mind://leader/source/a/b.asl:3', 'mind://leader/source/leader.asl'])
      expect(parseMindLink(bad), bad).toBeNull()
  })
})
