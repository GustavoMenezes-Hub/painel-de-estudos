import { useState } from 'react';
import { MarcaMateria } from '../components/IdentidadeMateria';
import { FileText, Pencil, Plus, Timer, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnotacaoForm, EdicaoAnotacao, OpcoesSituacao } from '../components/AnotacaoForm';
import { EstadoConsulta, Seletor, SeletorMateria } from '../components/CamposEstudo';
import { Feedback } from '../components/Feedback';
import { useAcao, useConsulta } from '../hooks/useEstudo';
import { alterarSituacao, duplicarAnotacao, anotacoesUrl, excluirAnotacao, materiasUrl } from '../services/estudo';
import { dataHora, previa, situacoes } from '../utils/estudo';
import { chaveRascunho, filtrosAnotacoesDaUrl, idPositivoValido, linkParaEstudar, listarNotas } from '../utils/anotacoes';
import { useAuth } from '../contexts/AuthContext';
import '../styles/estudo.css';

function Editor({ id, ...props }) {
  const { user } = useAuth();
  const consulta = useConsulta(id ? anotacoesUrl + '/' + id : null);
  let perdido;
  if (consulta.erro?.status === 404) {
    try { perdido = JSON.parse(window.sessionStorage.getItem(chaveRascunho(user.id_usuarios, id))); }
    catch { /* Armazenamento indisponível. */ }
  }
  if (id && !consulta.dados) return (
    <div className="estudo-card estudo-estado">
      <EstadoConsulta consulta={consulta} carregando="Carregando anotação…" />
      {perdido && <label>Texto do rascunho para recuperação<textarea readOnly value={perdido.texto} /></label>}
      <button className="btn secondary" onClick={props.aoCancelar}>Fechar</button>
    </div>
  );
  return id ? <EdicaoAnotacao anotacao={consulta.dados} {...props} /> : <AnotacaoForm {...props} />;
}

function CartaoAnotacao({ anotacao, materia, aoEditar, aoAtualizar, aoAlterarSituacao, aoDuplicar, editavel, acao, bloqueado }) {
  const { id_anotacoes: id, id_materias, texto, situacao, data_criacao } = anotacao;
  const resumo = previa(texto, 220);

  function excluir() {
    if (window.confirm('Excluir esta anotação? As sessões Pomodoro vinculadas serão preservadas.')) {
      acao.executar(() => excluirAnotacao(id), () => aoAtualizar('Anotação excluída.'));
    }
  }

  return (
    <li className="estudo-card estudo-nota">
      <header className="estudo-cabecalho">
        <h3><MarcaMateria id={id_materias} />{materia}</h3>
        <span className={'estudo-status ' + situacao}>{situacoes[situacao]}</span>
      </header>
      {Number.isFinite(Date.parse(data_criacao)) ? <time dateTime={data_criacao}>{dataHora(data_criacao)}</time> : <span>Data indisponível</span>}
      {resumo === texto ? <p className="estudo-texto">{texto}</p> :
        <details><summary className="estudo-texto">{resumo}</summary><p className="estudo-texto">{texto}</p></details>}
      <Seletor label="Alterar situação" value={situacao} disabled={bloqueado || acao.ocupado}
        onChange={(e) => aoAlterarSituacao(id, e.target.value)}><OpcoesSituacao /></Seletor>
      <div className="estudo-acoes">
        <Link className="btn secondary" to={linkParaEstudar(anotacao)}>
          <Timer size={16} aria-hidden="true" /> Estudar esta anotação
        </Link>
        <button className="estudo-link" disabled={!editavel || acao.ocupado} onClick={() => aoEditar(id)}><Pencil size={15} />Editar</button>
        <button className="estudo-link" disabled={bloqueado || acao.ocupado} onClick={() => aoDuplicar(anotacao)}>Duplicar</button>
        <button className="estudo-link estudo-perigo" disabled={bloqueado || acao.ocupado} onClick={excluir}><Trash2 size={15} />Excluir</button>
      </div>
    </li>
  );
}

export function AnotacoesPage() {
  const [parametros, setParametros] = useSearchParams();
  const filtrosDaUrl = filtrosAnotacoesDaUrl(parametros);
  const [origemDosFiltros, setOrigemDosFiltros] = useState(filtrosDaUrl);
  const [filtros, setFiltros] = useState(filtrosDaUrl);
  // Alterar só o editor na URL preserva os filtros locais e a proteção de saída.
  if (origemDosFiltros.materia !== filtrosDaUrl.materia || origemDosFiltros.situacao !== filtrosDaUrl.situacao) {
    setOrigemDosFiltros(filtrosDaUrl);
    setFiltros(filtrosDaUrl);
  }
  const pedido = parametros.get('editar');
  const editor = pedido === 'nova' || idPositivoValido(pedido) ? pedido : null;
  function setEditor(valor) {
    const proximos = new URLSearchParams(parametros);
    if (valor) proximos.set('editar', valor);
    else proximos.delete('editar');
    setParametros(proximos);
  }
  const [pesquisa, pesquisar] = useState('');
  const [ordem, ordenar] = useState('recentes');
  const [copia, indicarCopia] = useState(null);
  const [mensagem, setMensagem] = useState('');
  const acaoLista = useAcao();
  const materias = useConsulta(materiasUrl);
  const notas = useConsulta(anotacoesUrl);
  const nomes = new Map(materias.dados?.map((item) => [item.id_materias, item.nome]));
  const filtroMateria = materias.dados && !nomes.has(Number(filtros.materia)) ? '' : filtros.materia;
  const filtroSituacao = filtros.situacao;

  const lista = notas.dados && listarNotas(notas.dados, nomes, { materia: filtroMateria, situacao: filtroSituacao, pesquisa, ordem });
  function incorporar(nota) {
    notas.atualizar([...(notas.dados ?? []).filter(item => item.id_anotacoes !== nota.id_anotacoes), nota]);
  }
  function mudarSituacao(id, situacao) {
    setMensagem('');
    acaoLista.executar(() => alterarSituacao(id, situacao), salva => {
      incorporar(salva);
      setMensagem('Situação atualizada.');
    });
  }
  function duplicar(original) {
    indicarCopia(null);
    setMensagem('');
    acaoLista.executar(async () => {
      try { return await duplicarAnotacao(original); }
      catch (erro) {
        notas.recarregar();
        throw new Error(erro.message + ' Confira a coleção atualizada antes de tentar novamente.');
      }
    }, nova => {
      incorporar(nova);
      indicarCopia(nova.id_anotacoes);
      setMensagem('Cópia criada como pendente de revisão.');
    });
  }

  function atualizar(aviso) {
    notas.recarregar();
    setMensagem(aviso);
  }
  function abrir(valor) {
    indicarCopia(null);
    setMensagem('');
    setEditor(valor);
  }

  return (
    <div className="estudo">
      <header className="estudo-cabecalho">
        <h2><FileText aria-hidden="true" /> Minhas anotações</h2>
        <button className="btn primary" disabled={!materias.dados?.length || editor !== null || acaoLista.ocupado} onClick={() => abrir('nova')}>
          <Plus size={18} /> Nova anotação
        </button>
      </header>
      <EstadoConsulta consulta={materias} carregando="Carregando matérias…" />
      {materias.dados?.length === 0 && <p>Para criar uma anotação, <Link to="/materias?nova=1">cadastre uma matéria</Link>.</p>}
      {editor !== null && (editor !== 'nova' || materias.dados) && <Editor key={editor} id={editor === 'nova' ? null : editor} materias={materias.dados ?? []}
        materiaInicial={filtroMateria} aoConfirmar={incorporar} aoCancelar={() => setEditor(null)}
        aoSalvar={() => { setEditor(null); atualizar('Anotação salva.'); }} />}
      {mensagem && <Feedback type="success">{mensagem}</Feedback>}
      {copia && <button className="estudo-link" onClick={() => abrir(copia)}>Visualizar cópia</button>}
      {acaoLista.erro && <Feedback>{acaoLista.erro.message}</Feedback>}
      <div className="estudo-card estudo-colunas" role="group" aria-label="Filtros de anotações">
        <label className="field">Pesquisar no texto<input type="search" value={pesquisa} onChange={e => pesquisar(e.target.value)} /></label>
        <Seletor label="Ordenar por" value={ordem} onChange={e => ordenar(e.target.value)}>
          <option value="recentes">Mais recentes</option><option value="antigas">Mais antigas</option>
          <option value="situacao">Por situação</option><option value="materia">Por matéria</option>
        </Seletor>
        <SeletorMateria label="Filtrar por matéria" opcaoVazia="Todas as matérias" value={filtroMateria}
          materias={materias.dados ?? []} onChange={(e) => setFiltros({ ...filtros, materia: e.target.value })} />
        <Seletor label="Filtrar por situação" value={filtroSituacao} onChange={(e) => setFiltros({ ...filtros, situacao: e.target.value })}>
          <option value="">Todas as situações</option><OpcoesSituacao />
        </Seletor>
        {pesquisa && <button className="estudo-link" onClick={() => pesquisar('')}>Limpar pesquisa</button>}
      </div>
      <EstadoConsulta consulta={notas} carregando="Carregando anotações…" />
      {lista?.length === 0 && <p className="estudo-card">{!notas.dados.length ? 'Nenhuma anotação cadastrada.' : pesquisa.trim() ? 'Nenhuma anotação corresponde à pesquisa.' : filtroMateria || filtroSituacao
        ? 'Nenhuma anotação corresponde aos filtros.' : 'Nenhuma anotação cadastrada.'}</p>}
      {lista?.length > 0 && <ul className="estudo-notas" aria-label="Anotações">
        {lista.map((item) => <CartaoAnotacao key={item.id_anotacoes} anotacao={item}
          materia={nomes.get(item.id_materias) ?? 'Matéria #' + item.id_materias}
          aoDuplicar={duplicar} editavel={editor !== 'nova' && !!materias.dados} acao={acaoLista} aoEditar={abrir}
          aoAtualizar={atualizar} aoAlterarSituacao={mudarSituacao} bloqueado={editor !== null || !materias.dados} />)}
      </ul>}
    </div>
  );
}
