import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { Feedback } from './Feedback';
import { Seletor, SeletorMateria } from './CamposEstudo';
import { useAuth } from '../contexts/AuthContext';
import { useAcao } from '../hooks/useEstudo';
import { useAutoSalvarAnotacao } from '../hooks/useAutoSalvarAnotacao';
import { salvarAnotacao } from '../services/estudo';
import { validarNota } from '../utils/anotacoes';
import { situacoes } from '../utils/estudo';

export function OpcoesSituacao() {
  return Object.entries(situacoes).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>);
}

function Campos({ nota, materias, alterar }) {
  const tamanho = Array.from(nota.texto).length;
  return <>
    <div className="estudo-colunas">
      <SeletorMateria materias={materias} value={String(nota.id_materias || '')} required
        onChange={e => alterar({ ...nota, id_materias: Number(e.target.value) })} />
      <Seletor label="Situação" value={nota.situacao}
        onChange={e => alterar({ ...nota, situacao: e.target.value })}><OpcoesSituacao /></Seletor>
    </div>
    <div className="field">
      <label htmlFor="anotacao-texto">Texto da anotação</label>
      <textarea id="anotacao-texto" rows={7} value={nota.texto} onChange={e => alterar({ ...nota, texto: e.target.value })}
        aria-describedby="anotacao-contador" aria-invalid={tamanho > 10000} required />
      <small id="anotacao-contador">{tamanho.toLocaleString('pt-BR')} / 10.000 caracteres</small>
    </div>
  </>;
}

export function AnotacaoForm({ materias, materiaInicial, aoSalvar, aoCancelar }) {
  const [nota, alterar] = useState({ texto: '', id_materias: Number(materiaInicial), situacao: 'pendente_revisao' });
  const [aviso, informar] = useState('');
  const acao = useAcao();
  function salvar(e) {
    e.preventDefault();
    const erro = validarNota(nota, materias);
    informar(erro);
    if (!erro) acao.executar(() => salvarAnotacao(null, { ...nota, texto: nota.texto.trim() }), aoSalvar);
  }
  return <form className="estudo-card estudo-form" aria-label="Nova anotação" onSubmit={salvar}>
    <h2>Nova anotação</h2>
    <fieldset disabled={acao.ocupado}>
      <Campos nota={nota} materias={materias} alterar={alterar} />
      {(aviso || acao.erro) && <Feedback>{aviso || acao.erro.message}</Feedback>}
      <div className="estudo-acoes">
        <button className="btn primary">Salvar anotação</button>
        <button className="btn secondary" type="button" onClick={aoCancelar}>Cancelar</button>
      </div>
    </fieldset>
  </form>;
}

export function EdicaoAnotacao({ anotacao, materias, aoConfirmar, aoCancelar }) {
  const { user } = useAuth();
  const auto = useAutoSalvarAnotacao(user.id_usuarios, anotacao, materias, aoConfirmar);
  const saida = useBlocker(auto.pendente);
  const bloqueada = saida.state === 'blocked';
  useEffect(() => {
    auto.pausar(bloqueada);
  }, [bloqueada]);
  useEffect(() => {
    if (!auto.pendente) return;
    function avisar(e) { e.preventDefault(); e.returnValue = ''; }
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [auto.pendente]);
  return <section className="estudo-card estudo-form" aria-label="Editar anotação">
    <h2>Editar anotação</h2>
    {auto.recuperacao && <div role="group" aria-label="Rascunho local">
      <p>Há um rascunho desta conta diferente da versão do servidor.</p>
      <button className="btn secondary" onClick={auto.recuperar}>Recuperar rascunho</button>
      <button className="estudo-link" onClick={auto.descartar}>Descartar rascunho local</button>
    </div>}
    <fieldset disabled={Boolean(auto.recuperacao)}>
      <Campos nota={auto.rascunho} materias={materias} alterar={auto.alterar} />
    </fieldset>
    <small role="status">{auto.estado}</small>
    {auto.falhaLocal && <Feedback>Armazenamento local indisponível. Copie seu texto antes de sair.</Feedback>}
    {auto.erro && <Feedback>{auto.erro}</Feedback>}
    {auto.estado === 'Erro ao salvar' && <button className="btn secondary" onClick={auto.salvar}>Tentar novamente</button>}
    {saida.state === 'blocked' ? <div className="estudo-acoes" role="group" aria-label="Alterações antes de sair">
      <p>{auto.pendente ? 'Como deseja sair desta edição?' : 'A revisão atual foi salva.'}</p>
      <button className="btn primary" disabled={auto.enviando} onClick={async () => {
        if (!auto.pendente || await auto.salvar()) saida.proceed();
      }}>{auto.pendente ? 'Salvar e sair' : 'Sair'}</button>
      <button className="btn secondary" onClick={saida.reset}>Continuar editando</button>
      {auto.pendente && <button className="estudo-link" disabled={auto.enviando} onClick={() => {
        auto.descartar(); saida.proceed();
      }}>Descartar alterações ainda não enviadas</button>}
    </div> : <button className="btn secondary fit" onClick={aoCancelar}>Fechar</button>}
  </section>;
}
