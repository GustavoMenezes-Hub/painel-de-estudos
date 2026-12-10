import { useConsulta } from '../hooks/useEstudo';
import { anotacoesUrl } from '../services/estudo';
import { agruparSessoes, duracao, ultimaSessao } from '../utils/estatisticasMaterias';
import { RevisaoAnotacoes } from './RevisaoAnotacoes';

function Indicador({ titulo, valor, erro, repetir }) {
  return <div><dt>{titulo}</dt><dd>{erro ? 'Indisponível' : valor ?? 'Carregando…'}</dd>
    {erro && repetir && <button type="button" className="btn secondary" onClick={repetir}>Tentar novamente</button>}
  </div>;
}

export function ResumoMateria({ materia, entregas, erroEntregas, repetirEntregas }) {
  const id = materia.id_materias;
  const notas = useConsulta(anotacoesUrl + '?id_materias=' + id);
  const sessoes = useConsulta('/api/pomodoro?id_materias=' + id);
  const grupo = sessoes.dados && agruparSessoes(sessoes.dados).get(id);
  return <><section className="materias-page__item" aria-label="Resumo da matéria">
    <h2>Resumo da matéria</h2><dl className="resumo-materia">
      <Indicador titulo="Entregas pendentes" valor={entregas?.filter(e => e.situacao === 'pendente').length} erro={erroEntregas} repetir={repetirEntregas} />
      <Indicador titulo="Entregas concluídas" valor={entregas?.filter(e => e.situacao === 'realizado').length} erro={erroEntregas} />
      <Indicador titulo="Anotações" valor={notas.dados?.length} erro={notas.erro} />
      <Indicador titulo="Foco em sessões concluídas" valor={sessoes.dados && duracao(grupo?.minutos ?? 0)} erro={sessoes.erro} repetir={sessoes.recarregar} />
      <Indicador titulo="Última sessão concluída" valor={sessoes.dados && ultimaSessao(grupo)} erro={sessoes.erro} />
    </dl><small>O foco soma as durações configuradas nas sessões concluídas.</small>
  </section>
    <RevisaoAnotacoes consulta={notas} nomes={new Map([[id, materia.nome]])}
      idMateria={id} className="materias-page__item" />
  </>;
}
