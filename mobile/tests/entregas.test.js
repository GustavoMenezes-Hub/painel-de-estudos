import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApi } from '../src/services/api.js';
import {
  alterarSituacaoEntrega, aplicarEntregaSalva, cadastrarEntrega, consultarEntregas, dadosDaEntrega,
  editarEntrega, excluirEntrega, formatarVencimento,
} from '../src/services/entregas.js';
import { dataDoCalendario, dataParaCalendario } from '../src/utils/datasCivis.js';

const entrega = {
  id_entregas: 3, titulo: 'Lista de exercícios', data_vencimento: '2026-12-16',
  data_criacao: '2026-12-10T12:00:00+00:00', situacao: 'pendente', id_materias: 5,
};

test('lista geral usa GET autenticado e resolve as matérias antes de exibir por vencimento', async () => {
  const chamadas = [];
  const api = createApi({
    baseUrl: 'https://api.example.invalid',
    getToken: () => 'token-de-teste',
    fetchImpl: async (url, request) => {
      chamadas.push(new URL(url).pathname);
      assert.equal(request.method, 'GET');
      assert.equal(request.headers.get('Authorization'), 'Bearer token-de-teste');
      if (url.endsWith('/api/materias')) {
        return Response.json([{ id_materias: 5, nome: 'Matemática' }, { id_materias: 7, nome: 'História' }]);
      }
      return Response.json([
        entrega,
        { ...entrega, id_entregas: 2, id_materias: 7, data_vencimento: '2026-12-01', situacao: 'realizado' },
        { ...entrega, id_entregas: 1 },
      ]);
    },
  });

  const lista = await consultarEntregas(api);
  assert.deepEqual(chamadas, ['/api/entregas', '/api/materias']);
  assert.deepEqual(lista.map(item => [item.id_entregas, item.nomeMateria, item.situacao]), [
    [2, 'História', 'realizado'], [1, 'Matemática', 'pendente'], [3, 'Matemática', 'pendente'],
  ]);
  assert.equal(lista[2].titulo, entrega.titulo);
});

test('consulta da matéria delega o recorte ao endpoint específico e aceita lista vazia', async () => {
  const { signal } = new AbortController();
  const api = async (rota, opcoes) => {
    assert.equal(rota, '/api/materias/5/entregas');
    assert.equal(opcoes.signal, signal);
    return [];
  };
  assert.deepEqual(await consultarEntregas(api, { idMateria: 5, signal }), []);
});

test('falha de conexão chega à listagem e uma nova tentativa pode carregar os dados', async () => {
  let tentativas = 0;
  const api = createApi({
    baseUrl: 'https://api.example.invalid',
    getToken: () => 'token-de-teste',
    fetchImpl: async () => {
      if (++tentativas === 1) throw new TypeError('Falha de rede simulada');
      return Response.json([entrega]);
    },
  });
  await assert.rejects(consultarEntregas(api, { idMateria: 5 }), { status: 0, message: /conectar à API/ });
  assert.deepEqual(await consultarEntregas(api, { idMateria: 5 }), [entrega]);
});

test('formata o vencimento mantendo o dia civil, inclusive na virada de ano e em ano bissexto', () => {
  assert.equal(formatarVencimento('2026-01-01'), '01/01/2026');
  assert.equal(formatarVencimento('2024-02-29'), '29/02/2024');
});

test('cadastro envia JSON autenticado com os três campos obrigatórios e deixa a situação para o Flask', async () => {
  const api = createApi({
    baseUrl: 'https://api.example.invalid',
    getToken: () => 'token-de-teste',
    fetchImpl: async (url, request) => {
      assert.equal(url, 'https://api.example.invalid/api/entregas');
      assert.equal(request.method, 'POST');
      assert.equal(request.headers.get('Authorization'), 'Bearer token-de-teste');
      assert.deepEqual(JSON.parse(request.body), {
        titulo: 'Lista de exercícios', id_materias: 5, data_vencimento: '2026-12-16',
      });
      return Response.json(entrega, { status: 201 });
    },
  });
  const dados = dadosDaEntrega({ ...entrega, titulo: '  Lista de exercícios  ', situacao: 'realizado' });
  assert.deepEqual(await cadastrarEntrega(api, dados), entrega);
});

test('cadastro valida o limite em caracteres Unicode, o título e o identificador da matéria', () => {
  assert.equal(dadosDaEntrega({ ...entrega, titulo: '📝'.repeat(100) }).titulo.length, 200);
  for (const titulo of ['   ', 'x'.repeat(101), 'Lista\0', '\uD800']) {
    assert.throws(() => dadosDaEntrega({ ...entrega, titulo }), /título/);
  }
  for (const id_materias of [null, 0, 2.5, '5', 2147483648]) {
    assert.throws(() => dadosDaEntrega({ ...entrega, id_materias }), /Selecione uma matéria/);
  }
});

test('cadastro mantém datas civis válidas e rejeita formatos e datas rejeitados pelo Flask', () => {
  for (const data of ['0001-01-01', '2000-02-29', '2024-02-29', '9999-12-31']) {
    assert.equal(dadosDaEntrega({ ...entrega, data_vencimento: data }).data_vencimento, data);
  }
  for (const data of ['', '2026-12-16\n', '16/12/2026', '2026-2-08', '2026-12-16T00:00:00Z',
    '0000-01-01', '1900-02-29', '2026-02-29', '2026-04-31', '2026-00-15', '2026-12-00']) {
    assert.throws(() => dadosDaEntrega({ ...entrega, data_vencimento: data }), /vencimento/);
  }
});

test('calendário preserva o dia de valores iniciais e das datas escolhidas em UTC', () => {
  for (const iso of ['0001-01-01', '2024-02-29', '2026-01-01', '9999-12-31']) {
    assert.equal(dataParaCalendario(iso).toISOString(), `${iso}T12:00:00.000Z`);
    const escolhida = dataDoCalendario(new Date(`${iso}T23:45:00.000Z`));
    assert.equal(escolhida, iso);
    assert.equal(dadosDaEntrega({ ...entrega, data_vencimento: escolhida }).data_vencimento, iso);
  }
});

test('calendário sem vencimento inicial abre no dia local de hoje', () => {
  const hoje = new Date(2026, 0, 1, 1, 0);
  assert.equal(dataDoCalendario(dataParaCalendario('', hoje)), '2026-01-01');
});

test('edição usa PUT autenticado, permite mudar de matéria e omite a situação', async () => {
  const dados = { titulo: 'Revisão', data_vencimento: '2027-01-02', id_materias: 7 };
  const atualizada = { ...entrega, ...dados, situacao: 'realizado' };
  const api = createApi({
    baseUrl: 'https://api.example.invalid',
    getToken: () => 'token-de-teste',
    fetchImpl: async (url, request) => {
      assert.equal(url, 'https://api.example.invalid/api/entregas/3');
      assert.equal(request.method, 'PUT');
      assert.equal(request.headers.get('Authorization'), 'Bearer token-de-teste');
      assert.deepEqual(JSON.parse(request.body), dados);
      return Response.json(atualizada);
    },
  });
  assert.deepEqual(await editarEntrega(api, entrega.id_entregas, dadosDaEntrega({ ...entrega, ...dados })), atualizada);
});

test('mudança de situação usa PATCH somente com a situação nos dois sentidos', async () => {
  const solicitadas = [];
  const api = createApi({
    baseUrl: 'https://api.example.invalid',
    getToken: () => 'token-de-teste',
    fetchImpl: async (url, request) => {
      assert.equal(url, 'https://api.example.invalid/api/entregas/3');
      assert.equal(request.method, 'PATCH');
      const dados = JSON.parse(request.body);
      assert.deepEqual(Object.keys(dados), ['situacao']);
      solicitadas.push(dados.situacao);
      return Response.json({ ...entrega, situacao: dados.situacao });
    },
  });
  assert.deepEqual(await alterarSituacaoEntrega(api, 3, 'realizado'), { ...entrega, situacao: 'realizado' });
  assert.deepEqual(await alterarSituacaoEntrega(api, 3, 'pendente'), entrega);
  assert.deepEqual(solicitadas, ['realizado', 'pendente']);
});

test('exclusão aceita 204 sem corpo e propaga falhas para permitir nova tentativa', async () => {
  const respostas = [
    Response.json({ erro: 'Serviço indisponível.' }, { status: 503 }),
    Response.json({}),
    new Response(null, { status: 204 }),
  ];
  const api = createApi({
    baseUrl: 'https://api.example.invalid',
    getToken: () => 'token-de-teste',
    fetchImpl: async (url, request) => {
      assert.equal(url, 'https://api.example.invalid/api/entregas/3');
      assert.equal(request.method, 'DELETE');
      assert.equal(request.body, undefined);
      return respostas.shift();
    },
  });
  await assert.rejects(excluirEntrega(api, 3), { status: 503, message: 'Serviço indisponível.' });
  await assert.rejects(excluirEntrega(api, 3), /não confirmou a exclusão/);
  assert.equal(await excluirEntrega(api, 3), undefined);
});

test('uma entrega movida troca de matéria na lista geral e sai da lista de origem', () => {
  const outra = { ...entrega, id_entregas: 4, id_materias: 7, nomeMateria: 'História' };
  const geral = [{ ...entrega, nomeMateria: 'Matemática' }, outra];
  const movida = { ...entrega, id_materias: 7, data_vencimento: '2027-01-02' };

  assert.deepEqual(aplicarEntregaSalva(geral, movida), [outra, { ...movida, nomeMateria: 'História' }]);
  assert.deepEqual(aplicarEntregaSalva([entrega], movida, { idMateria: 5 }), []);
  assert.deepEqual(aplicarEntregaSalva([], movida, { idMateria: 7 }), [movida]);
  assert.equal(geral[0].nomeMateria, 'Matemática');
});
