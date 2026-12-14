import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editCell, blank, status, verificationError } from '../src/game/draft'
import { geometry } from '../src/engine/geometry'
import { cellId, type Cell, type Filter, type Level, type Person, type Test } from '../src/engine/model'
import { solve } from '../src/engine/solver'
import { formatGlobal, formatTest } from '../src/engine/text'

const makePerson = (id: string, gender: Person['gender'], role: Person['role'] = 'suspect'): Person =>
  ({ id, name: id, gender, role, avatar: 0, constraints: [], clueText: '' })
const people = [makePerson('Ana', 'female'), makePerson('Rui', 'male'), makePerson('Eva', 'female', 'victim')]
const fixed = { Ana: '0:0', Rui: '1:1', Eva: '3:3' }
const level: Level = {
  id: 1, title: 'Teste', introduction: '', location: '', scene: '', difficulty: 'easy',
  rows: 4, columns: 4,
  people,
  rooms: [{ id: 'a', name: 'Cozinha', tint: '' }, { id: 'b', name: 'Sala de Jantar', tint: '' }],
  cells: Array.from({ length: 16 }, (_, i): Cell => {
    const row = Math.floor(i / 4)
    const column = i % 4
    const base = { id: cellId(row, column), row, column }
    if (i === 6) return { ...base, active: false }
    const object = i === 0 ? 'rug' : i === 1 ? 'chair' : i === 3 ? 'tv' : i === 5 ? 'bed' : i === 9 ? 'plant' : i === 14 ? 'table' : undefined
    return { ...base, active: true, roomId: column === 0 || column === 2 ? 'a' : 'b', object }
  }),
  windows: [{ cell: '1:1', side: 'west' }, { cell: '3:3', side: 'south' }],
  global: [],
}

test('default uniqueness, exceptions, occupancy and exactly one companion', () => {
  assert.equal(solve(level, { fixed }).solutions[0]?.killer, 'Rui')
  assert.equal(solve(level, { fixed: { ...fixed, Ana: '0:1' } }).solutions.length, 0)
  assert.equal(solve(level, { fixed: { ...fixed, Ana: '1:0' } }).solutions.length, 0)
  assert.equal(solve({ ...level, rules: { uniqueRows: false } }, { fixed: { ...fixed, Ana: '1:0' } }).solutions.length, 1)
  assert.equal(solve(level, { fixed: { ...fixed, Ana: '1:2' } }).solutions.length, 0)
  assert.equal(solve(level, { fixed: { ...fixed, Ana: '2:1' } }).solutions.length, 0)
  const shared = { ...level, people: [...people, makePerson('Ivo', 'male')], rules: { uniqueRows: false, uniqueColumns: false } }
  assert.equal(solve(shared, { fixed: { ...fixed, Ivo: '0:1' } }).solutions.length, 0)
  assert.equal(solve(shared, { fixed: { ...fixed, Ivo: '0:0' } }).solutions.length, 0)
  assert.equal(solve(level, { limit: 2 }).solutions.length, 2)
})

test('partial propagation preserves valid multi-person and spatial clues', () => {
  const ana: Test[] = [
    { kind: 'room', rooms: ['a'] },
    { kind: 'not', test: { kind: 'beside', objects: ['chair'] } },
    { kind: 'beside', objects: ['chair'], acrossRooms: true },
    { kind: 'or', tests: [{ kind: 'on', objects: ['bed'] }, { kind: 'on', objects: ['rug'] }] },
    { kind: 'relative', target: { person: 'Rui' }, row: -1, column: 'less', room: 'different', diagonal: true },
    { kind: 'relative', target: { unique: { on: ['bed'] } }, row: 'less' },
    { kind: 'feature', feature: 'corner' },
    { kind: 'highest', gender: 'female' },
    { kind: 'objectLine', axis: 'row', room: 'different', objects: ['tv'] },
    { kind: 'company', scope: 'room', count: 0 },
  ]
  const rui: Test[] = [
    { kind: 'feature', feature: 'window' },
    { kind: 'company', scope: 'room', count: 1, filter: { role: 'victim', gender: 'female' }, include: ['Eva'] },
    { kind: 'emptyBelow' },
    { kind: 'total', count: 1, filter: { on: ['rug'] } },
  ]
  const eva: Test[] = [
    { kind: 'axis', axis: 'column', indices: [1, 3] },
    { kind: 'roomBottom' },
    { kind: 'feature', feature: 'roomCorner' },
    { kind: 'objectLine', axis: 'column', room: 'same', objects: ['tv'] },
  ]
  const filter: Filter = { gender: 'female', beside: ['table'] }
  const options = { fixed, constraints: { Ana: ana, Rui: rui, Eva: eva }, global: [
    { rule: { kind: 'emptyRooms' as const, count: 0 }, text: '' },
    { rule: { kind: 'count' as const, count: 0, filter }, text: '' },
  ] }
  assert.equal(solve(level, options).solutions.length, 1)
  assert.equal(solve(level, { ...options, global: [{ rule: { kind: 'count', count: 1, filter }, text: '' }] }).solutions.length, 0)
  assert.equal(solve(level, { ...options, excluded: { Eva: ['3:3'] } }).solutions.length, 0)
  assert.equal(solve(level, { ...options, maxNodes: 1 }).exhausted, false)
  for (const [id, rules] of Object.entries(options.constraints)) {
    for (const rule of rules) {
      assert.equal(solve(level, { fixed, constraints: { [id]: [{ kind: 'not', test: rule }] } }).solutions.length, 0)
    }
  }
  assert.equal(formatGlobal(level, { kind: 'count', count: 0, filter }), 'Não havia nenhuma mulher ao lado de uma mesa.')
  assert.match(formatTest(level, ana[4], people[0]), /1 linha a norte, a oeste e na mesma diagonal, numa divisão diferente/)
})

test('geometry handles both sides of windows, holes and tied room centers', () => {
  const map = geometry(level)
  assert.deepEqual([...map.windowCells], ['1:1', '1:0', '3:3', '4:3'])
  assert.equal(map.byId.has('1:2'), false)
  assert.equal(map.corner(map.byId.get('0:3')!, false), true)
  assert.equal(map.centers.has('1:1'), true)
})

test('bounded counts and a victim in the only remaining square', () => {
  const four = { ...level, people: [...people, makePerson('João', 'male')] }
  const result = solve(four, {
    fixed: { Ana: '0:0', Rui: '1:1', 'João': '2:2' },
    constraints: { Eva: [{ kind: 'remainingCell' }] },
    global: [{ rule: { kind: 'count', count: 2, comparison: 'atLeast', filter: { gender: 'female' } }, text: '' }],
  })
  assert.equal(result.solutions[0]?.positions.Eva, '3:3')
  assert.equal(solve(four, {
    fixed: { Ana: '0:0', Rui: '1:1', 'João': '2:2' },
    constraints: { Eva: [{ kind: 'company', scope: 'room', count: 0, comparison: 'atMost', filter: { gender: 'male' } }] },
  }).solutions.length, 0)
})

test('marks are independent, moves preserve occupancy, and auto-block is optional', () => {
  const initial = blank()
  const marked = editCell(level, initial, '0:0', 'cross', null, true)
  assert.notEqual(typeof marked, 'string')
  if (typeof marked === 'string') return
  assert.deepEqual(marked.crossed, ['0:0'])
  assert.equal(status(marked), 'open')
  assert.match(String(editCell(level, marked, '0:0', 'note', 'Ana', true)), /Apaga/)
  const placed = editCell(level, marked, '0:0', 'place', 'Ana', true)
  if (typeof placed === 'string') assert.fail(placed)
  assert.deepEqual(placed.crossed, [])
  assert.match(String(editCell(level, placed, '0:1', 'place', 'Rui', true)), /ocupada/)
  const moved = editCell(level, placed, '0:1', 'place', 'Ana', true)
  if (typeof moved === 'string') assert.fail(moved)
  assert.deepEqual(moved.positions, { Ana: '0:1' })
  const conflicting = editCell(level, placed, '0:1', 'place', 'Rui', false)
  if (typeof conflicting === 'string') assert.fail(conflicting)
  assert.match(verificationError(level, { ...conflicting, positions: { ...conflicting.positions, Eva: '3:3' } })!, /linha e a coluna/)
  const erased = editCell(level, placed, '0:0', 'erase', null, true)
  if (typeof erased === 'string') assert.fail(erased)
  assert.deepEqual(erased, blank())
})
