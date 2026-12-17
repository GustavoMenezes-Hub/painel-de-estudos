import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consultarAnotacoes, iniciarPomodoro, salvarAnotacao, validarAnotacao, validarPomodoro } from '../src/services/estudo.js';

test('anotação valida texto, situação e matéria', () => {
  assert.deepEqual(validarAnotacao({ texto: '  Revisar capítulo  ' , id_materias: 2 }), {
    texto: 'Revisar capítulo', situacao: 'pendente_revisao', id_materias: 2,
  });
  assert.throws(() => validarAnotacao({ texto: ' ', id_materias: 2 }), /anotação/);
  assert.throws(() => validarAnotacao({ texto: 'ok', id_materias: 0 }), /matéria/);
});

test('consulta aplica filtro da matéria e ordena pelas anotações recentes', async () => {
  const api = async rota => {
    assert.equal(rota, '/api/anotacoes?id_materias=3');
    return [{ id_anotacoes: 1 }, { id_anotacoes: 4 }];
  };
  assert.deepEqual((await consultarAnotacoes(api, { idMateria: 3 })).map(x => x.id_anotacoes), [4, 1]);
});

test('cadastro e edição usam POST e PATCH no cliente compartilhado', async () => {
  const chamadas = [];
  const api = async (rota, opcoes) => { chamadas.push([rota, opcoes.method]); return { id_anotacoes: 1, ...opcoes.body }; };
  await salvarAnotacao(api, { texto: 'Nota', id_materias: 2 });
  await salvarAnotacao(api, { id_anotacoes: 1, texto: 'Nota editada', situacao: 'estudada', id_materias: 2 });
  assert.deepEqual(chamadas, [['/api/anotacoes', 'POST'], ['/api/anotacoes/1', 'PATCH']]);
});

test('Pomodoro valida durações e envia início ISO com fuso', async () => {
  assert.deepEqual(validarPomodoro({ duracao_foco_min: '25', duracao_pausa_min: '5', id_materias: 2 }), {
    duracao_foco_min: 25, duracao_pausa_min: 5, id_materias: 2, id_anotacoes: null, tipo: 'foco',
  });
  const api = async (rota, opcoes) => { assert.equal(rota, '/api/pomodoro'); return opcoes.body; };
  const criado = await iniciarPomodoro(api, { duracao_foco_min: 25, duracao_pausa_min: 5, id_materias: 2 }, {
    agora: new Date('2026-12-17T12:00:00-03:00'),
  });
  assert.equal(criado.inicio, '2026-12-17T15:00:00.000Z');
});
