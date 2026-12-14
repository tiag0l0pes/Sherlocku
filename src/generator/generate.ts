import { cellId, type ActiveCell, type Assignment, type Level, type Person } from '../engine/model'
import { solve } from '../engine/solver'
import { formatGlobal, formatTest } from '../engine/text'
import { cluePool, type Evidence } from './clues'
import { bandFor, caseCount, makeLayout, random, type Random } from './layout'
import { templates } from './templates'

const seriesSeed = 0x53484c4b
const budget = 18_000
const candidateSample = 10
export const minimumContext = [1, 1, 1, 2, 2] as const

function render(level: Level, evidence: Evidence[], text: boolean): Level {
  const withEvidence: Level = {
    ...level,
    people: level.people.map((person, index) => {
      const constraints = evidence.flatMap((clue) => clue.person === index ? [clue.test] : [])
      return { ...person, constraints, clueText: text ? constraints.map((test) => formatTest(level, test, person)).join(' ') : '' }
    }),
    global: evidence.flatMap((clue) => clue.person === undefined
      ? [{ rule: clue.global, text: text ? formatGlobal(level, clue.global) : '' }]
      : []),
  }
  return withEvidence
}

export function tutorial(): Level {
  const [title, location, introduction] = templates[0].cases[0]
  const roomGrid = [
    [1, 1, 2, 2],
    [1, 3, 2, 2],
    [3, 3, 4, 4],
    [3, 3, 4, 4],
  ]
  const objects: Record<string, ActiveCell['object']> = {
    '0:0': 'rug', '0:2': 'table', '1:0': 'plant', '1:3': 'chair',
    '2:3': 'rug', '3:0': 'bed', '3:2': 'bed',
  }
  const rooms = [
    { id: 'r1', name: 'Sala de Estar', tint: '#e8c89a' },
    { id: 'r2', name: 'Cozinha', tint: '#8dc5b2' },
    { id: 'r3', name: 'Escritório', tint: '#b0bcdc' },
    { id: 'r4', name: 'Quarto', tint: '#dfaaa7' },
  ]
  const people: Person[] = [
    { id: 'p1', name: 'Marta', gender: 'female', role: 'suspect', avatar: 0, constraints: [{ kind: 'on', objects: ['rug'] }], clueText: '' },
    { id: 'p2', name: 'Rui', gender: 'male', role: 'suspect', avatar: 1, constraints: [{ kind: 'beside', objects: ['plant'], acrossRooms: true }], clueText: '' },
    { id: 'p3', name: 'Tomás', gender: 'male', role: 'suspect', avatar: 2, constraints: [{ kind: 'on', objects: ['bed'] }], clueText: '' },
    { id: 'p4', name: 'Inês', gender: 'female', role: 'victim', avatar: 3, constraints: [{ kind: 'feature', feature: 'window' }], clueText: '' },
  ]
  const level: Level = {
    id: 1, title, location, scene: templates[0].scene, introduction,
    difficulty: 'easy', rows: 4, columns: 4,
    cells: roomGrid.flatMap((line, row) => line.map((room, column): ActiveCell => {
      const id = cellId(row, column)
      const object = objects[id]
      return { id, row, column, active: true, roomId: `r${room}`, ...(object ? { object } : {}) }
    })),
    rooms,
    windows: [
      { cell: '0:1', side: 'north' }, { cell: '0:3', side: 'north' },
      { cell: '2:0', side: 'west' }, { cell: '2:3', side: 'east' }, { cell: '3:0', side: 'south' },
    ],
    people, global: [], rules: { uniqueRows: true, uniqueColumns: true },
  }
  const rule = { kind: 'emptyRooms', count: 1 } as const
  level.global.push({ rule, text: formatGlobal(level, rule) })
  for (const person of people) person.clueText = person.constraints.map((test) => formatTest(level, test, person)).join(' ')
  return level
}

function sameAssignment(a: Assignment, b: Assignment) {
  return Object.keys(a).every((person) => a[person] === b[person])
}

function certify(level: Level, maxNodes = budget) {
  return solve(level, { limit: 2, maxNodes })
}

const isContext = (clue: Evidence) => !clue.domain
const style = (clue: Evidence) => clue.person === undefined ? clue.global.kind : clue.test.kind

function compose(level: Level, positions: ActiveCell[], band: number, rng: Random): Level | undefined {
  const { local, context, map } = cluePool(level, positions, band, rng)
  if (local.some((pool) => !pool.length)) return undefined
  const expected = Object.fromEntries(level.people.map((person, index) => [person.id, positions[index].id]))
  const chosen: Evidence[] = []
  for (const pool of local) {
    const target = Math.min(12, Math.ceil(map.cells.length * (band < 2 ? 0.30 : 0.20)))
    const scored = pool.map((clue) => ({
      clue,
      score: Math.abs(clue.domain.length - target) * 0.8
        + chosen.filter((other) => style(other) === style(clue)).length * 1.65
        + (['room', 'axis'].includes(style(clue)) ? 0.65 : 0)
        + clue.tie * 2.8,
    }))
    chosen.push(scored.reduce((best, item) => item.score < best.score ? item : best).clue)
  }
  const candidates = [...context, ...local.flat()]
  for (let iteration = 0; iteration < 15; iteration++) {
    const draft = render(level, chosen, false)
    const probe = solve(draft, { limit: candidateSample, maxNodes: budget })
    if (!probe.exhausted || !probe.solutions.length) return undefined
    if (probe.solutions.length === 1) {
      if (!sameAssignment(expected, probe.solutions[0].positions)) return undefined

      // Remove redundant additions, while retaining a readable clue on each character card.
      for (const clue of rng.shuffle(chosen)) {
        if (clue.person !== undefined && chosen.filter((entry) => entry.person === clue.person).length < 2) continue
        const remaining = chosen.filter((entry) => entry !== clue)
        const check = certify(render(level, remaining, false))
        if (check.exhausted && check.solutions.length === 1) chosen.splice(chosen.indexOf(clue), 1)
      }

      const contextual = chosen.filter(isContext)
      if (contextual.length < minimumContext[band]) return undefined
      const localOnly = render(level, chosen.filter((clue) => !isContext(clue)), false)
      const culprit = localOnly.people.find(({ id }) => id === probe.solutions[0].killer)!
      const otherKiller = solve(localOnly, {
        limit: 1, maxNodes: budget, constraints: {
          [culprit.id]: [...culprit.constraints, {
            kind: 'relative', target: { person: localOnly.people.at(-1)!.id }, room: 'different',
          }],
        },
      })
      if (!otherKiller.solutions.length) return undefined
      // A context clue must eliminate a real alternative, not merely decorate a unique grid.
      let meaningful = 0
      for (const clue of contextual) {
        const check = certify(render(level, chosen.filter((other) => other !== clue), false))
        if (check.solutions.length > 1) meaningful++
      }
      if (meaningful < minimumContext[band]) return undefined
      return render(level, chosen, true)
    }

    const witnesses = probe.solutions.filter(({ positions }) => !sameAssignment(expected, positions)).map(
      ({ positions }) => level.people.map(({ id }) => map.byId.get(positions[id])!),
    )
    const contextual = chosen.filter(isContext).length
    let best: { clue: Evidence; score: number } | undefined
    for (const clue of candidates) {
      if (chosen.includes(clue)) continue
      if (clue.person === undefined) {
        if (chosen.some((other) => other.person === undefined)) continue
      } else {
        const personal = chosen.filter((other) => other.person === clue.person)
        if (personal.length >= 2) continue
        const domain = clue.domain
        if (domain && personal.some((other) =>
          other.domain && other.domain.filter((cell) => domain.includes(cell)).length < 2,
        )) continue
      }
      const excluded = witnesses.filter((positions) => !clue.matches(positions)).length
      if (!excluded) continue
      const dynamic = isContext(clue)
      const variety = chosen.some((other) => style(other) === style(clue)) ? 0 : 0.7
      const contextWeight = dynamic && contextual < minimumContext[band] ? 2.7 : dynamic ? 0.4 : 0
      const globalWeight = clue.person === undefined && band >= 1 && (level.id % 3 === 0 || band >= 3) ? 1.25 : 0
      const complexity = clue.person !== undefined && clue.test.kind === 'relative' && 'unique' in clue.test.target
        ? (band >= 3 ? 0.55 : -0.5) : 0
      // When we still need contextual steps, prefer a split that leaves work for the next deduction.
      const finishPenalty = contextual + Number(dynamic) < minimumContext[band] && excluded === witnesses.length ? 1.8 : 0
      const score = excluded * 1.3 + contextWeight + variety + globalWeight + complexity + clue.tie * 0.65 - finishPenalty
      if (!best || score > best.score) best = { clue, score }
    }
    if (!best) return undefined
    chosen.push(best.clue)
  }
}

export function generateLevel(id: number): Level {
  if (!Number.isInteger(id) || id < 1 || id > caseCount) throw new RangeError(`Caso inválido: ${id}`)
  if (id === 1) return tutorial()
  const band = bandFor(id)
  for (let attempt = 0; attempt < 160; attempt++) {
    const rng = random(seriesSeed ^ Math.imul(id, 0x9e3779b1) ^ Math.imul(attempt + 1, 0x85ebca77))
    const plan = makeLayout(id, rng)
    if (!plan) continue
    const level = compose(plan.level, plan.positions, band, rng)
    if (level) return level
  }
  throw new Error(`Não foi possível compor o caso ${id} com os critérios de dificuldade e unicidade.`)
}

export const generateLevels = () => Array.from({ length: caseCount }, (_, index) => generateLevel(index + 1))
