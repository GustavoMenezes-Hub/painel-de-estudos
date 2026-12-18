import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePreferencias } from '../contexts/PreferenciasContext';
import { Feedback } from './Feedback';

// Uma transação readwrite serializa a reserva inclusive entre processos do Chrome.
let banco;
function abrirBanco() {
  if (!banco) banco = new Promise((resolve, reject) => {
    const pedido = window.indexedDB.open('painel_estudos_avisos', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('eventos');
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  }).catch(erro => { banco = null; throw erro; });
  return banco;
}

async function reservar(conta, evento, canais) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('eventos', 'readwrite');
    const eventos = tx.objectStore('eventos');
    const leitura = eventos.get(conta);
    let novos = [];
    leitura.onsuccess = () => {
      const anteriores = leitura.result ?? [];
      novos = canais.filter(canal => !anteriores.includes(evento + '/' + canal));
      if (novos.length) eventos.put(anteriores.concat(novos.map(canal => evento + '/' + canal)).slice(-128), conta);
    };
    tx.oncomplete = () => resolve(novos);
    tx.onabort = () => reject(tx.error);
  });
}

function tocar(contexto, limite) {
  const frequencias = limite === 'foco' ? [523] : [440, 659];
  frequencias.forEach((hz, i) => {
    const inicio = contexto.currentTime + i * 0.27;
    const oscilador = contexto.createOscillator(), volume = contexto.createGain();
    oscilador.frequency.value = hz;
    volume.gain.setValueAtTime(0.001, inicio);
    volume.gain.exponentialRampToValueAtTime(0.10, inicio + 0.025);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.20);
    oscilador.connect(volume);
    volume.connect(contexto.destination);
    oscilador.onended = () => { oscilador.disconnect(); volume.disconnect(); };
    oscilador.start(inicio);
    oscilador.stop(inicio + 0.21);
  });
}

export function AvisosPomodoro({ chaveSessao, sessao, atraso = 0, suspenso = false }) {
  const { user } = useAuth();
  const { preferencias, salvar } = usePreferencias();
  const contexto = useRef(null), opcoes = useRef(null);
  const [liberado, marcar] = useState(false);
  const [erro, informar] = useState('');
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  const Notificacao = window.isSecureContext && window.Notification;
  const permissao = Notificacao && Notificacao.permission;
  useEffect(() => () => {
    const audio = contexto.current;
    if (audio) { audio.onstatechange = null; void audio.close().catch(() => {}); }
    contexto.current = null;
  }, []);

  async function som(ativar) {
    try {
      if (ativar) {
        contexto.current ??= new Audio();
        const audio = contexto.current;
        audio.onstatechange = () => marcar(audio.state === 'running');
        await audio.resume();
        marcar(audio.state === 'running');
      }
      salvar({som:ativar});
      informar('');
    } catch { informar('Não foi possível configurar o som neste navegador.'); }
  }
  async function notificacoes() {
    try {
      if (preferencias.notificacoes) salvar({notificacoes:false});
      else {
        const resultado = permissao === 'default' ? await Notificacao.requestPermission() : permissao;
        salvar({notificacoes:resultado === 'granted'});
      }
      informar('');
    } catch { informar('Este navegador não permitiu ativar notificações.'); }
  }
  useEffect(() => {
    opcoes.current = { som: preferencias.som, notificacoes: preferencias.notificacoes, concluida: sessao.concluida };
  }, [preferencias.som, preferencias.notificacoes, sessao.concluida]);

  const { inicio, duracao_foco_min, duracao_pausa_min } = sessao;
  useEffect(() => {
    if (suspenso || opcoes.current.concluida) return;
    const fimFoco = Date.parse(inicio) + atraso + duracao_foco_min * 60000;
    const fimSessao = fimFoco + duracao_pausa_min * 60000;
    const limites = [{ nome: 'foco', instante: fimFoco }];
    if (duracao_pausa_min > 0) limites.push({ nome: 'pausa', instante: fimSessao });
    // Abrir uma sessão antiga não deve reproduzir seus avisos.
    const abertura = Date.now();
    const pendentes = limites.filter(limite => limite.instante > abertura);
    let ativo = true, timer;

    async function avisar({ nome, instante }) {
      const canais = [];
      const audio = contexto.current;
      if (opcoes.current.som && audio?.state === 'running' && Date.now() - instante <= 5000) canais.push('som');
      if (opcoes.current.notificacoes && Notificacao?.permission === 'granted') canais.push('notificacao');
      if (!canais.length) return;
      const novos = await reservar(user.id_usuarios, chaveSessao + '/' + nome, canais);
      if (!ativo) return;
      if (novos.includes('som') && opcoes.current.som && audio.state === 'running') tocar(audio, nome);
      if (novos.includes('notificacao') && opcoes.current.notificacoes) {
        new Notificacao(nome === 'foco' ? 'Seu tempo de foco terminou.' : 'Sua pausa terminou.',
          { tag: 'pomodoro/' + chaveSessao + '/' + nome });
      }
    }
    function conferir() {
      window.clearTimeout(timer);
      const agora = Date.now();
      while (pendentes.length && pendentes[0].instante <= agora) {
        const limite = pendentes.shift();
        if (limite.nome === 'foco' && duracao_pausa_min && agora >= fimSessao) continue;
        void avisar(limite).catch(() => {
          if (ativo) informar('Este navegador não conseguiu emitir o aviso de fase.');
        });
      }
      if (pendentes.length) timer = window.setTimeout(conferir, Math.min(2147483647, pendentes[0].instante - agora));
    }
    conferir();
    document.addEventListener('visibilitychange', conferir);
    return () => {
      ativo = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', conferir);
    };
  }, [chaveSessao, inicio, duracao_foco_min, duracao_pausa_min, atraso, suspenso, user.id_usuarios, Notificacao]);

  return <div className="estudo-avisos">
    <div className="estudo-acoes">
      {Audio && (!preferencias.som || !liberado) && <button className="btn secondary" onClick={() => som(true)}>
        {preferencias.som ? 'Liberar áudio nesta aba' : 'Ativar som'}</button>}
      {preferencias.som && <button className="btn secondary" onClick={() => som(false)}>Desativar som</button>}
      {Notificacao && <button className="btn secondary" disabled={permissao === 'denied' && !preferencias.notificacoes}
        onClick={notificacoes}>{preferencias.notificacoes ? 'Desativar notificações' : 'Ativar notificações'}</button>}
    </div>
    {!Audio && <small>Áudio indisponível neste navegador.</small>}
    {preferencias.som && !liberado && <small>O navegador precisa de um clique para liberar o áudio.</small>}
    {!Notificacao && <small>Notificações indisponíveis neste navegador ou contexto.</small>}
    {permissao === 'denied' && <small>Notificações bloqueadas nas permissões do navegador.</small>}
    {erro && <Feedback>{erro}</Feedback>}
  </div>;
}
