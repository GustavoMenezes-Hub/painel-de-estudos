const TOKEN_KEY='painel_estudos_token';
export const tokenStorage={get:()=>localStorage.getItem(TOKEN_KEY),set:(v)=>localStorage.setItem(TOKEN_KEY,v),clear:()=>localStorage.removeItem(TOKEN_KEY)};

export class ApiError extends Error {
  status;

  constructor(message, status) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

export function api(path, options = {}) {
  return requisicao(path, options, tokenStorage.get());
}

export async function conferirSenhaAtual(usuario, senha, signal) {
  let sessao;
  try {
    sessao = await requisicao('/api/login', {
      method: 'POST', body: JSON.stringify({ email: usuario.email, senha }), signal,
    }, null);
  } catch (erro) {
    if (erro.status === 401) throw new ApiError('A senha atual está incorreta.', 401);
    throw erro;
  }
  if (sessao?.usuario?.id_usuarios !== usuario.id_usuarios) {
    throw new Error('Não foi possível confirmar a identidade desta conta.');
  }
}

async function requisicao(path, options, token) {
  const headers=new Headers(options.headers);
  if(options.body && !(options.body instanceof globalThis.FormData)) headers.set('Content-Type','application/json');
  if(token) headers.set('Authorization',`Bearer ${token}`);
  let response;
  const { statusEsperado, ...opcoesFetch } = options;
  try { response=await fetch(path,{...opcoesFetch,headers}); }
  catch { throw new ApiError('Não foi possível conectar ao servidor. Verifique se o backend está em execução.',0); }
  if(!response.ok){
    let body={}; try{body=await response.json()}catch{}
    if(response.status===401 && token && tokenStorage.get()===token){ tokenStorage.clear(); window.dispatchEvent(new Event('session:expired')); }
    const fallback=response.status===503?'O serviço está temporariamente indisponível. Tente novamente em instantes.':`A operação não pôde ser concluída (${response.status}).`;
    throw new ApiError(body.erro||body.mensagem||fallback,response.status);
  }
  if(statusEsperado && response.status !== statusEsperado)
    throw new ApiError('Resposta inesperada ao cadastrar. Confira a listagem antes de tentar novamente.',response.status);
  if(response.status===204) return undefined;
  return response.json();
}
