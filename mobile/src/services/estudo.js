const SITUACOES = new Set(['pendente_revisao', 'iniciar_estudo', 'estudada']);

export function validarAnotacao({ texto, situacao = 'pendente_revisao', id_materias }) {
  const limpo = texto?.trim();
  if (!limpo || [...limpo].length > 10000) throw new Error('Informe uma anotação com até 10.000 caracteres.');
  if (!SITUACOES.has(situacao)) throw new Error('Selecione uma situação válida.');
  if (!Number.isInteger(id_materias) || id_materias < 1) throw new Error('Selecione uma matéria.');
  return { texto: limpo, situacao, id_materias };
}

export async function consultarAnotacoes(api, { idMateria, signal } = {}) {
  const query = idMateria ? `?id_materias=${idMateria}` : '';
  const lista = await api(`/api/anotacoes${query}`, { signal });
  if (!Array.isArray(lista)) throw new Error('A API devolveu uma lista de anotações inválida.');
  return [...lista].sort((a, b) => b.id_anotacoes - a.id_anotacoes);
}

export function salvarAnotacao(api, anotacao, { signal } = {}) {
  const dados = validarAnotacao(anotacao);
  const id = anotacao.id_anotacoes;
  return api(id ? `/api/anotacoes/${id}` : '/api/anotacoes', {
    method: id ? 'PATCH' : 'POST', body: dados, signal,
  });
}

export function excluirAnotacao(api, id, { signal } = {}) {
  return api(`/api/anotacoes/${id}`, { method: 'DELETE', signal });
}

export function validarPomodoro({ duracao_foco_min, duracao_pausa_min, id_materias, id_anotacoes, tipo = 'foco' }) {
  const foco = Number(duracao_foco_min);
  const pausa = Number(duracao_pausa_min);
  if (!Number.isInteger(foco) || foco < 1) throw new Error('Informe ao menos 1 minuto de foco.');
  if (!Number.isInteger(pausa) || pausa < 0) throw new Error('A pausa deve ser zero ou mais minutos.');
  if (!Number.isInteger(id_materias) || id_materias < 1) throw new Error('Selecione uma matéria.');
  if (id_anotacoes != null && (!Number.isInteger(id_anotacoes) || id_anotacoes < 1)) {
    throw new Error('Selecione uma anotação válida.');
  }
  return { duracao_foco_min: foco, duracao_pausa_min: pausa, id_materias, id_anotacoes: id_anotacoes ?? null, tipo };
}

export function iniciarPomodoro(api, configuracao, { signal, agora = new Date() } = {}) {
  return api('/api/pomodoro', {
    method: 'POST', signal, body: {
      ...validarPomodoro(configuracao), inicio: agora.toISOString(), concluida: false,
    },
  });
}

export async function consultarPomodoros(api, { signal } = {}) {
  const lista = await api('/api/pomodoro', { signal });
  if (!Array.isArray(lista)) throw new Error('A API devolveu um histórico de Pomodoro inválido.');
  return lista;
}

export function concluirPomodoro(api, id, { signal } = {}) {
  return api(`/api/pomodoro/${id}`, { method: 'PATCH', body: { concluida: true }, signal });
}

export function excluirPomodoro(api, id, { signal } = {}) {
  return api(`/api/pomodoro/${id}`, { method: 'DELETE', signal });
}

export const rotulosSituacao = {
  pendente_revisao: 'Pendente de revisão', iniciar_estudo: 'Iniciar estudo', estudada: 'Estudada',
};
