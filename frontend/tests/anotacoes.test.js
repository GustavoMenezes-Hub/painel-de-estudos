import assert from 'node:assert/strict';
import test from 'node:test';
import { URLSearchParams } from 'node:url';
import { listarNotas, validarNota, chaveRascunho, filtrosAnotacoesDaUrl, resumoDaRevisao, linkParaRevisao, linkParaEstudar } from '../src/utils/anotacoes.js';

const texto = 'x'.repeat(225) + ' Programação';
const notas = [
  [2, 2, 'estudada', '2026-12-02T00:00:00-03:00'],
  [1, 1, 'pendente_revisao', '2026-12-02T01:00:00Z'],
  [3, 2, 'iniciar_estudo', '2026-12-02T03:00:00Z'],
  [4, 1, 'estudada', 'inválida'],
].map(([id_anotacoes, id_materias, situacao, data_criacao]) => ({texto,id_anotacoes,id_materias,situacao,data_criacao}));
const materias = new Map([[1,'Zoologia'],[2,'Álgebra']]);
function ids(opcoes) {
  return listarNotas(notas, materias, {pesquisa:'', ...opcoes}).map(n=>n.id_anotacoes);
}
test('pesquisa integral por interseção, parcial e sem acentos', () => {
  assert.deepEqual(ids({ pesquisa:'PROGRAMAca', materia:'2', situacao:'estudada' }), [2]);
  assert.equal(notas[0].texto,texto);
});
test('quatro ordenações por instante, grupo e ID, com inválidas no fim', () => {
  assert.deepEqual(ids({}),[3,2,1,4]);
  assert.deepEqual(ids({ordem:'antigas'}),[1,2,3,4]);
  assert.deepEqual(ids({ordem:'situacao'}),[1,3,2,4]);
  assert.deepEqual(ids({ordem:'materia'}),[3,2,1,4]);
  assert.deepEqual(notas.map(n=>n.id_anotacoes),[2,1,3,4]);
});
test('validação de conteúdo Unicode, matéria, situação e chaves de recuperação', () => {
  const validar = campos => validarNota({...notas[0],...campos}, [{id_materias:2}]);
  assert.equal(validar({texto:'🙂'.repeat(10000)}),'');
  for (const campos of [{texto:'🙂'.repeat(10001)},{texto:'  '},{id_materias:9},{situacao:'inválida'}]) assert(validar(campos));
  assert.notEqual(chaveRascunho(4,1),chaveRascunho(1,4));
});

test('filtros da URL funcionam isolados e combinados sem consumir o parâmetro do editor', () => {
  for (const [consulta, esperados] of [
    ['situacao=pendente_revisao', [1]],
    ['materia=2', [3, 2]],
    ['materia=2&situacao=estudada&editar=2', [2]],
    ['materia=1&situacao=iniciar_estudo', []],
    ['materia=-2&situacao=constructor', [3, 2, 1, 4]],
    ['materia=2147483648&situacao=invalida', [3, 2, 1, 4]],
  ]) {
    const parametros = new URLSearchParams(consulta);
    assert.deepEqual(ids(filtrosAnotacoesDaUrl(parametros)), esperados);
    assert.equal(parametros.toString(), consulta);
  }
});

test('revisão contabiliza todas as pendentes, limita a prévia e reaproveita ordem e links', () => {
  const registros = [
    [1, 1, '2026-12-01'], [2, 2, '2026-12-03'], [3, 1, '2026-12-03'], [4, 1, '2026-12-02'],
    [5, 1, 'data inválida'],
  ].map(([id_anotacoes, id_materias, data_criacao]) => ({ id_anotacoes, id_materias, data_criacao, texto, situacao: 'pendente_revisao' }));
  registros.push({ ...registros[0], id_anotacoes: 6, situacao: 'estudada' });
  const conferir = (lista, id, total, esperados) => {
    const resumo = resumoDaRevisao(lista, materias, id);
    assert.equal(resumo.total, total);
    assert.deepEqual(resumo.previas.map(n => n.id_anotacoes), esperados);
  };
  conferir([], undefined, 0, []);
  conferir(registros.slice(0, 1), undefined, 1, [1]);
  conferir(registros.slice(0, 2), undefined, 2, [2, 1]);
  conferir(registros, undefined, 5, [3, 2, 4]);
  conferir(registros, 1, 4, [3, 4, 1]);
  conferir(registros.map(n => n.id_anotacoes === 3 ? { ...n, situacao: 'iniciar_estudo' } : n), 1, 3, [4, 1, 5]);
  assert.equal(linkParaRevisao(), '/anotacoes?situacao=pendente_revisao');
  assert.equal(linkParaRevisao(1), '/anotacoes?materia=1&situacao=pendente_revisao');
  assert.equal(linkParaEstudar(registros[2]), '/pomodoro?id_materias=1&id_anotacoes=3');
});
