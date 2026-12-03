import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';

import { metaValida } from '../utils/progressoEstudos';

const Contexto = createContext(null);
const padrao = { tema: 'claro', foco: 25, pausa: 5, metaAtiva: false, metaDiaria: 4, som: false, notificacoes: false, metaFocoPeriodo: 'desativada', metaFocoMinutos: 120 };

export function minutosValidos(valor, minimo) {
  return Number.isInteger(valor) && valor >= minimo && valor <= 2147483647;
}

function ler(chave) {
  const dados = JSON.parse(localStorage.getItem(chave));
  const temMetaFoco = metaValida(dados?.metaFocoPeriodo, dados?.metaFocoMinutos);
  return {
    metaFocoPeriodo: temMetaFoco ? dados.metaFocoPeriodo : padrao.metaFocoPeriodo,
    metaFocoMinutos: temMetaFoco ? dados.metaFocoMinutos : padrao.metaFocoMinutos,
    metaAtiva: dados?.metaAtiva === true,
    metaDiaria: minutosValidos(dados?.metaDiaria, 1) && dados.metaDiaria <= 50 ? dados.metaDiaria : padrao.metaDiaria,
    som: dados?.som === true,
    notificacoes: dados?.notificacoes === true,
    tema: dados?.tema === 'escuro' ? 'escuro' : 'claro',
    foco: minutosValidos(dados?.foco, 1) ? dados.foco : padrao.foco,
    pausa: minutosValidos(dados?.pausa, 0) ? dados.pausa : padrao.pausa,
  };
}

function carregar(chave) {
  try { return { preferencias: ler(chave), erroLeitura: '' }; }
  catch { return { preferencias: padrao, erroLeitura: 'Não foi possível ler as preferências locais desta conta.' }; }
}

export function PreferenciasProvider({ id, children }) {
  const chave = 'painel_estudos_preferencias_' + id;
  const [{ preferencias, erroLeitura }, definir] = useState(() => carregar(chave));

  useLayoutEffect(() => {
    document.documentElement.dataset.tema = preferencias.tema;
    return () => { delete document.documentElement.dataset.tema; };
  }, [preferencias.tema]);

  useEffect(() => {
    const sincronizar = e => { if (!e.key || e.key === chave) definir(carregar(chave)); };
    window.addEventListener('storage', sincronizar);
    return () => window.removeEventListener('storage', sincronizar);
  }, [chave]);

  function salvar(dados) {
    const proximas = { ...ler(chave), ...dados };
    localStorage.setItem(chave, JSON.stringify(proximas));
    definir({ preferencias: proximas, erroLeitura: '' });
  }

  return <Contexto.Provider value={{ preferencias, salvar, erroLeitura }}>{children}</Contexto.Provider>;
}

export function usePreferencias() {
  return useContext(Contexto);
}
