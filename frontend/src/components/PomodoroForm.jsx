import { useState } from 'react';
import { usePreferencias } from '../contexts/PreferenciasContext';
import { Play, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FormField } from './FormField';
import { Feedback } from './Feedback';
import { Seletor, SeletorMateria } from './CamposEstudo';
import { useAcao } from '../hooks/useEstudo';
import { salvarSessao } from '../services/estudo';
import { previa } from '../utils/estudo';

export function PomodoroForm({ materias, anotacoes, materiaInicial, anotacaoInicial, configuracao, sessao, aoSalvar, aoCancelar }) {
  const { preferencias } = usePreferencias();
  const origem = sessao ?? configuracao;
  const selecionada = materias.find((item) => item.id_materias === Number(origem?.id_materias ?? materiaInicial));
  const notaInicial = anotacoes.find((item) => item.id_anotacoes === Number(origem?.id_anotacoes ?? anotacaoInicial)
    && item.id_materias === selecionada?.id_materias);
  const [materia, setMateria] = useState(String(selecionada?.id_materias ?? ''));
  const [anotacao, setAnotacao] = useState(String(notaInicial?.id_anotacoes ?? ''));
  const [foco, setFoco] = useState(String(origem?.duracao_foco_min ?? preferencias.foco));
  const [pausa, setPausa] = useState(String(origem?.duracao_pausa_min ?? preferencias.pausa));
  const [tipo, setTipo] = useState(origem?.tipo ?? '');
  const [aviso, setAviso] = useState('');
  const acao = useAcao();
  const opcoes = anotacoes.filter((item) => item.id_materias === Number(materia));
  const titulo = sessao ? 'Editar sessão' : 'Nova sessão';

  function salvar(event) {
    event.preventDefault();
    if (Array.from(tipo).length > 50) {
      setAviso('O tipo de sessão deve ter até 50 caracteres.');
      return;
    }
    if (anotacao && !opcoes.some((item) => item.id_anotacoes === Number(anotacao))) {
      setAviso('Escolha uma anotação da matéria selecionada.');
      return;
    }
    setAviso('');
    const dados = {
      id_materias: Number(materia), id_anotacoes: anotacao ? Number(anotacao) : null,
      duracao_foco_min: Number(foco), duracao_pausa_min: Number(pausa), tipo: tipo.trim() || null,
    };
    if (!sessao) dados.inicio = new Date().toISOString();
    acao.executar(() => salvarSessao(sessao?.id_pomodoro, dados), aoSalvar);
  }

  return (
    <form className="estudo-card estudo-form" aria-label={titulo} onSubmit={salvar}>
      <h2>{titulo}</h2>
      {!materias.length && <p>Para iniciar uma sessão, <Link to="/materias?nova=1">cadastre uma matéria</Link>.</p>}
      {configuracao && !selecionada && <p role="status">A matéria anterior está indisponível. Selecione outra matéria.</p>}
      {(anotacaoInicial || configuracao?.id_anotacoes) && !notaInicial && <p role="status">A anotação indicada está indisponível para esta matéria.</p>}
      <fieldset disabled={acao.ocupado}>
        {!sessao && <div className="estudo-acoes" role="group" aria-label="Configurações rápidas">
          {[[25,5,'Pomodoro clássico'], [50,10,'Estudo prolongado'], [90,15,'Estudo intenso']].map(([f,p,nome]) =>
            <button key={nome} className="btn secondary" type="button" onClick={() => { setFoco(String(f)); setPausa(String(p)); }}>
              {nome} · {f}/{p}
            </button>)}
        </div>}
        <div className="estudo-colunas">
          <SeletorMateria materias={materias} value={materia} required onChange={(e) => {
            setMateria(e.target.value);
            setAnotacao('');
          }} />
          <Seletor label="Anotação (opcional)" value={anotacao} disabled={!materia} onChange={(e) => setAnotacao(e.target.value)}>
            <option value="">Sem anotação</option>
            {opcoes.map((item) => <option key={item.id_anotacoes} value={item.id_anotacoes}>
              {previa(item.texto, 65)} (#{item.id_anotacoes})
            </option>)}
          </Seletor>
          <FormField id="pomodoro-foco" label="Foco (minutos)" type="number" required min="1" max="2147483647" step="1"
            value={foco} onChange={(e) => setFoco(e.target.value)} />
          <FormField id="pomodoro-pausa" label="Pausa (minutos)" type="number" required min="0" max="2147483647" step="1"
            value={pausa} onChange={(e) => setPausa(e.target.value)} />
        </div>
        <FormField id="pomodoro-tipo" label="Tipo de sessão (opcional)" hint="Até 50 caracteres."
          value={tipo} onChange={(e) => setTipo(e.target.value)} />
        {(aviso || acao.erro) && <Feedback>{aviso || acao.erro.message}</Feedback>}
        <div className="estudo-acoes">
          <button className="btn primary" type="submit" disabled={!materias.length}>
            {sessao ? <Save size={17} /> : <Play size={17} />}
            {acao.ocupado ? 'Salvando…' : sessao ? 'Salvar sessão' : 'Iniciar sessão'}
          </button>
          {aoCancelar && <button className="btn secondary" type="button" onClick={aoCancelar}>Cancelar</button>}
        </div>
      </fieldset>
    </form>
  );
}
