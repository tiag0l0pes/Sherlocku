import { geometry } from '../engine/geometry'
import { occupiable, type ActiveCell, type Axis, type Delta, type Filter, type GlobalRule, type Level, type ObjectKind, type Test } from '../engine/model'
import type { Random } from './layout'

type Positions = ActiveCell[]
type Match = { matches: (positions: Positions) => boolean; tie: number }
type LocalEvidence = Match & { person: number; test: Test; domain: ActiveCell[] }
type ContextEvidence = Match & (
  | { person: number; test: Test; domain?: undefined }
  | { person?: undefined; global: GlobalRule; domain?: undefined }
)
export type Evidence = LocalEvidence | ContextEvidence

const isObject = (cell: ActiveCell, objects: ObjectKind[]) => !!cell.object && objects.includes(cell.object)
const axes: Axis[] = ['row', 'column']

export function cluePool(level: Level, answer: Positions, band: number, rng: Random) {
  const map = geometry(level)
  const available = map.cells.filter(occupiable)
  const kinds = [...new Set(map.cells.flatMap(({ object }) => object ? [object] : []))]
  const on = (kind: ObjectKind) => (cell: ActiveCell) => cell.object === kind
  const adjacent = (cell: ActiveCell, kinds: ObjectKind[], across = false) => map.neighbours.get(cell.id)!.some(
    (other) => (across || cell.roomId === other.roomId) && isObject(other, kinds),
  )
  const local: LocalEvidence[][] = answer.map(() => [])
  const context: ContextEvidence[] = []

  const filterMatches = (filter: Filter, tile: ActiveCell, index: number) =>
    (!filter.gender || filter.gender === level.people[index].gender)
    && (!filter.role || filter.role === level.people[index].role)
    && (!filter.room || filter.room === tile.roomId)
    && (!filter.on || isObject(tile, filter.on))
    && (!filter.beside || adjacent(tile, filter.beside))
    && (!filter.notBeside || !adjacent(tile, filter.notBeside))
    && (!filter.window || map.windowCells.has(tile.id))
  const anonymous: Filter[] = band < 2 ? [] : [
    { window: true },
    ...kinds.flatMap((object): Filter[] => [{ on: [object] }, { beside: [object] }, { gender: 'male', beside: [object] }]),
  ]
  const uniqueTarget = (positions: Positions, filter: Filter) => {
    const matches = positions.filter((tile, index) => filterMatches(filter, tile, index))
    return matches.length === 1 ? matches[0] : undefined
  }

  answer.forEach((cell, index) => {
    const here = level.people[index]
    const add = (test: Test, predicate: (tile: ActiveCell) => boolean) => {
      if (!predicate(cell)) return
      const domain = available.filter(predicate)
      // The visible clue must remove some possibilities, but never give a coordinate by itself.
      if (domain.length < 2 || domain.length > Math.ceil(available.length * 0.88)) return
      local[index].push({ person: index, test, domain, matches: (positions) => predicate(positions[index]), tie: rng.next() })
    }
    const relate = (test: Test, matches: Evidence['matches']) => {
      if (matches(answer)) context.push({ person: index, test, matches, tie: rng.next() })
    }
    add({ kind: 'room', rooms: [cell.roomId] }, (tile) => tile.roomId === cell.roomId)
    for (const room of level.rooms) {
      if (room.id === cell.roomId) continue
      add({ kind: 'room', rooms: [cell.roomId, room.id] }, (tile) => tile.roomId === cell.roomId || tile.roomId === room.id)
      if (band >= 1) add({ kind: 'not', test: { kind: 'room', rooms: [room.id] } }, (tile) => tile.roomId !== room.id)
    }
    for (const axis of axes) {
      const length = axis === 'row' ? level.rows : level.columns
      for (const start of [cell[axis] - 1, cell[axis]]) {
        if (start < 0 || start + 1 >= length) continue
        const indices = [start, start + 1]
        add({ kind: 'axis', axis, indices }, (tile) => indices.includes(tile[axis]))
      }
    }
    const features = {
      wall: (tile: ActiveCell) => map.walls(tile, true).some(Boolean),
      corner: (tile: ActiveCell) => map.corner(tile, false),
      roomCorner: (tile: ActiveCell) => map.corner(tile, true),
      center: (tile: ActiveCell) => map.centers.has(tile.id),
      window: (tile: ActiveCell) => map.windowCells.has(tile.id),
    }
    for (const feature of Object.keys(features) as (keyof typeof features)[]) {
      add({ kind: 'feature', feature }, features[feature])
    }
    add({ kind: 'roomBottom' }, (tile) => map.bottoms.get(tile.roomId) === tile.row)
    for (const kind of kinds) {
      add({ kind: 'on', objects: [kind] }, on(kind))
      const beside = (tile: ActiveCell) => adjacent(tile, [kind])
      add({ kind: 'beside', objects: [kind] }, beside)
      // Mention crossing a wall only when doing so changes the evidence.
      if (!beside(cell)) add({ kind: 'beside', objects: [kind], acrossRooms: true }, (tile) => adjacent(tile, [kind], true))
      if (band >= 2) {
        add({ kind: 'not', test: { kind: 'beside', objects: [kind] } }, (tile) => !beside(tile))
        const otherRoom = level.rooms.find(({ id }) => id !== cell.roomId)!
        add({ kind: 'or', tests: [{ kind: 'beside', objects: [kind] }, { kind: 'room', rooms: [otherRoom.id] }] },
          (tile) => beside(tile) || tile.roomId === otherRoom.id)
      }
      if (band >= 1) {
        for (const axis of axes) {
          for (const room of ['same', 'different'] as const) {
            add({ kind: 'objectLine', objects: [kind], axis, room }, (tile) => map.cells.some(
              (other) => other.id !== tile.id && other[axis] === tile[axis]
                && (other.roomId === tile.roomId) === (room === 'same') && on(kind)(other),
            ) || (room === 'same' && on(kind)(tile)))
          }
        }
      }
    }

    answer.forEach((other, targetIndex) => {
      if (targetIndex === index) return
      const target = { person: level.people[targetIndex].id }
      for (const axis of axes) {
        const difference = cell[axis] - other[axis]
        const direction = difference < 0 ? 'less' : 'more'
        const deltas: Delta[] = Math.abs(difference) === 1 || (band >= 3 && Math.abs(difference) === 2)
          ? [direction, difference] : [direction]
        for (const delta of deltas) {
          relate({ kind: 'relative', target, [axis]: delta }, (positions) => {
            const distance = positions[index][axis] - positions[targetIndex][axis]
            return delta === 'less' ? distance < 0 : delta === 'more' ? distance > 0 : distance === delta
          })
        }
      }
      if (band >= 1 && Math.abs(cell.row - other.row) === Math.abs(cell.column - other.column)) {
        relate({ kind: 'relative', target, diagonal: true }, (positions) =>
          Math.abs(positions[index].row - positions[targetIndex].row) === Math.abs(positions[index].column - positions[targetIndex].column))
      }
      if (band >= 2 && cell.roomId === other.roomId && here.role === level.people[targetIndex].role) {
        relate({ kind: 'relative', target, room: 'same' }, (positions) => positions[index].roomId === positions[targetIndex].roomId)
      }
    })
    for (const unique of anonymous) {
      const target = uniqueTarget(answer, unique)
      if (!target || target === cell) continue
      for (const axis of axes) {
        const delta = cell[axis] < target[axis] ? 'less' : 'more'
        relate({ kind: 'relative', target: { unique }, [axis]: delta }, (positions) => {
          const other = uniqueTarget(positions, unique)
          return !!other && (delta === 'less' ? positions[index][axis] < other[axis] : positions[index][axis] > other[axis])
        })
      }
    }

    const gender = here.gender
    const comparison = (tile: ActiveCell, other: number, positions: Positions) =>
      other === index || level.people[other].gender !== gender || tile.row < positions[other].row
    relate({ kind: 'highest', gender }, (positions) => positions.every(
      (_, other) => comparison(positions[index], other, positions),
    ))
    if (level.rows > level.people.length) {
      relate({ kind: 'emptyBelow' }, (positions) => positions[index].row + 1 < level.rows
        && positions.every((tile) => tile.row !== positions[index].row + 1))
    }

    // Keep room-company clues about the other occupants, not an explicit culprit reveal.
    const club = (positions: Positions, filter: Filter) => positions.filter(
      (tile, other) => other !== index && tile.roomId === positions[index].roomId && filterMatches(filter, tile, other),
    ).length
    if (here.role === 'suspect' && cell.roomId !== answer.at(-1)!.roomId) {
      relate({ kind: 'company', count: club(answer, {}), scope: 'room' }, (positions) => club(positions, {}) === club(answer, {}))
    }
    if (band >= 1) {
      for (const gender of ['female', 'male'] as const) {
        const filter = { gender, role: 'suspect' } as const
        const count = club(answer, filter)
        const peers = level.people.filter((person) => person.id !== here.id && person.gender === gender && person.role === 'suspect')
        // A nonzero filter with only one eligible person names them by implication.
        if (here.role === 'suspect' && peers.length > 1) {
          relate({ kind: 'company', count, scope: 'room', filter }, (positions) => club(positions, filter) === count)
        }
      }
    }
  })

  const addGlobal = (global: GlobalRule, matches: Evidence['matches']) =>
    context.push({ global, matches, tie: rng.next() })
  const emptyRooms = (positions: Positions) => level.rooms.length - new Set(positions.map((tile) => tile.roomId)).size
  if (band >= 1) {
    const empty = emptyRooms(answer)
    addGlobal({ kind: 'emptyRooms', count: empty }, (positions) => emptyRooms(positions) === empty)
    const filters: Filter[] = [{ window: true }, ...kinds.flatMap((object): Filter[] => [
      { on: [object] }, { beside: [object] },
      ...(band >= 3 ? [{ gender: 'female', beside: [object] } as const satisfies Filter] : []),
    ])]
    for (const filter of filters) {
      const withProperty = (positions: Positions) => positions.filter((tile, index) => filterMatches(filter, tile, index)).length
      const count = withProperty(answer)
      if (count === 0 || count >= answer.length - 1) continue
      addGlobal({ kind: 'count', count, filter }, (positions) => withProperty(positions) === count)
    }
  }
  return { local, context, map }
}
