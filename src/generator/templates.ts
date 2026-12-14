import type { ObjectKind } from '../engine/model'

export type MapTemplate = {
  scene: string
  rooms: readonly string[]
  furniture: readonly ObjectKind[]
  blockers: readonly ObjectKind[]
  cases: readonly CaseCopy[]
}

type CaseCopy = [title: string, location: string, introduction: string]

export const templates: readonly MapTemplate[] = [
  {
    scene: 'house',
    rooms: ['Sala de Estar', 'Cozinha', 'Escritório', 'Quarto', 'Despensa', 'Sala de Jantar', 'Vestíbulo', 'Marquise', 'Biblioteca'],
    furniture: ['chair', 'rug', 'bed'],
    blockers: ['plant', 'tv', 'table', 'shelf'],
    cases: [
      ['O Silêncio da Casa', 'Moradia · Lisboa', 'A casa ficou em silêncio. Começa por ler os depoimentos: descobre onde estava cada pessoa e quem ficou a sós com a vítima.'],
      ['Um Lugar à Mesa', 'Solar · Ponte de Lima', 'O jantar acabou antes da sobremesa. Na sala ninguém admite ter ouvido a porta.'],
      ['A Carta no Aparador', 'Casa de Família · Santarém', 'A família reuniu-se para abrir uma carta antiga. A vítima nunca chegou a lê-la.'],
      ['As Portadas Fechadas', 'Quinta · Reguengos de Monsaraz', 'A tempestade fechou os caminhos e isolou a quinta. Dentro de casa, as versões começaram a divergir.'],
      ['A Herança da Marquise', 'Palacete · Vila Viçosa', 'A casa só voltaria a abrir quando os herdeiros assinassem o inventário. A última assinatura ficou por fazer.'],
    ],
  },
  {
    scene: 'theater',
    rooms: ['Palco', 'Camarim', 'Plateia', 'Foyer', 'Bastidores', 'Bilheteira', 'Oficina de Cenários', 'Cabina de Luz', 'Sala de Ensaio'],
    furniture: ['chair', 'chair', 'rug'],
    blockers: ['box', 'table', 'shelf', 'plant'],
    cases: [
      ['A Última Deixa', 'Teatro · Setúbal', 'O ensaio terminou com um silêncio que não estava no guião. Só a companhia tinha ficado no edifício.'],
      ['Bilhete para Lugar Nenhum', 'Cine-Teatro · Évora', 'O espetáculo esgotou, mas na primeira fila sobrou um bilhete. A vítima esperava por alguém nos bastidores.'],
      ['O Ensaio sem Luz', 'Teatro Municipal · Bragança', 'A luz de cena apagou-se a meio de uma fala. Quando voltou, ninguém quis dizer de onde vinha.'],
      ['A Terceira Campainha', 'Coliseu · Porto', 'Os técnicos ouviram as três campainhas de chamada. O espetáculo, porém, não estava em cartaz.'],
      ['A Noite dos Figurantes', 'Teatro de Ópera · Lisboa', 'Com a companhia titular em digressão, os figurantes tinham o teatro para si. A estreia nunca aconteceu.'],
    ],
  },
  {
    scene: 'library',
    rooms: ['Sala de Leitura', 'Reservados', 'Balcão de Empréstimos', 'Hemeroteca', 'Depósito', 'Sala Infantil', 'Gabinete', 'Sala dos Mapas', 'Arquivo Sonoro'],
    furniture: ['chair', 'chair', 'rug'],
    blockers: ['shelf', 'table', 'plant', 'box'],
    cases: [
      ['O Leitor da Meia-Noite', 'Biblioteca · Coimbra', 'Na primeira noite de horário alargado, um cartão ficou esquecido no balcão. O respetivo leitor nunca saiu do edifício.'],
      ['A Página por Dobrar', 'Biblioteca Municipal · Leiria', 'A vítima anotou a cota de um livro sem indicar o autor. Entre as prateleiras surgiu um exemplar aberto nessa página.'],
      ['O Livro das Margens', 'Biblioteca Pública · Braga', 'As anotações à margem de um livro antigo atraíram cinco pedidos de consulta no mesmo dia. O bibliotecário marcou uma reunião.'],
      ['O Índice Rasurado', 'Biblioteca Histórica · Mafra', 'Uma linha desaparecera do índice do catálogo. A pessoa que reparou na rasura não voltou à sua mesa.'],
      ['O Manuscrito de Vidro', 'Biblioteca · Ponta Delgada', 'O manuscrito chegou numa caixa de vidro. À hora da apresentação, a chave tinha mudado de mãos.'],
    ],
  },
  {
    scene: 'station',
    rooms: ['Sala de Espera', 'Bilheteira', 'Cais', 'Gabinete do Chefe', 'Sala dos Relógios', 'Armazém', 'Passagem', 'Cafetaria', 'Sala de Sinalização'],
    furniture: ['chair', 'chair', 'rug'],
    blockers: ['box', 'table', 'plant', 'shelf'],
    cases: [
      ['O Comboio que Não Partiu', 'Estação · Entroncamento', 'A partida foi cancelada sem aviso. Na sala de espera, o relógio continuou a marcar a hora certa.'],
      ['A Mala no Cais', 'Estação · Vilar Formoso', 'A mala ficou no cais depois da última chegada. A vítima tinha prometido vir buscá-la pessoalmente.'],
      ['A Hora do Sinal Vermelho', 'Estação · Mirandela', 'A via ficou fechada por causa do nevoeiro. A notícia correu pela estação antes de chegar ao altifalante.'],
      ['O Ramal Esquecido', 'Apeadeiro · Tua', 'A cerimónia de reabertura juntou gente que não se via há anos. Alguém apareceu com uma chave da estação antiga.'],
      ['O Último Horário', 'Estação Central · Aveiro', 'O novo horário entraria em vigor ao amanhecer. Um dos funcionários encontrou no quadro uma partida que não constava da folha oficial.'],
    ],
  },
  {
    scene: 'bookshop',
    rooms: ['Montra', 'Balcão', 'Alfarrábios', 'Pátio', 'Papelaria', 'Arrecadação', 'Sala de Autógrafos', 'Canto de Leitura', 'Gabinete'],
    furniture: ['rug', 'chair', 'chair'],
    blockers: ['shelf', 'box', 'plant', 'table'],
    cases: [
      ['O Preço da Dedicatória', 'Alfarrabista · Porto', 'Uma dedicatória fez subir o preço de um livro. Nem todos reconheciam a assinatura, mas muitos a queriam comprar.'],
      ['A Montra Vazia', 'Livraria · Óbidos', 'Na manhã da feira, a montra ficou por montar. A livreira tinha combinado receber uma visita antes da abertura.'],
      ['O Que Sobrou do Leilão', 'Alfarrabista · Vila Real', 'Todos os lotes foram vendidos, exceto o último. A vítima voltou à loja para falar em privado com o leiloeiro.'],
      ['Um Exemplar a Mais', 'Livraria · Guimarães', 'A edição tinha apenas cem exemplares numerados. À hora do fecho, havia cento e um no inventário.'],
      ['A Livraria do Fim da Rua', 'Livraria · Funchal', 'Na véspera de entregar as chaves, reuniram-se os leitores habituais. A vítima trouxera um livro pela primeira vez em vinte anos.'],
    ],
  },
  {
    scene: 'museum',
    rooms: ['Galeria', 'Receção', 'Reserva', 'Oficina de Restauro', 'Sala de Exposição', 'Claustro', 'Sala de Projeção', 'Terraço', 'Gabinete do Curador'],
    furniture: ['rug', 'chair', 'chair'],
    blockers: ['rock', 'table', 'box', 'shelf', 'plant'],
    cases: [
      ['A Moldura sem Quadro', 'Museu · Viseu', 'Havia uma moldura vazia na inauguração. A responsável pela montagem garantia que fazia parte da exposição.'],
      ['O Retrato de Perfil', 'Museu · Angra do Heroísmo', 'O retrato fora emprestado sob condição de não ser fotografado. Na abertura, alguém ouviu o disparo de uma máquina.'],
      ['As Chaves da Reserva', 'Museu · Peniche', 'As chaves da reserva desapareceram durante uma visita privada. Quem as devolveu não explicou onde as encontrou.'],
      ['A Vitrine das Horas', 'Museu · Tomar', 'Todos os relógios da vitrine indicavam horas diferentes. Na visita de teste, só um deles chegou a tocar.'],
      ['Inventário do Invisível', 'Museu de Arte · Matosinhos', 'Uma nova obra foi inventariada sem nunca ter passado pela entrada. A curadora chamou a equipa para rever os registos.'],
    ],
  },
  {
    scene: 'greenhouse',
    rooms: ['Estufa Fria', 'Viveiro', 'Orquidário', 'Antecâmara', 'Sala de Sementes', 'Arrecadação', 'Pátio das Aromáticas', 'Jardim de Inverno', 'Gabinete'],
    furniture: ['chair', 'rug', 'chair'],
    blockers: ['plant', 'plant', 'rock', 'box', 'table'],
    cases: [
      ['A Estufa Depois da Chuva', 'Jardim Botânico · Lisboa', 'A chuva afastou os visitantes da estufa. Lá dentro, a vítima ficou para a contagem das plantas.'],
      ['O Viveiro sem Etiquetas', 'Viveiro · Monchique', 'De manhã, as etiquetas tinham sido trocadas. A jardineira chamou quem estivera no viveiro na noite anterior.'],
      ['Uma Flor Fora de Época', 'Jardim Botânico · Coimbra', 'A floração não devia começar antes da primavera. A notícia reuniu os curiosos na estufa antes do horário de visitas.'],
      ['O Segredo das Sementes', 'Estufa · Furnas', 'O envelope na sala de sementes tinha um selo por romper. A vítima esperava a chegada de um visitante para o abrir.'],
      ['O Jardim Sob Vidro', 'Estufa Histórica · Sintra', 'No fim da visita ao jardim, o grupo ficou retido na estufa pelo vento forte. Só depois de o vento abrandar deram pela falta da vítima.'],
    ],
  },
  {
    scene: 'hotel',
    rooms: ['Receção', 'Salão', 'Quarto', 'Bar', 'Copa', 'Lavandaria', 'Corredor', 'Sala de Reuniões', 'Varanda'],
    furniture: ['bed', 'rug', 'chair'],
    blockers: ['plant', 'tv', 'table', 'box', 'shelf'],
    cases: [
      ['A Chave no Balcão', 'Hotel · Caldas da Rainha', 'O hóspede devolveu a chave antes de fazer as malas. O funcionário da receção foi a última pessoa a vê-lo entrar.'],
      ['A Campainha do Quarto', 'Pensão · Lamego', 'A campainha de um quarto desocupado tocou duas vezes. A dona da pensão reuniu os poucos hóspedes que ali estavam.'],
      ['O Registo das Madrugadas', 'Hotel · Figueira da Foz', 'Uma entrada apareceu no livro de hóspedes depois de fechado o balcão. O porteiro não reconheceu a letra.'],
      ['A Varanda sobre o Rio', 'Pousada · Peso da Régua', 'O pequeno-almoço foi servido na varanda apesar das nuvens. Ninguém tocou na chávena reservada para a vítima.'],
      ['O Hotel Fora de Época', 'Hotel · Sagres', 'O hotel fechara ao público para o inverno. À hora do jantar, nenhum dos funcionários admitiu ter posto mais um lugar à mesa.'],
    ],
  },
  {
    scene: 'archive',
    rooms: ['Consulta', 'Depósito', 'Sala de Digitalização', 'Gabinete', 'Receção', 'Sala de Registos', 'Reserva', 'Sala dos Selos', 'Oficina de Conservação'],
    furniture: ['chair', 'chair', 'rug'],
    blockers: ['box', 'shelf', 'box', 'table', 'plant'],
    cases: [
      ['A Caixa sem Número', 'Arquivo · Beja', 'Na conferência do inventário, sobrou uma caixa sem número. A vítima pediu que ninguém a abrisse antes do fim do turno.'],
      ['A Segunda Via', 'Arquivo Distrital · Guarda', 'A fotocópia e o original não batiam certo. A reunião para esclarecer a diferença acabou sem ata.'],
      ['O Selo Tropeçado', 'Arquivo Histórico · Alcobaça', 'Um selo de lacre apareceu no chão da sala de consulta. O envelope a que pertencia não constava da requisição.'],
      ['O Dia que Falta', 'Arquivo Municipal · Chaves', 'Um livro inteiro fora catalogado sem o registo de um feriado. A vítima descobriu que nesse dia o edifício abrira.'],
      ['O Arquivo Submerso', 'Arquivo · Vila do Conde', 'As caixas danificadas pela cheia estavam a ser recuperadas. De uma delas caíram dois registos com o mesmo selo.'],
    ],
  },
  {
    scene: 'lighthouse',
    rooms: ['Lanterna', 'Sala dos Faroleiros', 'Oficina', 'Pátio', 'Sala de Máquinas', 'Armazém', 'Observatório', 'Cozinha', 'Corredor da Escada'],
    furniture: ['chair', 'rug', 'chair'],
    blockers: ['rock', 'box', 'table', 'shelf'],
    cases: [
      ['A Luz Entre as Ondas', 'Farol · Nazaré', 'O feixe falhou durante uma noite de mar agitado. Quando a luz voltou, faltava alguém na sala dos faroleiros.'],
      ['A Maré Não Espera', 'Farol · Cacilhas', 'O último barco saiu sem o visitante que ali deixara. Quem ficou no farol teve de esperar pela maré seguinte.'],
      ['O Cabo da Vigília', 'Farol · Cabo Carvoeiro', 'A equipa preparava a primeira vigília do ano. Alguém encontrou na oficina um casaco que não reconheceu.'],
      ['O Feixe nas Brumas', 'Farol · Flores', 'O nevoeiro trouxe para dentro todos os que estavam no pátio. Após a limpeza da lanterna, as versões já não coincidiam.'],
      ['Quando a Luz Falha', 'Farol · Cabo Sardão', 'A lanterna apagou-se no momento em que o navio passou o cabo. O turno da noite foi chamado para explicar a falha.'],
    ],
  },
]

export const names = {
  female: ['Inês', 'Marta', 'Joana', 'Lurdes', 'Beatriz', 'Leonor', 'Catarina', 'Teresa', 'Clara', 'Madalena', 'Sofia', 'Amélia', 'Rita', 'Salomé', 'Sara', 'Luísa', 'Ema', 'Mariana', 'Matilde', 'Filipa', 'Patrícia', 'Fátima', 'Laura', 'Helena', 'Carolina', 'Raquel', 'Mafalda', 'Cláudia', 'Francisca', 'Isabel'],
  male: ['Rui', 'Tomás', 'Duarte', 'Manuel', 'Diogo', 'Vasco', 'João', 'Afonso', 'Pedro', 'Ricardo', 'André', 'Gonçalo', 'José', 'Miguel', 'Nuno', 'Tiago', 'Artur', 'Bernardo', 'Dinis', 'Guilherme', 'Henrique', 'Hugo', 'Jorge', 'Luís', 'Martim', 'Paulo', 'Rodrigo', 'Salvador', 'Simão', 'Vicente'],
} as const
