import test from 'node:test';
import assert from 'node:assert/strict';
import { indicadoresPomodoro, transicaoAviso } from '../src/utils/indicadoresPomodoro.js';

test('meta usa dia local de início e sequência respeita a interrupção no histórico', () => {
  const agora = new Date(2026,11,3,12).getTime();
  const s = (id, dia, concluida=true) => ({id_pomodoro:id, inicio:new Date(2026,11,dia,9).toISOString(),concluida,duracao_pausa_min:0});
  const sessoes = [s(5,3),s(2,1),s(7,4),s(4,2,false),s(6,3),s(5,3),
    {...s(8,3),inicio:'inválido'}, {...s(9,3),inicio:'2026-02-30T10:00:00Z'}];
  const original = [...sessoes];
  const resultado = indicadoresPomodoro(sessoes,agora);
  assert.equal(resultado.concluidasHoje,2);
  assert.equal(resultado.sequencia,2);
  assert.equal(resultado.ultima.id_pomodoro,6);
  assert.deepEqual(sessoes,original);
  assert.equal(indicadoresPomodoro(sessoes,new Date(2026,11,4,0).getTime()).concluidasHoje,0);
  assert.equal(indicadoresPomodoro([s(3,3,false),s(2,1)],agora).sequencia,0);
  assert.equal(indicadoresPomodoro([s(3,3),s(2,1)],agora).sequencia,2);
});

test('avisos correspondem somente aos limites atravessados', () => {
  for (const [de,para,pausa,esperado] of [
    ['aguardando','foco',1,null],['foco','pausa',1,'foco'],['pausa','encerrada',1,'pausa'],
    ['foco','encerrada',0,'foco'],['foco','encerrada',1,null],['pausa','pausa',1,null],
    ['encerrada','concluida',1,null],[null,'encerrada',0,null]
  ]) assert.equal(transicaoAviso(de,para,pausa),esperado);
});
