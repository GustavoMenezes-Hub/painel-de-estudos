import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { createRequire } from 'node:module';
import { preview } from 'vite';

test('Anotações no navegador com API isolada e relógio controlado', {skip: !process.env.PLAYWRIGHT_MODULE}, async t => {
  const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const server = await preview({logLevel:'silent', preview:{host:'127.0.0.1',port:0,proxy:{}}});
  t.after(() => new Promise(resolve => server.httpServer.close(resolve)));
  const browser = await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE});
  t.after(() => browser.close());
  const page = await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(4500);
  const base = 'http://127.0.0.1:' + server.httpServer.address().port;
  let conta = 1, modo = 'ok', posts = 0, listas = 0, detalhes = 0, ativa = 0, maximo = 0;
  let liberar, falhaPost = false;
  const envios = [];
  const original = { id_anotacoes:1,id_materias:1,situacao:'estudada',texto:'x'.repeat(225)+' Ação',
    data_criacao:'2026-12-01T00:00:00Z' };
  const notas = [{...original}];
  await page.addInitScript(() => {
    if (!globalThis.sessionStorage.getItem('teste_iniciado')) {
      globalThis.localStorage.setItem('painel_estudos_token','simulado');
      globalThis.sessionStorage.setItem('teste_iniciado','1');
    }
  });
  await page.route('**/*', async rota => {
    const req = rota.request(), url = new globalThis.URL(req.url());
    if (url.origin !== base) return rota.abort();
    if (!url.pathname.startsWith('/api/')) return rota.continue();
    const responder = (json,status=200) => rota.fulfill({json,status});
    const usuario = {id_usuarios:conta,nome:'Teste'};
    if (url.pathname.endsWith('/login')) return responder({access_token:'simulado',usuario});
    if (url.pathname.endsWith('/usuarios/me')) return responder(usuario);
    if (url.pathname.endsWith('/materias')) return responder([{id_materias:1,nome:'Lógica'}]);
    if (url.pathname.endsWith('/anotacoes') && req.method()==='GET') { listas++; return responder(notas); }
    if (url.pathname.endsWith('/anotacoes') && req.method()==='POST') {
      posts++;
      if (falhaPost) return rota.abort();
      const copia = {...req.postDataJSON(), id_anotacoes:2, data_criacao:'2026-12-02T00:00:00Z'};
      assert.deepEqual(req.postDataJSON(),{texto:original.texto,id_materias:1,situacao:'pendente_revisao'});
      notas.push(copia);
      return responder(copia,201);
    }
    const nota = notas.find(n=>url.pathname === '/api/anotacoes/'+n.id_anotacoes);
    if (nota && req.method()==='GET') { detalhes++; return responder(nota); }
    if (nota && req.method()==='PATCH') {
      const dados=req.postDataJSON();
      ativa++; maximo=Math.max(ativa,maximo); envios.push(dados);
      try {
        if (modo==='aguardar') await new Promise(resolve=>{liberar=resolve;});
        if (typeof modo==='number') return await responder({erro:'Falha simulada'},modo);
        Object.assign(nota,dados);
        if (modo==='perdida') return await rota.abort();
        return await responder(nota);
      } finally { ativa--; }
    }
    return responder([]);
  });
  const botao = nome => page.getByRole('button',{name:nome,exact:true});
  const mensagem = texto => page.getByText(texto,{exact:true}).first().waitFor();
  const texto = page.getByLabel('Texto da anotação',{exact:true});
  const ir = caminho => page.goto(base+caminho);
  await ir('/anotacoes');
  await botao('Duplicar').waitFor();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  // A pausa fixa permite testar exatamente o limite de 800 ms.
  const leituras = listas;
  await page.getByLabel('Pesquisar no texto').fill('ACAO');
  await page.getByLabel('Filtrar por situação').selectOption('estudada');
  await page.getByLabel('Filtrar por matéria').selectOption('1');
  await page.getByLabel('Ordenar por').selectOption('materia');
  assert.equal(await page.locator('.estudo-nota').count(),1);
  assert.equal(listas,leituras);
  falhaPost=true;
  await botao('Duplicar').click();
  await page.getByText(/Confira a coleção atualizada/).waitFor();
  await botao('Duplicar').waitFor();
  assert(listas>leituras);
  falhaPost=false;
  await botao('Duplicar').evaluate(b=>{b.click();b.click();});
  await mensagem('Cópia criada como pendente de revisão.');
  assert.equal(posts,2); assert.deepEqual(notas[0],original);
  assert.equal(await page.locator('.estudo-nota').count(),1);
  await botao('Visualizar cópia').click();
  await texto.waitFor();
  await page.clock.runFor(1000);
  assert.equal(envios.length,0);
  modo='aguardar';
  await texto.fill('A');
  await page.clock.runFor(799);
  assert.equal(envios.length,0);
  const envio = () => page.waitForRequest(r=>r.method()==='PATCH');
  const um = envio();
  await page.clock.runFor(1); await um; await mensagem('Salvando...');
  await texto.fill('AB');
  await page.clock.runFor(900);
  assert.equal(envios.length,1);
  const dois = envio();
  liberar();
  await page.waitForFunction(()=>globalThis.document.body.innerText.includes('Alterações pendentes'));
  await page.clock.runFor(10); await dois;
  await mensagem('Salvando...');
  assert.equal(await texto.inputValue(),'AB');
  modo='ok'; liberar(); await mensagem('Salvo');
  assert.equal(maximo,1); assert.deepEqual(envios,[{texto:'A'},{texto:'AB'}]);

  for (const erro of [404,409,'perdida']) {
    modo=erro;
    await texto.fill('Rascunho '+erro);
    await page.clock.runFor(800); await mensagem('Erro ao salvar');
    assert.equal(await texto.inputValue(),'Rascunho '+erro);
    const antes=envios.length, gets=detalhes;
    modo='ok'; await botao('Tentar novamente').click(); await mensagem('Salvo');
    if (erro==='perdida') {assert.equal(envios.length,antes);assert(detalhes>gets);}
  }
  await texto.fill(' ');
  await page.clock.runFor(800);
  await page.getByText(/Escreva uma anotação válida/).waitFor();
  const enderecoDaEdicao = page.url();
  await page.getByLabel('Filtrar por situação').selectOption('pendente_revisao');
  assert.equal(page.url(), enderecoDaEdicao);
  assert.equal(await botao('Continuar editando').count(), 0);
  assert.equal(await texto.inputValue(), ' ');
  await page.getByLabel('Filtrar por situação').selectOption('estudada');
  await botao('Editar').first().click();
  await page.clock.runFor(1600);
  await botao('Continuar editando').click();
  assert.equal(await texto.inputValue(),' ');
  await texto.fill('Recuperar após reload');
  await page.reload();
  await botao('Recuperar rascunho').click();
  assert.equal(await texto.inputValue(),'Recuperar após reload');
  modo=401;
  await page.clock.runFor(800);
  await page.waitForURL('**/entrar');
  async function entrar(id) {
    conta=id;
    await ir('/entrar');
    await page.getByLabel('E-mail').fill('teste@example.invalid');
    await page.getByLabel('Senha',{exact:true}).fill('ficticia');
    await botao('Entrar').click();
    await page.waitForURL('**/painel');
    await ir('/anotacoes?editar=2');
    await texto.waitFor();
  }
  await entrar(2);
  assert.equal(await botao('Recuperar rascunho').count(),0);
  await botao('Sair').click();
  await entrar(1);
  await botao('Recuperar rascunho').click();
  assert.equal(await texto.inputValue(),'Recuperar após reload');
  modo='ok';
  await page.getByRole('link',{name:'Estudar esta anotação'}).first().click();
  await botao('Salvar e sair').click();
  await page.waitForURL('**/pomodoro?**');
  assert.equal(notas[1].texto,'Recuperar após reload');
  await ir('/anotacoes?editar=2'); await texto.waitFor();
  await texto.fill('Descartar');
  await botao('Fechar').click();
  await page.clock.runFor(1600);
  await botao('Descartar alterações ainda não enviadas').click();
  assert.equal(notas[1].texto,'Recuperar após reload');
  for (const tema of ['escuro','claro']) {
    await page.evaluate(valor=>globalThis.localStorage.setItem('painel_estudos_preferencias_1',JSON.stringify({tema:valor})),tema);
    await ir('/anotacoes?editar=2'); await texto.waitFor();
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:850});
      assert.equal(await page.locator('html').getAttribute('data-tema'),tema);
      assert(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth<=globalThis.innerWidth));
    }
  }
});
