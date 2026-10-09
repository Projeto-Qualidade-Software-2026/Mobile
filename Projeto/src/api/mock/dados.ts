import type { AutorPost, Comentario, MotivoReprovacao, Post, Usuario } from '../tipos';

// Dados falsos compartilhados com o web (T-027). Toda conta usa a senha abaixo.
export const SENHA_MOCK = '123456';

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

export const usuarios: Usuario[] = [
  {
    id: 'u1',
    nome: 'Ana Souza',
    usuario: 'anasouza',
    email: 'ana@teste.com',
    avatarUrl: 'https://i.pravatar.cc/150?img=47',
    bio: 'Designer e fotografa nas horas vagas.',
    seguidores: 3201,
    seguindo: 180,
    publicacoes: 42,
  },
  {
    id: 'u2',
    nome: 'Bruno Lima',
    usuario: 'brunolima',
    email: 'bruno@teste.com',
    avatarUrl: 'https://i.pravatar.cc/150?img=12',
    bio: 'Dev front-end.',
    seguidores: 1250000,
    seguindo: 312,
    publicacoes: 518,
  },
  {
    id: 'u3',
    nome: 'Carla Mendes',
    usuario: 'carlamendes',
    email: EMAIL_TOKEN_CURTO,
    avatarUrl: null,
    bio: '',
    seguidores: 87,
    seguindo: 95,
    publicacoes: 3,
  },
];

// No contrato do feed o id do autor e numerico ("u1" -> 1).
export function autor(usuario: Usuario): AutorPost {
  const { id, nome, usuario: handle, avatarUrl } = usuario;
  return { id: Number(id.slice(1)), nome, usuario: handle, avatar_url: avatarUrl };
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

// Ja ordenadas como o feed exige: mais recentes primeiro.
export const posts: Post[] = Array.from({ length: 25 }, (_, i) => ({
  id: i + 1,
  autor: autor(usuarios[i % usuarios.length]),
  conteudo: textos[i % textos.length],
  curtidas: [12, 3201, 45, 980, 15400, 7][i % 6],
  comentarios: [0, 14, 2, 230, 1200, 1][i % 6],
  curtido_por_mim: i % 4 === 0,
  imagem_url: i % 3 === 0 ? `https://picsum.photos/seed/post${i + 1}/800/500` : null,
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
