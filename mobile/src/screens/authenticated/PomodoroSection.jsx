import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '../../components/ChoiceChips.jsx';
import { Body, Button, Card, Field, Heading, Notice } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { concluirPomodoro, consultarPomodoros, excluirPomodoro, iniciarPomodoro } from '../../services/estudo.js';
import { useColors } from '../../styles/theme.js';

const ACTIVE_KEY = 'painel-estudos.pomodoro-ativo';
const operacoesPorConta = new Map();
Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
}) });

export function PomodoroSection({ materias, anotacoes }) {
  const { api, user } = useAuth(); const colors = useColors();
  const chave = `${ACTIVE_KEY}.${user.id_usuarios}`;
  const [config, setConfig] = useState({ id_materias: materias[0]?.id_materias, id_anotacoes: null, foco: '25', pausa: '5' });
  const atual = useRef(null);
  const montado = useRef(false);
  const restauracao = useRef(0);
  const [active, setActive] = useState(null); const [remaining, setRemaining] = useState(0);
  const [history, setHistory] = useState([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [restaurando, setRestaurando] = useState(true);
  const [pronto, setPronto] = useState(false);
  const notes = useMemo(() => anotacoes.filter(x => x.id_materias === config.id_materias), [anotacoes, config.id_materias]);
  const matterOptions = materias.map(x => ({ value: x.id_materias, label: x.nome }));
  const noteOptions = notes.map(x => ({ value: x.id_anotacoes, label: x.texto.slice(0, 28) }));

  const exibir = useCallback(next => {
    atual.current = next;
    if (montado.current) {
      setActive(next);
      setRemaining(next ? secondsNow(next) : 0);
    }
  }, []);

  const restaurar = useCallback(async () => {
    const pedido = ++restauracao.current;
    const valido = () => montado.current && pedido === restauracao.current;
    setRestaurando(true); setPronto(false); setError('');
    // Aguarda uma operação iniciada antes de trocar a aba Anotações/Pomodoro.
    const operacao = Promise.resolve(operacoesPorConta.get(chave)).catch(() => {}).then(async () => {
      if (!valido()) return;
      const [lista, valor] = await Promise.all([consultarPomodoros(api), AsyncStorage.getItem(chave)]);
      if (!valido()) return;
      const legado = valor == null ? await AsyncStorage.getItem(ACTIVE_KEY) : null;
      if (!valido()) return;
      const salvo = lerSessao(valor ?? legado);
      const registro = salvo && lista.find(item => item.id_pomodoro === salvo.id);
      if (valor != null && (!registro || registro.concluida)) {
        if (salvo) await cancelNotifications(chave, salvo.id);
        await AsyncStorage.removeItem(chave);
      } else if (legado && registro) {
        // A chave antiga não identifica o usuário. Só migra se a API confirmou a propriedade.
        if (!registro.concluida) await AsyncStorage.setItem(chave, JSON.stringify(salvo));
        await cancelLegacyNotifications();
        await AsyncStorage.removeItem(ACTIVE_KEY);
        if (!registro.concluida && salvo.running) await avisarFim(chave, salvo);
      }
      if (!valido()) return;
      setHistory(lista);
      exibir(registro && !registro.concluida ? salvo : null);
      setPronto(true);
    });
    operacoesPorConta.set(chave, operacao);
    try {
      await operacao;
    } catch (e) {
      if (valido()) setError(e.message);
    } finally {
      if (operacoesPorConta.get(chave) === operacao) operacoesPorConta.delete(chave);
      if (valido()) setRestaurando(false);
    }
  }, [api, chave, exibir]);

  useEffect(() => {
    montado.current = true;
    void restaurar();
    return () => { montado.current = false; restauracao.current++; };
  }, [restaurar]);

  const executar = useCallback(async tarefa => {
    if (!montado.current || operacoesPorConta.has(chave)) return;
    setBusy(true); setError('');
    const operacao = Promise.resolve().then(() => {
      if (montado.current) return tarefa();
    }).catch(e => {
      if (montado.current) setError(e.message);
    });
    operacoesPorConta.set(chave, operacao);
    try { await operacao; } finally {
      if (operacoesPorConta.get(chave) === operacao) operacoesPorConta.delete(chave);
      if (montado.current) setBusy(false);
    }
  }, [chave]);

  const persist = useCallback(async next => {
    exibir(next);
    await AsyncStorage.setItem(chave, JSON.stringify(next));
  }, [chave, exibir]);

  useEffect(() => {
    if (!active?.running) return;
    const tick = setInterval(() => {
      if (!montado.current || atual.current !== active) return;
      const seconds = secondsNow(active); setRemaining(seconds);
      if (seconds <= 0) void executar(async () => {
        if (atual.current !== active) return;
        await cancelNotifications(chave, active.id);
        if (active.phase === 'foco' && active.pause > 0) {
          const seconds = active.pause * 60;
          const next = { ...active, phase: 'pausa', endAt: Date.now() + seconds * 1000, remaining: seconds };
          await persist(next);
          await avisarFim(chave, next);
        } else {
          await persist({ ...active, running: false, remaining: 0, endAt: null });
        }
      });
    }, 500);
    return () => clearInterval(tick);
  }, [active, chave, executar, persist]);

  async function limparSessao(id) {
    exibir(null);
    try { await AsyncStorage.removeItem(chave); }
    finally { await cancelNotifications(chave, id); }
  }

  function begin() {
    if (!pronto || atual.current) return;
    return executar(async () => {
      const created = await iniciarPomodoro(api, {
        id_materias: config.id_materias, id_anotacoes: config.id_anotacoes,
        duracao_foco_min: config.foco, duracao_pausa_min: config.pausa,
      });
      const seconds = Number(config.foco) * 60;
      const next = { id: created.id_pomodoro, phase: 'foco', running: true, endAt: Date.now() + seconds * 1000,
        remaining: seconds, focus: Number(config.foco), pause: Number(config.pausa) };
      if (montado.current) setHistory(lista => [created, ...lista]);
      await persist(next);
      if (await requestNotifications()) await avisarFim(chave, next);
    });
  }
  function toggle() {
    return executar(async () => {
      const sessao = atual.current;
      if (!sessao) return;
      const seconds = secondsNow(sessao);
      if (seconds === 0) return;
      await cancelNotifications(chave, sessao.id);
      if (sessao.running) await persist({ ...sessao, running: false, remaining: seconds, endAt: null });
      else {
        const next = { ...sessao, running: true, endAt: Date.now() + sessao.remaining * 1000 };
        await persist(next);
        await avisarFim(chave, next);
      }
    });
  }
  function complete() {
    return executar(async () => {
      const sessao = atual.current;
      if (!sessao) return;
      const concluida = await concluirPomodoro(api, sessao.id);
      if (montado.current) setHistory(lista => lista.map(item => item.id_pomodoro === sessao.id ? concluida : item));
      await limparSessao(sessao.id);
    });
  }
  function confirmDelete(id) { Alert.alert('Excluir sessão?', atual.current?.id === id
    ? 'O cronômetro será encerrado e a sessão será excluída.' : 'O registro será removido do histórico.', [
    { text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: () => executar(async () => {
      await excluirPomodoro(api, id);
      if (montado.current) setHistory(lista => lista.filter(item => item.id_pomodoro !== id));
      if (atual.current?.id === id) await limparSessao(id);
    }) },
  ]); }

  const historico = history.filter(item => item.id_pomodoro !== active?.id);
  return <View style={styles.group}>
    {active && <Card><Heading section>{active.phase === 'foco' ? 'Tempo de foco' : 'Pausa'}</Heading>
      <Text accessibilityLiveRegion="polite" style={[styles.timer, { color: colors.primary }]}>{formatTime(remaining)}</Text>
      <Body>{active.running ? 'Sessão em andamento' : remaining > 0 ? 'Sessão pausada' : 'Tempo encerrado. Confirme a conclusão.'}</Body>
      <Button title={active.running ? 'Pausar' : 'Retomar'} onPress={toggle} variant="secondary" disabled={busy || remaining === 0} />
      <Button title="Concluir sessão" onPress={complete} busy={busy} />
      <Button title="Excluir sessão ativa" onPress={() => confirmDelete(active.id)} variant="danger" disabled={busy} />
    </Card>}
    <Card><Heading section>Nova sessão</Heading>
      {active && <Body>Defina os tempos da próxima sessão. Conclua a sessão atual para poder iniciá-la.</Body>}
      <Body>Matéria</Body><ChoiceChips options={matterOptions} value={config.id_materias}
        onChange={id_materias => setConfig(x => ({ ...x, id_materias, id_anotacoes: null }))} />
      <Body>Anotação opcional</Body><ChoiceChips options={noteOptions} value={config.id_anotacoes}
        onChange={id_anotacoes => setConfig(x => ({ ...x, id_anotacoes }))} allowAll allLabel="Nenhuma" />
      <View style={styles.durations}><View style={styles.duration}><Field label="Foco (min)" keyboardType="number-pad" value={config.foco} onChangeText={foco => setConfig(x => ({ ...x, foco }))} /></View>
        <View style={styles.duration}><Field label="Pausa (min)" keyboardType="number-pad" value={config.pausa} onChangeText={pausa => setConfig(x => ({ ...x, pausa }))} /></View></View>
      {restaurando && <Body>Consultando a sessão salva…</Body>}
      <Notice>{error}</Notice>
      {!pronto && !restaurando && <Button title="Tentar novamente" variant="secondary" onPress={restaurar} />}
      <Button title="Iniciar foco" onPress={begin} busy={busy} disabled={!pronto || !materias.length || Boolean(active)} />
    </Card>
    <Heading section>Histórico</Heading>
    {pronto && (!historico.length ? <Card><Body>Nenhuma sessão no histórico.</Body></Card> : historico.map(item => (
      <Card key={item.id_pomodoro}><Heading section>{item.tipo || 'Foco'} · {item.duracao_foco_min} min</Heading>
        <Text style={{ color: item.concluida ? colors.success : colors.muted, fontWeight: '700' }}>{item.concluida ? 'Concluída' : 'Não concluída'}</Text>
        <Body>{new Date(item.inicio).toLocaleString('pt-BR')}</Body>
        <Button title="Excluir registro" variant="danger" disabled={busy} onPress={() => confirmDelete(item.id_pomodoro)} /></Card>
    )))}
  </View>;
}

function lerSessao(valor) {
  try {
    const sessao = JSON.parse(valor);
    if (Number.isInteger(sessao?.id) && sessao.id > 0 && ['foco', 'pausa'].includes(sessao.phase)
        && typeof sessao.running === 'boolean' && Number.isFinite(sessao.remaining) && sessao.remaining >= 0
        && Number.isFinite(sessao.pause) && sessao.pause >= 0 && (!sessao.running || Number.isFinite(sessao.endAt))) return sessao;
  } catch { /* Dados antigos ou incompletos ficam fora da restauração. */ }
  return null;
}
function secondsNow(active) { return active.running ? Math.max(0, Math.ceil((active.endAt - Date.now()) / 1000)) : active.remaining; }
async function requestNotifications() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('pomodoro', {
        name: 'Pomodoro',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted || !current.canAskAgain) return current.granted;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}
function notificationId(chave, id) { return `${chave}.${id}`; }
async function cancelNotifications(chave, id) {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId(chave, id));
  } catch { /* A sessão continua mesmo quando o sistema de avisos está indisponível. */ }
}
async function cancelLegacyNotifications() {
  try {
    const avisos = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(avisos.filter(aviso => !aviso.identifier.startsWith(ACTIVE_KEY)
      && ['Fim do foco', 'Fim da pausa'].includes(aviso.content.title))
      .map(aviso => Notifications.cancelScheduledNotificationAsync(aviso.identifier)));
  } catch { /* O cronômetro continua sem os avisos antigos. */ }
}
async function avisarFim(chave, sessao) {
  const seconds = secondsNow(sessao);
  if (seconds < 1) return;
  const foco = sessao.phase === 'foco';
  try { await Notifications.scheduleNotificationAsync({ identifier: notificationId(chave, sessao.id), content: {
    title: foco ? 'Fim do foco' : 'Fim da pausa',
    body: foco ? 'Hora de fazer uma pausa.' : 'Sua próxima sessão de foco pode começar.', sound: true,
  }, trigger: {
    type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, repeats: false, channelId: 'pomodoro',
  } }); } catch { /* cronômetro continua mesmo sem permissão */ }
}
function formatTime(seconds) { const min = Math.floor(seconds / 60); const sec = seconds % 60; return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; }
const styles = StyleSheet.create({ group: { gap: 14 }, durations: { flexDirection: 'row', gap: 10 }, duration: { flex: 1 }, timer: { fontSize: 58, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'] } });
