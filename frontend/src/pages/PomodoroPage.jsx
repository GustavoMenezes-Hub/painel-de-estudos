import { useState } from 'react';
import { MarcaMateria } from '../components/IdentidadeMateria';
import { ArrowLeft, ChevronRight, History, Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EstadoConsulta } from '../components/CamposEstudo';
import { CronometroPomodoro } from '../components/CronometroPomodoro';
import { Feedback } from '../components/Feedback';
import { PomodoroForm } from '../components/PomodoroForm';
import { useAcao, useConsulta } from '../hooks/useEstudo';
import { anotacoesUrl, excluirSessao, materiasUrl, pomodoroUrl } from '../services/estudo';
import { dataHora, previa } from '../utils/estudo';
import { indicadoresPomodoro } from '../utils/indicadoresPomodoro';
import { useHojeLocal } from '../hooks/useHojeLocal';
import { MetaPomodoro } from '../components/MetaPomodoro';
import '../styles/estudo.css';

function useCatalogo() {
  const materias = useConsulta(materiasUrl);
  const notas = useConsulta(anotacoesUrl);
  return { materias, notas, pronto: Boolean(materias.dados && notas.dados) };
}

function EstadoCatalogo({ catalogo }) {
  return <>
    <EstadoConsulta consulta={catalogo.materias} carregando="Carregando matérias…" />
    <EstadoConsulta consulta={catalogo.notas} carregando="Carregando anotações…" />
  </>;
}

function ResumoSessao({ sessao, materia, anotacao, detalhado, foco }) {
  return (
    <div className="estudo-resumo">
      <h3><MarcaMateria id={sessao.id_materias} /> {materia ?? 'Matéria #' + sessao.id_materias}</h3>
      {!foco && (Number.isFinite(Date.parse(sessao.inicio)) ? <time dateTime={sessao.inicio}>Início: {dataHora(sessao.inicio)}</time> : <p>Início indisponível</p>)}
      {!foco && <p>Durações configuradas: {sessao.duracao_foco_min} min de foco · {sessao.duracao_pausa_min} min de pausa</p>}
      <p>{sessao.id_anotacoes == null ? 'Sem anotação vinculada' :
        'Anotação: ' + (anotacao ? previa(anotacao) : '#' + sessao.id_anotacoes)}</p>
      {!foco && (detalhado || sessao.tipo) && <p>Tipo: {sessao.tipo || 'Não informado'}</p>}
      {detalhado && <p>{sessao.concluida === true ? 'Conclusão registrada.' : 'Sessão não concluída.'}</p>}
    </div>
  );
}

function Historico({ catalogo, consulta }) {
  const materias = new Map(catalogo.materias.dados?.map((item) => [item.id_materias, item.nome]));
  const notas = new Map(catalogo.notas.dados?.map((item) => [item.id_anotacoes, item.texto]));
  return (
    <section className="estudo-card estudo-historico" aria-label="Histórico de sessões">
      <h2><History aria-hidden="true" /> Histórico de sessões</h2>
      <EstadoConsulta consulta={consulta} carregando="Carregando histórico…" />
      {consulta.dados?.length === 0 && <p>Nenhuma sessão registrada.</p>}
      {consulta.dados?.length > 0 && <ul>{consulta.dados.map((sessao) => (
        <li key={sessao.id_pomodoro}>
          <ResumoSessao sessao={sessao} materia={materias.get(sessao.id_materias)} anotacao={notas.get(sessao.id_anotacoes)} />
          <div className="estudo-historico-acoes">
            <span className={'estudo-status ' + (sessao.concluida ? 'estudada' : 'pendente_revisao')}>
              {sessao.concluida ? 'Concluída' : 'Não concluída'}
            </span>
            <Link className="estudo-link" to={'/pomodoro/' + sessao.id_pomodoro}>Ver sessão <ChevronRight size={16} /></Link>
          </div>
        </li>
      ))}</ul>}
    </section>
  );
}

export function PomodoroPage() {
  const catalogo = useCatalogo();
  const [params, setParams] = useSearchParams();
  const [revisao, atualizarFormulario] = useState(0);
  const historico = useConsulta(pomodoroUrl);
  const hoje = useHojeLocal();
  const indicadores = historico.dados && indicadoresPomodoro(historico.dados, Date.now(), hoje);
  const repeticao = !params.has('id_anotacoes') && !params.has('id_materias') && params.get('repetir');
  const configuracao = repeticao && historico.dados?.find(s => s.id_pomodoro === Number(repeticao));
  function repetirUltima() {
    setParams({ repetir: String(indicadores.ultima.id_pomodoro) });
    atualizarFormulario(i => i + 1);
  }
  const navigate = useNavigate();
  return (
    <div className="estudo">
      <EstadoCatalogo catalogo={catalogo} />
      {indicadores?.ultima && <button className="btn secondary fit" onClick={repetirUltima}>Repetir última configuração</button>}
      {repeticao && historico.dados && !configuracao && <p role="status">A configuração anterior está indisponível.</p>}
      {catalogo.pronto && (!repeticao || historico.dados || historico.erro) && <PomodoroForm configuracao={configuracao || undefined} key={params.toString() + '/' + revisao} materias={catalogo.materias.dados} anotacoes={catalogo.notas.dados}
        materiaInicial={params.get('id_materias')} anotacaoInicial={params.get('id_anotacoes')}
        aoSalvar={(sessao) => navigate('/pomodoro/' + sessao.id_pomodoro)} />}
      <MetaPomodoro indicadores={indicadores} />
      <Historico catalogo={catalogo} consulta={historico} />
    </div>
  );
}

function DetalheSessao({ id, foco, alternarFoco }) {
  const navigate = useNavigate();
  const consulta = useConsulta(pomodoroUrl + '/' + id);
  const catalogo = useCatalogo();
  const [editando, setEditando] = useState(false);
  const conclusao = useAcao();
  const exclusao = useAcao();
  const sessao = consulta.dados;
  const materia = catalogo.materias.dados?.find((item) => item.id_materias === sessao?.id_materias);
  const nota = catalogo.notas.dados?.find((item) => item.id_anotacoes === sessao?.id_anotacoes);

  function excluir() {
    if (window.confirm('Excluir esta sessão do histórico?')) {
      exclusao.executar(() => excluirSessao(id), () => navigate('/pomodoro', { replace: true }));
    }
  }

  return <>
    <EstadoConsulta consulta={consulta} carregando="Carregando sessão…" />
    <EstadoCatalogo catalogo={catalogo} />
    {sessao && <>
      {!editando && !exclusao.ocupado && <CronometroPomodoro sessao={sessao} acao={conclusao} aoConcluir={consulta.atualizar} />}
      <section className="estudo-card estudo-form" aria-label="Dados da sessão">
        {!editando && <button className="btn secondary fit" onClick={alternarFoco}>{foco ? 'Sair do modo foco' : 'Entrar no modo foco'}</button>}
        <ResumoSessao detalhado foco={foco} sessao={sessao} materia={materia?.nome} anotacao={nota?.texto} />
        {exclusao.erro && <Feedback>{exclusao.erro.message}</Feedback>}
        {!foco && !editando && <div className="estudo-acoes">
          <Link className="btn secondary" to={'/pomodoro?repetir=' + id}>Usar esta configuração</Link>
          <button className="btn secondary" disabled={!catalogo.pronto || conclusao.ocupado || exclusao.ocupado} onClick={() => setEditando(true)}>
            <Pencil size={16} /> Editar sessão
          </button>
          <button className="estudo-link estudo-perigo" disabled={conclusao.ocupado || exclusao.ocupado} onClick={excluir}>
            <Trash2 size={16} /> Excluir sessão
          </button>
        </div>}
      </section>
      {editando && <PomodoroForm sessao={sessao} materias={catalogo.materias.dados} anotacoes={catalogo.notas.dados}
        aoCancelar={() => setEditando(false)} aoSalvar={(salva) => { consulta.atualizar(salva); setEditando(false); }} />}
    </>}
  </>;
}

export function PomodoroDetalhePage() {
  const { idPomodoro } = useParams();
  const id = Number(idPomodoro);
  const [params, setParams] = useSearchParams();
  const foco = params.get('foco') === '1';
  function alternarFoco() {
    const proximos = new URLSearchParams(params);
    if (foco) proximos.delete('foco');
    else proximos.set('foco', '1');
    setParams(proximos, { replace: true });
  }
  return (
    <div className={foco ? 'estudo pomodoro-foco' : 'estudo'}>
      {!foco && <Link className="estudo-link" to="/pomodoro"><ArrowLeft size={17} /> Voltar ao histórico de sessões</Link>}
      {/^[0-9]+$/.test(idPomodoro) && id > 0 && id <= 2147483647
        ? <DetalheSessao key={id} id={id} foco={foco} alternarFoco={alternarFoco} /> : <Feedback>Identificador de sessão inválido.</Feedback>}
    </div>
  );
}
