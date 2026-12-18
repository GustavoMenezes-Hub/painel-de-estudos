import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createApi } from '../src/services/api.js';

const baseUrl = 'http://127.0.0.1:3000/';

test('login público envia JSON sem Bearer e entrega o contrato da sessão', async () => {
  const sessao = { access_token: 'calculado-no-teste', usuario: { id_usuarios: 3, nome: 'Teste', email: 'teste@example.invalid' } };
  const api = createApi({
    baseUrl,
    getToken: () => 'token-em-memoria',
    fetchImpl: async (url, request) => {
      assert.equal(url, 'http://127.0.0.1:3000/api/login');
      assert.equal(request.method, 'POST');
      assert.equal(request.headers.get('Content-Type'), 'application/json');
      assert.equal(request.headers.has('Authorization'), false);
      assert.deepEqual(JSON.parse(request.body), { email: 'teste@example.invalid', senha: 'senha-ficticia' });
      return Response.json(sessao);
    },
  });
  assert.deepEqual(await api('/api/login', {
    method: 'POST', auth: false, body: { email: 'teste@example.invalid', senha: 'senha-ficticia' },
  }), sessao);
});

test('usa Bearer em GET, POST, PATCH, PUT e DELETE e aceita 204 sem ler corpo', async () => {
  const enviados = [];
  const api = createApi({ baseUrl, getToken: () => 'sessao', fetchImpl: async (url, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer sessao');
    enviados.push([options.method, url, options.body && JSON.parse(options.body)]);
    return new Response(null, { status: 204 });
  } });
  assert.equal(await api('/api/usuarios/me'), undefined);
  await api('/api/materias', { method: 'POST', body: { nome: 'Validação simulada' } });
  await api('/api/usuarios/3', { method: 'PATCH', body: { nome: 'Nome editado', email: 'a@example.invalid' } });
  await api('/api/materias/9', { method: 'PUT', body: { nome: 'Nome novo' } });
  await api('/api/materias/9', { method: 'DELETE' });
  assert.deepEqual(enviados, [
    ['GET', baseUrl + 'api/usuarios/me', undefined],
    ['POST', baseUrl + 'api/materias', { nome: 'Validação simulada' }],
    ['PATCH', baseUrl + 'api/usuarios/3', { nome: 'Nome editado', email: 'a@example.invalid' }],
    ['PUT', baseUrl + 'api/materias/9', { nome: 'Nome novo' }],
    ['DELETE', baseUrl + 'api/materias/9', undefined],
  ]);
});

test('entrega FormData ao fetch para gerar a boundary e aceita respostas binárias', async () => {
  const dados = new FormData();
  dados.append('arquivo', new Blob(['imagem']), 'teste.png');
  const api = createApi({ baseUrl, getToken: () => 'sessao', fetchImpl: async (_url, request) => {
    assert.equal(request.body, dados);
    assert.equal(request.headers.has('Content-Type'), false);
    return new Response(Uint8Array.of(9, 8, 7), { headers: { 'Content-Type': 'image/png' } });
  } });
  const options = { method: 'POST', body: dados, headers: { 'Content-Type': 'application/json' } };
  const blob = await api('/api/arquivo-simulado', { ...options, responseType: 'blob' });
  assert.equal(blob.type, 'image/png');
  const bytes = await api('/api/arquivo-simulado', { ...options, responseType: 'arrayBuffer' });
  assert.deepEqual([...new Uint8Array(bytes)], [9, 8, 7]);
});

test('upload de foto preserva multipart e Bearer e diagnostica a rejeição antes do HTTP sem expor dados', async t => {
  const logs = [];
  t.mock.method(console, 'info', (...args) => logs.push(args));
  const rota = '/api/usuarios/me/foto';
  const segredo = 'token-ficticio-confidencial';
  const uri = 'file:///pasta-privada/foto.jpg';
  const dados = new FormData();
  dados.append('foto', new Blob(['imagem'], { type: 'image/jpeg' }), 'foto.jpg');
  let falhar = true;
  const api = createApi({ baseUrl, getToken: () => segredo, fetchImpl: async (url, request) => {
    assert.equal(url, baseUrl + 'api/usuarios/me/foto');
    assert.equal(request.method, 'PUT');
    assert.equal(request.headers.get('Authorization'), 'Bearer ' + segredo);
    assert.equal(request.headers.has('Content-Type'), false);
    assert.equal(request.body, dados);
    if (falhar) throw new Error(`Unsupported FormDataPart implementation: ${uri} ${segredo}`);
    return new Response(null, { status: 204 });
  } });
  await assert.rejects(api(rota, { method: 'PUT', body: dados }), { message: 'Não foi possível preparar o arquivo para envio.' });
  falhar = false;
  await api(rota, { method: 'PUT', body: dados });
  assert.ok(logs.some(([mensagem, detalhe]) => mensagem.includes('sem resposta HTTP') && detalhe.motivo === 'multipart incompatível'));
  assert.ok(logs.some(([mensagem, detalhe]) => mensagem.includes('resposta HTTP') && detalhe.status === 204));
  assert.ok(!JSON.stringify(logs).includes(segredo));
  assert.ok(!JSON.stringify(logs).includes(uri));
});

test('401 autenticado entrega o token rejeitado ao contexto e login inválido preserva a sessão do contexto', async () => {
  const expirados = [];
  const api = createApi({ baseUrl, getToken: () => 'rejeitado',
    onUnauthorized: async token => { expirados.push(token); },
    fetchImpl: async () => Response.json({ erro: 'Acesso recusado pelo Flask.' }, { status: 401 }),
  });
  for (const options of [{}, { auth: false, method: 'POST', body: {} }]) {
    await assert.rejects(api('/api/login', options), { status: 401, message: 'Acesso recusado pelo Flask.' });
  }
  assert.deepEqual(expirados, ['rejeitado']);
});

test('padroniza erros de rede e HTTP sem expor erros internos de parsing', async () => {
  const rede = createApi({ baseUrl, fetchImpl: async () => { throw new Error('mensagem interna'); } });
  await assert.rejects(rede('/api/login', { auth: false }), { name: 'ApiError', status: 0 });
  const api = createApi({ baseUrl, getToken: () => 'sessao', fetchImpl: async () => new Response('<html/>', { status: 503 }) });
  await assert.rejects(api('/api/materias'), { name: 'ApiError', status: 503 });
  const invalida = createApi({ baseUrl, getToken: () => 'sessao', fetchImpl: async () => new Response('<html/>') });
  await assert.rejects(invalida('/api/materias'), { name: 'ApiError', message: 'A API devolveu uma resposta JSON inválida.' });
});

test('uma base inválida ou uma rota protegida sem token não dispara rede', async () => {
  const fetchImpl = async () => assert.fail('A rede não deveria ser chamada');
  const semBase = createApi({ baseUrl: '', fetchImpl });
  await assert.rejects(semBase('/api/login', { auth: false }), ApiError);
  const semToken = createApi({ baseUrl, fetchImpl });
  await assert.rejects(semToken('/api/materias'), { status: 401 });
});
