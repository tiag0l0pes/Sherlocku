import { readFileSync } from 'node:fs'
import type { Level } from '../src/engine/model'
import { generateLevels } from '../src/generator/generate'
import { validateLevels } from '../src/generator/validate'

const saved = readFileSync(new URL('../src/data/levels.generated.json', import.meta.url), 'utf8')
const levels: Level[] = JSON.parse(saved)
const metrics = validateLevels(levels)
if (!process.argv.includes('--no-regenerate')) {
  const expected = `${JSON.stringify(generateLevels(), null, 2)}\n`
  if (saved !== expected) throw new Error('Dados desatualizados ou não determinísticos. Executa npm run generate.')
}
console.log(`Verificados ${levels.length} casos: ${metrics.clauses} pistas, ${metrics.context} contextuais, ${metrics.globals} gerais.`)
console.log(`Plantas: ${metrics.square} quadradas, ${metrics.rectangular} retangulares, ${metrics.staircase} em escada e ${metrics.mountain} em montanha.`)
console.log(`Janelas interiores: ${metrics.interiorWindows} em ${metrics.levelsWithInterior} casos.`)
console.log(`Pesquisa: ${metrics.nodes} nós ao todo.`)
