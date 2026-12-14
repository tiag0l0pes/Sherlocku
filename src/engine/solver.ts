import { geometry } from './geometry'
import { occupiable, type ActiveCell, type Assignment, type Comparison, type Delta, type Filter, type GlobalClue, type Level, type ObjectKind, type Person, type Test } from './model'

type Truth = boolean | undefined
type Placed = Map<string, ActiveCell>
type Geometry = ReturnType<typeof geometry>
type Solution = { positions: Assignment; killer: string }
type Options = {
  limit?: number
  fixed?: Assignment
  excluded?: Record<string, string[]>
  ignoreClues?: boolean
  constraints?: Record<string, Test[]>
  global?: GlobalClue[]
  maxNodes?: number
}

const deltaMatches = (difference: number, expected?: Delta) =>
  expected === undefined || (expected === 'less' ? difference < 0 : expected === 'more' ? difference > 0 : difference === expected)
const hasObject = (cell: ActiveCell, objects: ObjectKind[]) => !!cell.object && objects.includes(cell.object)
function compareCount(n: number, remaining: number, expected: number, comparison: Comparison = 'exactly'): Truth {
  if (comparison === 'atLeast') return n >= expected ? true : n + remaining < expected ? false : undefined
  if (comparison === 'atMost') return n + remaining <= expected ? true : n > expected ? false : undefined
  return n > expected || n + remaining < expected ? false : remaining === 0 ? true : undefined
}
const clashes = (a: ActiveCell, b: ActiveCell, level: Level) =>
  a.id === b.id || (level.rules?.uniqueRows !== false && a.row === b.row)
  || (level.rules?.uniqueColumns !== false && a.column === b.column)

function evaluator(level: Level, map: Geometry, placed: Placed) {
  const beside = (cell: ActiveCell, objects: ObjectKind[], acrossRooms = false) => map.neighbours.get(cell.id)!.some(
    (other) => (acrossRooms || other.roomId === cell.roomId) && hasObject(other, objects),
  )
  const identity = (person: Person, filter: Filter) =>
    (!filter.gender || filter.gender === person.gender) && (!filter.role || filter.role === person.role)
  const matches = (cell: ActiveCell, filter: Filter) =>
    (!filter.room || filter.room === cell.roomId) && (!filter.on || hasObject(cell, filter.on))
    && (!filter.beside || beside(cell, filter.beside)) && (!filter.notBeside || !beside(cell, filter.notBeside))
    && (!filter.window || map.windowCells.has(cell.id))

  function count(filter: Filter, predicate: (cell: ActiveCell) => boolean, except?: string) {
    const found: ActiveCell[] = []
    let remaining = 0
    for (const candidate of level.people) {
      if (candidate.id === except || !identity(candidate, filter)) continue
      const cell = placed.get(candidate.id)
      if (!cell) remaining++
      else if (predicate(cell) && matches(cell, filter)) found.push(cell)
    }
    return { found, remaining }
  }

  function test(person: Person, cell: ActiveCell, rule: Test): Truth {
    switch (rule.kind) {
      case 'room': return rule.rooms.includes(cell.roomId)
      case 'on': return hasObject(cell, rule.objects)
      case 'beside': return beside(cell, rule.objects, rule.acrossRooms)
      case 'axis': return rule.indices.includes(cell[rule.axis])
      case 'roomBottom': return map.bottoms.get(cell.roomId) === cell.row
      case 'feature':
        switch (rule.feature) {
          case 'wall': return map.walls(cell, true).some(Boolean)
          case 'corner': return map.corner(cell, false)
          case 'roomCorner': return map.corner(cell, true)
          case 'center': return map.centers.has(cell.id)
          case 'window': return map.windowCells.has(cell.id)
        }
        break
      case 'not': {
        const answer = test(person, cell, rule.test)
        return answer === undefined ? undefined : !answer
      }
      case 'or': {
        const answers = rule.tests.map((branch) => test(person, cell, branch))
        return answers.includes(true) ? true : answers.includes(undefined) ? undefined : false
      }
      case 'relative': {
        let target: ActiveCell | undefined
        if ('person' in rule.target) {
          target = placed.get(rule.target.person)
        } else {
          const { found, remaining } = count(rule.target.unique, () => true)
          if (found.length > 1 || (!found.length && !remaining)) return false
          if (remaining) return undefined
          target = found[0]
        }
        if (!target) return undefined
        if (target.id === cell.id) return false
        return deltaMatches(cell.row - target.row, rule.row)
          && deltaMatches(cell.column - target.column, rule.column)
          && (!rule.diagonal || Math.abs(cell.row - target.row) === Math.abs(cell.column - target.column))
          && (!rule.room || (cell.roomId === target.roomId) === (rule.room === 'same'))
      }
      case 'highest': {
        const { found, remaining } = count({ gender: rule.gender }, (other) => other.row <= cell.row, person.id)
        return compareCount(found.length, remaining, 0)
      }
      case 'emptyBelow': {
        if (cell.row + 1 >= level.rows) return false
        const { found, remaining } = count({}, (other) => other.row === cell.row + 1, person.id)
        return compareCount(found.length, remaining, 0)
      }
      case 'remainingCell': {
        if (placed.size !== level.people.length) return undefined
        const others = [...placed].filter(([id]) => id !== person.id).map(([, other]) => other)
        const available = map.cells.filter((candidate) => occupiable(candidate) && !others.some((other) => clashes(candidate, other, level)))
        return available.length === 1 && available[0].id === cell.id
      }
      case 'company': {
        const together = (other: ActiveCell) => rule.scope === 'room' ? cell.roomId === other.roomId : cell[rule.scope] === other[rule.scope]
        for (const id of rule.include ?? []) {
          const candidate = level.people.find((other) => other.id === id)
          const other = placed.get(id)
          if (id === person.id || !candidate || !identity(candidate, rule.filter ?? {})
            || (other && (!together(other) || !matches(other, rule.filter ?? {})))) return false
        }
        const { found, remaining } = count(rule.filter ?? {}, together, person.id)
        return compareCount(found.length, remaining, rule.count, rule.comparison)
      }
      case 'objectLine': return map.cells.some((other) => other[rule.axis] === cell[rule.axis]
        && (!rule.room || (other.roomId === cell.roomId) === (rule.room === 'same')) && hasObject(other, rule.objects))
      case 'total': {
        const { found, remaining } = count(rule.filter, () => true)
        return compareCount(found.length, remaining, rule.count, rule.comparison)
      }
    }
  }

  function global({ rule }: GlobalClue): Truth {
    if (rule.kind === 'emptyRooms') {
      const used = new Set([...placed.values()].map((cell) => cell.roomId))
      const empty = level.rooms.length - used.size
      return empty < rule.count || empty - (level.people.length - placed.size) > rule.count
        ? false : placed.size === level.people.length ? true : undefined
    }
    const { found, remaining } = count(rule.filter, () => true)
    return compareCount(found.length, remaining, rule.count, rule.comparison)
  }
  return { test, global }
}

// A necessary-condition filter for hints: only this person's clues and current
// placements are used. A surviving cell is not necessarily a full solution.
export function clueCandidates(level: Level, person: Person, fixed: Assignment, excluded: string[]) {
  const map = geometry(level)
  const placed: Placed = new Map()
  for (const [id, position] of Object.entries(fixed)) {
    const cell = map.byId.get(position)
    if (id !== person.id && cell) placed.set(id, cell)
  }
  const evaluation = evaluator(level, map, placed)
  const candidates = map.cells.filter((cell) => {
    if (!occupiable(cell) || excluded.includes(cell.id) || [...placed.values()].some((other) => clashes(cell, other, level))) return false
    placed.set(person.id, cell)
    const possible = person.constraints.every((rule) => evaluation.test(person, cell, rule) !== false)
    placed.delete(person.id)
    return possible
  })
  return candidates
}

export function solve(level: Level, options: Options = {}) {
  const {
    limit = Infinity, fixed = {}, excluded = {}, ignoreClues = false,
    constraints = {}, global = ignoreClues ? [] : level.global, maxNodes = Infinity,
  } = options
  const map = geometry(level)
  const placed: Placed = new Map()
  const solutions: Solution[] = []
  let nodes = 0
  let exhausted = true
  const evaluation = evaluator(level, map, placed)
  const victim = level.people.find((person) => person.role === 'victim')
  const clues = (person: Person) => constraints[person.id] ?? (ignoreClues ? [] : person.constraints)
  const valid = () => {
    if (global.some((clue) => evaluation.global(clue) === false)) return false
    const victimCell = victim && placed.get(victim.id)
    if (victimCell && [...placed.values()].filter((cell) => cell.roomId === victimCell.roomId).length > 2) return false
    return level.people.every((person) => {
      const cell = placed.get(person.id)
      return !cell || clues(person).every((rule) => evaluation.test(person, cell, rule) !== false)
    })
  }
  function fits(cell: ActiveCell) {
    for (const other of placed.values()) if (clashes(cell, other, level)) return false
    return true
  }
  const domains = new Map(level.people.map((person) => [person.id, map.cells.filter((cell) => {
    if (!occupiable(cell) || (fixed[person.id] && fixed[person.id] !== cell.id) || excluded[person.id]?.includes(cell.id)) return false
    placed.set(person.id, cell)
    const possible = valid()
    placed.delete(person.id)
    return possible
  })]))

  function search(remaining: Person[]) {
    if (nodes >= maxNodes) { exhausted = false; return }
    nodes++
    if (!remaining.length) {
      const cell = victim && placed.get(victim.id)
      const companions = level.people.filter((person) => person.role === 'suspect' && placed.get(person.id)?.roomId === cell?.roomId)
      if (companions.length === 1 && level.people.every((person) =>
        clues(person).every((rule) => evaluation.test(person, placed.get(person.id)!, rule) === true))) {
        solutions.push({ positions: Object.fromEntries([...placed].map(([id, cell]) => [id, cell.id])), killer: companions[0].id })
      }
      return
    }
    // Forward-check every remaining person, then branch on the smallest domain.
    let next = remaining[0]
    let choices: ActiveCell[] | undefined
    for (const person of remaining) {
      const options = domains.get(person.id)!.filter((cell) => {
        if (!fits(cell)) return false
        placed.set(person.id, cell)
        const possible = valid()
        placed.delete(person.id)
        return possible
      })
      if (!options.length) return
      if (!choices || options.length < choices.length) {
        next = person
        choices = options
      }
    }
    for (const cell of choices ?? []) {
      placed.set(next.id, cell)
      search(remaining.filter((person) => person !== next))
      placed.delete(next.id)
      if (solutions.length >= limit || !exhausted) return
    }
  }

  if (limit > 0 && victim && Object.keys(fixed).every((id) => domains.has(id))) search(level.people)
  // `exhausted` is false only when the node budget interrupted the search.
  // With a limit of 2, one result plus `exhausted` certifies uniqueness.
  return { solutions, nodes, exhausted }
}
