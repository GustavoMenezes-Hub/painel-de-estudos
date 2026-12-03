import { dataLocal, diaCivil, compararVencimentos } from './entregas.js';
import { sessoesElegiveis } from './indicadoresPomodoro.js';

export function gruposDoPainel(entregas, hoje) {
  const pendentes = entregas.filter(item => item.situacao === 'pendente').sort(compararVencimentos);
  const referencia = diaCivil(hoje);
  const atrasadas = [], proximas = [];
  for (const item of pendentes) {
    const dia = diaCivil(item.data_vencimento);
    if (dia === null) continue;
    if (dia < referencia) atrasadas.push(item);
    else if (dia <= referencia + 7) proximas.push(item);
  }
  return { atrasadas, proximas, total: pendentes.length };
}

export function progressoEstudos(sessoes, agora) {
  const data = new Date(agora);
  const hoje = dataLocal(data);
  const mes = hoje.slice(0, 7);
  const segunda = diaCivil(hoje) - (data.getDay() + 6) % 7;
  const ultimoDia = new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate();
  const dias = Array.from({ length: ultimoDia }, (_, i) => ({
    dia: i + 1, minutos: 0, futuro: i + 1 > data.getDate(),
  }));
  let semanal = 0;
  for (const sessao of sessoesElegiveis(sessoes, agora)) {
    const minutos = sessao.duracao_foco_min;
    if (sessao.concluida !== true || !Number.isInteger(minutos) || minutos < 1) continue;
    const inicio = new Date(sessao.inicio);
    const dia = dataLocal(inicio);
    if (diaCivil(dia) >= segunda) semanal += minutos;
    if (dia.startsWith(mes + '-')) dias[inicio.getDate() - 1].minutos += minutos;
  }
  return { dias, semanal, diario: dias[data.getDate() - 1].minutos,
    mensal: dias.reduce((soma, dia) => soma + dia.minutos, 0),
    mes: data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) };
}

export function metaValida(periodo, minutos) {
  const limite = { diaria: 1440, semanal: 10080 }[periodo];
  return Number.isInteger(minutos) && minutos >= 1 && minutos <= limite;
}
