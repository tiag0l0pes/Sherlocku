import { cellId, type ActiveCell, type Level, type Side } from './model'

export const steps: Record<Side, [number, number]> = {
  north: [-1, 0], east: [0, 1], south: [1, 0], west: [0, -1],
}
export const sides = Object.keys(steps) as Side[]
export const opposite: Record<Side, Side> = { north: 'south', east: 'west', south: 'north', west: 'east' }
export const neighbourId = (cell: ActiveCell, side: Side) =>
  cellId(cell.row + steps[side][0], cell.column + steps[side][1])

export function geometry(level: Level) {
  const cells = level.cells.filter((cell): cell is ActiveCell => cell.active)
  const byId = new Map(cells.map((cell) => [cell.id, cell]))
  const rooms = new Map(level.rooms.map(({ id }) => [id, cells.filter((cell) => cell.roomId === id)]))
  const windowCells = new Set(level.windows.flatMap((window) => {
    const cell = byId.get(window.cell)
    return cell ? [cell.id, neighbourId(cell, window.side)] : []
  }))
  const neighbours = new Map(cells.map((cell) => [cell.id, sides
    .map((side) => byId.get(neighbourId(cell, side))).filter((other) => other !== undefined)]))
  const walls = (cell: ActiveCell, roomOnly: boolean) => sides.map((side) => {
    const neighbour = byId.get(neighbourId(cell, side))
    return !neighbour || (roomOnly && neighbour.roomId !== cell.roomId)
  })
  const corner = (cell: ActiveCell, roomOnly: boolean) => {
    const edges = walls(cell, roomOnly)
    return edges.some((edge, i) => edge && edges[(i + 1) % 4])
  }
  const centers = new Set<string>()
  const bottoms = new Map<string, number>()
  for (const [id, room] of rooms) {
    if (!room.length) continue
    const rows = room.map((cell) => cell.row)
    const cols = room.map((cell) => cell.column)
    const y = (Math.min(...rows) + Math.max(...rows)) / 2
    const x = (Math.min(...cols) + Math.max(...cols)) / 2
    const distance = (cell: ActiveCell) => (cell.row - y) ** 2 + (cell.column - x) ** 2
    const min = Math.min(...room.map(distance))
    room.filter((cell) => distance(cell) === min).forEach((cell) => centers.add(cell.id))
    bottoms.set(id, Math.max(...rows))
  }
  return { cells, byId, rooms, windowCells, neighbours, walls, corner, centers, bottoms }
}
