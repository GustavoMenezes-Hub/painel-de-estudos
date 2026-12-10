import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { gruposDoPainel, progressoEstudos, metaValida } from '../src/utils/progressoEstudos.js';
import { selecionarEntregas } from '../src/utils/entregas.js';

process.env.TZ = 'America/Fortaleza';
const sessao = (id, inicio, foco, concluida = true, pausa = 5) =>
  ({id_pomodoro:id, inicio, duracao_foco_min:foco, concluida, duracao_pausa_min:pausa});

test('grupos do Painel usam a data civil, desempate por ID e totais integrais', () => {
  const datas = ['2026-12-02','2026-12-01','2026-12-01','2026-12-01','2026-12-03','2026-12-04',
    '2026-12-10','2026-12-10','2026-12-11','2026-02-30',null,'2026-12-02','2026-12-03',
    '2026-12-04','2026-12-03'];
  const lista = datas.map((v,i) => ({
    id_entregas: i + 1, data_vencimento: v, situacao: [12, 14, 15].includes(i + 1) ? 'realizado' : 'pendente',
  })).reverse();
  const hoje = '2026-12-03';
  const grupos = gruposDoPainel(lista, hoje);
  const ids = itens => itens.map(item => item.id_entregas);
  assert.equal(grupos.total, 12);
  assert.deepEqual(ids(grupos.atrasadas), [2, 3, 4, 1]);
  assert.deepEqual(ids(grupos.hoje), [5, 13]);
  assert.deepEqual(ids(grupos.proximas), [6, 7, 8]);
  for (const [grupo, periodo] of [['atrasadas', 'anterior'], ['hoje', 'hoje'], ['proximas', '7']]) {
    assert.deepEqual(grupos[grupo], selecionarEntregas(lista, { situacao: 'pendente', periodo }, hoje));
  }
  const geral = selecionarEntregas(lista, {}, hoje);
  for (const id of [9, 10, 11]) assert(ids(geral).includes(id));

  const aposConclusao = gruposDoPainel(lista.map(item => item.id_entregas === 2
    ? { ...item, situacao: 'realizado' } : item), hoje);
  assert.equal(aposConclusao.total, 11);
  assert.deepEqual(ids(aposConclusao.atrasadas), [3, 4, 1]);
  assert.deepEqual(aposConclusao.hoje, grupos.hoje);
  assert.deepEqual(aposConclusao.proximas, grupos.proximas);
});

test('semana cruza o ano e início em UTC pode pertencer ao dia anterior', () => {
  const data = Date.parse('2026-01-02T12:00:00-03:00');
  const lista = [
    sessao(1,'2026-01-01T01:00:00Z',60),
    sessao(2,'2026-01-02T09:00:00-03:00',15,true,0),
    sessao(2,'2026-01-01T09:00:00-03:00',100),
    sessao(3,'2026-01-02T16:00:00Z',120),
    sessao(4,'2025-12-28T12:00:00Z',20),
    sessao(5,'2026-01-01T09:00:00Z',55,false)
  ];
  const { dias, semanal, diario, mensal } = progressoEstudos(lista, data);
  assert.deepEqual([semanal,diario,mensal],[75,15,15]);
  assert.equal(dias.length,31);assert.equal(dias[0].minutos,0);assert.equal(dias[1].minutos,15);
  assert(dias[2].futuro);
  assert.equal(progressoEstudos(lista,Date.parse('2026-01-04T12:00:00Z')).semanal,195);
  assert.equal(progressoEstudos(lista,Date.parse('2026-01-05T12:00:00Z')).semanal,0);
});

test('fevereiro bissexto, duração inválida, pausa e datas impossíveis', () => {
  const dia='2024-02-29T08:00:00Z';
  const lista=[15,0,-1,1.5,'20',null].map((f,i)=>sessao(i+1,dia,f,true,100));
  lista.push(sessao(10,'2024-02-30T12:00:00Z',100),sessao(11,'inválido',100));
  const p=progressoEstudos(lista,Date.parse('2024-02-29T16:00:00Z'));
  assert.equal(p.dias.length,29);assert.equal(p.dias[28].minutos,15);
  assert.equal(p.dias.reduce((s,d)=>s+d.minutos,0),p.mensal);
  assert.equal(p.mensal,15);
});

test('limites de minutos por periodicidade', () => {
  for(const [tipo,max] of [['diaria',1440],['semanal',10080]]){
    for(const n of [1,max]) assert(metaValida(tipo,n));
    for(const n of [0,-1,max+1,1.5,NaN,'120']) assert(!metaValida(tipo,n));
  }
  assert(!metaValida('desativada',60));
});
