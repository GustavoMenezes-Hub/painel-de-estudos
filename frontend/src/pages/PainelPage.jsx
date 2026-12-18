import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookMarked, CalendarDays, Check, CheckCircle2, Clock3, FileText, ListChecks, Plus, Timer } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { MarcaMateria } from '../components/IdentidadeMateria';
import { EstadoConsulta } from '../components/CamposEstudo';
import { Feedback } from '../components/Feedback';
import { MetaFoco } from '../components/MetaFoco';
import { ProgressoMensal } from '../components/ProgressoMensal';
import { RevisaoAnotacoes } from '../components/RevisaoAnotacoes';
import { useAcao, useConsulta } from '../hooks/useEstudo';
import { useHojeLocal } from '../hooks/useHojeLocal';
import { concluirEntrega } from '../services/entregas';
import { anotacoesUrl } from '../services/estudo';
import { formatarVencimento, prazoEntrega } from '../utils/entregas';
import { gruposDoPainel, progressoEstudos } from '../utils/progressoEstudos';
import './PainelPage.css';

function GrupoEntregas({ titulo, lista, vazio, periodo, textoLink, nomes, hoje, ocupado, concluir }) {
  return <section className="painel-page__pendencias" aria-label={titulo}>
    <h2>{titulo} ({lista.length})</h2>
    {!lista.length ? <p>{vazio}</p> : <ul className="painel-page__lista">
      {lista.slice(0, 3).map(item => <li key={item.id_entregas}>
        <div><h3>{item.titulo}</h3>
          <p><MarcaMateria id={item.id_materias} /> {nomes.get(item.id_materias) ?? 'Matéria #' + item.id_materias}</p>
          <p><time dateTime={item.data_vencimento}>{formatarVencimento(item.data_vencimento)}</time>
            {' · '}<strong>{prazoEntrega(item, hoje).texto}</strong></p>
        </div>
        <button type="button" className="btn secondary" disabled={ocupado} onClick={() => concluir(item.id_entregas)}>
          <Check size={16} aria-hidden="true" />Marcar como concluída
        </button>
      </li>)}
    </ul>}
    <Link className="estudo-link" to={`/entregas?situacao=pendente&periodo=${periodo}`}>{textoLink}</Link>
  </section>;
}

function formatarMinutos(minutos) {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const restantes = minutos % 60;
  return restantes ? `${horas}h ${restantes}min` : `${horas}h`;
}

function ResumoPainel({ consulta }) {
  const dados = consulta.dados;
  return <section className="painel-page__resumo" aria-label="Resumo do estudo">
    <div className="painel-page__resumo-cabecalho">
      <div><h2>Resumo do estudo</h2><p>Indicadores calculados para sua conta.</p></div>
      {consulta.erro && <button type="button" className="btn secondary" onClick={consulta.recarregar}>Tentar novamente</button>}
    </div>
    {consulta.erro ? <div className="estudo-estado"><Feedback>{consulta.erro.message}</Feedback></div>
      : !dados ? <p role="status">Carregando resumo do estudo…</p>
        : <dl className="painel-page__indicadores">
          <div><dt><Clock3 size={20} aria-hidden="true" /> Minutos de foco</dt><dd>{formatarMinutos(dados.total_minutos_foco)}</dd></div>
          <div><dt><CheckCircle2 size={20} aria-hidden="true" /> Sessões concluídas</dt><dd>{dados.sessoes_concluidas}</dd></div>
          <div><dt><ListChecks size={20} aria-hidden="true" /> Entregas pendentes</dt><dd>{dados.entregas_pendentes}</dd></div>
        </dl>}
  </section>;
}

export function PainelPage() {
  const { user } = useAuth();
  const resumo = useConsulta('/api/painel/resumo');
  const materias = useConsulta('/api/materias');
  const entregas = useConsulta('/api/entregas');
  const historico = useConsulta('/api/pomodoro');
  const anotacoes = useConsulta(anotacoesUrl);
  const { recarregar: recarregarResumo } = resumo;
  const { recarregar: recarregarHistorico } = historico;
  useEffect(() => {
    // Uma conclusão em outra aba pode ter alterado os totais.
    const retornar = () => {
      if (document.visibilityState === 'visible') {
        recarregarResumo();
        recarregarHistorico();
      }
    };
    document.addEventListener('visibilitychange', retornar);
    return () => document.removeEventListener('visibilitychange', retornar);
  }, [recarregarResumo, recarregarHistorico]);

  const hoje = useHojeLocal();
  const grupos = entregas.dados && gruposDoPainel(entregas.dados, hoje);
  const progresso = historico.dados && progressoEstudos(historico.dados, Date.now());
  const nomes = new Map(materias.dados?.map(item => [item.id_materias, item.nome]));
  const acao = useAcao();
  const [aviso, informar] = useState('');
  function concluir(id) {
    informar('');
    acao.executar(() => concluirEntrega(id), salva => {
      entregas.atualizar(entregas.dados.map(item => item.id_entregas === salva.id_entregas ? salva : item));
      informar('Entrega concluída.');
    });
  }
  const propriedades = { nomes, hoje, ocupado: acao.ocupado, concluir };
  return <div className="painel-page">
    <h2>Olá, {user.nome}!</h2>
    <dl className="painel-page__totais" aria-label="Totais">
      <div><dt><BookMarked size={20} aria-hidden="true" /> Matérias cadastradas</dt>
        <dd>{materias.dados?.length ?? (materias.erro ? 'Indisponível' : 'Carregando…')}</dd></div>
      <div><dt><CalendarDays size={20} aria-hidden="true" /> Entregas em aberto</dt>
        <dd>{grupos?.total ?? (entregas.erro ? 'Indisponível' : 'Carregando…')}</dd></div>
    </dl>
    <ResumoPainel consulta={resumo} />
    <EstadoConsulta consulta={materias} carregando="Carregando matérias…" />
    <EstadoConsulta consulta={entregas} carregando="Carregando entregas…" />
    <h2>Atalhos rápidos</h2>
    {materias.dados?.length === 0 && <p>Para cadastrar uma entrega, primeiro você precisa criar uma matéria. <Link to="/materias?nova=1">Cadastrar matéria</Link></p>}
    <nav className="painel-page__atalhos" aria-label="Atalhos do painel">
      {materias.dados?.length ? <Link className="btn primary" to="/entregas?nova=1"><Plus size={18} /> Nova entrega</Link>
        : <button className="btn primary" disabled>Nova entrega</button>}
      <Link className="btn primary" to="/pomodoro"><Timer size={18} /> Iniciar Pomodoro</Link>
      <Link className="btn secondary" to="/materias?nova=1"><Plus size={18} /> Nova matéria</Link>
      <Link className="btn secondary" to="/anotacoes?editar=nova"><FileText size={18} /> Nova anotação</Link>
    </nav>
    {acao.erro && <Feedback>Falha ao concluir a entrega. {acao.erro.message}</Feedback>}
    {aviso && <Feedback type="success">{aviso}</Feedback>}
    {grupos && <div className="painel-grupos">
      <GrupoEntregas {...propriedades} titulo="Entregas atrasadas" lista={grupos.atrasadas}
        vazio="Nenhuma entrega atrasada." periodo="anterior" textoLink="Ver entregas atrasadas" />
      <GrupoEntregas {...propriedades} titulo="Entregas de hoje" lista={grupos.hoje}
        vazio="Nenhuma entrega vence hoje." periodo="hoje" textoLink="Ver entregas de hoje" />
      <GrupoEntregas {...propriedades} titulo="Próximos dias" lista={grupos.proximas}
        vazio="Nenhuma entrega vence nos próximos sete dias." periodo="7" textoLink="Ver entregas dos próximos dias" />
    </div>}
    <Link className="estudo-link" to="/entregas">Ver todas as entregas</Link>
    <RevisaoAnotacoes consulta={anotacoes} nomes={nomes} className="painel-page__pendencias" />
    <div className="painel-estudos">
      <section className="painel-page__pendencias" aria-label="Progresso mensal">
        <h2>Foco em sessões concluídas</h2>
        <EstadoConsulta consulta={historico} carregando="Carregando histórico de estudo…" />
        {progresso && <ProgressoMensal progresso={progresso} />}
      </section>
      <MetaFoco progresso={progresso} erroHistorico={historico.erro} />
    </div>
  </div>;
}
