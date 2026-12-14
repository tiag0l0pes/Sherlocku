import { mkdirSync, writeFileSync } from 'node:fs'
import { generateLevels } from '../src/generator/generate'
import { validateLevels } from '../src/generator/validate'

const levels = generateLevels()
validateLevels(levels)
mkdirSync(new URL('../src/data/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/data/levels.generated.json', import.meta.url), `${JSON.stringify(levels, null, 2)}\n`)
console.log(`Gerados ${levels.length} casos com uma solução única.`)
