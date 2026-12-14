import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import {
  Armchair, BedDouble, LibraryBig, MountainSnow, Package, ScrollText,
  Sprout, Stone, Table, Tv, X, type LucideIcon,
} from 'lucide-react'
import {
  address, cellId, objectLabels, occupiable, type ActiveCell, type Assignment,
  type Cell, type Level, type ObjectKind, type Side,
} from '../engine/model'
import { neighbourId, opposite } from '../engine/geometry'
import { Avatar } from './Avatar'
import './board.css'

export type BoardProps = {
  level: Level
  positions: Assignment
  crossed: string[]
  notes: Record<string, string[]>
  blocked: string[]
  selected: string | null
  onCell: (id: string) => void
  onErase: (id: string) => void
}

const objectIcons: Record<ObjectKind, LucideIcon> = {
  chair: Armchair, rug: ScrollText, bed: BedDouble, table: Table, tv: Tv,
  plant: Sprout, shelf: LibraryBig, box: Package, rock: Stone,
}

const edges: Record<Side, {
  step: [number, number]
  line: [number, number, number, number]
  angle: number
  label: string
}> = {
  north: { step: [-1, 0], line: [0, 0, 100, 0], angle: 0, label: 'norte' },
  east: { step: [0, 1], line: [100, 0, 100, 100], angle: 90, label: 'este' },
  south: { step: [1, 0], line: [0, 100, 100, 100], angle: 0, label: 'sul' },
  west: { step: [0, -1], line: [0, 0, 0, 100], angle: 90, label: 'oeste' },
}
const sides = Object.keys(edges) as Side[]
const directions = new Map([
  ['ArrowUp', edges.north.step], ['ArrowRight', edges.east.step],
  ['ArrowDown', edges.south.step], ['ArrowLeft', edges.west.step],
])

export function ObjectIcon({ kind, className }: { kind: ObjectKind; className?: string }) {
  const Icon = objectIcons[kind]
  return <Icon className={className} data-object={kind} strokeWidth={1.6} aria-hidden="true" />
}

function roomRuns(rows: Cell[][]) {
  const anchors = new Map<string, { row: number; column: number; span: number }>()

  // Place the label along the room's widest uninterrupted strip, preferring the uppermost one on ties.
  for (const row of rows) {
    let column = 0
    while (column < row.length) {
      const start = row[column]
      column++
      if (!start.active) continue
      while (column < row.length) {
        const next = row[column]
        if (!next.active || next.roomId !== start.roomId) break
        column++
      }
      const span = column - start.column
      if ((anchors.get(start.roomId)?.span ?? 0) < span) {
        anchors.set(start.roomId, { row: start.row, column: start.column, span })
      }
    }
  }
  return anchors
}

function PlanLines({ level, rows, cells }: { level: Level; rows: Cell[][]; cells: Map<string, Cell> }) {
  const walls = rows.flatMap(row => row.flatMap(cell => {
    if (!cell.active) return []
    return sides.flatMap(side => {
      const { step: [dr, dc], line: [x1, y1, x2, y2] } = edges[side]
      const neighbor = cells.get(cellId(cell.row + dr, cell.column + dc))
      // Interior walls are shared: one ink stroke for both adjacent rooms.
      if (neighbor?.active && (neighbor.roomId === cell.roomId || side === 'north' || side === 'west')) {
        return []
      }
      return <line
        key={`${cell.id}-${side}`}
        x1={cell.column * 100 + x1} y1={cell.row * 100 + y1}
        x2={cell.column * 100 + x2} y2={cell.row * 100 + y2}
        vectorEffect="non-scaling-stroke"
      />
    })
  }))

  return <svg
    className="sherlock-board__plan-lines"
    viewBox={`0 0 ${level.columns * 100} ${level.rows * 100}`}
    aria-hidden="true"
  >
    <g className="sherlock-board__walls">{walls}</g>
    {level.windows.map(({ cell: id, side }) => {
      const cell = cells.get(id)
      if (!cell?.active) return null
      const { line: [x1, y1, x2, y2], angle } = edges[side]
      const x = cell.column * 100 + (x1 + x2) / 2
      const y = cell.row * 100 + (y1 + y2) / 2
      return <g key={`${id}-${side}`} transform={`translate(${x} ${y}) rotate(${angle})`}>
        <rect className="sherlock-board__window" x="-29" y="-6" width="58" height="12" vectorEffect="non-scaling-stroke" />
        <path className="sherlock-board__window-hatch" d="M-25 5l8-10m4 10 8-10m4 10 8-10m4 10 8-10m4 10 5-6" vectorEffect="non-scaling-stroke" />
      </g>
    })}
  </svg>
}

export function Board({ level, positions, crossed, notes, blocked, selected, onCell, onErase }: BoardProps) {
  const helpId = useId()
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const [focus, setFocus] = useState<{ level: number; id: string }>()
  const cells = new Map(level.cells.map(cell => [cell.id, cell]))
  const rows = Array.from({ length: level.rows }, (_, row) => (
    Array.from({ length: level.columns }, (_, column): Cell => (
      cells.get(cellId(row, column)) ?? { id: cellId(row, column), row, column, active: false }
    ))
  ))
  const active = rows.flat().filter((cell): cell is ActiveCell => cell.active)
  const tabStop = focus?.level === level.id && cells.get(focus.id)?.active ? focus.id : active[0]?.id
  const labels = roomRuns(rows)
  const rooms = new Map(level.rooms.map(room => [room.id, room]))
  const people = new Map(level.people.map(person => [person.id, person]))
  const noteCodes = new Map(level.people.map(({ id, name }) => {
    let length = 1
    while (length < name.length && level.people.some((other) =>
      other.id !== id && other.name.slice(0, length).toLocaleUpperCase('pt-PT') === name.slice(0, length).toLocaleUpperCase('pt-PT'))) length++
    return [id, name.slice(0, length)]
  }))
  const occupants = new Map(level.people.map(person => [positions[person.id], person]))
  const objects = new Set(active.flatMap(cell => cell.object ? [cell.object] : []))
  const exclusions = new Set(crossed)
  const automation = new Set(blocked)

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, cell: ActiveCell) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onErase(cell.id)
      return
    }
    const step = directions.get(event.key)
    if (!step) return
    event.preventDefault()
    const [dr, dc] = step
    let row = cell.row + dr
    let column = cell.column + dc
    while (row >= 0 && row < level.rows && column >= 0 && column < level.columns) {
      const button = buttons.current.get(cellId(row, column))
      if (button) {
        button.focus()
        return
      }
      row += dr
      column += dc
    }
  }

  return <div
    className="sherlock-board"
    data-selected={selected !== null}
    data-dense={level.columns >= 6}
    style={{ '--board-columns': level.columns, '--board-rows': level.rows } as CSSProperties}
  >
    <span className="sherlock-board__sr-only" id={helpId}>
      Usa as setas para navegar, Enter ou Espaço para jogar e Delete ou Retrocesso para apagar.
      Também podes apagar com o botão direito do rato.
    </span>
    <div className="sherlock-board__sheet">
      <div className="sherlock-board__register" aria-hidden="true" />
      <div className="sherlock-board__columns" aria-hidden="true">
        {rows[0]?.map(cell => <span key={cell.column}>{address(cell).charAt(0)}</span>)}
      </div>
      <div className="sherlock-board__rows" aria-hidden="true">
        {rows.map((_, row) => <span key={row}>{row + 1}</span>)}
      </div>
      <div className="sherlock-board__plan" role="grid" aria-label="Planta do local" aria-describedby={helpId}>
        {rows.map((row, index) => <div className="sherlock-board__row" role="row" key={index}>
          {row.map(cell => {
            if (!cell.active) return <div
              key={cell.id} className="sherlock-board__void" role="gridcell"
              aria-label={`${address(cell)}, fora da planta`}
            ><MountainSnow strokeWidth={1.25} aria-hidden="true" /></div>

            const room = rooms.get(cell.roomId)
            const anchor = labels.get(cell.roomId)
            const underLabel = anchor?.row === cell.row
              && cell.column >= anchor.column && cell.column < anchor.column + anchor.span
            const person = occupants.get(cell.id)
            const manual = exclusions.has(cell.id)
            const auto = automation.has(cell.id)
            const mark = manual ? 'excluded' : auto ? 'blocked' : undefined
            const hasMark = !person && Boolean(mark)
            const notePeople = (notes[cell.id] ?? []).flatMap(id => {
              const candidate = people.get(id)
              return candidate ? [candidate] : []
            })
            const windows = level.windows.flatMap(window => {
              if (window.cell === cell.id) return [window.side]
              const origin = cells.get(window.cell)
              return origin?.active && neighbourId(origin, window.side) === cell.id ? [opposite[window.side]] : []
            })
            const accessibleLabel = [
              address(cell), room?.name, cell.object && objectLabels[cell.object],
              ...windows.map((side) => `janela a ${edges[side].label}`),
              person?.name, manual ? 'excluída' : auto && 'bloqueada por outra posição',
              notePeople.length > 0 && `notas: ${notePeople.map(candidate => candidate.name).join(', ')}`,
            ].filter(Boolean).join(', ')

            return <div
              key={cell.id} className="sherlock-board__tile" role="gridcell"
              style={{ '--board-tint': room?.tint } as CSSProperties}
            >
              <button
                type="button" className="sherlock-board__cell"
                aria-label={accessibleLabel} tabIndex={cell.id === tabStop ? 0 : -1}
                data-coordinate={address(cell)} data-under-label={underLabel || undefined}
                data-person={Boolean(person)} data-current={person?.id === selected}
                data-mark={mark} data-notes={notePeople.length > 0} data-placeable={occupiable(cell)}
                ref={button => {
                  if (button) buttons.current.set(cell.id, button)
                  else buttons.current.delete(cell.id)
                }}
                onFocus={() => setFocus({ level: level.id, id: cell.id })}
                onClick={() => onCell(cell.id)}
                onKeyDown={event => handleKey(event, cell)}
                onContextMenu={event => {
                  event.preventDefault()
                  onErase(cell.id)
                }}
              >
                <span className="sherlock-board__contents" aria-hidden="true">
                  {person && <span className="sherlock-board__stamp"><Avatar person={person} /></span>}
                  {hasMark && <X className="sherlock-board__cross" strokeWidth={1.55} />}
                  {cell.object && <ObjectIcon className="sherlock-board__object" kind={cell.object} />}
                  {notePeople.length > 0 && <span className="sherlock-board__notes">
                    {notePeople.map(candidate => <span key={candidate.id}>{noteCodes.get(candidate.id)}</span>)}
                  </span>}
                </span>
              </button>
            </div>
          })}
        </div>)}
        <PlanLines level={level} rows={rows} cells={cells} />
        <div className="sherlock-board__labels" aria-hidden="true">
          {level.rooms.map((room, index) => {
            const anchor = labels.get(room.id)
            return anchor && <div
              key={room.id}
              className="sherlock-board__room-label"
              data-narrow={anchor.span === 1}
              style={{ gridRow: anchor.row + 1, gridColumn: `${anchor.column + 1} / span ${anchor.span}` }}
            ><span className="sherlock-board__room-name">{room.name}</span><span className="sherlock-board__room-number">{index + 1}</span></div>
          })}
        </div>
      </div>
    </div>
    {level.columns >= 6 && <ul className="sherlock-board__room-key" aria-label="Divisões numeradas da planta">
      {level.rooms.map((room, index) => <li key={room.id}>
        <span style={{ '--board-tint': room.tint } as CSSProperties}>{index + 1}</span>{room.name}
      </li>)}
    </ul>}
    {(objects.size > 0 || level.windows.length > 0) && <ul className="sherlock-board__legend" aria-label="Legenda da planta">
      {Array.from(objects, kind => <li key={kind}><ObjectIcon kind={kind} />{objectLabels[kind]}</li>)}
      {level.windows.length > 0 && <li><span className="sherlock-board__legend-window" aria-hidden="true" />janela</li>}
    </ul>}
  </div>
}
