import { objectLabels, type Comparison, type Delta, type Filter, type GlobalRule, type Level, type ObjectKind, type Person, type Test } from './model'

const list = (items: string[], conjunction = 'ou') => items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${conjunction} ${items.at(-1)}`
const feminineObjects = new Set<ObjectKind>(['chair', 'bed', 'table', 'tv', 'plant', 'shelf', 'box', 'rock'])
const objects = (kinds: ObjectKind[], prefix = '') => list(kinds.map((kind) =>
  `${prefix}${feminineObjects.has(kind) ? 'uma' : 'um'} ${objectLabels[kind]}`))
const room = (level: Level, id: string) => `«${level.rooms.find((entry) => entry.id === id)?.name ?? id}»`
const name = (level: Level, id: string) => level.people.find((person) => person.id === id)?.name ?? id
const plural = (count: number, singular: string, multiple = `${singular}s`) => count === 1 ? singular : multiple
const alone = (person: Person) => person.gender === 'female' ? 'sozinha' : 'sozinho'
const subject = (filter: Filter, count: number) => filter.gender === 'female' ? plural(count, 'mulher', 'mulheres')
  : filter.gender === 'male' ? plural(count, 'homem', 'homens') : plural(count, 'pessoa')
const qualifiers = (level: Level, filter: Filter) => [
  filter.role === 'victim' ? 'com o papel de vítima' : filter.role === 'suspect' ? 'com o papel de suspeito' : '',
  filter.room ? `na divisão ${room(level, filter.room)}` : '',
  filter.on ? objects(filter.on, 'n') : '',
  filter.beside ? `ao lado ${objects(filter.beside, 'de ')}` : '',
  filter.notBeside ? `sem estar ao lado ${objects(filter.notBeside, 'de ')}` : '',
  filter.window ? 'em frente a uma janela' : '',
].filter(Boolean).join(' ')
const people = (level: Level, filter: Filter, count: number) => [subject(filter, count), qualifiers(level, filter)].filter(Boolean).join(' ')
const amountLabel = (comparison: Comparison = 'exactly') => ({ exactly: 'exatamente', atLeast: 'pelo menos', atMost: 'no máximo' })[comparison]

function direction(value: Delta | undefined, axis: 'row' | 'column') {
  if (value === undefined) return ''
  if (value === 0) return axis === 'row' ? 'na mesma linha' : 'na mesma coluna'
  const negative = value === 'less' || (typeof value === 'number' && value < 0)
  const compass = axis === 'row' ? (negative ? 'norte' : 'sul') : (negative ? 'oeste' : 'leste')
  if (typeof value !== 'number') return `a ${compass}`
  const amount = Math.abs(value)
  const unit = axis === 'row' ? 'linha' : 'coluna'
  return `${amount} ${plural(amount, unit)} a ${compass}`
}

function sentence(level: Level, rule: Test, person: Person): string {
  switch (rule.kind) {
    case 'room': return `Estava ${list(rule.rooms.map((id) => `na divisão ${room(level, id)}`))}`
    case 'on': return `Estava ${objects(rule.objects, 'n')}`
    case 'beside': return `Estava ao lado ${objects(rule.objects, 'de ')}${rule.acrossRooms ? ' (podia haver uma parede entre os dois)' : ''}`
    case 'feature': return {
      wall: 'Estava ao lado de uma parede', corner: 'Estava num canto da planta',
      roomCorner: 'Estava num canto da divisão', center: 'Estava numa das células mais centrais da divisão',
      window: 'Estava em frente a uma janela',
    }[rule.feature]
    case 'axis': return `Estava ${rule.axis === 'row' ? 'na linha' : 'na coluna'} ${list(rule.indices.map((index) => rule.axis === 'row' ? String(index + 1) : String.fromCharCode(65 + index)))}`
    case 'roomBottom': return 'Estava na linha inferior da sua divisão'
    case 'not': {
      const text = sentence(level, rule.test, person)
      return text.startsWith('Estava ') ? `Não ${text[0].toLowerCase()}${text.slice(1)}` : `Não era verdade que: «${text}»`
    }
    case 'or': return list(rule.tests.map((branch) => `“${sentence(level, branch, person)}”`))
    case 'relative': {
      const target = 'person' in rule.target ? name(level, rule.target.person) : `a única ${people(level, rule.target.unique, 1)}`
      const relation = list([direction(rule.row, 'row'), direction(rule.column, 'column'), rule.diagonal ? 'na mesma diagonal' : ''].filter(Boolean), 'e')
      const division = rule.room === 'same' ? ' na mesma divisão' : rule.room === 'different' ? ' numa divisão diferente' : ''
      return relation ? `Em relação a ${target}: estava ${relation}${division ? `,${division}` : ''}` : `Em relação a ${target}: estava${division || ' noutra célula'}`
    }
    case 'highest': return `Estava mais acima do que ${rule.gender === 'male'
      ? `qualquer ${person.gender === 'male' ? 'outro ' : ''}homem`
      : `qualquer ${person.gender === 'female' ? 'outra ' : ''}mulher`}`
    case 'emptyBelow': return 'A linha imediatamente abaixo da sua estava vazia'
    case 'remainingCell': return 'Ocupava a única célula livre que sobrava depois de colocar as restantes pessoas'
    case 'company': {
      if (rule.count === 0 && rule.comparison !== 'atLeast' && !rule.filter && !rule.include?.length && rule.scope === 'room') return `Estava ${alone(person)} na sua divisão`
      const where = { room: 'na sua divisão', row: 'na sua linha', column: 'na sua coluna' }[rule.scope]
      const who = people(level, rule.filter ?? {}, rule.count)
      const other = rule.filter?.gender === 'male' ? plural(rule.count, 'outro') : plural(rule.count, 'outra')
      return `Havia ${amountLabel(rule.comparison)} ${rule.count} ${other} ${who} ${where}${rule.include?.length ? `, incluindo ${list(rule.include.map((id) => name(level, id)), 'e')}` : ''}`
    }
    case 'objectLine': return `Havia ${objects(rule.objects)} na sua ${rule.axis === 'row' ? 'linha' : 'coluna'}${rule.room === 'same' ? ', na mesma divisão' : rule.room === 'different' ? ', noutra divisão' : ''}`
    case 'total': return `No total, havia ${amountLabel(rule.comparison)} ${rule.count} ${people(level, rule.filter, rule.count)}`
  }
}

export const formatTest = (level: Level, rule: Test, person: Person) => `${sentence(level, rule, person)}.`

export function formatGlobal(level: Level, rule: GlobalRule) {
  if (rule.kind === 'emptyRooms') return rule.count === 0 ? 'Não havia nenhuma divisão vazia.'
    : `Havia exatamente ${rule.count === 1 ? 'uma' : rule.count} ${plural(rule.count, 'divisão vazia', 'divisões vazias')}.`
  if (rule.count === 0 && rule.comparison !== 'atLeast') {
    return `Não havia ${rule.filter.gender === 'male' ? 'nenhum' : 'nenhuma'} ${people(level, rule.filter, 1)}.`
  }
  const amount = rule.count === 1 ? (rule.filter.gender === 'male' ? 'um' : 'uma') : rule.count
  return `Havia ${amountLabel(rule.comparison)} ${amount} ${people(level, rule.filter, rule.count)}.`
}
