import { api } from './api';

export const materiasUrl = '/api/materias';
export const anotacoesUrl = '/api/anotacoes';
export const pomodoroUrl = '/api/pomodoro';

export function salvarAnotacao(id, dados) {
  return api(id ? anotacoesUrl + '/' + id : anotacoesUrl, {
    method: id ? 'PUT' : 'POST', body: JSON.stringify(dados),
  });
}

export function duplicarAnotacao({ texto, id_materias }) {
  return api(anotacoesUrl, { method: 'POST', statusEsperado: 201,
    body: JSON.stringify({ texto, id_materias, situacao: 'pendente_revisao' }) });
}

export function atualizarCamposNota(id, campos) {
  return api(anotacoesUrl + '/' + id, { method: 'PATCH', body: JSON.stringify(campos) });
}

export function alterarSituacao(id, situacao) {
  return api(anotacoesUrl + '/' + id, { method: 'PATCH', body: JSON.stringify({ situacao }) });
}

export function salvarSessao(id, dados) {
  return api(id ? pomodoroUrl + '/' + id : pomodoroUrl, {
    method: id ? 'PUT' : 'POST', body: JSON.stringify(dados),
  });
}

export function concluirSessao(id) {
  return api(pomodoroUrl + '/' + id, { method: 'PATCH', body: JSON.stringify({ concluida: true }) });
}

export function excluirAnotacao(id) {
  return api(anotacoesUrl + '/' + id, { method: 'DELETE' });
}

export function excluirSessao(id) {
  return api(pomodoroUrl + '/' + id, { method: 'DELETE' });
}
