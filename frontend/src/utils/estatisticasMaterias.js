export function agruparSessoes(sessoes, agora = Date.now()) {
  const grupos = new Map();
  const vistos = new Set();
  for (const sessao of sessoes) {
    if (sessao.concluida !== true || vistos.has(sessao.id_pomodoro)) continue;
    vistos.add(sessao.id_pomodoro);
    const id = sessao.id_materias;
    const grupo = grupos.get(id) ?? { minutos: 0, ultima: null };
    grupo.minutos += sessao.duracao_foco_min;
    const inicio = Date.parse(sessao.inicio);
    if (Number.isFinite(inicio) && inicio <= agora && (grupo.ultima === null || inicio > grupo.ultima)) grupo.ultima = inicio;
    grupos.set(id, grupo);
  }
  return grupos;
}

export function duracao(minutos) {
  if (minutos < 60) return minutos + (minutos === 1 ? ' minuto' : ' minutos');
  const resto = minutos % 60;
  return Math.floor(minutos / 60) + 'h' + (resto ? ' ' + resto + 'min' : '');
}

function diaLocal(data) {
  return Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) / 86400000;
}

export function ultimaSessao(grupo, hoje = new Date()) {
  if (!grupo) return 'Sem sessão concluída';
  if (grupo.ultima === null) return 'Data de início indisponível';
  const dias = diaLocal(hoje) - diaLocal(new Date(grupo.ultima));
  if (dias === 0) return 'Iniciada hoje';
  if (dias === 1) return 'Iniciada ontem';
  return 'Iniciada há ' + dias + ' dias';
}

const nomes = new Intl.Collator('pt-BR');
export function ordenarMaterias(materias, criterio, grupos) {
  function valor(materia) {
    const grupo = grupos.get(materia.id_materias);
    if (criterio === 'ultima') return grupo?.ultima ?? -Infinity;
    if (criterio === 'foco') return grupo?.minutos ?? 0;
    if (criterio === 'recentes') return Date.parse(materia.data_criacao);
    return 0;
  }
  return [...materias].sort((a, b) => valor(b) - valor(a) || nomes.compare(a.nome, b.nome) || a.id_materias - b.id_materias);
}
