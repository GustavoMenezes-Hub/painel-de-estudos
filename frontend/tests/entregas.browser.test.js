import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import process from 'node:process';
import { preview } from 'vite';

// Executar após o build, com PLAYWRIGHT_MODULE apontando para uma instalação existente.
test('Entregas no navegador com API simulada', { skip: !process.env.PLAYWRIGHT_MODULE }, async (t) => {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0, proxy: {} } });
  t.after(() => new Promise(resolve => server.httpServer.close(resolve)));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: 'block', timezoneId: 'America/Fortaleza' });
  page.setDefaultTimeout(5000);
  const base = 'http://127.0.0.1:' + server.httpServer.address().port;
  const materia = { id_materias: 1, nome: 'Matemática', descricao: 'Teste' };
  const titulo = 'Atividade ' + 'x'.repeat(85);
  let entregas = [{ id_entregas: 7, id_materias: 1, titulo, data_vencimento: '2026-12-03', situacao: 'pendente' }];
  let materias = [materia], falhaMaterias = false, falhaLista = false;
  let statusAcao = 503, patches = 0, deletes = 0, leituras = 0;
  const erros = [];
  page.on('pageerror', erro => erros.push(erro.message));
  await page.addInitScript(() => globalThis.localStorage.setItem('painel_estudos_token', 'sessao-ficticia'));
  await page.route('**/*', async rota => {
    const req = rota.request(), url = new globalThis.URL(req.url());
    if (url.origin !== base) return rota.abort();
    if (!url.pathname.startsWith('/api/')) return rota.continue();
    const responder = (json, status = 200) => rota.fulfill({ status, json });
    if (req.method() === 'GET') {
      switch (url.pathname) {
        case '/api/usuarios/me': return responder({ id_usuarios: 1, nome: 'Teste', email: 'teste@example.invalid' });
        case '/api/materias/1': return responder(materia);
        case '/api/materias/2': return responder(materias.find(item => item.id_materias === 2));
        case '/api/materias': return falhaMaterias ? responder({ erro: 'Catálogo indisponível' }, 503) : responder(materias);
        case '/api/materias/1/entregas': case '/api/materias/2/entregas':
          return responder(entregas.filter(item => item.id_materias === Number(url.pathname.split('/')[3])));
        case '/api/entregas':
          leituras++;
          return falhaLista ? responder({ erro: 'Lista indisponível' }, 503) : responder(entregas);
        case '/api/anotacoes': case '/api/pomodoro': return responder([]);
      }
    }
    if (url.pathname === '/api/entregas' && req.method() === 'POST') {
      const nova = { ...req.postDataJSON(), id_entregas: 9 };
      entregas.push(nova);
      return responder(nova, 201);
    }
    if (url.pathname === '/api/entregas/9' && req.method() === 'PUT') {
      const editada = { ...req.postDataJSON(), id_entregas: 9 };
      entregas = entregas.map(item => item.id_entregas === 9 ? editada : item);
      return responder(editada);
    }
    if (url.pathname === '/api/entregas/7' && req.method() === 'PATCH') {
      patches++;
      assert.deepEqual(req.postDataJSON(), { situacao: 'realizado' });
      if (statusAcao !== 200) return responder({ erro: 'Falha ao concluir' }, statusAcao);
      entregas = [{ ...entregas[0], situacao: 'realizado' }];
      return responder(entregas[0]);
    }
    if (url.pathname === '/api/entregas/7' && req.method() === 'DELETE') {
      deletes++;
      if (statusAcao !== 204) return responder({ erro: 'Exclusão não confirmada' }, statusAcao);
      entregas = [];
      return rota.fulfill({ status: 204 });
    }
    erros.push(req.method() + ' ' + url.pathname);
    return responder({}, 404);
  });

  const ir = caminho => page.goto(base + caminho);
  const botao = nome => page.getByRole('button', { name: nome, exact: true });
  const campo = nome => page.getByLabel(nome, { exact: true });
  const texto = nome => page.getByText(nome, { exact: true }).first().waitFor();
  const total = (nome, n) => page.locator('.resumo-materia div').filter({ has: page.getByText(nome, { exact: true }) })
    .locator('dd').filter({ hasText: new RegExp('^' + n + '$') }).waitFor();
  const repetirClique = nome => botao(nome).evaluate(el => { el.click(); el.click(); });
  await ir('/materias/1');
  await total('Entregas pendentes', 1);
  assert.equal(await campo('Filtrar por matéria').count(), 0);
  await campo('Filtrar por situação').selectOption('realizado');
  await texto('Nenhuma entrega corresponde aos filtros.');
  await total('Entregas pendentes', 1);
  await campo('Filtrar por situação').selectOption('pendente');
  await repetirClique('Marcar como concluída');
  await texto('Falha ao concluir');
  assert.equal(patches, 1);
  await total('Entregas pendentes', 1);
  statusAcao = 200;
  await repetirClique('Marcar como concluída');
  await texto('Entrega concluída.');
  await texto('Nenhuma entrega corresponde aos filtros.');
  await total('Entregas concluídas', 1);
  assert.equal(patches, 2);
  await botao('Limpar filtros').click();
  await texto('Concluída');

  async function excluir(aceitar, repetido = false) {
    const perguntas = [];
    const confirmar = dialogo => {
      perguntas.push(dialogo.message());
      return aceitar ? dialogo.accept() : dialogo.dismiss();
    };
    page.on('dialog', confirmar);
    try {
      if (repetido) await repetirClique('Excluir');
      else await botao('Excluir').click();
    } finally { page.off('dialog', confirmar); }
    assert.equal(perguntas.length, 1);
    for (const parte of [titulo, materia.nome, '03/12/2026', 'permanente']) assert(perguntas[0].includes(parte));
  }
  await excluir(false);
  assert.equal(deletes, 0);
  statusAcao = 503;
  await excluir(true, true);
  await texto('Exclusão não confirmada');
  assert.equal(deletes, 1);
  statusAcao = 200;
  await excluir(true);
  await texto('O servidor não confirmou a exclusão da entrega.');
  await total('Entregas concluídas', 1);
  statusAcao = 204;
  await excluir(true, true);
  await texto('Entrega excluída.');
  await total('Entregas concluídas', 0);
  assert.equal(deletes, 3);

  materias = [];
  await ir('/entregas');
  const link = page.getByRole('link', { name: 'Cadastrar matéria' });
  await link.waitFor();
  assert.equal(await link.getAttribute('href'), '/materias?nova=1');
  assert(await botao('Nova entrega').isDisabled());
  falhaMaterias = true;
  falhaLista = true;
  await page.reload();
  await botao('Tentar carregar matérias novamente').waitFor();
  assert.equal(await link.count(), 0);
  assert.equal(await page.getByText('Nenhuma entrega cadastrada').count(), 0);
  materias = [materia]; falhaMaterias = false; falhaLista = false;
  await botao('Tentar carregar matérias novamente').click();
  await botao('Tentar carregar entregas novamente').click();
  await texto('Nenhuma entrega cadastrada');
  assert(await botao('Nova entrega').isEnabled());

  entregas = [{ id_entregas: 8, titulo, id_materias: 1, situacao: 'pendente', data_vencimento: '2026-12-03' }];
  await page.clock.install({ time: new Date('2026-12-03T23:59:50-03:00') });
  await ir('/entregas?nova=1');
  await texto('Vence hoje');
  const antes = leituras;
  await page.clock.fastForward(15000);
  await texto('Atrasada há 1 dia');
  assert.equal(leituras, antes);
  await campo('Filtrar por matéria').selectOption('1');
  await botao('Limpar filtros').click();
  assert(page.url().endsWith('?nova=1'));
  await botao('Cancelar').click();

  for (const tema of ['escuro', 'claro']) {
    await page.evaluate(valor => globalThis.localStorage.setItem('painel_estudos_preferencias_1', JSON.stringify({ tema: valor })), tema);
    await page.reload();
    await texto(titulo);
    assert.equal(await page.evaluate(() => globalThis.document.documentElement.dataset.tema), tema);
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      await campo('Período de vencimento').selectOption('personalizado');
      await campo('Data inicial').fill('2026-12-10');
      await campo('Data final').fill('2026-12-01');
      await texto('A data inicial deve ser anterior ou igual à data final.');
      await botao('Limpar filtros').click();
      assert(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth));
    }
  }
  materias = [materia, { id_materias: 2, nome: 'História' }];
  entregas = [];
  await ir('/materias/1');
  await botao('Nova entrega').click();
  await campo('Título').fill('Leitura');
  await campo('Vencimento').fill('2026-12-12');
  await botao('Salvar entrega').click();
  await texto('Leitura');
  await total('Entregas pendentes', 1);
  await botao('Editar').click();
  await campo('Título').fill('Leitura revisada');
  await campo('Matéria').selectOption('2');
  await botao('Salvar entrega').click();
  await total('Entregas pendentes', 0);
  await texto('Nenhuma entrega vinculada');
  await ir('/materias/2');
  await texto('Leitura revisada');
  await total('Entregas pendentes', 1);
  await ir('/entregas');
  await texto('Leitura revisada');
  assert.equal(await page.locator('.entregas-section__list li').count(), 1);
  assert.deepEqual(erros, []);
});
