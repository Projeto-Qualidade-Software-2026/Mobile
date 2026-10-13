// Formatacao so de tela: a API manda ISO 8601 e inteiros, o cliente deixa legivel.

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// "agora", "5min", "2h", "3d"; a partir de 7 dias, a data ("12 mar", ou "12 mar 2024" em outro ano).
export function tempoRelativo(iso: string, agora: Date = new Date()): string {
  const data = new Date(iso);
  const segundos = Math.max(0, Math.floor((agora.getTime() - data.getTime()) / 1000));

  if (segundos < 60) return 'agora';
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `${minutos}min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `${horas}h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `${dias}d`;

  const diaMes = `${data.getDate()} ${MESES[data.getMonth()]}`;
  return data.getFullYear() === agora.getFullYear() ? diaMes : `${diaMes} ${data.getFullYear()}`;
}

// Trunca em vez de arredondar para nunca exibir mais do que o valor real (1999 -> "1,9 mil").
function comUmaCasa(valor: number): string {
  const truncado = Math.trunc(valor * 10) / 10;
  return Number.isInteger(truncado) ? String(truncado) : truncado.toFixed(1).replace('.', ',');
}

// 950 -> "950", 3201 -> "3,2 mil", 1250000 -> "1,2 mi", 2000000000 -> "2 bi".
export function formatarContagem(valor: number): string {
  const absoluto = Math.abs(valor);
  if (absoluto < 1_000) return String(valor);
  if (absoluto < 1_000_000) return `${comUmaCasa(valor / 1_000)} mil`;
  if (absoluto < 1_000_000_000) return `${comUmaCasa(valor / 1_000_000)} mi`;
  return `${comUmaCasa(valor / 1_000_000_000)} bi`;
}
