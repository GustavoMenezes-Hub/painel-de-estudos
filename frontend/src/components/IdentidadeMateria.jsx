import { createContext, useContext, useEffect, useState } from 'react';
import { BookOpen, Atom, Calculator, Globe, Music, Palette } from 'lucide-react';
import './IdentidadeMateria.css';

export const cores = { azul: 'Azul', violeta: 'Violeta', verde: 'Verde', laranja: 'Laranja', rosa: 'Rosa' };
const icones = { Livro: BookOpen, Ciência: Atom, Cálculo: Calculator, Geografia: Globe, Música: Music, Arte: Palette };
export const nomesIcones = Object.keys(icones);
const Contexto = createContext(null);

function ler(chave) {
  const valor = JSON.parse(localStorage.getItem(chave) ?? '{}');
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw new Error('Preferências inválidas');
  return valor;
}

export function IdentidadesProvider({ usuario, children }) {
  const chave = 'painel_estudos_identidade_materias_' + usuario;
  function carregar() {
    try { return ler(chave); } catch { return {}; }
  }
  const [mapa, setMapa] = useState(carregar);
  useEffect(() => {
    function sincronizar(e) { if (!e.key || e.key === chave) setMapa(carregar()); }
    window.addEventListener('storage', sincronizar);
    return () => window.removeEventListener('storage', sincronizar);
  }, [chave]);

  function gravar(id, identidade) {
    const atual = ler(chave);
    if (identidade) atual[id] = identidade;
    else delete atual[id];
    localStorage.setItem(chave, JSON.stringify(atual));
    setMapa(atual);
  }
  function obter(id) {
    const item = mapa[id];
    return {
      cor: Object.hasOwn(cores, item?.cor) ? item.cor : 'azul',
      icone: Object.hasOwn(icones, item?.icone) ? item.icone : 'Livro',
    };
  }
  return <Contexto.Provider value={{ obter, gravar }}>{children}</Contexto.Provider>;
}

export function useIdentidades() { return useContext(Contexto); }

export function MarcaMateria({ id, aparencia }) {
  const { obter } = useIdentidades();
  const { cor, icone } = aparencia ?? obter(id);
  const Icone = icones[icone];
  return <span aria-hidden="true" className={'marca-materia marca-' + cor}><Icone size={17} /></span>;
}
