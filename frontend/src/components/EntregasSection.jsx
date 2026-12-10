import { CalendarDays, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { concluirEntrega } from '../services/entregas';
import { useConsulta } from '../hooks/useEstudo';
import { useHojeLocal } from '../hooks/useHojeLocal';
import { FiltrosEntregas } from './FiltrosEntregas';
import { selecionarEntregas, intervaloInvalido, diaCivil, formatarVencimento, prazoEntrega } from '../utils/entregas';
import { EntregaForm } from './EntregaForm';
import { Feedback } from './Feedback';
import { MarcaMateria } from '../components/IdentidadeMateria';
import './EntregasSection.css';

const situacoesDeFiltro = ['pendente', 'realizado'];
const periodosDeFiltro = ['anterior', 'hoje', '7', '30', 'personalizado'];
const filtrosLocaisIniciais = { materia: '', inicio: '', fim: '' };

export function EntregasSection({ materia, disabled, resumo }) {
  const [parametros, setParametros] = useSearchParams();
  const idMateria = materia?.id_materias;
  const url = idMateria ? `/api/materias/${idMateria}/entregas` : '/api/entregas';
  const [tentativa, setTentativa] = useState(0);
  const requisicoes = useRef(null);
  const [entregas, setEntregas] = useState(null);
  const catalogo = useConsulta('/api/materias');
  const materias = catalogo.dados;
  const travaAcao = useRef(false);
  const [filtrosLocais, setFiltrosLocais] = useState(filtrosLocaisIniciais);
  const [erroEntregas, setErroEntregas] = useState('');
  const [entregaEmEdicao, setEntregaEmEdicao] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState('');
  const [mensagem, setMensagem] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    requisicoes.current = controller;

    void api(url, { signal }).then(
      (lista) => { if (!signal.aborted) setEntregas(lista); },
      (erro) => {
        if (!signal.aborted) {
          setErroEntregas(erro instanceof Error ? `Falha ao carregar as entregas. ${erro.message}` : 'Falha ao carregar as entregas.');
        }
      },
    );
    return () => controller.abort();
  }, [url, tentativa]);

  const opcoes = materia ? [materia, ...(materias ?? []).filter((item) => item.id_materias !== idMateria)] : materias ?? [];
  const nomes = new Map(opcoes.map((item) => [item.id_materias, item.nome]));
  const novaEntrega = parametros.get('nova') === '1' && entregas !== null && opcoes.length > 0;
  const formularioAberto = entregaEmEdicao !== null || novaEntrega;
  const bloqueado = disabled || ocupado || formularioAberto;
  const hoje = useHojeLocal();
  const situacao = parametros.get('situacao');
  const periodo = parametros.get('periodo');
  const filtros = {
    ...filtrosLocais,
    situacao: situacoesDeFiltro.includes(situacao) ? situacao : '',
    periodo: periodosDeFiltro.includes(periodo) ? periodo : '',
  };
  const visiveis = selecionarEntregas(entregas ?? [], filtros, hoje);
  const filtrosAtivos = Boolean(filtros.materia || filtros.situacao || filtros.periodo);
  const temParametrosDeFiltro = parametros.has('situacao') || parametros.has('periodo');

  function alterarFiltro(nome, valor) {
    if (nome !== 'situacao' && nome !== 'periodo') {
      setFiltrosLocais(atuais => ({ ...atuais, [nome]: valor }));
      return;
    }
    const proximos = new URLSearchParams(parametros);
    if (valor) proximos.set(nome, valor);
    else proximos.delete(nome);
    setParametros(proximos, { replace: true });
  }

  function limparFiltros() {
    setFiltrosLocais(filtrosLocaisIniciais);
    if (temParametrosDeFiltro) {
      const proximos = new URLSearchParams(parametros);
      proximos.delete('situacao');
      proximos.delete('periodo');
      setParametros(proximos, { replace: true });
    }
  }
  function repetirEntregas() {
    setErroEntregas('');
    setTentativa(n => n + 1);
  }
  const TituloEntrega = materia ? 'h3' : 'h2';

  function abrirFormulario(valor) {
    setErroAcao('');
    setMensagem('');
    if (valor === 'nova') alternarNovaEntrega(true);
    else setEntregaEmEdicao(valor);
  }

  function alternarNovaEntrega(aberta) {
    setParametros((atuais) => {
      const proximos = new URLSearchParams(atuais);
      if (aberta) proximos.set('nova', '1');
      else proximos.delete('nova');
      return proximos;
    }, { replace: true });
  }

  function fecharFormulario() {
    if (entregaEmEdicao) setEntregaEmEdicao(null);
    else alternarNovaEntrega(false);
  }

  function atualizarLista(salva) {
    const pertenceALista = idMateria === undefined || salva.id_materias === idMateria;
    setEntregas((lista) => {
      const outras = (lista ?? []).filter((item) => item.id_entregas !== salva.id_entregas);
      return pertenceALista ? [...outras, salva] : outras;
    });
    if (!pertenceALista) setMensagem('Entrega salva em outra matéria. Você pode encontrá-la em Entregas.');
  }

  async function salvar(dados) {
    const signal = requisicoes.current?.signal;
    const salva = await api(entregaEmEdicao ? `/api/entregas/${entregaEmEdicao.id_entregas}` : '/api/entregas', {
      method: entregaEmEdicao ? 'PUT' : 'POST',
      body: JSON.stringify(dados),
      signal,
    });
    if (signal?.aborted) return;
    atualizarLista(salva);
    fecharFormulario();
  }

  async function executarAcao(entrega, acao) {
    if (bloqueado || travaAcao.current) return;
    if (acao === 'excluir' && !window.confirm(`Excluir a entrega “${entrega.titulo}” da matéria “${nomes.get(entrega.id_materias) ?? `Matéria #${entrega.id_materias}`}”? Vencimento: ${formatarVencimento(entrega.data_vencimento)}. Esta ação é permanente.`)) return;

    const signal = requisicoes.current?.signal;
    const endpoint = `/api/entregas/${entrega.id_entregas}`;
    travaAcao.current = true;
    setOcupado(true);
    setErroAcao('');
    setMensagem('');
    try {
      if (acao === 'excluir') {
        const resposta = await api(endpoint, { method: 'DELETE', signal });
        if (resposta !== undefined) throw new Error('O servidor não confirmou a exclusão da entrega.');
        if (!signal?.aborted) setEntregas((lista) => lista?.filter((item) => item.id_entregas !== entrega.id_entregas) ?? null);
      } else {
        const salva = await concluirEntrega(entrega.id_entregas, signal);
        if (!signal?.aborted) atualizarLista(salva);
      }
      if (!signal?.aborted) setMensagem(acao === 'excluir' ? 'Entrega excluída.' : 'Entrega concluída.');
    } catch (erro) {
      if (!signal?.aborted) setErroAcao(erro instanceof Error ? erro.message : 'Não foi possível atualizar a entrega.');
    } finally {
      travaAcao.current = false;
      if (!signal?.aborted) setOcupado(false);
    }
  }

  return (
    <>
    {resumo?.({ entregas, erroEntregas, repetirEntregas })}
    <section className="entregas-section" aria-label={materia ? 'Entregas vinculadas' : 'Entregas'}>
      <div className="entregas-section__heading">
        {materia && <h2>Entregas vinculadas</h2>}
        <button className="btn primary fit" type="button" disabled={bloqueado || !entregas || opcoes.length === 0} onClick={() => abrirFormulario('nova')}>
          <Plus size={18} aria-hidden="true" />
          Nova entrega
        </button>
      </div>

      {catalogo.erro && <div><Feedback>{'Falha ao carregar as matérias. ' + catalogo.erro.message}</Feedback><button className="btn secondary" onClick={catalogo.recarregar}>Tentar carregar matérias novamente</button></div>}
      {!materias && !catalogo.erro && <p role="status">Carregando matérias…</p>}
      {materias?.length === 0 && !materia && <p>Para cadastrar uma entrega, primeiro você precisa criar uma matéria. <Link to="/materias?nova=1">Cadastrar matéria</Link></p>}
      {erroAcao && <Feedback>{erroAcao}</Feedback>}
      {mensagem && <Feedback type="success">{mensagem}</Feedback>}
      {formularioAberto && (
        <EntregaForm
          materias={opcoes}
          materiaInicial={idMateria}
          entrega={entregaEmEdicao ?? undefined}
          disabled={disabled}
          onSave={salvar}
          onCancel={fecharFormulario}
        />
      )}

      {entregas && (entregas.length > 0 || filtrosAtivos || temParametrosDeFiltro) && <FiltrosEntregas
        filtros={filtros} alterarFiltro={alterarFiltro} materiaFixa={materia} materias={opcoes}
        ativos={filtrosAtivos} limpar={(filtrosAtivos || temParametrosDeFiltro) ? limparFiltros : undefined} />}
      {erroEntregas && <div><Feedback>{erroEntregas}</Feedback>
        {!resumo && <button className="btn secondary" onClick={repetirEntregas}>Tentar carregar entregas novamente</button>}
      </div>}
      {entregas?.length > 0 && !visiveis.length && !intervaloInvalido(filtros) && <p role="status">Nenhuma entrega corresponde aos filtros.</p>}
      {!entregas && !erroEntregas && <p role="status">Carregando entregas...</p>}
      {entregas?.length === 0 && (
        <div className="empty-state">
          <span><CalendarDays aria-hidden="true" /></span>
          <h2>{materia ? 'Nenhuma entrega vinculada' : 'Nenhuma entrega cadastrada'}</h2>
        </div>
      )}
      {visiveis.length > 0 && (
        <ul className="entregas-section__list">
          {visiveis.map((entrega) => {
            const prazo = prazoEntrega(entrega, hoje);
            return (
            <li key={entrega.id_entregas}>
              <div>
                <TituloEntrega className="entregas-section__title">{entrega.titulo}</TituloEntrega>
                <p><MarcaMateria id={entrega.id_materias} />{nomes.get(entrega.id_materias) ?? `Matéria #${entrega.id_materias}`}</p>
                <p>
                  {diaCivil(entrega.data_vencimento) !== null ? (
                    <><time dateTime={entrega.data_vencimento}>{formatarVencimento(entrega.data_vencimento)}</time>{' · '}</>
                  ) : entrega.situacao === 'realizado' && 'Prazo indisponível · '}
                  <strong className={'prazo-entrega prazo-' + prazo.classe}>{prazo.texto}</strong>
                </p>
              </div>
              <div className="entregas-section__actions">
                <button className="btn secondary" type="button" disabled={bloqueado || opcoes.length === 0} onClick={() => abrirFormulario(entrega)}>
                  <Pencil size={18} aria-hidden="true" />
                  Editar
                </button>
                {entrega.situacao === 'pendente' && (
                  <button className="btn secondary" type="button" disabled={bloqueado} onClick={() => void executarAcao(entrega, 'concluir')}>
                    <Check size={18} aria-hidden="true" />
                    Marcar como concluída
                  </button>
                )}
                <button className="btn danger" type="button" disabled={bloqueado} onClick={() => void executarAcao(entrega, 'excluir')}>
                  <Trash2 size={18} aria-hidden="true" />
                  Excluir
                </button>
              </div>
            </li>
          ); })}
        </ul>
      )}
    </section>
    </>
  );
}
