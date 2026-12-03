import assert from 'node:assert/strict';
import test from 'node:test';
import { diaCivil, prazoEntrega, formatarVencimento, selecionarEntregas, filtrosIniciais, intervaloInvalido } from '../src/utils/entregas.js';

const hoje = '2026-12-31';
const entrega = (id, data, situacao = 'pendente', materia = 1) => ({
  id_entregas: id, id_materias: materia, data_vencimento: data, situacao,
});
test('calendário civil aceita anos bissextos e rejeita datas inexistentes ou ausentes', () => {
  for (const invalida of [null, undefined, '', '2026-02-29', '1900-02-29', '2026-04-31', '0000-01-01', '2026-1-1']) {
    assert.equal(diaCivil(invalida), null);
    assert.equal(formatarVencimento(invalida), 'Prazo indisponível');
  }
  assert.equal(diaCivil('2024-03-01') - diaCivil('2024-02-28'), 2);
  assert.equal(diaCivil('0100-01-01') - diaCivil('0099-12-31'), 1);
  assert.equal(formatarVencimento('2000-02-29'), '29/02/2000');
});
test('prazos relativos respeitam a situação, a virada do ano e o horizonte semanal', () => {
  for (const [data, classe, texto] of [
    [null,'neutro','Prazo indisponível'],['2026-12-29','atrasada','Atrasada há 2 dias'],
    ['2026-12-30','atrasada','Atrasada há 1 dia'],[hoje,'hoje','Vence hoje'],
    ['2027-01-01','proxima','Vence amanhã'],['2027-01-07','proxima','Faltam 7 dias'],
    ['2027-01-08','neutro','Faltam 8 dias'],['2027-01-30','neutro','Faltam 30 dias'],
  ]) assert.deepEqual(prazoEntrega(entrega(1,data),hoje),{ classe, texto });
  assert.equal(prazoEntrega(entrega(1,'2026-01-01','realizado'),hoje).texto,'Concluída');
});
const registros = [
  entrega(5,null), entrega(3,'2027-01-07','pendente',2), entrega(8,null,'realizado'), entrega(4,'2027-01-30'),
  entrega(7,'2026-12-01','realizado'), entrega(2,hoje), entrega(1,'2026-12-30'), entrega(6,hoje,'realizado'),
  entrega(9,hoje), entrega(10,'2027-01-01'), entrega(11,'2027-01-31'),
];
const ids = filtros => selecionarEntregas(registros,{ ...filtrosIniciais, ...filtros },hoje).map(e=>e.id_entregas);
test('ordenação por grupo, data e ID preserva coleção e ordena concluídas em sentido inverso', () => {
  const original = [...registros];
  assert.deepEqual(ids({}),[1,2,9,10,3,4,11,5,6,7,8]);
  assert.deepEqual(registros,original);
});
test('filtros independentes e por interseção, com limites inclusivos', () => {
  assert.deepEqual(ids({ materia:'2' }),[3]);
  assert.deepEqual(ids({ situacao:'realizado' }),[6,7,8]);
  assert.deepEqual(ids({ periodo:'anterior' }),[1,7]);
  assert.deepEqual(ids({ periodo:'hoje' }),[2,9,6]);
  assert.deepEqual(ids({ periodo:'7' }),[10,3]);
  assert.deepEqual(ids({ periodo:'30' }),[10,3,4]);
  assert.deepEqual(ids({ periodo:'7', materia:'2', situacao:'pendente' }),[3]);
  assert.deepEqual(ids({ periodo:'7', materia:'2', situacao:'realizado' }),[]);
});
test('intervalos com um ou dois limites, inválidos e limpeza', () => {
  assert.deepEqual(ids({ periodo:'personalizado',inicio:hoje,fim:hoje }),[2,9,6]);
  assert.deepEqual(ids({ periodo:'personalizado',inicio:'2027-01-30' }),[4,11]);
  assert.deepEqual(ids({ periodo:'personalizado',fim:'2026-12-29' }),[7]);
  const invertido = { periodo:'personalizado',inicio:hoje,fim:'2026-01-01' };
  assert(intervaloInvalido(invertido));
  assert.deepEqual(ids(invertido),[]);
  assert.equal(ids(filtrosIniciais).length,registros.length);
});
