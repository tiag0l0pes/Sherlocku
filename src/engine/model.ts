export type Gender = 'male' | 'female'
export type Role = 'suspect' | 'victim'
export type ObjectKind = 'chair' | 'rug' | 'bed' | 'table' | 'tv' | 'plant' | 'shelf' | 'box' | 'rock'
export type Side = 'north' | 'east' | 'south' | 'west'
export type Axis = 'row' | 'column'
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'
export type Cell = { id: string; row: number; column: number } & (
  | { active: false }
  | { active: true; roomId: string; object?: ObjectKind }
)
export type ActiveCell = Extract<Cell, { active: true }>
export type Room = { id: string; name: string; tint: string }
export type Window = { cell: string; side: Side }
export type Person = { id: string; name: string; gender: Gender; role: Role; avatar: number; constraints: Test[]; clueText: string }
export type Assignment = Record<string, string>
export type Level = {
  id: number
  title: string
  location: string
  scene: string
  introduction: string
  difficulty: Difficulty
  rows: number
  columns: number
  cells: Cell[]
  rooms: Room[]
  windows: Window[]
  people: Person[]
  global: GlobalClue[]
  rules?: { uniqueRows?: boolean; uniqueColumns?: boolean }
}

export type Test =
  | { kind: 'room'; rooms: string[] }
  | { kind: 'on'; objects: ObjectKind[] }
  | { kind: 'beside'; objects: ObjectKind[]; acrossRooms?: boolean }
  | { kind: 'feature'; feature: 'wall' | 'corner' | 'roomCorner' | 'center' | 'window' }
  | { kind: 'axis'; axis: Axis; indices: number[] }
  | { kind: 'roomBottom' }
  | { kind: 'not'; test: Test }
  | { kind: 'or'; tests: Test[] }
  | { kind: 'relative'; target: Target; row?: Delta; column?: Delta; diagonal?: boolean; room?: 'same' | 'different' }
  | { kind: 'highest'; gender: Gender }
  | { kind: 'emptyBelow' }
  | { kind: 'remainingCell' }
  | { kind: 'company'; count: number; comparison?: Comparison; scope: 'room' | Axis; filter?: Filter; include?: string[] }
  | { kind: 'objectLine'; objects: ObjectKind[]; axis: Axis; room?: 'same' | 'different' }
  | { kind: 'total'; count: number; comparison?: Comparison; filter: Filter }

export type Delta = number | 'less' | 'more'
export type Comparison = 'exactly' | 'atLeast' | 'atMost'
export type Filter = {
  gender?: Gender
  role?: Role
  room?: string
  on?: ObjectKind[]
  beside?: ObjectKind[]
  notBeside?: ObjectKind[]
  window?: true
}
export type Target = { person: string } | { unique: Filter }
export type GlobalRule =
  | { kind: 'emptyRooms'; count: number }
  | { kind: 'count'; count: number; comparison?: Comparison; filter: Filter }
export type GlobalClue = { rule: GlobalRule; text: string }

export const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Recruta', medium: 'Inspetor', hard: 'Detetive', expert: 'Mestre Sherlocku',
}
export const objectLabels: Record<ObjectKind, string> = {
  chair: 'cadeira', rug: 'tapete', bed: 'cama', table: 'mesa', tv: 'televisão',
  plant: 'planta', shelf: 'estante', box: 'caixa', rock: 'rocha',
}
export const occupiable = (cell: ActiveCell) => !cell.object || ['chair', 'rug', 'bed'].includes(cell.object)
export const cellId = (row: number, column: number) => `${row}:${column}`
export const address = (cell: Cell) => `${String.fromCharCode(65 + cell.column)}${cell.row + 1}`
