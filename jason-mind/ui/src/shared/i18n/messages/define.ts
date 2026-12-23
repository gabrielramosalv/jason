/** Cada área escreve o inglês e o português lado a lado; o português precisa ter exatamente as chaves do inglês. */
export function defineMessages<const E extends Record<string, string>>(en: E, pt: Record<keyof E, string>) {
  return { en, pt }
}
