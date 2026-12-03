import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Coffee, Timer } from 'lucide-react';
import { AvisosPomodoro } from './AvisosPomodoro';
import { Feedback } from './Feedback';
import { concluirSessao } from '../services/estudo';
import { faseSessao, tempoRestante } from '../utils/estudo';

const rotulos = {
  aguardando: 'Aguardando início', foco: 'Tempo de foco', pausa: 'Tempo de pausa',
  encerrada: 'Tempo encerrado', concluida: 'Sessão concluída',
};

export function CronometroPomodoro({ sessao, acao, aoConcluir }) {
  const [agora, setAgora] = useState(Date.now);
  const tentativa = useRef(null);
  const { executar, erro, ocupado } = acao;
  const { fase, segundos } = faseSessao(sessao, agora);
  const { id_pomodoro, inicio, duracao_foco_min, duracao_pausa_min, concluida } = sessao;
  const chave = [id_pomodoro, inicio, duracao_foco_min, duracao_pausa_min].join('/');

  useEffect(() => {
    if (concluida) return;
    const atualizar = () => setAgora(Date.now());
    atualizar();
    const intervalo = window.setInterval(atualizar, 1000);
    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('focus', atualizar);
    };
  }, [chave, concluida]);

  const confirmar = useCallback(() => executar(() => concluirSessao(id_pomodoro), aoConcluir),
    [executar, id_pomodoro, aoConcluir]);

  useEffect(() => {
    if (fase !== 'encerrada' || ocupado || tentativa.current === chave) return;
    tentativa.current = chave;
    confirmar();
  }, [fase, chave, ocupado, confirmar]);

  const Icone = concluida ? CheckCircle2 : fase === 'pausa' ? Coffee : Timer;
  return (
    <><section className={'estudo-relogio ' + fase} aria-label="Cronômetro da sessão">
      <h2 aria-live="polite"><Icone aria-hidden="true" /> {rotulos[fase]}</h2>
      <div className="estudo-tempo" role="timer" aria-label="Tempo restante">{tempoRestante(segundos)}</div>
      <p>{duracao_foco_min} min de foco · {duracao_pausa_min} min de pausa</p>
      {fase === 'encerrada' && ocupado && <p role="status">Registrando conclusão…</p>}
      {fase === 'encerrada' && erro && <div className="estudo-estado">
        <Feedback>Tempo encerrado; conclusão pendente. {erro.message}</Feedback>
        <button className="btn secondary" disabled={ocupado} onClick={confirmar}>Tentar concluir novamente</button>
      </div>}
    </section>
    <AvisosPomodoro chaveSessao={chave} sessao={sessao} /></>
  );
}
