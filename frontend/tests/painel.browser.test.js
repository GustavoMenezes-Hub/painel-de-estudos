import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { createRequire } from 'node:module';
import { preview } from 'vite';

test('Painel no Chrome: consultas, conclusão, meta, gráfico, atalhos e temas', {skip:!process.env.PLAYWRIGHT_MODULE},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const server=await preview({logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
  t.after(()=>new Promise(resolve=>server.httpServer.close(resolve)));
  const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE});
  t.after(()=>browser.close());
  const page=await browser.newPage({timezoneId:'America/Fortaleza',serviceWorkers:'block'});
  page.setDefaultTimeout(4500);
  const base='http://127.0.0.1:'+server.httpServer.address().port;
  const chave='painel_estudos_preferencias_4';
  const antigas={tema:'escuro',foco:17,pausa:0,metaAtiva:true,metaDiaria:6,som:true,notificacoes:true};
  await page.addInitScript(({chave,antigas})=>{
    globalThis.localStorage.setItem('painel_estudos_token','simulado');
    if(!globalThis.localStorage.getItem(chave))globalThis.localStorage.setItem(chave,JSON.stringify(antigas));
  },{chave,antigas});
  const consultas={}, erros=new Set();
  const vencimentos=['2026-12-01','2026-12-03','2026-12-04'];
  const entregas=Array.from({length:12},(_,i)=>({id_entregas:i+1,titulo:i===0?'X'.repeat(100):'Entrega '+(i+1),
    situacao:'pendente',id_materias:10,data_vencimento:vencimentos[Math.floor(i/4)]}));
  const materias=[{id_materias:10,nome:'Matéria'}];
  let patches=0,posts=0, falha=true;
  await page.route('**/*',async rota=>{
    const req=rota.request(),url=new globalThis.URL(req.url());
    if(url.origin!==base)return rota.abort();
    if(!url.pathname.startsWith('/api/'))return rota.continue();
    const recurso=url.pathname.slice(5);
    const responder=(json,status=200)=>rota.fulfill({json,status});
    if(req.method()==='GET'){
      consultas[recurso]=(consultas[recurso]??0)+1;
      if(erros.has(recurso))return responder({erro:'Erro em '+recurso},503);
      if(recurso==='usuarios/me')return responder({id_usuarios:4,nome:'Visitante'});
      if(recurso==='entregas')return responder(entregas);
      if(recurso==='materias')return responder(materias);
      if(recurso==='anotacoes')return responder([]);
      if(recurso==='pomodoro')return responder([{id_pomodoro:1,inicio:'2026-12-03T09:00:00Z',duracao_foco_min:120,concluida:true}]);
      if(recurso==='painel/resumo')return responder({total_minutos_foco:90,sessoes_concluidas:3,entregas_pendentes:12});
    }
    if(req.method()==='PATCH'&&recurso==='entregas/1'){
      patches++;assert.deepEqual(req.postDataJSON(),{situacao:'realizado'});
      if(falha)return responder({erro:'Falha temporária'},503);
      entregas[0].situacao='realizado';return responder(entregas[0]);
    }
    if(req.method()==='POST')posts++;
    return responder({},404);
  });
  const abrir=()=>page.goto(base+'/painel');
  const btn=s=>page.getByRole('button',{name:s,exact:true});
  const campo=s=>page.getByLabel(s,{exact:true});
  const mensagem=s=>page.getByText(s,{exact:true}).first().waitFor();
  const prefs=()=>page.evaluate(k=>JSON.parse(globalThis.localStorage.getItem(k)),chave);
  await page.clock.install({time:new Date('2026-12-03T15:00:00Z')});
  await abrir();
  await page.getByRole('region',{name:'Resumo do estudo'}).getByText('1h 30min',{exact:true}).waitFor();
  await mensagem('Entregas atrasadas (4)');await mensagem('Entregas de hoje (4)');await mensagem('Próximos dias (4)');
  await mensagem('2h');await mensagem('Meta de tempo desativada.');
  await mensagem('Nenhuma anotação para revisar.');
  assert.deepEqual(consultas,{'usuarios/me':1,materias:1,entregas:1,pomodoro:1,anotacoes:1,'painel/resumo':1});
  const atrasadas=page.getByRole('region',{name:'Entregas atrasadas'});
  const totalAberto=page.getByRole('definition').filter({hasText:/^12$/});
  await totalAberto.waitFor();
  assert.equal(await atrasadas.getByRole('listitem').count(),3);
  for(const nome of ['Entregas de hoje','Próximos dias']){
    assert.equal(await page.getByRole('region',{name:nome}).getByRole('listitem').count(),3);
  }
  const concluir=()=>atrasadas.getByRole('button').first().evaluate(b=>{b.click();b.click();});
  await concluir();await mensagem('Falha ao concluir a entrega. Falha temporária');assert.equal(patches,1);
  await mensagem('Entregas atrasadas (4)');await totalAberto.waitFor();
  assert.equal(await atrasadas.getByText('Entrega 4').count(),0);
  falha=false;await concluir();await mensagem('Entrega concluída.');await mensagem('Entregas atrasadas (3)');
  assert.equal(patches,2);assert.equal(consultas.entregas,1);await mensagem('Entrega 4');
  await page.getByRole('definition').filter({hasText:/^11$/}).waitFor();
  await mensagem('Entregas de hoje (4)');await mensagem('Próximos dias (4)');

  await btn('Configurar meta').click();await campo('Periodicidade').selectOption('diaria');
  assert.equal(await campo('Horas').inputValue(),'2');await btn('Salvar meta').click();
  await mensagem('100% da meta');await mensagem('Meta de foco atingida!');
  await btn('Configurar meta').click();await campo('Periodicidade').selectOption('semanal');
  assert.equal(await campo('Horas').inputValue(),'10');await campo('Horas').fill('1');
  page.once('dialog',d=>d.dismiss());await btn('Salvar meta').click();
  assert.equal((await prefs()).metaFocoPeriodo,'diaria');
  page.once('dialog',d=>d.accept());await btn('Salvar meta').click();await mensagem('200% da meta');
  assert.equal(await page.locator('progress').getAttribute('value'),'60');
  assert.deepEqual(await prefs(),{...antigas,metaFocoPeriodo:'semanal',metaFocoMinutos:60});

  for(const tema of ['escuro','claro']){
    await page.evaluate(({chave,tema})=>{const dados=JSON.parse(globalThis.localStorage.getItem(chave));globalThis.localStorage.setItem(chave,JSON.stringify({...dados,tema}));},{chave,tema});
    await page.reload();await mensagem('200% da meta');
    await page.locator('summary').focus();await page.keyboard.press('Enter');
    assert.equal(await page.locator('tbody tr').count(),31);
    assert.equal(await page.locator('.painel-trilho.futuro').count(),28);
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:850});
      assert.equal(await page.locator('html').getAttribute('data-tema'),tema);
      assert(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth<=globalThis.innerWidth));
    }
  }
  await btn('Configurar meta').click();
  await campo('Horas').fill('0');await campo('Minutos').fill('0');await btn('Salvar meta').click();
  await page.getByText(/Informe horas e minutos inteiros/).waitFor();
  await campo('Horas').fill('1');
  await page.evaluate(k=>{
    const original=globalThis.Storage.prototype.setItem;
    globalThis.Storage.prototype.setItem=function(chave,valor){
      if(chave===k)throw new Error('Escrita indisponível');
      return original.call(this,chave,valor);
    };
  },chave);
  await btn('Salvar meta').click();await mensagem('Não foi possível salvar a meta nas preferências deste navegador.');
  assert.equal((await prefs()).metaFocoMinutos,60);
  erros.add('pomodoro');await page.reload();await mensagem('Erro em pomodoro');await mensagem('Progresso indisponível.');
  await mensagem('Próximos dias (4)');assert.equal(await page.locator('.painel-grafico').count(),0);
  erros.clear();await btn('Tentar novamente').click();await mensagem('200% da meta');
  erros.add('entregas');await page.reload();await mensagem('Erro em entregas');await mensagem('200% da meta');
  erros.clear();await btn('Tentar novamente').click();await mensagem('Entregas atrasadas (3)');
  const nav=page.getByRole('navigation',{name:'Atalhos do painel'});
  assert.deepEqual((await nav.getByRole('link').allTextContents()).map(texto=>texto.trim()),
    ['Nova entrega','Iniciar Pomodoro','Nova matéria','Nova anotação']);
  assert(await nav.evaluate((elemento) =>
    Boolean(elemento.compareDocumentPosition(globalThis.document.querySelector('.painel-grupos')) & 4)));

  const situacao=campo('Filtrar por situação');
  const periodo=campo('Período de vencimento');
  const titulos=page.locator('.entregas-section__title');
  for(const [nome,valor,esperados] of [
    ['Ver entregas atrasadas','anterior',['Entrega 2','Entrega 3','Entrega 4']],
    ['Ver entregas de hoje','hoje',['Entrega 5','Entrega 6','Entrega 7','Entrega 8']],
    ['Ver entregas dos próximos dias','7',['Entrega 9','Entrega 10','Entrega 11','Entrega 12']],
  ]){
    const caminho='/entregas?situacao=pendente&periodo='+valor;
    const link=page.getByRole('link',{name:nome,exact:true});
    assert.equal(await link.getAttribute('href'),caminho);
    await link.click();await page.waitForURL(base+caminho);
    await titulos.first().waitFor();
    assert.equal(await situacao.inputValue(),'pendente');
    assert.equal(await periodo.inputValue(),valor);
    assert.deepEqual(await titulos.allTextContents(),esperados);
    await page.goBack();
  }

  await page.getByRole('link',{name:'Ver todas as entregas',exact:true}).click();
  await page.waitForURL(base+'/entregas');
  await titulos.first().waitFor();
  assert.equal(await situacao.inputValue(),'');
  assert.equal(await periodo.inputValue(),'');
  assert.equal(await titulos.count(),12);

  const recorte=base+'/entregas?situacao=pendente&periodo=hoje';
  await page.goto(recorte);
  await btn('Nova entrega').click();
  await page.waitForURL(recorte+'&nova=1');
  assert.equal(await situacao.inputValue(),'pendente');
  assert.equal(await periodo.inputValue(),'hoje');
  await btn('Cancelar').click();await page.waitForURL(recorte);
  assert.equal(await periodo.inputValue(),'hoje');
  await periodo.selectOption('anterior');
  await situacao.selectOption('realizado');
  await page.waitForURL(base+'/entregas?situacao=realizado&periodo=anterior');
  assert.equal(await titulos.count(),1);
  const leituras=consultas.entregas;
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Entregas',exact:true}).click();
  await page.waitForURL(base+'/entregas');
  assert.equal(await situacao.inputValue(),'');
  await page.goBack();
  assert.equal(await situacao.inputValue(),'realizado');
  assert.equal(await periodo.inputValue(),'anterior');
  assert.equal(consultas.entregas,leituras);

  await page.goto(base+'/entregas?situacao=invalida&periodo=99&nova=1');
  await titulos.first().waitFor();
  assert.equal(await situacao.inputValue(),'');
  assert.equal(await periodo.inputValue(),'');
  assert.equal(await titulos.count(),12);
  await btn('Limpar filtros').click();
  await page.waitForURL(base+'/entregas?nova=1');
  assert(await page.getByRole('form',{name:'Nova entrega'}).isVisible());
  await abrir();
  for(const [nome,caminho,controle] of [
    ['Nova matéria','/materias?nova=1','Nome'],['Nova entrega','/entregas?nova=1','Título'],
    ['Nova anotação','/anotacoes?editar=nova','Texto da anotação'],['Iniciar Pomodoro','/pomodoro','Foco (minutos)']
  ]){
    const link=nav.getByRole('link',{name:nome});await link.waitFor();
    assert.equal(await link.getAttribute('href'),caminho);await link.click();await page.waitForURL(base+caminho);
    await page.getByLabel(controle,{exact:false}).first().waitFor();
    if(nome==='Iniciar Pomodoro')assert.equal(await campo('Pausa (minutos)').inputValue(),'0');
    await abrir();
  }
  assert.equal(posts,0);
  materias.length=0;await page.reload();await page.getByRole('link',{name:'Cadastrar matéria',exact:true}).waitFor();
  assert(await btn('Nova entrega').isDisabled());
  erros.add('materias');await page.reload();await mensagem('Erro em materias');
  assert.equal(await page.getByRole('link',{name:'Cadastrar matéria',exact:true}).count(),0);
  await page.evaluate(k=>globalThis.localStorage.setItem(k,'inválido'),chave);
  await page.reload();await mensagem('Não foi possível ler as preferências locais desta conta.');
});
