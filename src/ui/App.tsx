import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp,
  Eraser, Fingerprint, FolderClosed, FolderOpen, Grid2X2, Lightbulb, MapPin, PencilLine,
  RotateCcw, ScanSearch, Search, Target, UserRound, X,
} from 'lucide-react'
import data from '../data/levels.generated.json'
import { address, difficultyLabels, occupiable, type Level, type Person } from '../engine/model'
import { clueCandidates, solve } from '../engine/solver'
import { blank, conflicts, editCell, readArchive, saveKey, status, statusLabels, verificationError, type Draft, type Mode } from '../game/draft'
import { Avatar } from './Avatar'
import { Board } from './Board'

const levels = data as Level[]
const paperNumber = (num: number) => String(num).padStart(2, '0')
const tools = [
  { id: 'place', Icon: UserRound, label: 'Colocar' }, { id: 'cross', Icon: X, label: 'Excluir' },
  { id: 'note', Icon: PencilLine, label: 'Notas' }, { id: 'erase', Icon: Eraser, label: 'Apagar' },
] as const
type Page = 'case' | 'archive' | 'rules'
type Feedback = { kind: 'error' | 'success' | 'hint'; message: string }

export function App() {
  const [archive, setArchive] = useState(() => readArchive(levels))
  const [page, setPage] = useState<Page>('case')
  const [storageFailed, setStorageFailed] = useState(false)
  const solved = Object.values(archive.drafts).filter((draft) => draft.solved).length
  const level = levels.find(({ id }) => id === archive.active) ?? levels[0]
  useEffect(() => {
    const failed = () => setStorageFailed(true)
    window.addEventListener('sherlocku:storage-failed', failed)
    return () => window.removeEventListener('sherlocku:storage-failed', failed)
  }, [])
  useEffect(() => {
    try { localStorage.setItem(saveKey, JSON.stringify(archive)) } catch {
      // Storage can be disabled or full. Gameplay still works in this tab.
      window.dispatchEvent(new Event('sherlocku:storage-failed'))
    }
  }, [archive])

  function navigate(next: Page, id?: number) {
    if (id !== undefined) setArchive((record) => ({ ...record, active: id }))
    setPage(next)
    window.scrollTo(0, 0)
  }
  return <>
    <a className="skip" href="#main">Saltar para o conteúdo</a>
    <header className="masthead">
      <div className="mast-inner">
        <button className="brand" onClick={() => navigate('case')} aria-label="Sherlocku — investigação atual">
          <span className="brand-mark"><Search size={20} /><span /></span>
          <span>Sherlocku<small>DEDUÇÃO &amp; INVESTIGAÇÃO</small></span>
        </button>
        <nav aria-label="Menu principal">
          <button aria-current={page === 'case' ? 'page' : undefined} onClick={() => navigate('case')}><ScanSearch size={17} /> Investigação</button>
          <button aria-current={page === 'archive' ? 'page' : undefined} onClick={() => navigate('archive')}><FolderClosed size={17} /> Arquivo</button>
          <button aria-current={page === 'rules' ? 'page' : undefined} onClick={() => navigate('rules')}><CircleHelp size={17} /> Como jogar</button>
        </nav>
        <button className="progress-mini" onClick={() => navigate('archive')} aria-label={`${solved} de ${levels.length} casos resolvidos. Abrir arquivo.`}>
          <span><strong>{solved}/{levels.length}</strong> resolvidos</span>
          <progress value={solved} max={levels.length} aria-label="Progresso no arquivo" />
        </button>
      </div>
    </header>
    <main id="main" className="page">
      {storageFailed && <p className="feedback error" role="status">O navegador não permitiu guardar o progresso. Podes continuar a jogar neste separador.</p>}
      {page === 'case' && <Investigation key={level.id} level={level} draft={archive.drafts[level.id] ?? blank()}
        autoBlock={archive.autoBlock} setAutoBlock={(autoBlock) => setArchive((prev) => ({ ...prev, autoBlock }))}
        onChange={(draft) => setArchive((prev) => ({ ...prev, drafts: { ...prev.drafts, [level.id]: draft } }))}
        onNavigate={(id) => navigate('case', id)} onArchive={() => navigate('archive')} />}
      {page === 'archive' && <CaseArchive drafts={archive.drafts} solved={solved} onOpen={(id) => navigate('case', id)} />}
      {page === 'rules' && <HowTo onBack={() => navigate('case')} />}
    </main>
    <footer className="site-footer"><span><Fingerprint size={16} /> Sherlocku · Arquivo de Investigação</span><span>Um lugar para cada pessoa. Uma solução para cada caso.</span></footer>
  </>
}

function Investigation({ level, draft, autoBlock, setAutoBlock, onChange, onNavigate, onArchive }: {
  level: Level; draft: Draft; autoBlock: boolean; setAutoBlock: (value: boolean) => void; onChange: (draft: Draft) => void
  onNavigate: (id: number) => void; onArchive: () => void
}) {
  const [mode, setMode] = useState<Mode>('place')
  const [selected, setSelected] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback>()
  const [boardMessage, setBoardMessage] = useState('')
  const [hintStep, setHintStep] = useState(0)
  const [confirmation, setConfirmation] = useState<'clear' | 'restart'>('restart')
  const dialog = useRef<HTMLDialogElement>(null)
  const positionCount = Object.keys(draft.positions).length
  const people = level.people.filter(({ role }) => role === 'suspect')
  const victim = level.people.find(({ role }) => role === 'victim')!
  const activePerson = level.people.find(({ id }) => id === selected)
  const blocked = autoBlock ? level.cells.filter((cell) => cell.active && occupiable(cell)
    && !Object.values(draft.positions).includes(cell.id) && conflicts(level, draft.positions, cell.id)).map(({ id }) => id) : []

  function choose(person: Person) {
    setSelected(person.id)
    if (mode === 'erase' || mode === 'cross') setMode('place')
    setBoardMessage('')
    setFeedback(undefined)
    setHintStep(0)
  }
  function updateCell(id: string, operation = mode) {
    const edited = editCell(level, draft, id, operation, selected, autoBlock)
    if (typeof edited === 'string') setBoardMessage(edited)
    else if (edited !== draft) {
      onChange(edited)
      setBoardMessage('')
      setFeedback(undefined)
      setHintStep(0)
    }
  }
  function verify() {
    const error = verificationError(level, draft)
    if (error) return setFeedback({ kind: 'error', message: error })
    const solution = solve(level, { fixed: draft.positions, limit: 1 }).solutions[0]
    if (!solution) return setFeedback({ kind: 'error', message: 'A planta ainda contraria pelo menos uma pista ou a regra da vítima. Revê as posições.' })
    if (!draft.killer) return setFeedback({ kind: 'error', message: 'As posições estão certas. Seleciona o suspeito que estava a sós com a vítima.' })
    if (solution.killer !== draft.killer) return setFeedback({ kind: 'error', message: 'As posições estão certas, mas a acusação não coincide com a planta. Quem estava a sós com a vítima?' })
    onChange({ ...draft, solved: true })
    setFeedback({ kind: 'success', message: 'Reconstrução certa. O caso foi arquivado como resolvido.' })
  }
  function hint() {
    const solution = solve(level, {
      fixed: draft.positions, limit: 1,
      excluded: Object.fromEntries(level.people.map(({ id }) => [id, draft.crossed])),
    }).solutions[0]
    if (!solution) {
      setFeedback({ kind: 'hint', message: 'As colocações e os X atuais não permitem uma solução. Confere as últimas marcações com as pistas e retira as que eram só hipóteses.' })
      return
    }
    const choices = level.people.filter(({ id }) => !draft.positions[id]).map((person) => ({
      person, candidates: clueCandidates(level, person, draft.positions, draft.crossed),
    })).sort((a, b) => a.candidates.length - b.candidates.length)
    const next = choices[0]
    if (!next) {
      setFeedback({ kind: 'hint', message: 'A reconstrução é compatível com as pistas. Observa a divisão da vítima: o seu único acompanhante é a pessoa a acusar.' })
      return
    }
    const { person, candidates } = next
    const cell = level.cells.find(({ id }) => id === solution.positions[person.id])!
    const messages = [
      `Começa por ${person.name}: ${person.clueText} Elimina as células incompatíveis com a pista e com as marcações atuais.`,
      candidates.length === 1 ? `As pistas de ${person.name}, a regra das linhas e colunas e os X deixam apenas uma célula: ${address(candidates[0])}.`
        : `Ao aplicar as pistas de ${person.name} às marcações atuais, sobram ${candidates.length} hipóteses: ${candidates.map(address).join(', ')}. Cruza-as com as pistas das restantes pessoas.`,
      `Ao cruzar todas as pistas, só ${address(cell)} permite completar o caso com ${person.name} nessa posição.`,
    ]
    setFeedback({ kind: 'hint', message: messages[Math.min(hintStep, 2)] })
    setHintStep((step) => Math.min(step + 1, 2))
  }
  function ask(action: 'clear' | 'restart') {
    setConfirmation(action)
    dialog.current?.showModal()
  }
  function reset() {
    onChange(confirmation === 'restart' ? blank() : { ...blank(), killer: draft.killer })
    setBoardMessage('')
    setFeedback(undefined)
    setHintStep(0)
    if (confirmation === 'restart') { setSelected(null); setMode('place') }
    dialog.current?.close()
  }

  return <>
    <div className="case-path">
      <button className="text-button" onClick={onArchive}><ArrowLeft size={15} /> Arquivo de casos</button>
      <span className="path-divider" />
      <span className="case-index">CASO {paperNumber(level.id)} / {levels.length}</span>
      <div className="case-pagination">
        <button className="icon-button" disabled={level.id === 1} onClick={() => onNavigate(level.id - 1)} aria-label="Caso anterior"><ChevronLeft size={18} /></button>
        <button className="icon-button" disabled={level.id === levels.length} onClick={() => onNavigate(level.id + 1)} aria-label="Caso seguinte"><ChevronRight size={18} /></button>
      </div>
    </div>
    <div className="case-heading">
      <div>
        <h1>{level.title}</h1>
        <div className="case-meta"><span><MapPin size={15} /> {level.location}</span><span className={`tag ${level.difficulty}`}>{difficultyLabels[level.difficulty]}</span>{level.id === 1 && <span className="tag tutorial">Tutorial</span>}</div>
      </div>
      <div className={`case-stamp ${draft.solved ? 'stamped' : ''}`}>{draft.solved ? <BadgeCheck size={18} /> : <Fingerprint size={18} />} {draft.solved ? 'CASO RESOLVIDO' : 'EM INVESTIGAÇÃO'}</div>
    </div>
    <p className="case-intro">{level.introduction}</p>
    <div className="workbench">
      <section className="sheet plant-sheet" aria-labelledby="plan-title">
        <div className="section-head">
          <div className="section-title"><span className="section-icon"><Grid2X2 size={20} /></span><div><h2 id="plan-title">Planta do crime</h2><p>{level.rows} × {level.columns} · {level.rooms.length} divisões</p></div></div>
          <span className="count"><strong>{positionCount}/{level.people.length}</strong> colocadas</span>
        </div>
        <div className="toolbar" role="group" aria-label="Ferramentas da planta">
          {tools.map(({ id, Icon, label }) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); setBoardMessage('') }}><Icon size={16} />{label}</button>)}
          <label className="autoblock" title="Marca automaticamente as células de linhas e colunas ocupadas">
            <input type="checkbox" checked={autoBlock} onChange={(event) => { setAutoBlock(event.target.checked); setBoardMessage('') }} /> Auto-bloqueio
          </label>
        </div>
        <div className="board-frame">
          <Board level={level} positions={draft.positions} crossed={draft.crossed} notes={draft.notes} blocked={blocked} selected={selected}
            onCell={(id) => updateCell(id)} onErase={(id) => updateCell(id, 'erase')} />
        </div>
        <div className="quick-people" role="group" aria-label="Selecionar pessoa">
          <span>{activePerson ? activePerson.name : 'Selecionar pessoa'}</span>
          {level.people.map((person) => <button key={person.id} title={person.name} aria-label={`Selecionar ${person.name}`} aria-pressed={selected === person.id} onClick={() => choose(person)}><Avatar person={person} /></button>)}
        </div>
        <p aria-live="polite" className={boardMessage ? 'feedback error board-message' : 'sr-only'}>{boardMessage}</p>
        <div className="board-foot">
          <span><Grid2X2 size={14} /> {level.rules?.uniqueRows === false || level.rules?.uniqueColumns === false
            ? `Neste caso pode haver mais de uma pessoa ${level.rules.uniqueRows === false && level.rules.uniqueColumns === false ? 'por linha e coluna' : level.rules.uniqueRows === false ? 'por linha' : 'por coluna'}.`
            : 'No máximo uma pessoa por linha e por coluna.'}</span>
          <button className="text-button" onClick={() => ask('clear')}><Eraser size={15} /> Limpar grelha</button>
        </div>
      </section>
      <section className="sheet people-sheet" aria-labelledby="people-title">
        <div className="section-head"><div className="section-title"><span className="section-icon"><FolderOpen size={20} /></span><div><h2 id="people-title">Dossiê de pistas</h2><p>{people.length} suspeitos · 1 vítima</p></div></div></div>
        {level.global.length > 0 && <div className="global-clues"><Search size={19} /><div><h3>Pistas do caso</h3>{level.global.map(({ text }, i) => <p key={i}>{text}</p>)}</div></div>}
        <div className="people-list">
          {people.map((person) => <PersonCard key={person.id} person={person} selected={selected} placed={!!draft.positions[person.id]} onChoose={choose} />)}
          <PersonCard person={victim} selected={selected} placed={!!draft.positions[victim.id]} onChoose={choose} />
        </div>
        <div className="verdict">
          <label htmlFor="killer"><Target size={19} /> O assassino é…</label>
          <select id="killer" value={draft.killer} onChange={(event) => {
            onChange({ ...draft, killer: event.target.value, solved: false })
            setFeedback(undefined)
          }}>
            <option value="">Seleciona um suspeito</option>
            {people.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
          </select>
          <div className="verdict-actions">
            <button className="primary" onClick={verify}><Check size={18} /> Verificar caso</button>
            <button className="secondary" onClick={hint}><Lightbulb size={17} /> {hintStep > 0 ? 'Próxima dica' : 'Dica'}</button>
          </div>
          <p aria-live="polite" className={feedback ? `feedback ${feedback.kind}` : 'verdict-note'}>
            {feedback?.message ?? (draft.solved ? 'Caso resolvido. O teu progresso está guardado.' : 'Confirma as posições e identifica quem estava a sós com a vítima.')}
          </p>
          {draft.solved && level.id < levels.length && <button className="text-button next-case" onClick={() => onNavigate(level.id + 1)}>Abrir próximo caso <ArrowRight size={16} /></button>}
        </div>
      </section>
    </div>
    <div className="desk-foot"><button className="text-button" onClick={() => ask('restart')}><RotateCcw size={15} /> Reiniciar caso</button></div>
    <dialog ref={dialog} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <div className="dialog-content">
        <h2>{confirmation === 'restart' ? 'Reiniciar o caso?' : 'Limpar a grelha?'}</h2>
        <p>{confirmation === 'restart' ? 'A investigação deste caso volta ao início. Os restantes casos ficam intactos.' : 'As posições, os X e as notas são apagados. A acusação é mantida.'}</p>
        <div className="verdict-actions"><button className="secondary" autoFocus onClick={() => dialog.current?.close()}>Cancelar</button>
          <button className="primary" onClick={reset}>{confirmation === 'restart' ? 'Reiniciar caso' : 'Limpar grelha'}</button></div>
      </div>
    </dialog>
  </>
}

function PersonCard({ person, selected, placed, onChoose }: {
  person: Person; selected: string | null; placed: boolean; onChoose: (person: Person) => void
}) {
  return <button className={`person-card ${person.role}`} aria-pressed={selected === person.id} onClick={() => onChoose(person)}>
    <Avatar person={person} />
    <span className="person-info">
      <span className="person-title"><strong>{person.name}</strong><span>{person.role === 'victim' ? 'Vítima' : person.gender === 'female' ? 'Suspeita' : 'Suspeito'}</span>{placed && <Check size={15} aria-label="Colocada na planta" />}</span>
      <span className="clue-text">{person.clueText}</span>
    </span>
  </button>
}

function CaseArchive({ drafts, solved, onOpen }: { drafts: Record<number, Draft>; solved: number; onOpen: (id: number) => void }) {
  const [difficulty, setDifficulty] = useState('all')
  const [progress, setProgress] = useState('all')
  const results = levels.filter((level) => (difficulty === 'all' || level.difficulty === difficulty)
    && (progress === 'all' || progress === status(drafts[level.id])))
  return <>
    <div className="archive-heading"><h1>Arquivo de casos</h1><p>Escolhe uma investigação. Podes retomar qualquer caso em curso.</p></div>
    <div className="archive-panel sheet">
      <div className="archive-meter"><div><strong>Progresso no arquivo</strong><span>{solved} de {levels.length} casos resolvidos</span></div><progress value={solved} max={levels.length} aria-label="Casos resolvidos" /></div>
      <div className="filters">
        <label>Dificuldade<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="all">Todas</option>{Object.entries(difficultyLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label>Estado<select value={progress} onChange={(event) => setProgress(event.target.value)}><option value="all">Todos</option>{Object.entries(statusLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <span aria-live="polite">{results.length} {results.length === 1 ? 'caso' : 'casos'}</span>
      </div>
      {results.length ? <ul className="case-list">{results.map((level) => <li key={level.id}>
        <button onClick={() => onOpen(level.id)}>
          <span className="archive-index">{paperNumber(level.id)}</span>
          <span className="archive-case"><strong>{level.title}</strong><small>{level.location} · {level.rows} × {level.columns}</small></span>
          <span className={`tag ${level.difficulty}`}>{difficultyLabels[level.difficulty]}</span>
          <span className={`archive-status ${status(drafts[level.id])}`}>{statusLabels[status(drafts[level.id])]}</span>
          <ArrowRight size={17} />
        </button>
      </li>)}</ul> : <p className="empty"><FolderOpen size={24} /> Nenhum caso corresponde a estes filtros. Experimenta outra dificuldade ou outro estado.</p>}
    </div>
  </>
}

function HowTo({ onBack }: { onBack: () => void }) {
  return <div className="guide">
    <button className="text-button" onClick={onBack}><ArrowLeft size={15} /> Voltar à investigação</button>
    <h1>Como jogar</h1>
    <p>Reconstrói a cena, uma pessoa de cada vez. Quando a planta estiver completa, identifica o único suspeito que estava na mesma divisão que a vítima.</p>
    <section className="sheet guide-sheet">
      <h2><BookOpen size={22} /> Ler o dossiê</h2>
      <p>As pistas de cada pessoa referem-se à sua posição. As pistas com lupa aplicam-se ao caso inteiro. Uma pessoa pode ocupar uma célula livre, uma cadeira, um tapete ou uma cama; os outros objetos impedem a colocação.</p>
      <h2><Grid2X2 size={22} /> Interpretar a planta</h2>
      <p>As paredes separam as divisões. Estar ao lado de um objeto significa estar numa célula imediatamente acima, abaixo, à esquerda ou à direita, na mesma divisão, salvo indicação em contrário. Uma janela assinala as células que tocam essa parede. As linhas contam-se de cima para baixo e as colunas da esquerda para a direita.</p>
      <p>Por norma, só cabe uma pessoa por linha e coluna. Os X automáticos mudam à medida que moves pessoas; os X manuais ficam até os retirares.</p>
      <h2><PencilLine size={22} /> Registar hipóteses</h2>
      <p>Seleciona uma pessoa e usa <strong>Colocar</strong> para a mover ou <strong>Notas</strong> para marcar possíveis posições com a sua inicial. Usa <strong>Excluir</strong> para marcar um X ou <strong>Apagar</strong> para limpar a célula. Na planta, as setas do teclado mudam de célula e Enter aplica a ferramenta escolhida.</p>
      <h2><Target size={22} /> Fechar o caso</h2>
      <p>Seleciona o suspeito e verifica a acusação. Se ficares bloqueado, começa pela primeira dica; cada pedido seguinte torna a dedução mais explícita. O progresso é guardado neste navegador.</p>
    </section>
  </div>
}
