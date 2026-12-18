export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function apiBase(value) {
  try {
    const url = new URL(value?.trim());
    if (['http:', 'https:'].includes(url.protocol) && url.hostname &&
        !url.username && !url.password && !url.search && !url.hash) {
      return url.href.replace(/\/+$/, '');
    }
  } catch {
    // O Metro também inicia antes de o computador ter um IP configurado.
  }
  throw new ApiError('Configure EXPO_PUBLIC_API_URL no arquivo mobile/.env e recarregue o aplicativo.');
}

const mensagens = {
  401: 'Sua sessão expirou. Entre novamente.',
  429: 'Muitas tentativas. Aguarde antes de tentar novamente.',
  503: 'O serviço está temporariamente indisponível.',
};

function motivoFalhaFoto(error) {
  const mensagem = String(error?.message ?? '').toLowerCase();
  if (mensagem.includes('unsupported formdatapart') || mensagem.includes('unsupported bodyinit') || mensagem.includes('multipart')) return 'multipart incompatível';
  if (mensagem.includes('permission') || mensagem.includes('access denied') || mensagem.includes('securityexception')) return 'permissão de leitura ou rede';
  if (mensagem.includes('file') || mensagem.includes('uri') || mensagem.includes('enoent')) return 'arquivo ou URI inacessível';
  if (mensagem.includes('abort') || mensagem.includes('cancel')) return 'cancelamento';
  if (mensagem.includes('timeout') || mensagem.includes('timed out')) return 'tempo limite';
  if (mensagem.includes('network') || mensagem.includes('connect') || mensagem.includes('socket')) return 'transporte de rede';
  return 'falha nativa não classificada';
}

export function createApi({
  baseUrl = process.env.EXPO_PUBLIC_API_URL,
  fetchImpl = fetch,
  getToken = () => null,
  onUnauthorized = async () => {},
} = {}) {
  return async function api(path, {
    method = 'GET', body, headers, signal, auth = true, responseType = 'json',
  } = {}) {
    const diagnosticarFoto = path === '/api/usuarios/me/foto';
    let base;
    try { base = apiBase(baseUrl); }
    catch (error) {
      if (diagnosticarFoto) console.info('[foto][api] endereço da API inválido');
      throw error;
    }
    if (!path.startsWith('/api/')) throw new ApiError('Informe um caminho da API Flask iniciado com /api/.');

    const requestHeaders = new Headers(headers);
    requestHeaders.delete('Authorization');
    const token = auth ? getToken() : null;
    if (diagnosticarFoto) console.info('[foto][api] preparação', { method, origem: new URL(base).origin, autenticado: Boolean(token) });
    if (auth && !token) throw new ApiError(mensagens[401], 401);
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`);

    let payload;
    if (body instanceof FormData) {
      requestHeaders.delete('Content-Type');
      payload = body;
    } else if (body !== undefined) {
      requestHeaders.set('Content-Type', 'application/json');
      payload = JSON.stringify(body);
    }

    const controller = new AbortController();
    const abortar = () => controller.abort();
    if (signal?.aborted) abortar();
    else signal?.addEventListener('abort', abortar, { once: true });
    const timer = setTimeout(abortar, 15000);
    try {
      let response;
      try {
        if (diagnosticarFoto) console.info('[foto][api] iniciando fetch', { method, multipart: payload instanceof FormData });
        response = await fetchImpl(base + path, {
          method, headers: requestHeaders, body: payload, signal: controller.signal,
        });
      } catch (error) {
        const motivo = diagnosticarFoto && motivoFalhaFoto(error);
        if (diagnosticarFoto) console.info('[foto][api] fetch sem resposta HTTP', {
          method, motivo: signal?.aborted ? 'cancelamento' : controller.signal.aborted ? 'tempo limite' : motivo,
        });
        if (signal?.aborted) throw error;
        if (controller.signal.aborted) throw new ApiError('A API demorou a responder. Tente novamente.');
        if (motivo === 'multipart incompatível') throw new ApiError('Não foi possível preparar o arquivo para envio.');
        if (motivo === 'arquivo ou URI inacessível') throw new ApiError('Não foi possível ler o arquivo para envio.');
        throw new ApiError('Não foi possível conectar à API. Confira o endereço e a rede Wi-Fi.');
      }

      if (diagnosticarFoto) console.info('[foto][api] resposta HTTP', { method, status: response.status });
      if (!response.ok) {
        const detalhe = await response.json().catch(() => null);
        if (token && response.status === 401) await onUnauthorized(token);
        const mensagem = detalhe?.erro || detalhe?.mensagem || mensagens[response.status] ||
          `A operação não pôde ser concluída (HTTP ${response.status}).`;
        throw new ApiError(mensagem, response.status);
      }

      if (response.status === 204) return undefined;
      switch (responseType) {
        case 'blob': return await response.blob();
        case 'arrayBuffer': return await response.arrayBuffer();
        case 'text': return await response.text();
        case 'json': {
          try {
            return await response.json();
          } catch {
            throw new ApiError('A API devolveu uma resposta JSON inválida.', response.status);
          }
        }
        default: throw new ApiError('Formato de resposta não reconhecido.');
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abortar);
    }
  };
}
