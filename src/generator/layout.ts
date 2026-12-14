import { neighbourId, sides } from '../engine/geometry'
import { cellId, occupiable, type ActiveCell, type Cell, type Gender, type Level, type Person, type Window } from '../engine/model'
import { names, templates } from './templates'

export function random(seed: number) {
  let state = seed | 0
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ state >>> 15, 1 | state)
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value)
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]
  const shuffle = <T>(items: readonly T[]): T[] => {
    const mixed = [...items]
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1))
      ;[mixed[i], mixed[j]] = [mixed[j], mixed[i]]
    }
    return mixed
  }
  return { next, pick, shuffle }
}

export type Random = ReturnType<typeof random>
export const caseCount = templates.length * 5
export const bandFor = (id: number) => Math.floor((id - 1) / templates.length)
export const difficultyFor = (id: number): Level['difficulty'] =>
  id <= 10 ? 'easy' : id <= 25 ? 'medium' : id <= 40 ? 'hard' : 'expert'

const tints = ['#e8c89a', '#8dc5b2', '#b0bcdc', '#dfaaa7', '#d2bdde', '#a8c9d5', '#cab9a4', '#b8c793', '#d5aebc']

type Tile = Pick<ActiveCell, 'id' | 'row' | 'column'>

function chooseRooms(tiles: Tile[], count: number, rng: Random) {
  const seeds = [rng.pick(tiles)]
  const distanceToSeeds = (tile: Tile) => Math.min(...seeds.map(
    (seed) => Math.abs(tile.row - seed.row) + Math.abs(tile.column - seed.column),
  ))
  while (seeds.length < count) {
    const ranked = tiles.map((tile) => ({ tile, distance: distanceToSeeds(tile) })).sort((a, b) => b.distance - a.distance)
    const farthest = ranked.filter(({ distance }) => distance > 0 && distance >= ranked[0].distance - 1).slice(0, 4)
    seeds.push(rng.pick(farthest).tile)
  }

  const assigned = new Map(seeds.map((tile, index) => [tile.id, index]))
  const sizes = Array<number>(count).fill(1)
  const waiting = new Map(tiles.filter((tile) => !assigned.has(tile.id)).map((tile) => [tile.id, tile]))
  // Grow exclusively through edges: no division can acquire a disconnected island.
  while (waiting.size) {
    const frontier = [...waiting.values()].flatMap((tile) => sides.flatMap((side) => {
      const room = assigned.get(neighbourId({ ...tile, active: true, roomId: '' }, side))
      return room === undefined ? [] : [{ tile, room, rank: sizes[room] + 2.3 * rng.next() }]
    }))
    const { tile, room } = frontier.reduce((best, item) => item.rank < best.rank ? item : best)
    assigned.set(tile.id, room)
    sizes[room]++
    waiting.delete(tile.id)
  }
  return { assigned, sizes }
}

function pickPositions(tiles: ActiveCell[], rows: number, columns: number, rng: Random) {
  const axis = rows <= columns ? 'row' : 'column'
  const other = axis === 'row' ? 'column' : 'row'
  const lines = Array.from({ length: Math.min(rows, columns) }, (_, index) =>
    rng.shuffle(tiles.filter((tile) => tile[axis] === index)),
  ).sort((a, b) => a.length - b.length)
  const used = new Set<number>()
  const positions: ActiveCell[] = []
  function walk(line: number): boolean {
    if (line === lines.length) return true
    for (const tile of lines[line]) {
      if (used.has(tile[other])) continue
      used.add(tile[other])
      positions.push(tile)
      if (walk(line + 1)) return true
      positions.pop()
      used.delete(tile[other])
    }
    return false
  }
  if (!walk(0)) return undefined

  const roomCounts = new Map<string, number>()
  for (const tile of positions) roomCounts.set(tile.roomId, (roomCounts.get(tile.roomId) ?? 0) + 1)
  const paired = positions.filter((tile) => roomCounts.get(tile.roomId) === 2)
  if (!paired.length) return undefined
  const victim = rng.pick(paired)
  return [...rng.shuffle(positions.filter((tile) => tile !== victim)), victim]
}

const peopleFor = (count: number, rng: Random): Person[] => {
  const genders = rng.shuffle(Array.from({ length: count }, (_, index): Gender => index % 2 ? 'male' : 'female'))
  const pool = { female: rng.shuffle(names.female), male: rng.shuffle(names.male) }
  return genders.map((gender, index) => ({
    id: `p${index + 1}`,
    name: pool[gender].pop()!,
    gender,
    role: index === count - 1 ? 'victim' : 'suspect',
    avatar: index,
    constraints: [],
    clueText: '',
  }))
}

export function makeLayout(id: number, rng: Random) {
  const band = bandFor(id)
  const size = band + 4
  const index = (id - 1) % templates.length
  const template = templates[index]
  const [title, location, introduction] = template.cases[band]
  const shape = (index + 2 * band) % 5
  const rectangular = shape === 1 || shape === 4
  const rows = rectangular && shape === 1 ? Math.min(8, size + 1) : rectangular && size === 8 && shape === 4 ? 7 : size
  const columns = rectangular && shape === 4 ? Math.min(8, size + 1) : rectangular && size === 8 && shape === 1 ? 7 : size
  const mirrored = rng.next() < 0.5
  const phase = rng.next() < 0.5 ? 0 : 1
  const tiles = Array.from({ length: rows * columns }, (_, index): Tile => {
    const row = Math.floor(index / columns)
    const column = index % columns
    return { id: cellId(row, column), row, column }
  })
  const active = tiles.filter(({ row, column }) => {
    const x = mirrored ? columns - 1 - column : column
    if (shape === 2) return x >= Math.floor((rows - row + phase) / 2) - 1
    if (shape === 3) {
      const climb = Math.max(0, Math.floor((rows - row - 1) / 2))
      const descent = Math.max(Number(climb > 0), climb - phase)
      return x >= climb && x < columns - descent
    }
    return true
  })
  const count = size + (band >= 2 && index % 3 === 0 ? 1 : 0)
  const { assigned, sizes } = chooseRooms(active, count, rng)
  if (sizes.some((size) => size < 2)) return undefined
  const layout: Cell[] = tiles.map((tile) => assigned.has(tile.id)
    ? { ...tile, active: true, roomId: `r${assigned.get(tile.id)! + 1}` }
    : { ...tile, active: false })
  const floor = layout.filter((tile): tile is ActiveCell => tile.active)
  let positions: ActiveCell[] | undefined
  for (let attempt = 0; attempt < 36 && !positions; attempt++) positions = pickPositions(floor, rows, columns, rng)
  if (!positions) return undefined

  const used = new Set(positions.map((tile) => tile.id))
  const inRoom = new Map<string, number>()
  const objects = rng.shuffle(floor.filter((tile) => !used.has(tile.id)))
  let blockers = 0
  for (const tile of objects) {
    const usedInRoom = inRoom.get(tile.roomId) ?? 0
    const roomSize = sizes[Number(tile.roomId.slice(1)) - 1]
    if (roomSize - usedInRoom <= 2) continue
    tile.object = rng.pick(template.blockers)
    inRoom.set(tile.roomId, usedInRoom + 1)
    if (++blockers >= Math.max(2, Math.floor(floor.length * 0.22))) break
  }
  const furnitureSites = rng.shuffle(floor.filter((tile) => !tile.object))
  for (const tile of furnitureSites.slice(0, Math.max(3, Math.floor(floor.length * 0.35)))) {
    tile.object = rng.pick(template.furniture)
  }

  const perimeter = rng.shuffle(floor.flatMap((tile): Window[] => !occupiable(tile)
    ? []
    : sides.filter((side) => !assigned.has(neighbourId(tile, side))).map((side) => ({ cell: tile.id, side }))))
  const windows: Window[] = []
  for (const window of perimeter) {
    if (windows.some(({ cell }) => cell === window.cell)) continue
    windows.push(window)
    if (windows.length >= Math.max(3, Math.floor((rows + columns) / 2))) break
  }
  if ((index + band) % 3 !== 0) {
    const open = new Map(floor.filter(occupiable).map((tile) => [tile.id, tile]))
    const interior = floor.filter(occupiable).flatMap((tile): Window[] => sides.flatMap((side) => {
      const neighbour = open.get(neighbourId(tile, side))
      return neighbour && tile.id < neighbour.id && tile.roomId !== neighbour.roomId
        ? [{ cell: tile.id, side }] : []
    }))
    windows.push(...rng.shuffle(interior).slice(0, band >= 2 ? 2 : 1))
  }

  const roomNames = rng.shuffle(template.rooms).slice(0, count)
  if (template.scene === 'mountain') {
    const meanRow = (id: number) => floor.filter((cell) => cell.roomId === `r${id + 1}`)
      .reduce((sum, cell) => sum + cell.row, 0) / sizes[id]
    const elevationOrder = Array.from({ length: count }, (_, id) => id).sort((a, b) => meanRow(a) - meanRow(b))
    const mountainNames = [...template.rooms.slice(0, count - 2), 'Acampamento Intermédio', 'Acampamento Base']
    elevationOrder.forEach((id, rank) => { roomNames[id] = mountainNames[rank] })
  }
  const level: Level = {
    id, title, location, scene: template.scene, introduction,
    difficulty: difficultyFor(id),
    rows, columns, cells: layout, rooms: roomNames.map(
      (name, index) => ({ id: `r${index + 1}`, name, tint: tints[index] }),
    ),
    windows, people: peopleFor(positions.length, rng), global: [],
    rules: { uniqueRows: true, uniqueColumns: true },
  }
  return { level, positions }
}
