import { address, occupiable, type Assignment, type Level } from '../engine/model'

export type Draft = {
  positions: Assignment
  crossed: string[]
  notes: Record<string, string[]>
  killer: string
  solved: boolean
}
export type Mode = 'place' | 'cross' | 'note' | 'erase'
export const blank = (): Draft => ({ positions: {}, crossed: [], notes: {}, killer: '', solved: false })
export const status = (draft?: Draft) => draft?.solved ? 'resolved'
  : draft && (draft.killer || draft.crossed.length || Object.keys(draft.positions).length || Object.keys(draft.notes).length) ? 'open' : 'new'
export const statusLabels = { resolved: 'Resolvido', open: 'Em curso', new: 'Por resolver' }

export function conflicts(level: Level, positions: Assignment, id: string, except?: string) {
  const cell = level.cells.find((cell) => cell.id === id)
  return !!cell && Object.entries(positions).some(([person, position]) => {
    if (person === except) return false
    const other = level.cells.find((entry) => entry.id === position)
    return !!other && ((level.rules?.uniqueRows !== false && other.row === cell.row)
      || (level.rules?.uniqueColumns !== false && other.column === cell.column))
  })
}

export function editCell(level: Level, draft: Draft, id: string, mode: Mode, selected: string | null, autoBlock: boolean): Draft | string {
  const cell = level.cells.find((entry) => entry.id === id)
  if (!cell?.active || !occupiable(cell)) return 'Não podes colocar pessoas nem marcar notas nesta célula.'
  const personAtCell = Object.keys(draft.positions).find((person) => draft.positions[person] === id)
  const next = { ...draft, positions: { ...draft.positions }, notes: { ...draft.notes }, solved: false }
  if (mode === 'erase') {
    if (!personAtCell && !next.notes[id] && !next.crossed.includes(id)) return draft
    if (personAtCell) delete next.positions[personAtCell]
    delete next.notes[id]
    next.crossed = next.crossed.filter((cross) => cross !== id)
    return next
  }
  if (mode === 'cross') {
    if (personAtCell) return 'Apaga primeiro a pessoa nesta célula.'
    next.crossed = next.crossed.includes(id) ? next.crossed.filter((cross) => cross !== id) : [...next.crossed, id]
    delete next.notes[id]
    return next
  }
  if (!selected) return 'Seleciona uma pessoa para continuar.'
  if (mode === 'note') {
    if (personAtCell || next.crossed.includes(id)) return 'Apaga primeiro a marcação nesta célula.'
    const existing = next.notes[id] ?? []
    const updated = existing.includes(selected) ? existing.filter((person) => person !== selected) : [...existing, selected]
    if (updated.length) next.notes[id] = updated
    else delete next.notes[id]
    return next
  }
  if (personAtCell === selected) return draft
  if (personAtCell) return 'Esta célula já tem uma pessoa. Move-a ou apaga-a primeiro.'
  if (autoBlock && conflicts(level, draft.positions, id, selected)) return 'Esta linha ou coluna já está ocupada.'
  next.positions[selected] = id
  delete next.notes[id]
  next.crossed = next.crossed.filter((cross) => cross !== id)
  return next
}

export function verificationError(level: Level, draft: Draft) {
  if (level.people.some((person) => !draft.positions[person.id])) return 'Coloca todas as pessoas na planta antes de verificar.'
  for (const [id, cell] of Object.entries(draft.positions)) {
    if (conflicts(level, draft.positions, cell, id)) {
      return `Revê a linha e a coluna de ${address(level.cells.find((entry) => entry.id === cell)!)}: não podem estar ocupadas por outra pessoa.`
    }
  }
  return null
}

export type Archive = { active: number; autoBlock: boolean; drafts: Record<number, Draft> }
export const saveKey = 'sherlocku:archive:v1'
export const initialArchive = (): Archive => ({ active: 1, autoBlock: true, drafts: {} })

export function readArchive(levels: Level[]): Archive {
  try {
    const raw = localStorage.getItem(saveKey)
    if (!raw) return initialArchive()
    const source = JSON.parse(raw) as Partial<Archive>
    const { drafts } = initialArchive()
    for (const level of levels) {
      const saved = source.drafts?.[level.id]
      if (!saved || typeof saved !== 'object') continue
      const cells = new Set(level.cells.filter((cell) => cell.active && occupiable(cell)).map(({ id }) => id))
      const people = new Set(level.people.map(({ id }) => id))
      const positions: Assignment = {}
      const used = new Set<string>()
      for (const [person, cell] of Object.entries(saved.positions ?? {})) {
        if (people.has(person) && cells.has(cell) && !used.has(cell)) {
          positions[person] = cell
          used.add(cell)
        }
      }
      const crossed = Array.isArray(saved.crossed) ? [...new Set(saved.crossed)].filter((cell) => cells.has(cell) && !used.has(cell)) : []
      const notes = Object.fromEntries(Object.entries(saved.notes ?? {})
        .filter(([cell, ids]) => cells.has(cell) && !used.has(cell) && !crossed.includes(cell) && Array.isArray(ids))
        .map(([cell, ids]) => [cell, [...new Set(ids.filter((id) => people.has(id)))]])
        .filter(([, ids]) => ids.length))
      const killer = level.people.some(({ id, role }) => role === 'suspect' && id === saved.killer) ? saved.killer : ''
      drafts[level.id] = { positions, crossed, notes, killer, solved: saved.solved === true && !!killer && used.size === people.size }
    }
    return { active: levels.some((level) => level.id === source.active) ? source.active! : 1, autoBlock: source.autoBlock !== false, drafts }
  } catch {
    return initialArchive()
  }
}
