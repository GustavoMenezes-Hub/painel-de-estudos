import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

export function useConsulta(url) {
  const [versao, setVersao] = useState(0);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;
    api(url, { signal }).then(
      (dados) => { if (!signal.aborted) setResultado({ url, versao, dados }); },
      (erro) => { if (!signal.aborted) setResultado({ url, versao, erro }); },
    );
    return () => controller.abort();
  }, [url, versao]);

  const recarregar = useCallback(() => setVersao((valor) => valor + 1), []);
  const atualizar = useCallback((dados) => setResultado({ url, versao, dados }), [url, versao]);
  const atual = resultado && resultado.url === url && resultado.versao === versao ? resultado : null;
  return { dados: atual?.dados, erro: atual?.erro, recarregar, atualizar };
}

export function useAcao() {
  const montado = useRef(false);
  const emCurso = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  const executar = useCallback(async (requisicao, aoSucesso) => {
    if (emCurso.current) return;
    emCurso.current = true;
    setOcupado(true);
    setErro(null);
    try {
      const dados = await requisicao();
      if (montado.current) aoSucesso(dados);
    } catch (falha) {
      if (montado.current) setErro(falha);
    } finally {
      emCurso.current = false;
      if (montado.current) setOcupado(false);
    }
  }, []);

  return { ocupado, erro, executar };
}
