import { BookMarked, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Feedback } from '../components/Feedback';
import { MateriaForm } from '../components/MateriaForm';
import { api } from '../services/api';
import { MarcaMateria, useIdentidades } from '../components/IdentidadeMateria';
import { useConsulta } from '../hooks/useEstudo';
import { agruparSessoes, ordenarMaterias } from '../utils/estatisticasMaterias';
import { Seletor } from '../components/CamposEstudo';
import './MateriasPage.css';

export function MateriasPage() {
  const { gravar } = useIdentidades();
  const location = useLocation();
  const [aviso, setAviso] = useState(location.state?.aviso ?? '');
  const [ordem, setOrdem] = useState('nome');
  const historico = useConsulta('/api/pomodoro');
  const grupos = agruparSessoes(historico.dados ?? []);
  const ordemEfetiva = !historico.dados && ['foco', 'ultima'].includes(ordem) ? 'nome' : ordem;
  const [parametros, setParametros] = useSearchParams();
  const requisicoes = useRef(null);
  const [materias, setMaterias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const formularioAberto = !carregando && parametros.get('nova') === '1';

  function alternarFormulario(aberto) {
    setParametros((atuais) => {
      const proximos = new URLSearchParams(atuais);
      if (aberto) proximos.set('nova', '1');
      else proximos.delete('nova');
      return proximos;
    }, { replace: true });
  }

  useEffect(() => {
    const controller = new AbortController();
    requisicoes.current = controller;

    async function carregarMaterias() {
      try {
        const lista = await api('/api/materias', { signal: controller.signal });
        if (!controller.signal.aborted) setMaterias(lista);
      } catch (erro) {
        if (!controller.signal.aborted) {
          setErroLista(erro instanceof Error ? erro.message : 'Não foi possível carregar as matérias.');
        }
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }

    void carregarMaterias();
    return () => controller.abort();
  }, []);

  async function cadastrar(dados, aparencia) {
    const signal = requisicoes.current?.signal;
    const materia = await api('/api/materias', {
      method: 'POST',
      body: JSON.stringify(dados),
      signal,
    });
    if (signal?.aborted) return;
    try { gravar(materia.id_materias, aparencia); setAviso(''); }
    catch { setAviso('Matéria criada. Não foi possível salvar a aparência neste navegador.'); }
    setMaterias((lista) => [...lista, materia]);
    alternarFormulario(false);
  }

  return (
    <div className="materias-page">
      <button
        className="btn primary fit"
        type="button"
        disabled={carregando || formularioAberto}
        onClick={() => alternarFormulario(true)}
      >
        <Plus size={18} aria-hidden="true" />
        Nova matéria
      </button>

      {aviso && <Feedback>{aviso}</Feedback>}
      <Seletor label="Ordenar matérias" value={ordemEfetiva} onChange={e => setOrdem(e.target.value)}>
        <option value="nome">Nome (A–Z)</option>
        <option value="ultima" disabled={!historico.dados}>Última sessão concluída</option>
        <option value="foco" disabled={!historico.dados}>Maior foco concluído</option>
        <option value="recentes">Mais recentes</option>
      </Seletor>
      {historico.erro && <div><Feedback>Histórico indisponível. A ordenação por foco ou última sessão depende do histórico.</Feedback>
        <button className="btn secondary" onClick={historico.recarregar}>Tentar novamente</button></div>}
      {formularioAberto && (
        <MateriaForm titulo="Nova matéria" onSave={cadastrar} onCancel={() => alternarFormulario(false)} />
      )}

      {carregando && <p role="status">Carregando matérias...</p>}
      {erroLista && <Feedback>{erroLista}</Feedback>}
      {!carregando && !erroLista && materias.length === 0 && (
        <div className="empty-state">
          <span><BookMarked aria-hidden="true" /></span>
          <h2>Nenhuma matéria cadastrada</h2>
        </div>
      )}
      {materias.length > 0 && (
        <ul className="materias-page__list" aria-label="Matérias cadastradas">
          {ordenarMaterias(materias, ordemEfetiva, grupos).map((materia) => (
            <li key={materia.id_materias} className="materias-page__item">
              <h2><MarcaMateria id={materia.id_materias} />{materia.nome}</h2>
              {materia.descricao && <p>{materia.descricao}</p>}
              <Link className="btn secondary materias-page__detail-link" to={`/materias/${materia.id_materias}`}>
                Ver detalhes
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
