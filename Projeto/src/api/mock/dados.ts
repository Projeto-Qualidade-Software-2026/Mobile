import type { Post, Usuario, UsuarioResumo } from '../tipos';

// Dados falsos compartilhados com o web (T-027). Toda conta usa a senha abaixo.
export const SENHA_MOCK = '123456';

// Login com este e-mail gera um token que expira em 1 minuto: serve para ver o 401 global.
export const EMAIL_TOKEN_CURTO = 'expira@teste.com';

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

export function resumo(usuario: Usuario): UsuarioResumo {
  const { id, nome, usuario: handle, avatarUrl } = usuario;
  return { id, nome, usuario: handle, avatarUrl };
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

export const posts: Post[] = Array.from({ length: 25 }, (_, i) => {
  const autor = usuarios[i % usuarios.length];
  return {
    id: `p${i + 1}`,
    autor: resumo(autor),
    texto: textos[i % textos.length],
    imagemUrl: i % 3 === 0 ? `https://picsum.photos/seed/post${i + 1}/600/600` : null,
    curtidas: [12, 3201, 45, 980, 15400, 7][i % 6],
    comentarios: [0, 14, 2, 230, 1200, 1][i % 6],
    curtidoPorMim: i % 4 === 0,
    criadoEm: haMinutos([0.5, 5, 120, 60 * 26, 60 * 24 * 10][i % 5] + i),
  };
});
