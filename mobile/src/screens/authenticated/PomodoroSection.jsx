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
Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
}) });

export function PomodoroSection({ materias, anotacoes }) {
  const { api } = useAuth(); const colors = useColors();
  const [config, setConfig] = useState({ id_materias: materias[0]?.id_materias, id_anotacoes: null, foco: '25', pausa: '5' });
  const transitioning = useRef(false);
  const [active, setActive] = useState(null); const [remaining, setRemaining] = useState(0);
  const [history, setHistory] = useState([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const notes = useMemo(() => anotacoes.filter(x => x.id_materias === config.id_materias), [anotacoes, config.id_materias]);
  const matterOptions = materias.map(x => ({ value: x.id_materias, label: x.nome }));
  const noteOptions = notes.map(x => ({ value: x.id_anotacoes, label: x.texto.slice(0, 28) }));

  const loadHistory = useCallback(async () => {
    try { setHistory(await consultarPomodoros(api)); } catch (e) { setError(e.message); }
  }, [api]);
  useEffect(() => { void loadHistory(); AsyncStorage.getItem(ACTIVE_KEY).then(value => {
    if (!value) return; try { const saved = JSON.parse(value); setActive(saved); setRemaining(secondsNow(saved)); } catch { void AsyncStorage.removeItem(ACTIVE_KEY); }
  }); }, [loadHistory]);
  useEffect(() => {
    if (!active?.running) return;
    const tick = setInterval(() => {
      const seconds = secondsNow(active); setRemaining(seconds);
      if (seconds <= 0 && !transitioning.current) {
        transitioning.current = true;
        void advancePhase(active, setActive, setRemaining).finally(() => { transitioning.current = false; });
      }
    }, 500);
    return () => clearInterval(tick);
  }, [active]);

  async function persist(next) { setActive(next); setRemaining(secondsNow(next)); await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(next)); }
  async function begin() {
    setBusy(true); setError('');
    try {
      const created = await iniciarPomodoro(api, {
        id_materias: config.id_materias, id_anotacoes: config.id_anotacoes,
        duracao_foco_min: config.foco, duracao_pausa_min: config.pausa,
      });
      const seconds = Number(config.foco) * 60;
      const next = { id: created.id_pomodoro, phase: 'foco', running: true, endAt: Date.now() + seconds * 1000,
        remaining: seconds, focus: Number(config.foco), pause: Number(config.pausa) };
      await persist(next);
      if (await requestNotifications()) {
        await schedule('Fim do foco', 'Hora de fazer uma pausa.', secondsNow(next));
      }
      await loadHistory();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function toggle() {
    await cancelNotifications();
    if (active.running) await persist({ ...active, running: false, remaining: secondsNow(active), endAt: null });
    else {
      const next = { ...active, running: true, endAt: Date.now() + active.remaining * 1000 };
      await schedule(active.phase === 'foco' ? 'Fim do foco' : 'Fim da pausa', 'Abra o Painel de Estudos.', active.remaining);
      await persist(next);
    }
  }
  async function complete() {
    setBusy(true); setError('');
    try { await concluirPomodoro(api, active.id); await cancelNotifications(); await AsyncStorage.removeItem(ACTIVE_KEY); setActive(null); setRemaining(0); await loadHistory(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function confirmDelete(item) { Alert.alert('Excluir sessão?', 'O registro será removido do histórico.', [
    { text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: async () => {
      try { await excluirPomodoro(api, item.id_pomodoro); await loadHistory(); } catch (e) { setError(e.message); }
    } },
  ]); }

  return <View style={styles.group}>
    {active && <Card><Heading section>{active.phase === 'foco' ? 'Tempo de foco' : 'Pausa'}</Heading>
      <Text accessibilityLiveRegion="polite" style={[styles.timer, { color: colors.primary }]}>{formatTime(remaining)}</Text>
      <Body>{active.running ? 'Cronômetro em andamento' : 'Cronômetro pausado'}</Body>
      <Button title={active.running ? 'Pausar' : 'Retomar'} onPress={toggle} variant="secondary" />
      <Button title="Concluir sessão" onPress={complete} busy={busy} />
      <Notice>{error}</Notice></Card>}
    <Card><Heading section>Nova sessão</Heading>
      {active && <Body>Defina os tempos da próxima sessão. Conclua a sessão atual para poder iniciá-la.</Body>}
      <Body>Matéria</Body><ChoiceChips options={matterOptions} value={config.id_materias}
        onChange={id_materias => setConfig(x => ({ ...x, id_materias, id_anotacoes: null }))} />
      <Body>Anotação opcional</Body><ChoiceChips options={noteOptions} value={config.id_anotacoes}
        onChange={id_anotacoes => setConfig(x => ({ ...x, id_anotacoes }))} allowAll allLabel="Nenhuma" />
      <View style={styles.durations}><View style={styles.duration}><Field label="Foco (min)" keyboardType="number-pad" value={config.foco} onChangeText={foco => setConfig(x => ({ ...x, foco }))} /></View>
        <View style={styles.duration}><Field label="Pausa (min)" keyboardType="number-pad" value={config.pausa} onChangeText={pausa => setConfig(x => ({ ...x, pausa }))} /></View></View>
      <Notice>{error}</Notice><Button title="Iniciar foco" onPress={begin} busy={busy} disabled={!materias.length || Boolean(active)} />
    </Card>
    <Heading section>Histórico</Heading>
    {!history.length ? <Card><Body>Nenhuma sessão registrada.</Body></Card> : history.map(item => (
      <Card key={item.id_pomodoro}><Heading section>{item.tipo || 'Foco'} · {item.duracao_foco_min} min</Heading>
        <Body>{item.concluida ? 'Concluída' : 'Não concluída'} · {new Date(item.inicio).toLocaleString('pt-BR')}</Body>
        <Button title="Excluir registro" variant="danger" onPress={() => confirmDelete(item)} /></Card>
    ))}
  </View>;
}

function secondsNow(active) { return active.running ? Math.max(0, Math.ceil((active.endAt - Date.now()) / 1000)) : active.remaining; }
async function advancePhase(active, setActive, setRemaining) {
  await cancelNotifications();
  if (active.phase === 'foco' && active.pause > 0) {
    const seconds = active.pause * 60; const next = { ...active, phase: 'pausa', endAt: Date.now() + seconds * 1000, remaining: seconds };
    await schedule('Fim da pausa', 'Sua próxima sessão de foco pode começar.', seconds); await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(next)); setActive(next); setRemaining(seconds);
  } else { const next = { ...active, running: false, remaining: 0, endAt: null }; await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(next)); setActive(next); setRemaining(0); }
}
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
async function cancelNotifications() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch { /* A sessão continua mesmo quando o sistema de avisos está indisponível. */ }
}
async function schedule(title, body, seconds) {
  if (seconds < 1) return;
  try { await Notifications.scheduleNotificationAsync({ content: { title, body, sound: true }, trigger: {
    type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, repeats: false, channelId: 'pomodoro',
  } }); } catch { /* cronômetro continua mesmo sem permissão */ }
}
function formatTime(seconds) { const min = Math.floor(seconds / 60); const sec = seconds % 60; return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; }
const styles = StyleSheet.create({ group: { gap: 14 }, durations: { flexDirection: 'row', gap: 10 }, duration: { flex: 1 }, timer: { fontSize: 58, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'] } });
