export async function consultarMateriasParaEntrega(api, { signal } = {}) {
  const materias = await api('/api/materias', { signal });
  if (!Array.isArray(materias)) throw new Error('A API devolveu uma lista de matérias inválida.');
  return materias;
}

export async function consultarEntregas(api, { idMateria, signal } = {}) {
  const porMateria = idMateria != null;
  const rota = porMateria ? `/api/materias/${idMateria}/entregas` : '/api/entregas';
  const [entregas, materias] = await Promise.all([
    api(rota, { signal }),
    porMateria ? [] : consultarMateriasParaEntrega(api, { signal }),
  ]);

  if (!Array.isArray(entregas)) throw new Error('A API devolveu uma lista de entregas inválida.');

  const ordenadas = [...entregas].sort(compararVencimentos);
  if (porMateria) return ordenadas;

  const nomes = new Map(materias.map(materia => [materia.id_materias, materia.nome]));
  return ordenadas.map(entrega => comNomeMateria(entrega, nomes.get(entrega.id_materias)));
}

function compararVencimentos(a, b) {
  return a.data_vencimento.localeCompare(b.data_vencimento) || a.id_entregas - b.id_entregas;
}

function comNomeMateria(entrega, nomeMateria) {
  return { ...entrega, nomeMateria: nomeMateria ?? `Matéria #${entrega.id_materias}` };
}

export function aplicarEntregaSalva(lista, entrega, { idMateria, nomeMateria } = {}) {
  const outras = lista.filter(item => item.id_entregas !== entrega.id_entregas);
  if (idMateria != null) {
    return entrega.id_materias === idMateria ? [...outras, entrega].sort(compararVencimentos) : outras;
  }

  const materiaNaLista = lista.find(item => item.id_materias === entrega.id_materias);
  const atualizada = comNomeMateria(entrega, nomeMateria ?? materiaNaLista?.nomeMateria);
  return [...outras, atualizada].sort(compararVencimentos);
}

export function formatarVencimento(data) {
  // A API devolve uma data civil em YYYY-MM-DD, sem horário ou fuso.
  return data.split('-').reverse().join('/');
}

export function dadosDaEntrega({ titulo, id_materias, data_vencimento }) {
  const tituloLimpo = titulo.trim();
  if (!tituloLimpo || [...tituloLimpo].length > 100) {
    throw new Error('Informe um título com 1 a 100 caracteres.');
  }
  if (titulo.includes('\0') || /[\uD800-\uDFFF]/u.test(titulo)) {
    throw new Error('Remova os caracteres inválidos do título.');
  }
  if (!Number.isInteger(id_materias) || id_materias < 1 || id_materias > 2147483647) {
    throw new Error('Selecione uma matéria.');
  }
  if (data_vencimento.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(data_vencimento)) {
    throw new Error('Informe o vencimento no formato AAAA-MM-DD.');
  }
  const [ano, mes, dia] = data_vencimento.split('-').map(Number);
  const bissexto = ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0);
  const diasDoMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (ano < 1 || mes < 1 || mes > 12 || dia < 1 || dia > diasDoMes[mes - 1]) {
    throw new Error('Informe uma data de vencimento válida.');
  }
  return { titulo: tituloLimpo, id_materias, data_vencimento };
}

export function cadastrarEntrega(api, dados, { signal } = {}) {
  return api('/api/entregas', { method: 'POST', body: dados, signal });
}

export function editarEntrega(api, id, dados, { signal } = {}) {
  return api(`/api/entregas/${id}`, { method: 'PUT', body: dados, signal });
}

export function alterarSituacaoEntrega(api, id, situacao, { signal } = {}) {
  return api(`/api/entregas/${id}`, { method: 'PATCH', body: { situacao }, signal });
}

export async function excluirEntrega(api, id, { signal } = {}) {
  const resposta = await api(`/api/entregas/${id}`, { method: 'DELETE', signal });
  if (resposta !== undefined) throw new Error('A API não confirmou a exclusão da entrega.');
}
