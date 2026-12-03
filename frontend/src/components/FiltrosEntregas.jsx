import { Seletor, SeletorMateria } from './CamposEstudo';
import { Feedback } from './Feedback';
import { intervaloInvalido } from '../utils/entregas';

export function FiltrosEntregas({ filtros, setFiltros, materias, materiaFixa, ativos, limpar }) {
  function campo(nome) {
    return { value: filtros[nome], onChange: (event) => {
      const valor = event.target.value;
      setFiltros(anterior => ({ ...anterior, [nome]: valor }));
    } };
  }

  return <fieldset className="entregas-filtros">
    <legend>Filtrar entregas</legend>
    {!materiaFixa && <SeletorMateria label="Filtrar por matéria" opcaoVazia="Todas as matérias" materias={materias} {...campo('materia')} />}
    <Seletor label="Filtrar por situação" {...campo('situacao')}>
      <option value="">Todas</option><option value="pendente">Pendentes</option><option value="realizado">Concluídas</option>
    </Seletor>
    <Seletor label="Período de vencimento" {...campo('periodo')}>
      <option value="">Todas as datas</option><option value="anterior">Vencimento anterior a hoje</option>
      <option value="hoje">Hoje</option><option value="7">Próximos 7 dias</option><option value="30">Próximos 30 dias</option>
      <option value="personalizado">Personalizado</option>
    </Seletor>
    {filtros.periodo === 'personalizado' && <>
      <label className="field">Data inicial<input type="date" {...campo('inicio')} /></label>
      <label className="field">Data final<input type="date" {...campo('fim')} /></label>
    </>}
    {intervaloInvalido(filtros) && <Feedback>A data inicial deve ser anterior ou igual à data final.</Feedback>}
    {ativos && <div className="entregas-section__actions"><span>Listagem filtrada</span>
      <button className="btn secondary" type="button" onClick={limpar}>Limpar filtros</button>
    </div>}
  </fieldset>;
}
