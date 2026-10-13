import type { Transporte } from '../transporte';
import { responder } from './servidor';

export interface ConfigMock {
  // Atraso artificial de cada resposta.
  atrasoMs: number;
  // Probabilidade (0 a 1) de uma requisicao falhar sem motivo aparente.
  taxaFalha: number;
}

const config: ConfigMock = {
  atrasoMs: 600,
  taxaFalha: Number(process.env.EXPO_PUBLIC_MOCK_TAXA_FALHA) || 0,
};

export function configurarMock(parcial: Partial<ConfigMock>): void {
  Object.assign(config, parcial);
}

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

export const transporteMock: Transporte = async (requisicao) => {
  // Sem atraso, nem agenda timer (testes com fake timers travariam esperando).
  if (config.atrasoMs > 0) await esperar(config.atrasoMs);

  if (Math.random() < config.taxaFalha) {
    // Metade das falhas imita queda de rede (fetch rejeita), metade um 500 do servidor.
    if (Math.random() < 0.5) throw new TypeError('Network request failed');
    return {
      status: 500,
      corpo: { erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro no servidor. Tente novamente.' } },
    };
  }

  // Copia o corpo como se tivesse passado por JSON, para ninguem mutar os dados do mock.
  const resposta = responder(requisicao);
  return { status: resposta.status, corpo: JSON.parse(JSON.stringify(resposta.corpo)) };
};
