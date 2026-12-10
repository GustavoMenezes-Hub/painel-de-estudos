import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EntregasSection } from '../components/EntregasSection';
import { Feedback } from '../components/Feedback';
import { MateriaForm } from '../components/MateriaForm';
import { api, ApiError } from '../services/api';
import { MarcaMateria, useIdentidades } from '../components/IdentidadeMateria';
import { ResumoMateria } from '../components/ResumoMateria';
import './MateriasPage.css';

export function MateriaDetalhePage() {
  const { idMateria = '' } = useParams();
  const id = Number(idMateria);
  const idValido = /^\d+$/.test(idMateria) && id > 0 && id <= 2147483647;

  return (
    <div className="materias-page">
      <Link className="back-link materias-page__back" to="/materias">
        <ArrowLeft size={18} aria-hidden="true" />
        Voltar para Matérias
      </Link>
      {idValido ? <MateriaDetalhe key={id} id={id} /> : <Feedback>Matéria não encontrada.</Feedback>}
    </div>
  );
}

function MateriaDetalhe({ id }) {
  const { gravar } = useIdentidades();
  const [aviso, setAviso] = useState('');
  const navigate = useNavigate();
  const url = `/api/materias/${id}`;
  const requisicoes = useRef(null);
  const [materia, setMateria] = useState({ status: 'carregando' });
  const [editando, setEditando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    requisicoes.current = controller;

    void api(url, { signal }).then(
      (dados) => {
        if (!signal.aborted) setMateria({ status: 'pronto', dados });
      },
      (erro) => {
        if (signal.aborted) return;

        if (erro instanceof ApiError && erro.status === 404) {
          setMateria({ status: 'erro', mensagem: 'Matéria não encontrada.' });
        } else {
          const mensagem = erro instanceof Error ? erro.message : 'Não foi possível carregar a matéria.';
          setMateria({ status: 'erro', mensagem });
        }
      },
    );

    return () => controller.abort();
  }, [url]);

  async function atualizar(dados, aparencia) {
    const atualizada = await api(url, {
      method: 'PUT',
      body: JSON.stringify(dados),
      signal: requisicoes.current?.signal,
    });
    if (requisicoes.current?.signal.aborted) return;
    try { gravar(id, aparencia); setAviso(''); }
    catch { setAviso('Matéria atualizada. Não foi possível salvar a aparência neste navegador.'); }
    setMateria({ status: 'pronto', dados: atualizada });
    setEditando(false);
  }

  async function excluir() {
    if (excluindo || materia.status !== 'pronto') return;
    const confirmou = window.confirm(
      `Excluir a matéria “${materia.dados.nome}”? As entregas, anotações e sessões Pomodoro vinculadas também serão removidas.`,
    );
    if (!confirmou) return;

    const signal = requisicoes.current?.signal;
    setExcluindo(true);
    setErroExclusao('');
    try {
      await api(url, { method: 'DELETE', signal });
      let aviso = '';
      try { gravar(id, null); } catch { aviso = 'Matéria excluída. Não foi possível limpar a aparência neste navegador.'; }
      if (!signal?.aborted) navigate('/materias', { replace: true, state: { aviso } });
    } catch (erro) {
      if (signal?.aborted) return;
      setErroExclusao(erro instanceof Error ? erro.message : 'Não foi possível excluir a matéria.');
      setExcluindo(false);
    }
  }

  if (materia.status === 'carregando') return <p role="status">Carregando matéria...</p>;
  if (materia.status === 'erro') return <Feedback>{materia.mensagem}</Feedback>;

  return (
    <>
      <section className="materias-page__item materias-page__details" aria-labelledby="materia-titulo">
        <div>
          <h2 id="materia-titulo"><MarcaMateria id={id} />{materia.dados.nome}</h2>
          <p>{materia.dados.descricao || 'Sem descrição.'}</p>
        </div>
        {aviso && <Feedback>{aviso}</Feedback>}
        {erroExclusao && <Feedback>{erroExclusao}</Feedback>}
        {!editando && (
          <div className="materias-page__actions">
            <button className="btn secondary" type="button" disabled={excluindo} onClick={() => setEditando(true)}>
              <Pencil size={18} aria-hidden="true" />
              Editar matéria
            </button>
            <button className="btn danger" type="button" disabled={excluindo} onClick={excluir}>
              <Trash2 size={18} aria-hidden="true" />
              {excluindo ? 'Excluindo...' : 'Excluir matéria'}
            </button>
          </div>
        )}
      </section>

      {editando && (
        <MateriaForm
          titulo="Editar matéria"
          materia={materia.dados}
          onSave={atualizar}
          onCancel={() => setEditando(false)}
        />
      )}

      <EntregasSection materia={materia.dados} disabled={excluindo} resumo={(estado) => <ResumoMateria materia={materia.dados} {...estado} />} />
    </>
  );
}
