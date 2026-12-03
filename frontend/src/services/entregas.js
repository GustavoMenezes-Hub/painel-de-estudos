import { api } from './api';

export function concluirEntrega(id, signal) {
  return api(`/api/entregas/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ situacao: 'realizado' }),
    signal,
  });
}
