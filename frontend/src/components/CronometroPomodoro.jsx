import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Coffee, Pause, Play, Square, Timer } from 'lucide-react';
import { AvisosPomodoro } from './AvisosPomodoro';
import { Feedback } from './Feedback';
import { useAuth } from '../contexts/AuthContext';
import { concluirSessao } from '../services/estudo';
import { alterarControlePomodoro, chaveControlePomodoro, controleInicialPomodoro, faseSessao, instantePomodoro, lerControlePomodoro, tempoRestante } from '../utils/estudo';

const rotulos = {
  aguardando: 'Aguardando início', foco: 'Tempo de foco', pausa: 'Tempo de pausa',
  encerrada: 'Tempo encerrado', concluida: 'Sessão concluída',
};

export function CronometroPomodoro({ sessao, acao, aoConcluir }) {
  const { user } = useAuth();
  const [agora, setAgora] = useState(Date.now);
  const [erroControle, setErroControle] = useState('');
  const tentativa = useRef(null);
  const { executar, erro, ocupado } = acao;
  const { id_pomodoro, inicio, duracao_foco_min, duracao_pausa_min, concluida } = sessao;
  const chave = [id_pomodoro, inicio, duracao_foco_min, duracao_pausa_min].join('/');
  const chaveControle = chaveControlePomodoro(user.id_usuarios, id_pomodoro);
  const carregarControle = useCallback(() => {
    try { return { controle: lerControlePomodoro(localStorage, chaveControle, sessao), erro: '' }; }
    catch { return { controle: controleInicialPomodoro(sessao), erro: 'Não foi possível recuperar o controle da sessão neste navegador.' }; }
  }, [chaveControle, sessao]);
  const [local, setLocal] = useState(carregarControle);
  const { controle } = local;
  const { fase, segundos } = faseSessao(sessao, instantePomodoro(controle, agora));
  const pausada = !concluida && controle.situacao === 'pausada';
  const cancelada = !concluida && controle.situacao === 'cancelada';
  const ativa = !concluida && !cancelada && (pausada || fase !== 'encerrada');

  useEffect(() => {
    if (concluida) return;
    const atualizar = () => { setAgora(Date.now()); setLocal(carregarControle()); };
    atualizar();
    const intervalo = !pausada && !cancelada ? window.setInterval(() => setAgora(Date.now()), 1000) : null;
    const sincronizar = evento => { if (evento.key === chaveControle || evento.key === null) atualizar(); };
    window.addEventListener('storage', sincronizar);
    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('storage', sincronizar);
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('focus', atualizar);
    };
  }, [chave, concluida, pausada, cancelada, chaveControle, carregarControle]);

  const confirmar = useCallback(() => {
    // Consulta novamente o estado compartilhado pelo navegador antes de registrar a conclusão.
    const atual = carregarControle();
    if (atual.erro || atual.controle.situacao !== 'andamento'
        || faseSessao(sessao, instantePomodoro(atual.controle, Date.now())).fase !== 'encerrada') {
      setLocal(atual);
      return false;
    }
    executar(() => concluirSessao(id_pomodoro), aoConcluir);
    return true;
  }, [executar, id_pomodoro, aoConcluir, carregarControle, sessao]);

  useEffect(() => {
    if (fase !== 'encerrada' || ocupado || pausada || cancelada || local.erro || tentativa.current === chave) return;
    if (confirmar()) tentativa.current = chave;
  }, [fase, chave, ocupado, pausada, cancelada, local.erro, confirmar]);

  function alterar(situacao) {
    if (ocupado || concluida) return;
    if (situacao === 'cancelada' && !window.confirm('Encerrar esta sessão antes da conclusão? Ela permanecerá no histórico como não concluída.')) return;
    const atual = carregarControle();
    if (atual.erro) { setLocal(atual); return; }
    const instante = Date.now();
    const faseAtual = faseSessao(sessao, instantePomodoro(atual.controle, instante)).fase;
    if (atual.controle.situacao === 'cancelada' || (faseAtual === 'encerrada' && atual.controle.situacao !== 'pausada')) return;
    const novo = alterarControlePomodoro(atual.controle, situacao, instante);
    try {
      localStorage.setItem(chaveControle, JSON.stringify(novo));
      setLocal({ controle: novo, erro: '' });
      setAgora(instante);
      setErroControle('');
    } catch { setErroControle('Não foi possível guardar a alteração do cronômetro neste navegador.'); }
  }

  const Icone = concluida ? CheckCircle2 : fase === 'pausa' ? Coffee : Timer;
  const faseVisual = cancelada ? 'encerrada' : fase;
  return (
    <><section className={'estudo-relogio ' + faseVisual} aria-label="Cronômetro da sessão">
      <h2 aria-live="polite"><Icone aria-hidden="true" /> {cancelada ? 'Sessão encerrada sem conclusão' : pausada ? `${rotulos[fase]} — cronômetro pausado` : rotulos[fase]}</h2>
      <div className="estudo-tempo" role="timer" aria-label="Tempo restante">{tempoRestante(segundos)}</div>
      <p>{duracao_foco_min} min de foco · {duracao_pausa_min} min de pausa</p>
      {ativa && <div className="estudo-acoes" style={{ justifyContent: 'center' }}>
        <button className="btn secondary" disabled={ocupado || Boolean(local.erro)} onClick={() => alterar(pausada ? 'andamento' : 'pausada')}>
          {pausada ? <Play size={17} /> : <Pause size={17} />}{pausada ? 'Retomar' : 'Pausar'}
        </button>
        <button className="btn danger" disabled={ocupado || Boolean(local.erro)} onClick={() => alterar('cancelada')}>
          <Square size={17} /> Encerrar sessão
        </button>
      </div>}
      {cancelada && <p role="status">Sessão mantida no histórico como não concluída.</p>}
      {!concluida && (local.erro || erroControle) && <Feedback>{local.erro || erroControle}</Feedback>}
      {fase === 'encerrada' && !pausada && !cancelada && ocupado && <p role="status">Registrando conclusão…</p>}
      {fase === 'encerrada' && !pausada && !cancelada && !ocupado && !erro && !local.erro && <button className="btn secondary" onClick={confirmar}>Concluir sessão</button>}
      {fase === 'encerrada' && !pausada && !cancelada && erro && <div className="estudo-estado">
        <Feedback>Tempo encerrado; conclusão pendente. {erro.message}</Feedback>
        <button className="btn secondary" disabled={ocupado || Boolean(local.erro)} onClick={confirmar}>Tentar concluir novamente</button>
      </div>}
    </section>
    <AvisosPomodoro chaveSessao={chave} sessao={sessao} atraso={controle.atraso} suspenso={pausada || cancelada || Boolean(local.erro)} /></>
  );
}
