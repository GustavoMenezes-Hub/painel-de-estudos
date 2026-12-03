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

export function tempoRestante(segundos) {
  const minutos = Math.floor(segundos / 60);
  return String(minutos).padStart(2, '0') + ':' + String(segundos % 60).padStart(2, '0');
}
