import assert from 'node:assert/strict';
import test from 'node:test';
import { api, conferirSenhaAtual } from '../src/services/api.js';

function ambiente(t, status, resposta) {
  let token = 'sessao-simulada';
  const eventos = [];
  const chamadas = [];
  const valores = {
    localStorage: {
      getItem: () => token,
      setItem: () => assert.fail('A conferência não pode gravar o token'),
      removeItem: () => { token = null; },
    },
    window: { dispatchEvent: (evento) => eventos.push(evento.type) },
    fetch: async (url, opcoes) => {
      chamadas.push({ url, ...opcoes });
      return globalThis.Response.json(resposta, { status });
    },
  };
  for (const [nome, valor] of Object.entries(valores)) {
    const anterior = Object.getOwnPropertyDescriptor(globalThis, nome);
    Object.defineProperty(globalThis, nome, { configurable: true, value: valor });
    t.after(() => {
      if (anterior) Object.defineProperty(globalThis, nome, anterior);
      else delete globalThis[nome];
    });
  }
  return { chamadas, eventos, token: () => token };
}

const usuario = { id_usuarios: 9, email: 'teste@example.invalid' };

test('conferência usa login público e descarta o token devolvido', async (t) => {
  const mock = ambiente(t, 200, { usuario, access_token: 'descartavel' });
  assert.equal(await conferirSenhaAtual(usuario, ' senha de teste '), undefined);
  const [pedido] = mock.chamadas;
  assert.equal(pedido.url, '/api/login');
  assert.equal(pedido.method, 'POST');
  assert.equal(pedido.headers.has('Authorization'), false);
  assert.deepEqual(JSON.parse(pedido.body), { email: usuario.email, senha: ' senha de teste ' });
  assert.equal(mock.token(), 'sessao-simulada');
});

test('um 401 na conferência preserva a sessão', async (t) => {
  const mock = ambiente(t, 401, { erro: 'Email ou senha inválidos' });
  await assert.rejects(conferirSenhaAtual(usuario, 'incorreta'), /senha atual está incorreta/);
  assert.equal(mock.token(), 'sessao-simulada');
  assert.deepEqual(mock.eventos, []);
});

test('identidade divergente interrompe a conferência', async (t) => {
  const mock = ambiente(t, 200, { usuario: { id_usuarios: 11 } });
  await assert.rejects(conferirSenhaAtual(usuario, 'simulada'), /identidade/);
  assert.equal(mock.chamadas.length, 1);
});

test('um 401 protegido continua encerrando a sessão', async (t) => {
  const mock = ambiente(t, 401, { erro: 'Token expirado' });
  await assert.rejects(api('/api/usuarios/me'), /Token expirado/);
  assert.equal(mock.chamadas[0].headers.get('Authorization'), 'Bearer sessao-simulada');
  assert.equal(mock.token(), null);
  assert.deepEqual(mock.eventos, ['session:expired']);
});
