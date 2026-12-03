import { dataLocal, diaCivil } from './entregas.js';

export function sessoesElegiveis(sessoes, agora) {
  const ordenadas = sessoes
    .filter(s => typeof s.inicio === 'string' && diaCivil(s.inicio.slice(0, 10)) !== null && Date.parse(s.inicio) <= agora)
    .sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio) || b.id_pomodoro - a.id_pomodoro);
  const vistos = new Set();
  return ordenadas.filter(sessao => {
    if (vistos.has(sessao.id_pomodoro)) return false;
    vistos.add(sessao.id_pomodoro);
    return true;
  });
}

export function indicadoresPomodoro(sessoes, agora, hoje = dataLocal(new Date(agora))) {
  const ordenadas = sessoesElegiveis(sessoes, agora);
  let concluidasHoje = 0, sequencia = 0, continua = true;
  for (const sessao of ordenadas) {
    if (sessao.concluida !== true) continua = false;
    else {
      if (continua) sequencia++;
      if (dataLocal(new Date(sessao.inicio)) === hoje) concluidasHoje++;
    }
  }
  return { ultima: ordenadas[0], concluidasHoje, sequencia };
}

export function transicaoAviso(anterior, fase, pausa) {
  if (anterior === 'foco' && (fase === 'pausa' || (fase === 'encerrada' && pausa === 0))) return 'foco';
  if (anterior === 'pausa' && fase === 'encerrada') return 'pausa';
  return null;
}
