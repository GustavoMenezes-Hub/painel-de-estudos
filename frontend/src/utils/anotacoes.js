import { situacoes } from './estudo.js';

const nomes = new Intl.Collator('pt-BR');
const ordemSituacoes = Object.keys(situacoes);
const situacaoRevisao = 'pendente_revisao';

export function idPositivoValido(valor) {
  return /^[1-9]\d*$/.test(valor) && Number(valor) <= 2147483647;
}

export function filtrosAnotacoesDaUrl(parametros) {
  const materia = parametros.get('materia');
  const situacao = parametros.get('situacao');
  return {
    materia: idPositivoValido(materia) ? materia : '',
    situacao: Object.hasOwn(situacoes, situacao) ? situacao : '',
  };
}

export function linkParaRevisao(idMateria) {
  const parametros = new URLSearchParams();
  if (idMateria !== undefined) parametros.set('materia', idMateria);
  parametros.set('situacao', situacaoRevisao);
  return '/anotacoes?' + parametros;
}

export function linkParaEstudar({ id_materias, id_anotacoes }) {
  return `/pomodoro?id_materias=${id_materias}&id_anotacoes=${id_anotacoes}`;
}

function normalizar(texto) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

export function listarNotas(notas, materias, { materia, situacao, pesquisa, ordem }) {
  const termo = normalizar(pesquisa.trim());
  return notas.filter(nota => (!materia || nota.id_materias === Number(materia))
    && (!situacao || nota.situacao === situacao)
    && (!termo || normalizar(nota.texto).includes(termo))).sort((a, b) => {
    const da = Date.parse(a.data_criacao), db = Date.parse(b.data_criacao);
    if (Number.isNaN(da) !== Number.isNaN(db)) return Number.isNaN(da) ? 1 : -1;
    let grupo = 0;
    if (ordem === 'materia') {
      grupo = nomes.compare(materias.get(a.id_materias) ?? '', materias.get(b.id_materias) ?? '')
        || a.id_materias - b.id_materias;
    }
    if (ordem === 'situacao') grupo = ordemSituacoes.indexOf(a.situacao) - ordemSituacoes.indexOf(b.situacao);
    const crescente = ordem === 'antigas' ? 1 : -1;
    return grupo || crescente * (da - db) || crescente * (a.id_anotacoes - b.id_anotacoes);
  });
}

export function camposNota({ texto, situacao, id_materias }) {
  return { texto, situacao, id_materias };
}

export function resumoDaRevisao(notas, materias, idMateria) {
  const pendentes = listarNotas(notas, materias, {
    materia: idMateria, situacao: situacaoRevisao, pesquisa: '', ordem: 'recentes',
  });
  return { total: pendentes.length, previas: pendentes.slice(0, 3) };
}

export function diferencas(nova, base) {
  return Object.fromEntries(Object.entries(camposNota(nova)).filter(([campo, valor]) => valor !== base[campo]));
}

export function validarNota(nota, materias) {
  if (!nota.texto.trim() || Array.from(nota.texto).length > 10000 || nota.texto.includes('\0'))
    return 'Escreva uma anotação válida com até 10.000 caracteres.';
  if (!materias.some(m => m.id_materias === nota.id_materias)) return 'Selecione uma matéria disponível.';
  if (!Object.hasOwn(situacoes, nota.situacao)) return 'Selecione uma situação válida.';
  return '';
}

export function chaveRascunho(conta, id) {
  return 'painel_estudos_rascunho_' + conta + '_' + id;
}
