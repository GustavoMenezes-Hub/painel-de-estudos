import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { createRequire } from 'node:module';
import { preview } from 'vite';

test('Pomodoro no Chrome com histórico, relógio, áudio e notificações controlados', {skip:!process.env.PLAYWRIGHT_MODULE}, async t => {
  const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const server = await preview({logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
  t.after(()=>new Promise(resolve=>server.httpServer.close(resolve)));
  const browser = await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE});
  t.after(()=>browser.close());
  const ctx = await browser.newContext({serviceWorkers:'block'});
  const base = 'http://127.0.0.1:'+server.httpServer.address().port;
  const inicio = '2026-12-03T12:00:00Z';
  const original = {id_pomodoro:1,inicio,duracao_foco_min:1,duracao_pausa_min:1,tipo:'Leitura',id_materias:10,id_anotacoes:6,concluida:false};
  const sessoes=[{...original}];
  const materias=[{id_materias:10,nome:'História'}], notas=[{id_anotacoes:6,id_materias:10,texto:'Capítulo 1'}];
  let falhar=false, indisponivel=false, posts=0;
  await ctx.addInitScript(() => {
    const w=globalThis;
    w.localStorage.setItem('painel_estudos_token','teste');
    if (!w.localStorage.getItem('painel_estudos_preferencias_4'))
      w.localStorage.setItem('painel_estudos_preferencias_4',JSON.stringify({tema:'escuro',foco:17,pausa:0}));
    w.tons=[]; w.alertas=[]; w.pedidos=0;
    Object.defineProperty(w.document,'hidden',{configurable:true,get:()=>true});
    w.Notification=class {
      static permission='default';
      static async requestPermission(){w.pedidos++;return this.permission='granted';}
      constructor(msg){w.alertas.push(msg);}
    };
    w.AudioContext=class {
      currentTime=0;
      async resume(){this.state='running';}
      async close(){this.state='closed';}
      createOscillator(){const frequency={};return {frequency,connect(){},start(){w.tons.push(frequency.value);},stop(){}};}
      createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
    };
  });
  await ctx.route('**/*', async r=>{
    const url=new globalThis.URL(r.request().url()), metodo=r.request().method();
    if(url.origin!==base)return r.abort();
    if(!url.pathname.startsWith('/api/'))return r.continue();
    const json=(valor,status=200)=>r.fulfill({json:valor,status});
    if(url.pathname.endsWith('/usuarios/me'))return json({id_usuarios:4,nome:'Teste'});
    if(url.pathname.endsWith('/materias'))return json(materias);
    if(url.pathname.endsWith('/anotacoes'))return json(notas);
    if(url.pathname==='/api/pomodoro'){
      if(metodo==='GET')return indisponivel?json({erro:'Histórico indisponível'},503):json(sessoes);
      assert.equal(metodo,'POST');
      const nova={...r.request().postDataJSON(),id_pomodoro:++posts+1,concluida:false};
      sessoes.push(nova);return json(nova,201);
    }
    const s=sessoes.find(s=>url.pathname==='/api/pomodoro/'+s.id_pomodoro);
    if(s && metodo==='GET')return json(s);
    if(s && metodo==='PATCH'){
      assert.deepEqual(r.request().postDataJSON(),{concluida:true});
      if(falhar)return json({erro:'Falha de conclusão'},503);
      s.concluida=true;return json(s);
    }
    throw Error('Chamada inesperada: '+metodo+' '+url.pathname);
  });
  async function aba(){
    const page=await ctx.newPage();page.setDefaultTimeout(4500);
    await page.clock.install({time:new Date(inicio)});
    await page.clock.pauseAt(new Date(Date.parse(inicio)+1000));
    return page;
  }
  const p=await aba();
  const ir=(url)=>p.goto(base+url);
  const campo=n=>p.getByLabel(n,{exact:true});
  const botao=(n,page=p)=>page.getByRole('button',{name:n,exact:true});
  const mensagem=(s,page=p)=>page.getByText(s,{exact:true}).first().waitFor();
  const foco=campo('Foco (minutos)'),pausa=campo('Pausa (minutos)');
  await ir('/pomodoro?id_materias=10&id_anotacoes=6&repetir=1');
  assert.equal(await foco.inputValue(),'17');
  await campo('Tipo de sessão (opcional)').fill('Sessão teste');
  for(const [nome,f,b] of [['Pomodoro clássico',25,5],['Estudo prolongado',50,10],['Estudo intenso',90,15]]){
    await botao(nome+' · '+f+'/'+b).click();assert.equal(await foco.inputValue(),String(f));assert.equal(await pausa.inputValue(),String(b));
    assert.equal(await campo('Anotação (opcional)').inputValue(),'6');assert.equal(await campo('Matéria').inputValue(),'10');
    assert.equal(await campo('Tipo de sessão (opcional)').inputValue(),'Sessão teste');
  }
  const meta=campo('Meta diária de sessões');
  assert.equal(await meta.isChecked(),false);await meta.check();
  assert.equal(await campo('Sessões por dia').inputValue(),'4');
  for(const n of ['1','50','4'])await campo('Sessões por dia').selectOption(n);
  await mensagem('0 de 4 sessões concluídas hoje');
  await botao('Repetir última configuração').click();assert.equal(await foco.inputValue(),'1');
  assert.equal(await campo('Tipo de sessão (opcional)').inputValue(),'Leitura');
  await foco.fill('2');await pausa.fill('0');await botao('Iniciar sessão').click();
  await p.waitForURL('**/pomodoro/2');assert.deepEqual(sessoes[0],original);
  assert.equal(posts,1);assert.notEqual(sessoes[1].inicio,original.inicio);
  await p.getByRole('link',{name:'Usar esta configuração'}).click();assert.equal(await foco.inputValue(),'2');
  await ir('/pomodoro/1?resto=ok');
  await botao('Entrar no modo foco').click();assert.equal(await p.getByRole('timer').count(),1);
  assert(p.url().includes('resto=ok'));await p.reload();await botao('Sair do modo foco').focus();
  await p.keyboard.press('Enter');await botao('Entrar no modo foco').waitFor();assert(!p.url().includes('foco=1'));
  assert.equal(await p.evaluate(()=>globalThis.pedidos),0);
  await botao('Ativar notificações').click();await botao('Ativar som').click();
  const outra=await ctx.newPage();outra.setDefaultTimeout(4500);await outra.goto(base+'/pomodoro/1');
  await botao('Liberar áudio nesta aba',outra).click();
  await outra.evaluate(()=>{globalThis.Notification.permission='granted';});
  const contagens=async()=>Promise.all([p,outra].map(page=>page.evaluate(()=>[globalThis.tons.length,globalThis.alertas.length])));
  await p.clock.fastForward(Date.parse(inicio)+60000-await p.evaluate(()=>Date.now()));
  await mensagem('Tempo de pausa');await mensagem('Tempo de pausa',outra);
  async function esperarContagens(tons, notificacoes) {
    await assert.doesNotReject(async () => {
      for (let i=0;i<60;i++) {
        const valores=await contagens();
        if(valores[0][0]+valores[1][0]>=tons && valores[0][1]+valores[1][1]>=notificacoes) return;
        await new Promise(resolve=>globalThis.setTimeout(resolve,20));
      }
      assert.fail('Avisos não recebidos');
    });
  }
  await esperarContagens(1,1);
  let counts=await contagens();assert.equal(counts[0][0]+counts[1][0],1);assert.equal(counts[0][1]+counts[1][1],1);
  falhar=true;
  await p.clock.fastForward(60000);
  await botao('Tentar concluir novamente').waitFor();await botao('Tentar concluir novamente',outra).waitFor();
  await esperarContagens(3,2);
  counts=await contagens();assert.equal(counts[0][0]+counts[1][0],3);
  assert.equal(counts[0][1]+counts[1][1],2);
  falhar=false;await botao('Tentar concluir novamente').click();await mensagem('Conclusão registrada.');
  assert.deepEqual(await contagens(),counts);
  await outra.close();
  for(const tema of ['escuro','claro']){
    await p.evaluate(tema=>{const k='painel_estudos_preferencias_4';const prefs=JSON.parse(globalThis.localStorage.getItem(k));globalThis.localStorage.setItem(k,JSON.stringify({...prefs,tema}));},tema);
    for(const url of ['/pomodoro','/pomodoro/1?foco=1']){
      await ir(url);await p.getByText(url==='/pomodoro'?'Histórico de sessões':'Conclusão registrada.',{exact:true}).waitFor();
      assert.equal(await p.locator('html').getAttribute('data-tema'),tema);
      for(const width of [320,390,1280]){
        await p.setViewportSize({width,height:850});
        assert(await p.evaluate(()=>globalThis.document.documentElement.scrollWidth<=globalThis.innerWidth));
      }
    }
  }
  // A conclusão da sessão sem pausa ocorre sem áudio quando desativado,
  // e a permissão negada nunca abre um novo pedido.
  const agora = await p.evaluate(()=>Date.now());
  sessoes.push({...original,id_pomodoro:3,inicio:new Date(agora).toISOString(),duracao_pausa_min:0,
    tipo:null,id_anotacoes:null});
  await ir('/pomodoro/3');await botao('Desativar som').click();
  await p.evaluate(()=>{globalThis.Notification.permission='denied';});
  await botao('Desativar notificações').click();
  await mensagem('Notificações bloqueadas nas permissões do navegador.');
  assert(await botao('Ativar notificações').isDisabled());
  await p.clock.fastForward(60000);await mensagem('Conclusão registrada.');
  await mensagem('Sem anotação vinculada');await mensagem('Tipo: Não informado');
  assert.deepEqual(await p.evaluate(()=>[globalThis.tons.length, globalThis.alertas.length,globalThis.pedidos]),[0,0,0]);
  sessoes.push({...original,id_pomodoro:4,inicio:new Date(await p.evaluate(()=>Date.now())).toISOString(),duracao_pausa_min:0});
  await ir('/pomodoro/4');await botao('Ativar som').click();
  await p.clock.fastForward(60000);await mensagem('Conclusão registrada.');
  assert.equal(await p.evaluate(()=>globalThis.tons.length),1);
  await p.evaluate(()=>globalThis.dispatchEvent(new globalThis.Event('focus')));
  assert.equal(await p.evaluate(()=>globalThis.tons.length),1);
  await p.reload();await mensagem('Conclusão registrada.');
  assert.equal(await p.evaluate(()=>globalThis.tons.length),0);
  // Uma aba que volta muito tarde não reproduz o toque vencido.
  sessoes.push({...original,id_pomodoro:5,inicio:new Date(await p.evaluate(()=>Date.now())).toISOString()});
  await ir('/pomodoro/5');await botao('Liberar áudio nesta aba').click();
  await p.clock.fastForward(95000);await mensagem('Tempo de pausa');
  assert.equal(await p.evaluate(()=>globalThis.tons.length),0);
  // Ambas as fases devem produzir uma notificação também com o documento visível.
  sessoes.push({...original,id_pomodoro:6,inicio:new Date(await p.evaluate(()=>Date.now())).toISOString()});
  await ir('/pomodoro/6');await mensagem('Tempo de foco');
  await p.evaluate(()=>Object.defineProperty(globalThis.document,'hidden',{configurable:true,get:()=>false}));
  await botao('Ativar notificações').click();
  await p.clock.fastForward(60000);await mensagem('Tempo de pausa');
  await p.waitForFunction(()=>globalThis.alertas.length===1,null,{polling:'raf'});
  await p.clock.fastForward(71000);await mensagem('Conclusão registrada.');
  assert.deepEqual(await p.evaluate(()=>globalThis.alertas),['Seu tempo de foco terminou.','Sua pausa terminou.']);
  await p.evaluate(()=>globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange')));
  assert.equal(await p.evaluate(()=>globalThis.alertas.length),2);
  sessoes.push({...original,id_pomodoro:7,inicio:new Date(await p.evaluate(()=>Date.now())).toISOString()});
  await ir('/pomodoro/7');await mensagem('Tempo de foco');
  await p.evaluate(()=>{globalThis.Notification.permission='granted';});
  await p.clock.fastForward(60000);await mensagem('Tempo de pausa');
  await p.clock.fastForward(71000);await mensagem('Conclusão registrada.');
  assert.deepEqual(await p.evaluate(()=>globalThis.alertas),['Seu tempo de foco terminou.','Sua pausa terminou.']);
  notas.length=0;
  await ir('/pomodoro?repetir=1');await mensagem('A anotação indicada está indisponível para esta matéria.');
  assert.equal(await campo('Anotação (opcional)').inputValue(),'');
  materias.length=0;await p.reload();await mensagem('A matéria anterior está indisponível. Selecione outra matéria.');
  assert(await botao('Iniciar sessão').isDisabled());
  indisponivel=true;await ir('/pomodoro');await mensagem('Histórico indisponível');
  assert.equal(await p.getByText(/sessões concluídas hoje/).count(),0);
});
