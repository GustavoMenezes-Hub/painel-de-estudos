import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparSessoes, duracao, ultimaSessao, ordenarMaterias } from '../src/utils/estatisticasMaterias.js';

const hoje = new Date(2026, 11, 2, 12);
const ontem = new Date(2026, 11, 1, 23, 59);
const base = { id_materias: 2, id_pomodoro: 7, duracao_foco_min: 25, duracao_pausa_min: 0, concluida: true, inicio: ontem.toISOString() };

test('foco conta apenas IDs únicos concluídos e separa matérias', () => {
  const mapa = agruparSessoes([base, base, { ...base, id_pomodoro: 8, concluida: false },
    { ...base, id_pomodoro: 9, duracao_foco_min: 50, duracao_pausa_min: 10 },
    { ...base, id_materias: 3, id_pomodoro: 10 }], +hoje);
  assert.equal(mapa.get(2).minutos, 75);
  assert.equal(mapa.get(3).minutos, 25);
  assert.deepEqual([0, 45, 135, 480].map(duracao), ['0 minutos', '45 minutos', '2h 15min', '8h']);
});

test('última sessão considera início válido, passado e calendário local', () => {
  for (const [inicio, rotulo] of [[hoje, 'Iniciada hoje'], [ontem, 'Iniciada ontem'],
    [new Date(2026, 10, 29), 'Iniciada há 3 dias'], ['inválido', 'Data de início indisponível'],
    [new Date(+hoje + 1000), 'Data de início indisponível']]) {
    const grupo = agruparSessoes([{ ...base, inicio: inicio instanceof Date ? inicio.toISOString() : inicio }], +hoje).get(2);
    assert.equal(ultimaSessao(grupo, hoje), rotulo);
  }
  assert.equal(ultimaSessao(undefined), 'Sem sessão concluída');
});

test('ordena cópia por nome, data, foco e última sessão com desempate', () => {
  const materias = [[3,'Álgebra','2026-03-01'],[2,'Biologia','2026-01-01'],[1,'Álgebra','2026-02-01']]
    .map(([id_materias,nome,data_criacao]) => ({ id_materias, nome, data_criacao }));
  const grupos = new Map([[2,{minutos:25,ultima:200}],[3,{minutos:50,ultima:100}]]);
  for (const [criterio, esperado] of [['nome',[1,3,2]],['recentes',[3,1,2]],['foco',[3,2,1]],['ultima',[2,3,1]]]) {
    assert.deepEqual(ordenarMaterias(materias,criterio,grupos).map(m=>m.id_materias), esperado);
  }
  assert.deepEqual(materias.map(m=>m.id_materias),[3,2,1]);
});
