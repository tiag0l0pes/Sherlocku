import { geometry, neighbourId, sides } from '../engine/geometry'
import { cellId, objectLabels, occupiable, type Filter, type Level, type ObjectKind, type Test } from '../engine/model'
import { solve } from '../engine/solver'
import { formatGlobal, formatTest } from '../engine/text'
import { minimumContext } from './generate'
import { bandFor, caseCount, difficultyFor } from './layout'
import { templates } from './templates'

const contextual = (test: Test): boolean => {
  switch (test.kind) {
    case 'relative': case 'company': case 'highest': case 'emptyBelow': case 'remainingCell': case 'total': return true
    case 'not': return contextual(test.test)
    case 'or': return test.tests.some(contextual)
    default: return false
  }
}

export function validateLevels(levels: Level[]) {
  if (!Array.isArray(levels) || levels.length !== caseCount) throw new Error(`Esperavam-se ${caseCount} casos.`)
  const metrics = {
    clauses: 0, context: 0, globals: 0, rectangular: 0, square: 0, staircase: 0, mountain: 0,
    interiorWindows: 0, levelsWithInterior: 0, nodes: 0,
  }
  const layouts = new Set<string>()
  const assignments = new Set<string>()
  const titles = new Set<string>()
  const objects = new Set<ObjectKind>()
  const kinds = new Set<Test['kind']>()
  const sceneCounts = new Map<string, number>()

  for (const [index, level] of levels.entries()) {
    const id = index + 1
    const band = bandFor(id)
    const check = (condition: unknown, detail: string) => {
      if (!condition) throw new Error(`Caso ${id}: ${detail}`)
    }
    check(level?.id === id, 'os identificadores devem ser sequenciais')
    check(typeof level.title === 'string' && level.title.trim() && !titles.has(level.title), 'título em falta ou repetido')
    titles.add(level.title)
    check(typeof level.location === 'string' && level.location.includes(' · ') && level.introduction?.length > 24, 'cenário ou introdução em falta')
    check(templates.some((template) => template.scene === level.scene), 'ambiente desconhecido')
    sceneCounts.set(level.scene, (sceneCounts.get(level.scene) ?? 0) + 1)
    check(level.difficulty === difficultyFor(id), 'dificuldade fora da progressão')
    check(Number.isInteger(level.rows) && Number.isInteger(level.columns)
      && Math.min(level.rows, level.columns) >= Math.min(7, band + 4)
      && Math.max(level.rows, level.columns) <= Math.min(8, band + 5), 'dimensões fora da progressão')
    check(level.rules?.uniqueRows === true && level.rules.uniqueColumns === true, 'regras de exclusividade em falta')
    check(Array.isArray(level.cells) && level.cells.length === level.rows * level.columns, 'a grelha deve incluir todas as células')
    check(Array.isArray(level.rooms) && level.rooms.length >= 4, 'faltam divisões')
    const roomIds = new Set(level.rooms.map(({ id }) => id))
    check(roomIds.size === level.rooms.length
      && new Set(level.rooms.map(({ name }) => name)).size === level.rooms.length, 'divisões repetidas')
    check(level.rooms.every(({ id, name, tint }) => !!id && !!name && /^#[\da-f]{6}$/i.test(tint)), 'atributos de divisão inválidos')

    level.cells.forEach((cell, index) => {
      const row = Math.floor(index / level.columns)
      const column = index % level.columns
      check(cell?.id === cellId(row, column) && cell.row === row && cell.column === column
        && typeof cell.active === 'boolean', 'coordenada inválida, repetida ou fora de ordem')
      if (cell.active) {
        check(roomIds.has(cell.roomId), `divisão inexistente na célula ${cell.id}`)
        if (cell.object) {
          check(Object.hasOwn(objectLabels, cell.object), `objeto desconhecido na célula ${cell.id}`)
          objects.add(cell.object)
        }
      } else {
        check(!('object' in cell) && !('roomId' in cell), `conteúdo numa célula exterior: ${cell.id}`)
      }
    })
    const map = geometry(level)
    const connected = (ids: string[]) => {
      const open = new Set(ids)
      const queue = ids.slice(0, 1)
      open.delete(queue[0])
      for (let cursor = 0; cursor < queue.length; cursor++) {
        for (const other of map.neighbours.get(queue[cursor]) ?? []) {
          if (open.delete(other.id)) queue.push(other.id)
        }
      }
      return !open.size
    }
    check(connected(map.cells.map(({ id }) => id)), 'planta descontínua')
    for (const [room, cells] of map.rooms) {
      check(cells.filter(occupiable).length >= 2 && connected(cells.map(({ id }) => id)), `divisão exígua ou descontínua: ${room}`)
    }
    if (map.cells.length < level.cells.length) {
      const bounds = Array.from({ length: level.rows }, (_, row) => {
        const columns = map.cells.filter((cell) => cell.row === row).map((cell) => cell.column)
        const left = Math.min(...columns)
        const right = Math.max(...columns)
        check(columns.length > 0 && right - left + 1 === columns.length, 'linha interrompida numa planta recortada')
        return { left, right }
      })
      check(bounds.every(({ left, right }, row) => row === 0 || (left <= bounds[row - 1].left && right >= bounds[row - 1].right)),
        'as plataformas recortadas devem alargar para a base')
      const trimsLeft = bounds.some(({ left }) => left > 0)
      const trimsRight = bounds.some(({ right }) => right < level.columns - 1)
      if (trimsLeft && trimsRight) metrics.mountain++
      else metrics.staircase++
    } else if (level.rows !== level.columns) metrics.rectangular++
    else metrics.square++

    check(Array.isArray(level.windows) && level.windows.length >= 2, 'faltam janelas')
    const windowIds = new Set<string>()
    let indoors = 0
    let outdoors = 0
    for (const window of level.windows) {
      const cell = map.byId.get(window.cell)
      check(cell && sides.includes(window.side), 'janela sem parede válida')
      const neighbour = map.byId.get(neighbourId(cell!, window.side))
      check(!neighbour || neighbour.roomId !== cell!.roomId, 'janela interior na mesma divisão')
      const key = neighbour ? [window.cell, neighbour.id].sort().join('/') : `${window.cell}/${window.side}`
      check(!windowIds.has(key), 'janela repetida')
      windowIds.add(key)
      if (neighbour) indoors++
      else outdoors++
    }
    check(outdoors > 0, 'faltam janelas na fachada')
    metrics.interiorWindows += indoors
    metrics.levelsWithInterior += Number(indoors > 0)
    // Canonicalise equivalent room labels before comparing the actual playing geometry.
    const labels = new Map<string, number>()
    const layout = `${level.rows}×${level.columns}|${level.cells.map((cell) => {
      if (!cell.active) return '-'
      if (!labels.has(cell.roomId)) labels.set(cell.roomId, labels.size)
      return labels.get(cell.roomId)
    }).join(';')}`
    check(!layouts.has(layout), 'planta repetida')
    layouts.add(layout)

    check(Array.isArray(level.people) && level.people.length === Math.min(level.rows, level.columns), 'elenco incompatível com a grelha')
    check(level.people.filter(({ role }) => role === 'victim').length === 1, 'tem de haver uma única vítima')
    const peopleIds = new Set(level.people.map(({ id }) => id))
    check(peopleIds.size === level.people.length && new Set(level.people.map(({ name }) => name)).size === level.people.length,
      'identificador ou nome de personagem duplicado')
    const objectList = (list: ObjectKind[]) => Array.isArray(list) && list.length > 0
      && list.every((kind) => Object.hasOwn(objectLabels, kind) && map.cells.some((cell) => cell.object === kind))
    const genderValue = (gender: string) => gender === 'male' || gender === 'female'
    const roleValue = (role: string) => role === 'suspect' || role === 'victim'
    const validFilter = (filter: Filter) => filter && Object.keys(filter).length > 0
      && (!filter.role || roleValue(filter.role))
      && (!filter.gender || genderValue(filter.gender))
      && (!filter.room || roomIds.has(filter.room))
      && (!filter.on || objectList(filter.on))
      && (!filter.beside || objectList(filter.beside))
      && (!filter.notBeside || objectList(filter.notBeside))
      && (filter.window === undefined || filter.window === true)
    const validCount = (value: number) => Number.isInteger(value) && value >= 0 && value <= level.people.length
    const validComparison = (value: unknown) =>
      value === undefined || value === 'exactly' || value === 'atLeast' || value === 'atMost'
    const validTest = (test: Test, personId: string): boolean => {
      if (!test || typeof test !== 'object') return false
      kinds.add(test.kind)
      switch (test.kind) {
        case 'room': return Array.isArray(test.rooms) && test.rooms.length > 0 && test.rooms.every((room) => roomIds.has(room))
        case 'on': case 'beside': return objectList(test.objects)
        case 'objectLine': return objectList(test.objects) && ['row', 'column'].includes(test.axis)
        case 'axis': return ['row', 'column'].includes(test.axis) && Array.isArray(test.indices) && test.indices.length > 0
          && test.indices.every((value) => Number.isInteger(value) && value >= 0 && value < (test.axis === 'row' ? level.rows : level.columns))
        case 'feature': return ['wall', 'corner', 'roomCorner', 'center', 'window'].includes(test.feature)
        case 'relative': return test.target && ('person' in test.target
          ? test.target.person !== personId && peopleIds.has(test.target.person)
          : validFilter(test.target.unique))
          && (test.diagonal || test.room !== undefined || test.row !== undefined || test.column !== undefined)
          && [test.row, test.column].every((delta) => delta === undefined || delta === 'more' || delta === 'less' || Number.isInteger(delta))
        case 'highest': return genderValue(test.gender)
        case 'company': return validCount(test.count) && test.count < level.people.length && validComparison(test.comparison)
          && ['room', 'row', 'column'].includes(test.scope) && (!test.filter || validFilter(test.filter))
          && (!test.include || test.include.every((id) => id !== personId && peopleIds.has(id)))
        case 'total': return validCount(test.count) && validComparison(test.comparison) && validFilter(test.filter)
        case 'not': return validTest(test.test, personId)
        case 'or': return Array.isArray(test.tests) && test.tests.length >= 2 && test.tests.every((rule) => validTest(rule, personId))
        case 'roomBottom': case 'emptyBelow': case 'remainingCell': return true
        default: return false
      }
    }
    for (const person of level.people) {
      check(person.id && typeof person.name === 'string' && !!person.name.trim() && roleValue(person.role)
        && genderValue(person.gender) && Number.isInteger(person.avatar) && person.avatar >= 0, 'atributos de personagem inválidos')
      check(Array.isArray(person.constraints) && person.constraints.length > 0
        && person.constraints.every((rule) => validTest(rule, person.id)), `pista inválida de ${person.name}`)
      check(person.clueText === person.constraints.map((test) => formatTest(level, test, person)).join(' '),
        `pista de ${person.name} não corresponde à regra`)
      metrics.clauses += person.constraints.length
      metrics.context += person.constraints.filter(contextual).length
    }
    check(Array.isArray(level.global) && level.global.every(({ rule, text }) =>
      (rule.kind === 'emptyRooms' ? Number.isInteger(rule.count) && rule.count >= 0 && rule.count < level.rooms.length
        : rule.kind === 'count' && validCount(rule.count) && validComparison(rule.comparison) && validFilter(rule.filter))
      && text === formatGlobal(level, rule)), 'pista geral inválida')
    metrics.globals += level.global.length
    metrics.context += level.global.length

    const solved = solve(level, { limit: 2 })
    check(solved.exhausted && solved.solutions.length === 1, `esperava-se uma solução, foram encontradas ${solved.solutions.length}`)
    metrics.nodes += solved.nodes
    const { positions, killer } = solved.solutions[0]
    const ordered = level.people.map(({ id }) => positions[id])
    const killerIndex = level.people.findIndex(({ id }) => id === killer)
    const victim = level.people.find(({ role }) => role === 'victim')!
    const victimRoom = map.byId.get(positions[victim.id])!.roomId
    check(killerIndex >= 0 && level.people[killerIndex].role === 'suspect'
      && level.people.filter(({ id }) => map.byId.get(positions[id])?.roomId === victimRoom).length === 2
      && map.byId.get(positions[killer])?.roomId === victimRoom, 'culpado incompatível com a posição da vítima')
    const signature = `${ordered.join(';')}|${killerIndex}`
    check(!assignments.has(signature), 'posições e culpado já usados noutro caso')
    assignments.add(signature)

    check(solve(level, { ignoreClues: true, limit: 2 }).solutions.length === 2, 'a planta resolve-se sem pistas')
    if (id > 1) {
      const personal = Object.fromEntries(level.people.map(({ id, constraints }) => [id, constraints.filter((test) => !contextual(test))]))
      const alternative = solve(level, {
        limit: 1, global: [], constraints: {
          ...personal,
          [killer]: [...personal[killer], { kind: 'relative', target: { person: victim.id }, room: 'different' }],
        },
      })
      check(alternative.solutions.length === 1 && alternative.solutions[0].killer !== killer,
        'as pistas espaciais permitem identificar o culpado sem contexto')
      let meaningful = 0
      for (const person of level.people) {
        person.constraints.forEach((test, index) => {
          if (contextual(test) && solve(level, {
            limit: 2, constraints: { [person.id]: person.constraints.filter((_, offset) => offset !== index) },
          }).solutions.length === 2) meaningful++
        })
      }
      level.global.forEach((_, index) => {
        if (solve(level, { limit: 2, global: level.global.filter((_, offset) => offset !== index) }).solutions.length === 2) meaningful++
      })
      check(meaningful >= minimumContext[band], 'pistas contextuais não distinguem alternativas suficientes')
    } else {
      check(level.title === 'O Silêncio da Casa' && level.location === 'Moradia · Lisboa'
        && level.rows === 4 && level.columns === 4 && level.people.length === 4 && level.rooms.length === 4
        && level.people.at(-1)?.role === 'victim', 'tutorial incompatível')
      const personalOnly = solve(level, { limit: 2, global: [] })
      check(level.global.length > 0 && personalOnly.exhausted && personalOnly.solutions.length === 1
        && personalOnly.solutions[0].killer === killer
        && level.people.every(({ id }) => personalOnly.solutions[0].positions[id] === positions[id]),
      'a pista geral do tutorial tem de confirmar a dedução sem alterar a solução')
    }
  }
  if (sceneCounts.size !== templates.length || [...sceneCounts.values()].some((count) => count !== 5)
    || metrics.mountain < 8 || metrics.staircase < 8 || metrics.rectangular < 15
    || metrics.levelsWithInterior < 20 || metrics.levelsWithInterior >= caseCount
    || objects.size < 8 || kinds.size < 8) {
    throw new Error('A série perdeu variedade de cenários, plantas, objetos ou pistas.')
  }
  return metrics
}
