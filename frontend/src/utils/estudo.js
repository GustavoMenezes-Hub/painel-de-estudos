export const situacoes = {
  pendente_revisao: 'Pendente de revisão',
  iniciar_estudo: 'Iniciar estudo',
  estudada: 'Estudada',
};

const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
export function dataHora(valor) {
  return formatoData.format(new Date(valor));
}

export function previa(texto, limite = 120) {
  const caracteres = Array.from(texto);
  return caracteres.length > limite ? caracteres.slice(0, limite).join('') + '…' : texto;
}

export function faseSessao(sessao, agora) {
  if (sessao.concluida) return { fase: 'concluida', segundos: 0 };
  const inicio = Date.parse(sessao.inicio);
  const fimFoco = inicio + sessao.duracao_foco_min * 60000;
  const fimPausa = fimFoco + sessao.duracao_pausa_min * 60000;
  for (const [fase, fim] of [['aguardando', inicio], ['foco', fimFoco], ['pausa', fimPausa]]) {
    if (agora < fim) return { fase, segundos: Math.ceil((fim - agora) / 1000) };
  }
  return { fase: 'encerrada', segundos: 0 };
}

export function chaveControlePomodoro(idUsuario, idSessao) {
  return `painel_estudos_cronometro_${idUsuario}_${idSessao}`;
}

export function controleInicialPomodoro(sessao) {
  return { inicio: Date.parse(sessao.inicio), situacao: 'andamento', atraso: 0, paradoEm: null };
}

export function lerControlePomodoro(storage, chave, sessao) {
  const inicial = controleInicialPomodoro(sessao);
  const valor = storage.getItem(chave);
  if (valor === null) return inicial;
  const salvo = JSON.parse(valor);
  if (salvo?.inicio !== inicial.inicio) return inicial;
  if (!['andamento', 'pausada', 'cancelada'].includes(salvo.situacao)
      || !Number.isFinite(salvo.atraso) || salvo.atraso < 0
      || (salvo.situacao === 'andamento' ? salvo.paradoEm !== null : !Number.isFinite(salvo.paradoEm))) {
    throw new Error('O controle salvo do Pomodoro está inválido.');
  }
  return salvo;
}

export function instantePomodoro(controle, agora) {
  return (controle.paradoEm ?? agora) - controle.atraso;
}

export function alterarControlePomodoro(controle, situacao, agora) {
  if (controle.situacao === 'cancelada' || controle.situacao === situacao) return controle;
  if (situacao === 'andamento') {
    return { ...controle, situacao, atraso: controle.atraso + Math.max(0, agora - controle.paradoEm), paradoEm: null };
  }
  return { ...controle, situacao, paradoEm: controle.paradoEm ?? agora };
}

export function tempoRestante(segundos) {
  const minutos = Math.floor(segundos / 60);
  return String(minutos).padStart(2, '0') + ':' + String(segundos % 60).padStart(2, '0');
}
