import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import process from 'node:process';
import test from 'node:test';
import { preview } from 'vite';

test('Revisão no Painel, na matéria e na lista com API simulada', { skip: !process.env.PLAYWRIGHT_MODULE }, async t => {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const servidor = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0, proxy: {} } });
  t.after(() => new Promise(resolve => servidor.httpServer.close(resolve)));
  const navegador = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  t.after(() => navegador.close());
  const pagina = await navegador.newPage({ serviceWorkers: 'block' });
  pagina.setDefaultTimeout(4500);
  const base = 'http://127.0.0.1:' + servidor.httpServer.address().port;
  const materias = [{ id_materias: 10, nome: 'Lógica' }, { id_materias: 20, nome: 'Álgebra' }];
  const anotacoes = Array.from({ length: 6 }, (_, i) => ({
    id_anotacoes: i + 1, id_materias: i === 4 ? 20 : 10, data_criacao: `2026-12-0${i + 1}T10:00:00Z`,
    texto: i === 4 ? 'Matrizes ' + 'x'.repeat(140) : 'Trecho ' + (i + 1),
    situacao: i === 5 ? 'estudada' : 'pendente_revisao',
  }));
  const leituras = new Map();
  let falharLeitura = true;
  let falharAlteracao = true;
  let alteracoes = 0;
  let criacoes = 0;
  await pagina.addInitScript(() => {
    globalThis.localStorage.setItem('painel_estudos_token', 'simulado');
    globalThis.localStorage.setItem('painel_estudos_identidade_materias_4', JSON.stringify({ 10: { cor: 'verde', icone: 'Cálculo' } }));
  });
  await pagina.route('**/*', async rota => {
    const requisicao = rota.request();
    const url = new globalThis.URL(requisicao.url());
    if (url.origin !== base) return rota.abort();
    const caminho = url.pathname;
    if (!caminho.startsWith('/api/')) return rota.continue();
    const responder = (json, status = 200) => rota.fulfill({ json, status });
    if (requisicao.method() === 'GET') {
      const chave = caminho + url.search;
      leituras.set(chave, (leituras.get(chave) ?? 0) + 1);
      if (caminho === '/api/usuarios/me') return responder({ id_usuarios: 4, nome: 'Estudante' });
      if (caminho === '/api/materias') return responder(materias);
      if (caminho === '/api/materias/10') return responder(materias[0]);
      if (caminho === '/api/anotacoes') {
        if (falharLeitura) return responder({ erro: 'Falha nas anotações' }, 503);
        const id = url.searchParams.get('id_materias');
        return responder(id ? anotacoes.filter(nota => String(nota.id_materias) === id) : anotacoes);
      }
      if (caminho === '/api/anotacoes/4') return responder(anotacoes[3]);
      return responder([]);
    }
    if (requisicao.method() === 'PATCH' && caminho === '/api/anotacoes/4') {
      alteracoes++;
      assert.deepEqual(requisicao.postDataJSON(), { situacao: 'estudada' });
      if (falharAlteracao) return responder({ erro: 'Falha na alteração' }, 503);
      anotacoes[3].situacao = 'estudada';
      return responder(anotacoes[3]);
    }
    if (requisicao.method() === 'POST') criacoes++;
    return responder({}, 404);
  });

  const abrir = caminho => pagina.goto(base + caminho);
  const fila = pagina.getByRole('region', { name: 'Revisar anotações' });
  const verTodas = fila.getByRole('link', { name: 'Ver todas para revisão' });
  const estudar = fila.getByRole('link', { name: 'Estudar esta anotação' });
  const campo = nome => pagina.getByLabel(nome, { exact: true });
  await abrir('/painel');
  await fila.getByRole('alert').getByText('Falha nas anotações').waitFor();
  await pagina.getByRole('region', { name: 'Progresso mensal' }).locator('table').waitFor({ state: 'attached' });
  await pagina.getByRole('region', { name: 'Entregas de hoje' }).waitFor();
  assert.equal(await fila.getByText('Nenhuma anotação para revisar.').count(), 0);
  falharLeitura = false;
  await fila.getByRole('button', { name: 'Tentar novamente' }).click();
  await fila.getByText('5 anotações pendentes de revisão').waitFor();
  assert.equal(leituras.get('/api/anotacoes'), 2);
  assert.equal(leituras.get('/api/entregas'), 1);
  assert.equal(leituras.get('/api/pomodoro'), 1);
  assert.deepEqual((await fila.getByRole('heading', { level: 3 }).allTextContents()).map(nome => nome.trim()),
    ['Álgebra', 'Lógica', 'Lógica']);
  assert.deepEqual(await fila.locator('li p').allTextContents(), ['Matrizes ' + 'x'.repeat(111) + '…', 'Trecho 4', 'Trecho 3']);
  assert.equal(await verTodas.getAttribute('href'), '/anotacoes?situacao=pendente_revisao');
  await verTodas.click();
  await pagina.getByRole('heading', { name: 'Minhas anotações' }).waitFor();
  assert.equal(await campo('Filtrar por situação').inputValue(), 'pendente_revisao');
  await pagina.getByText('Trecho 1', { exact: true }).waitFor();
  assert.equal(await pagina.locator('.estudo-nota').count(), 5);
  await abrir('/anotacoes?materia=20&situacao=invalida');
  await pagina.locator('.estudo-nota').first().waitFor();
  await campo('Filtrar por matéria').locator('option[value="20"]').waitFor({ state: 'attached' });
  assert.equal(await campo('Filtrar por matéria').inputValue(), '20');
  assert.equal(await campo('Filtrar por situação').inputValue(), '');
  assert.equal(await pagina.locator('.estudo-nota').count(), 1);
  await abrir('/anotacoes?materia=999&situacao=pendente_revisao');
  await pagina.getByText('Trecho 1', { exact: true }).waitFor();
  assert.equal(await campo('Filtrar por matéria').inputValue(), '');
  assert.equal(await pagina.locator('.estudo-nota').count(), 5);

  await abrir('/materias/10');
  await fila.getByText('4 anotações pendentes de revisão').waitFor();
  const indicadores = pagina.getByRole('region', { name: 'Resumo da matéria' });
  assert.equal(await indicadores.locator('dl > div').filter({ hasText: 'Anotações' }).locator('dd').textContent(), '5');
  assert.equal(leituras.get('/api/anotacoes?id_materias=10'), 1);
  assert.equal(await fila.locator('li .marca-verde .lucide-calculator').count(), 3);
  assert.deepEqual(await fila.locator('li p').allTextContents(), ['Trecho 4', 'Trecho 3', 'Trecho 2']);
  assert.equal(await estudar.first().getAttribute('href'), '/pomodoro?id_materias=10&id_anotacoes=4');
  await estudar.first().click();
  await campo('Anotação (opcional)').waitFor();
  assert.equal(await campo('Matéria').inputValue(), '10');
  assert.equal(await campo('Anotação (opcional)').inputValue(), '4');
  assert.equal(await pagina.getByRole('timer').count(), 0);
  assert.equal(criacoes, 0);
  assert.equal(alteracoes, 0);

  await abrir('/materias/10');
  await fila.getByText('4 anotações pendentes de revisão').waitFor();
  const recorte = '/anotacoes?materia=10&situacao=pendente_revisao';
  assert.equal(await verTodas.getAttribute('href'), recorte);
  await verTodas.click();
  const nota = pagina.locator('.estudo-nota').filter({ hasText: 'Trecho 4' });
  await nota.waitFor();
  assert.equal(await campo('Filtrar por matéria').inputValue(), '10');
  assert.equal(await campo('Filtrar por situação').inputValue(), 'pendente_revisao');
  assert.equal(await pagina.locator('.estudo-nota').count(), 4);
  await nota.getByRole('button', { name: 'Editar', exact: true }).click();
  await pagina.waitForURL(base + recorte + '&editar=4');
  await campo('Texto da anotação').waitFor();
  await pagina.getByRole('button', { name: 'Fechar', exact: true }).click();
  await pagina.waitForURL(base + recorte);

  const situacao = nota.getByLabel('Alterar situação', { exact: true });
  const antes = leituras.get('/api/anotacoes');
  await situacao.selectOption('estudada');
  await pagina.getByText('Falha na alteração', { exact: true }).waitFor();
  assert.equal(await situacao.inputValue(), 'pendente_revisao');
  assert.equal(await pagina.locator('.estudo-nota').count(), 4);
  falharAlteracao = false;
  await situacao.selectOption('estudada');
  await pagina.getByText('Situação atualizada.', { exact: true }).waitFor();
  assert.equal(await nota.count(), 0);
  assert.equal(leituras.get('/api/anotacoes'), antes);
  assert.equal(alteracoes, 2);
  await abrir('/painel');
  await fila.getByText('4 anotações pendentes de revisão').waitFor();
  await fila.getByText('Trecho 2', { exact: true }).waitFor();
  assert.equal(await fila.getByText('Trecho 4', { exact: true }).count(), 0);
  assert.equal(criacoes, 0);
});
