const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Cor do agente tirada do nome: o ângulo áureo afasta os matizes de nomes parecidos. */
const agentHue = (name: string) => Math.round((hash(name) * 137.508) % 360)

export const agentColor = (name: string) => `hsl(${agentHue(name)} 68% 48%)`
export const eyeColor = (name: string) => `hsl(${agentHue(name)} 100% 98%)`
export { hash }
