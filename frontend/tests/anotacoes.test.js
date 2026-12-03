import assert from 'node:assert/strict';
import test from 'node:test';
import { listarNotas, validarNota, chaveRascunho } from '../src/utils/anotacoes.js';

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
