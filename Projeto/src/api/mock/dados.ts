import type {
  Amizade,
  AutorPost,
  Comentario,
  MotivoReprovacao,
  Noticia,
  Post,
  TipoNotificacao,
  Usuario,
} from '../tipos';

// Dados falsos compartilhados com o web. Toda conta usa a senha abaixo.
export const SENHA_MOCK = '12345678';

// Login com este e-mail gera um token que expira em 1 minuto: serve para ver o 401 global.
export const EMAIL_TOKEN_CURTO = 'expira@teste.com';

// Moderacao falsa de POST /postagens: um post contendo uma destas palavras e reprovado
// com o motivo indicado; contendo GATILHO_MODERACAO_INDISPONIVEL, responde 503.
export const PALAVRAS_REPROVADAS: Record<string, MotivoReprovacao> = {
  matar: 'violencia',
  odeio: 'odio',
  idiota: 'assedio',
  bomba: 'conteudo_perigoso',
  spam: 'outro',
};
export const GATILHO_MODERACAO_INDISPONIVEL = '#indisponivel';

// Mesmo formato do back (GET /perfil), mais o que so o mock conhece: foto e os campos
// do perfil do prototipo (curso, ano, bio, seguidores). PENDENTE no contrato do back.
export interface UsuarioMock extends Usuario {
  avatarUrl: string | null;
  curso: string | null;
  ano: string | null;
  bio: string;
  seguidores: number;
  seguindo: number;
}

export const usuarios: UsuarioMock[] = [
  {
    id: 1,
    nome: 'Ana Souza',
    identificador_publico: 'anasouza',
    email: 'ana@teste.com',
    avatarUrl: 'https://i.pravatar.cc/150?img=47',
    curso: 'Direito',
    ano: '4o Ano',
    bio: 'Designer e fotografa nas horas vagas.',
    seguidores: 3201,
    seguindo: 180,
  },
  {
    id: 2,
    nome: 'Bruno Lima',
    identificador_publico: 'brunolima',
    email: 'bruno@teste.com',
    avatarUrl: 'https://i.pravatar.cc/150?img=12',
    curso: 'Engenharia Civil',
    ano: '3o Ano',
    bio: 'Dev front-end.',
    seguidores: 1250000,
    seguindo: 312,
  },
  {
    id: 3,
    nome: 'Carla Mendes',
    identificador_publico: 'carlamendes',
    email: EMAIL_TOKEN_CURTO,
    avatarUrl: null,
    curso: 'Medicina',
    ano: '2o Ano',
    bio: '',
    seguidores: 87,
    seguindo: 95,
  },
  {
    id: 4,
    nome: 'Diego Rocha',
    identificador_publico: 'diegorocha',
    email: 'diego@teste.com',
    avatarUrl: 'https://i.pravatar.cc/150?img=33',
    curso: 'Administracao',
    ano: '5o Ano',
    bio: '',
    seguidores: 410,
    seguindo: 220,
  },
  {
    id: 5,
    nome: 'Elisa Prado',
    identificador_publico: 'elisaprado',
    email: 'elisa@teste.com',
    avatarUrl: 'https://i.pravatar.cc/150?img=5',
    curso: 'Docente',
    ano: 'Professora',
    bio: '',
    seguidores: 52,
    seguindo: 61,
  },
];

// Amizades no formato do back. Vistas pela Ana (1): Bruno aceita, Carla mandou
// solicitacao para ela (pendente recebida), ela mandou para o Diego (pendente
// enviada), Elisa nenhuma.
const criadaEm = new Date(Date.now() - 3 * 24 * 60 * 60_000).toISOString();
const amizade = (
  id: number,
  solicitante_id: number,
  destinatario_id: number,
  status: Amizade['status'],
): Amizade => ({ id, solicitante_id, destinatario_id, status, created_at: criadaEm, updated_at: criadaEm });

export const amizades: Amizade[] = [
  amizade(1, 1, 2, 'aceita'),
  amizade(2, 3, 1, 'pendente'),
  amizade(3, 1, 4, 'pendente'),
];

// Autor como aparece em posts, comentarios, conversas e notificacoes.
export function autor(usuario: UsuarioMock): AutorPost {
  return {
    id: usuario.id,
    nome: usuario.nome,
    usuario: usuario.identificador_publico,
    avatar_url: usuario.avatarUrl,
    curso: usuario.curso,
  };
}

const MINUTO = 60_000;
const agora = Date.now();
const haMinutos = (minutos: number) => new Date(agora - minutos * MINUTO).toISOString();

const textos = [
  'Por do sol de hoje ficou incrivel',
  'Alguem recomenda um livro bom pra ler no fim de semana?',
  'Primeiro dia no novo emprego!',
  'Cafe e codigo, a combinacao perfeita',
  'Treino concluido',
  'Saudades dessa viagem',
];

// Video publico de exemplo para ver o player funcionando no mock.
const VIDEO_EXEMPLO =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

// A cada 3 posts um tem foto; o quinto tem video.
function midiaDoPost(i: number): Post['midia'] {
  if (i === 4) return { tipo: 'video', url: VIDEO_EXEMPLO };
  if (i % 3 === 0) return { tipo: 'imagem', url: `https://picsum.photos/seed/post${i + 1}/800/500` };
  return null;
}

// Ja ordenadas como o feed exige: mais recentes primeiro.
export const posts: Post[] = Array.from({ length: 25 }, (_, i) => ({
  id: i + 1,
  autor: autor(usuarios[i % usuarios.length]),
  conteudo: textos[i % textos.length],
  curtidas: [12, 3201, 45, 980, 15400, 7][i % 6],
  comentarios: [0, 14, 2, 230, 1200, 1][i % 6],
  curtido_por_mim: i % 4 === 0,
  midia: midiaDoPost(i),
  criado_em: haMinutos([0.5, 5, 120, 60 * 26, 60 * 24 * 10][i % 5] + i),
})).sort((a, b) => b.criado_em.localeCompare(a.criado_em));

const textosComentario = [
  'Muito bom!',
  'Concordo totalmente.',
  'Obrigada por compartilhar!',
  'Alguem sabe mais sobre isso?',
  'Que legal, parabens!',
];

// Comentarios de cada post, gerados na primeira leitura para bater com post.comentarios.
// Ficam em ordem crescente de data, entre a criacao do post e agora.
const comentariosPorPost = new Map<number, Comentario[]>();

export function comentariosDe(post: Post): Comentario[] {
  let lista = comentariosPorPost.get(post.id);
  if (!lista) {
    const inicio = new Date(post.criado_em).getTime();
    const passo = (Date.now() - inicio) / (post.comentarios + 1);
    lista = Array.from({ length: post.comentarios }, (_, k) => ({
      id: post.id * 10_000 + k + 1,
      autor: autor(usuarios[(post.id + k) % usuarios.length]),
      conteudo: textosComentario[k % textosComentario.length],
      criado_em: new Date(inicio + passo * (k + 1)).toISOString(),
    }));
    comentariosPorPost.set(post.id, lista);
  }
  return lista;
}

// Conversas do mock (entre dois usuarios). lidaAte guarda, por usuario, o id da
// ultima mensagem que ele leu: as do outro depois dela contam como nao lidas.
export interface MensagemMock {
  id: number;
  autor: number;
  conteudo: string;
  midia: { tipo: 'imagem' | 'video'; url: string } | null;
  criado_em: string;
}

export interface ConversaMock {
  id: number;
  participantes: [number, number];
  mensagens: MensagemMock[];
  lidaAte: Record<number, number>;
}

let proximoIdMensagem = 1;

export function novoIdMensagem(): number {
  return proximoIdMensagem++;
}

function mensagens(linhas: [autor: number, conteudo: string, haMinutos: number][]): MensagemMock[] {
  return linhas.map(([autorId, conteudo, minutos]) => ({
    id: novoIdMensagem(),
    autor: autorId,
    conteudo,
    midia: null,
    criado_em: haMinutos(minutos),
  }));
}

const frasesAntigas = [
  'Voce viu o cronograma novo?',
  'Vi sim, a prova mudou de data.',
  'Bom saber, obrigado!',
  'Me manda o resumo depois?',
  'Mando sim.',
  'Valeu!',
];

// Historico antigo da conversa com o Bruno: o bastante para paginar (mais de 30).
const historicoBruno: [number, string, number][] = Array.from({ length: 36 }, (_, i) => [
  i % 2 === 0 ? 1 : 2,
  frasesAntigas[i % frasesAntigas.length],
  60 * 24 * 7 - i * 30,
]);

const conversaBruno = mensagens([
  ...historicoBruno,
  [1, 'Oi Bruno! Voce vai a aula de hoje?', 50],
  [2, 'Oi Ana! Vou sim. Podemos estudar juntos depois?', 45],
  [1, 'Claro! Vamos as 14h na biblioteca?', 43],
  [2, 'Tudo certo! Nos vemos na biblioteca.', 10],
  [2, 'Leva o livro de calculo!', 9],
]);

const conversaCarla = mensagens([
  [1, 'Carla! Vi que voce foi ao plantao. Como foi?', 130],
  [3, 'Foi incrivel! Aprendi muito sobre triagem.', 125],
  [3, 'Amei o TCC! Quando voce defende?', 120],
]);

const conversaDiego = mensagens([
  [1, 'Diego, tenho uma duvida sobre o trabalho.', 60 * 25],
  [4, 'Claro! Pode mandar.', 60 * 24 + 30],
  [1, 'Ate semana que vem!', 60 * 24],
]);

const ultimoId = (lista: MensagemMock[], antes = 0) => lista[lista.length - 1 - antes].id;

export const conversas: ConversaMock[] = [
  {
    id: 1,
    participantes: [1, 2],
    mensagens: conversaBruno,
    // Ana nao leu as duas ultimas do Bruno.
    lidaAte: { 1: ultimoId(conversaBruno, 2), 2: ultimoId(conversaBruno) },
  },
  {
    id: 2,
    participantes: [1, 3],
    mensagens: conversaCarla,
    lidaAte: { 1: ultimoId(conversaCarla), 3: ultimoId(conversaCarla) },
  },
  {
    id: 3,
    participantes: [1, 4],
    mensagens: conversaDiego,
    lidaAte: { 1: ultimoId(conversaDiego), 4: ultimoId(conversaDiego, 1) },
  },
];

// Noticias da universidade. As cinco primeiras sao as do prototipo do Figma; as
// demais, mais antigas, existem para a lista ter mais de uma pagina.
const imagemNoticia = (id: string) =>
  `https://images.unsplash.com/${id}?w=700&h=380&fit=crop&auto=format`;

export const noticias: Noticia[] = [
  {
    id: 1,
    titulo: 'Toledo Prudente abre inscricoes para Iniciacao Cientifica 2026',
    resumo:
      'As inscricoes para o PIBIC 2026 estao abertas ate 30 de setembro. Sao 150 vagas com bolsas de R$ 600/mes para alunos de todos os cursos.',
    imagem_url: imagemNoticia('photo-1523050854058-8df90110c9f1'),
    categoria: 'Pesquisa',
    publicado_em: '2026-09-02T12:00:00Z',
  },
  {
    id: 2,
    titulo: 'Semana Academica 2026 tera mais de 80 palestras e workshops',
    resumo:
      'O evento ocorre de 15 a 20 de setembro e contara com especialistas nacionais e internacionais em diversas areas.',
    imagem_url: imagemNoticia('photo-1540575467063-178a50c2df87'),
    categoria: 'Eventos',
    publicado_em: '2026-09-01T12:00:00Z',
  },
  {
    id: 3,
    titulo: 'Biblioteca amplia acervo digital com 50 mil novos titulos',
    resumo:
      'A biblioteca virtual da Toledo Prudente agora conta com mais de 200 mil titulos disponiveis gratuitamente.',
    imagem_url: null,
    categoria: 'Biblioteca',
    publicado_em: '2026-08-29T12:00:00Z',
  },
  {
    id: 4,
    titulo: 'Alunos de Medicina conquistam 1o lugar no Congresso Paulista de Saude',
    resumo:
      'Equipe venceu a categoria de pesquisa clinica com trabalho inovador sobre diabetes tipo 2 em populacoes jovens.',
    imagem_url: imagemNoticia('photo-1576091160550-2173dba999ef'),
    categoria: 'Conquistas',
    publicado_em: '2026-08-27T12:00:00Z',
  },
  {
    id: 5,
    titulo: 'Nova parceria amplia estagios remunerados para Direito',
    resumo:
      'Mais de 30 vagas de estagio disponiveis para estudantes do 4o ao 5o ano a partir de outubro.',
    imagem_url: null,
    categoria: 'Estagios',
    publicado_em: '2026-08-25T12:00:00Z',
  },
  ...[
    ['Inscricoes abertas para monitoria do segundo semestre', 'Eventos'],
    ['Laboratorio de Engenharia recebe novos equipamentos', 'Conquistas'],
    ['Biblioteca estende horario durante a semana de provas', 'Biblioteca'],
    ['Grupo de pesquisa em Direito Digital abre vagas', 'Pesquisa'],
    ['Feira de estagios reune 40 empresas no campus', 'Estagios'],
    ['Calouros participam de acolhimento com tour pelo campus', 'Eventos'],
    ['Revista cientifica da Toledo recebe artigos ate novembro', 'Pesquisa'],
  ].map(([titulo, categoria], i) => ({
    id: 6 + i,
    titulo,
    resumo: 'Confira os detalhes no portal do aluno e fique atento aos prazos.',
    imagem_url: null,
    categoria,
    publicado_em: new Date(Date.UTC(2026, 7, 20 - i * 3, 12)).toISOString(),
  })),
];

// Notificacoes do mock, por destinatario. As da Ana seguem o prototipo do Figma
// (sem "republicou", descartado); as duas primeiras ainda nao foram lidas.
export interface NotificacaoMock {
  id: number;
  para: number;
  de: number;
  tipo: TipoNotificacao;
  texto: string;
  criado_em: string;
  lida: boolean;
  post_id: number | null;
}

// Posts reais do mock para as notificacoes apontarem: um da Ana e um da Carla.
const postDaAna = posts.find((p) => p.autor.usuario === 'anasouza')!.id;
const postDaCarla = posts.find((p) => p.autor.usuario === 'carlamendes')!.id;

export const notificacoes: NotificacaoMock[] = [
  {
    id: 1,
    para: 1,
    de: 2,
    tipo: 'curtida',
    texto: 'curtiu sua publicacao.',
    criado_em: haMinutos(5),
    lida: false,
    post_id: postDaAna,
  },
  {
    id: 2,
    para: 1,
    de: 4,
    tipo: 'comentario',
    texto: 'comentou: "Parabens, Ana! Excelente trabalho."',
    criado_em: haMinutos(60 * 23),
    lida: false,
    post_id: postDaAna,
  },
  {
    id: 3,
    para: 1,
    de: 5,
    tipo: 'seguir',
    texto: 'comecou a seguir voce.',
    criado_em: haMinutos(60 * 24 * 2),
    lida: true,
    post_id: null,
  },
  {
    id: 4,
    para: 1,
    de: 3,
    tipo: 'mencao',
    texto: 'mencionou voce em uma publicacao.',
    criado_em: haMinutos(60 * 24 * 3),
    lida: true,
    post_id: postDaCarla,
  },
];
