export const filtrosIniciais = { materia: '', situacao: '', periodo: '', inicio: '', fim: '' };

export function dataLocal(data = new Date()) {
  return [String(data.getFullYear()).padStart(4, '0'), String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0')].join('-');
}

// O UTC serve apenas para numerar os dias do calendário, inclusive nos anos 1–99.
export function diaCivil(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const [ano, mes, dia] = valor.split('-').map(Number);
  const data = new Date(0);
  data.setUTCFullYear(ano, mes - 1, dia);
  if (ano < 1 || data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return data.getTime() / 86400000;
}

export function formatarVencimento(data) {
  return diaCivil(data) === null ? 'Prazo indisponível' : data.split('-').reverse().join('/');
}

export function prazoEntrega(entrega, hoje) {
  if (entrega.situacao === 'realizado') return { classe: 'concluida', texto: 'Concluída' };
  const dia = diaCivil(entrega.data_vencimento);
  if (dia === null) return { classe: 'neutro', texto: 'Prazo indisponível' };
  const dias = dia - diaCivil(hoje);
  if (dias < 0) return { classe: 'atrasada', texto: 'Atrasada há ' + -dias + (dias === -1 ? ' dia' : ' dias') };
  if (!dias) return { classe: 'hoje', texto: 'Vence hoje' };
  if (dias === 1) return { classe: 'proxima', texto: 'Vence amanhã' };
  return { classe: dias <= 7 ? 'proxima' : 'neutro', texto: 'Faltam ' + dias + ' dias' };
}

export function rotuloEntrega(entrega, hoje) {
  return prazoEntrega(entrega, hoje).texto;
}

export function compararVencimentos(a, b) {
  const concluida = a.situacao === 'realizado';
  if (concluida !== (b.situacao === 'realizado')) return concluida ? 1 : -1;
  const x = diaCivil(a.data_vencimento);
  const y = diaCivil(b.data_vencimento);
  if ((x === null) !== (y === null)) return x === null ? 1 : -1;
  return (concluida ? y - x : x - y) || a.id_entregas - b.id_entregas;
}

export function intervaloInvalido({ periodo, inicio, fim }) {
  return Boolean(periodo === 'personalizado' && inicio && fim && inicio > fim);
}

export function selecionarEntregas(lista, filtros, hoje) {
  if (intervaloInvalido(filtros)) return [];
  const referencia = diaCivil(hoje);
  return lista.filter((item) => {
    if (filtros.materia && String(item.id_materias) !== filtros.materia) return false;
    if (filtros.situacao && item.situacao !== filtros.situacao) return false;
    if (!filtros.periodo) return true;
    const data = item.data_vencimento;
    const dia = diaCivil(data);
    if (dia === null) return false;
    const dias = dia - referencia;
    switch (filtros.periodo) {
      case 'anterior': return dias < 0;
      case 'hoje': return dias === 0;
      case '7': case '30': return dias > 0 && dias <= Number(filtros.periodo);
      case 'personalizado': return (!filtros.inicio || data >= filtros.inicio) && (!filtros.fim || data <= filtros.fim);
      default: return false;
    }
  }).sort(compararVencimentos);
}
