import { createContext, useContext, useReducer } from 'react';

const MateriasContext = createContext(null);

function compararMaterias(a, b) {
  return a.nome.localeCompare(b.nome, 'pt-BR') || a.id_materias - b.id_materias;
}

function reduzirMaterias(materias, acao) {
  switch (acao.tipo) {
    case 'listar':
      return [...acao.materias].sort(compararMaterias);
    case 'salvar':
      return [
        ...(materias ?? []).filter(item => item.id_materias !== acao.materia.id_materias),
        acao.materia,
      ].sort(compararMaterias);
    case 'excluir':
      return materias?.filter(item => item.id_materias !== acao.idMateria) ?? null;
    default:
      return materias;
  }
}

export function MateriasProvider({ children }) {
  const estado = useReducer(reduzirMaterias, null);
  return <MateriasContext.Provider value={estado}>{children}</MateriasContext.Provider>;
}

export function useMaterias() {
  return useContext(MateriasContext);
}
