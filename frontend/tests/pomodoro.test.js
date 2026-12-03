import assert from 'node:assert/strict';
import test from 'node:test';
import { faseSessao, tempoRestante } from '../src/utils/estudo.js';

const sessao = {
  inicio: '2026-12-02T10:00:00-03:00',
  duracao_foco_min: 1,
  duracao_pausa_min: 2,
  concluida: false,
};
const inicioUTC = Date.parse('2026-12-02T13:00:00Z');

test('calcula a fase pelo instante absoluto, inclusive ao voltar à aba', () => {
  for (const [milissegundos, fase, segundos] of [
    [-5000, 'aguardando', 5],
    [0, 'foco', 60],
    [59999, 'foco', 1],
    [60000, 'pausa', 120],
    [179999, 'pausa', 1],
    [180000, 'encerrada', 0],
  ]) {
    assert.deepEqual(faseSessao(sessao, inicioUTC + milissegundos), { fase, segundos });
  }
});

test('sem pausa, o fim do foco encerra o tempo e aguarda confirmação da API', () => {
  const semPausa = { ...sessao, duracao_pausa_min: 0 };
  assert.deepEqual(faseSessao(semPausa, inicioUTC + 60000), { fase: 'encerrada', segundos: 0 });
  assert.deepEqual(faseSessao({ ...semPausa, concluida: true }, inicioUTC), { fase: 'concluida', segundos: 0 });
});

test('formata segundos e durações maiores que uma hora', () => {
  assert.equal(tempoRestante(0), '00:00');
  assert.equal(tempoRestante(61), '01:01');
  assert.equal(tempoRestante(7200), '120:00');
});
