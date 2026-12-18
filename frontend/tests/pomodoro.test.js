import assert from 'node:assert/strict';
import test from 'node:test';
import { alterarControlePomodoro, chaveControlePomodoro, controleInicialPomodoro, faseSessao, instantePomodoro, lerControlePomodoro, tempoRestante } from '../src/utils/estudo.js';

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

test('pausa e retomada preservam o tempo restante durante o foco e a pausa', () => {
  let controle = controleInicialPomodoro(sessao);
  controle = alterarControlePomodoro(controle, 'pausada', inicioUTC + 15000);
  assert.deepEqual(faseSessao(sessao, instantePomodoro(controle, inicioUTC + 75000)), { fase: 'foco', segundos: 45 });
  controle = alterarControlePomodoro(controle, 'andamento', inicioUTC + 75000);
  assert.deepEqual(faseSessao(sessao, instantePomodoro(controle, inicioUTC + 75000)), { fase: 'foco', segundos: 45 });
  assert.deepEqual(faseSessao(sessao, instantePomodoro(controle, inicioUTC + 120000)), { fase: 'pausa', segundos: 120 });
  controle = alterarControlePomodoro(controle, 'pausada', inicioUTC + 150000);
  assert.deepEqual(faseSessao(sessao, instantePomodoro(controle, inicioUTC + 210000)), { fase: 'pausa', segundos: 90 });
  controle = alterarControlePomodoro(controle, 'andamento', inicioUTC + 210000);
  assert.deepEqual(faseSessao(sessao, instantePomodoro(controle, inicioUTC + 300000)), { fase: 'encerrada', segundos: 0 });
});

test('recupera a pausa e o encerramento antecipado por conta e sessão', () => {
  const valores = new Map();
  const storage = { getItem: chave => valores.get(chave) ?? null };
  const chave = chaveControlePomodoro(1, 10);
  const pausa = alterarControlePomodoro(controleInicialPomodoro(sessao), 'pausada', inicioUTC + 15000);
  valores.set(chave, JSON.stringify(pausa));
  assert.deepEqual(lerControlePomodoro(storage, chave, sessao), pausa);
  assert.deepEqual(lerControlePomodoro(storage, chaveControlePomodoro(2, 10), sessao), controleInicialPomodoro(sessao));
  assert.deepEqual(lerControlePomodoro(storage, chaveControlePomodoro(1, 11), sessao), controleInicialPomodoro(sessao));
  const cancelado = alterarControlePomodoro(pausa, 'cancelada', inicioUTC + 999999);
  valores.set(chave, JSON.stringify(cancelado));
  const recuperado = lerControlePomodoro(storage, chave, sessao);
  assert.equal(recuperado.situacao, 'cancelada');
  assert.deepEqual(faseSessao(sessao, instantePomodoro(recuperado, inicioUTC + 9999999)), { fase: 'foco', segundos: 45 });
  assert.deepEqual(alterarControlePomodoro(recuperado, 'andamento', inicioUTC + 9999999), cancelado);
});
