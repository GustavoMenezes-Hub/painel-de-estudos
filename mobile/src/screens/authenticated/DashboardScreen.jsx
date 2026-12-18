import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { consultarMateriasParaEntrega, formatarVencimento } from '../../services/entregas.js';
import { consultarAnotacoes, consultarPomodoros } from '../../services/estudo.js';
import { brand, useColors } from '../../styles/theme.js';
import { dataDoCalendario, dataParaCalendario } from '../../utils/datasCivis.js';

function formatarMinutos(minutos) {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const restantes = minutos % 60;
  return restantes ? `${horas}h ${restantes}min` : `${horas}h`;
}

function validarResumo(dados) {
  const campos = ['total_minutos_foco', 'sessoes_concluidas', 'entregas_pendentes'];
  if (!dados || campos.some(campo => !Number.isInteger(dados[campo]) || dados[campo] < 0)) {
    throw new Error('A API devolveu um resumo de estudo inválido.');
  }
  return dados;
}

function diaLocal(data) {
  return dataDoCalendario(dataParaCalendario(null, data));
}

function gerarSemana(sessoes, agora = new Date()) {
  const totais = new Map();
  for (let i = 6; i >= 0; i--) {
    const dia = new Date(agora);
    dia.setDate(dia.getDate() - i);
    totais.set(diaLocal(dia), 0);
  }
  for (const sessao of sessoes) {
    const inicio = new Date(sessao.inicio);
    if (!sessao.concluida || !Number.isFinite(inicio.getTime()) || inicio > agora) continue;
    const dia = diaLocal(inicio);
    if (totais.has(dia)) totais.set(dia, totais.get(dia) + sessao.duracao_foco_min);
  }
  return [...totais].map(([dia, minutos]) => ({ dia, minutos }));
}

export function DashboardScreen({ navigation }) {
  const { user, api } = useAuth();
  const colors = useColors();
  const [resumo, setResumo] = useState(null);
  const [materias, setMaterias] = useState(null);
  const [entregas, setEntregas] = useState(null);
  const [anotacoes, setAnotacoes] = useState(null);
  const [sessoes, setSessoes] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const requisicao = useRef(null);

  const carregarResumo = useCallback(async () => {
    if (requisicao.current && !requisicao.current.signal.aborted) return;
    const controller = new AbortController();
    requisicao.current = controller;
    setCarregando(true);
    setErro('');
    try {
      const { signal } = controller;
      const resultados = await Promise.allSettled([
        api('/api/painel/resumo', { signal }).then(validarResumo),
        consultarMateriasParaEntrega(api, { signal }),
        api('/api/entregas', { signal }).then(lista => {
          if (!Array.isArray(lista)) throw new Error('Lista de entregas inválida.');
          return lista;
        }),
        consultarAnotacoes(api, { signal }),
        consultarPomodoros(api, { signal }),
      ]);
      if (signal.aborted) return;
      const fontes = [
        ['resumo', setResumo], ['matérias', setMaterias], ['entregas', setEntregas],
        ['anotações', setAnotacoes], ['sessões', setSessoes],
      ];
      const falhas = [];
      resultados.forEach((resultado, i) => {
        const [nome, atualizar] = fontes[i];
        if (resultado.status === 'fulfilled') atualizar(resultado.value);
        else falhas.push(nome);
      });
      if (falhas.length) setErro(`Não foi possível atualizar: ${falhas.join(', ')}. Tente novamente.`);
    } catch (error) {
      if (!controller.signal.aborted) setErro(error instanceof Error ? error.message : 'Não foi possível carregar o resumo do estudo.');
    } finally {
      if (requisicao.current === controller) {
        requisicao.current = null;
        setCarregando(false);
      }
    }
  }, [api]);

  useFocusEffect(useCallback(() => {
    void carregarResumo();
    return () => requisicao.current?.abort();
  }, [carregarResumo]));

  const hoje = new Date();
  const inicioDia = diaLocal(hoje);
  const seteDias = new Date(hoje);
  seteDias.setDate(seteDias.getDate() + 7);
  const limite = diaLocal(seteDias);
  const pendentes = entregas?.filter(item => item.situacao === 'pendente');
  const atrasadas = pendentes?.filter(item => item.data_vencimento < inicioDia).length;
  const proximas = pendentes?.filter(item => item.data_vencimento >= inicioDia && item.data_vencimento <= limite)
    .sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento) || a.id_entregas - b.id_entregas);
  const nomes = new Map(materias?.map(item => [item.id_materias, item.nome]));
  const semana = sessoes ? gerarSemana(sessoes, hoje) : null;
  const maximoSemana = Math.max(1, ...(semana?.map(item => item.minutos) ?? []));
  const recentes = sessoes ? [...sessoes].sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio) || b.id_pomodoro - a.id_pomodoro).slice(0, 3) : null;

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.accent} />
        <Text accessibilityRole="header" style={styles.title}>Olá, {user.nome}!</Text>
        <Text style={styles.subtitle}>Acompanhe seus estudos e os próximos prazos.</Text>
      </View>
      {carregando && <View style={styles.loading} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.primary} /><Body>Atualizando painel…</Body>
      </View>}
      <Notice>{erro}</Notice>
      {erro && <Button title="Tentar novamente" variant="secondary" disabled={carregando} onPress={carregarResumo} />}
      <Card>
        <Heading section>Resumo do estudo</Heading>
        {resumo ? <>
          <View style={[styles.indicator, { backgroundColor: colors.tint }]}>
            <Text style={[styles.indicatorLabel, { color: colors.muted }]}>◷  Tempo total de foco</Text>
            <Text style={[styles.total, { color: colors.primary }]}>{formatarMinutos(resumo.total_minutos_foco)}</Text>
          </View>
          <View style={styles.indicators}>
            <View style={[styles.indicator, styles.metric, { backgroundColor: colors.successSurface }]}>
              <Text style={[styles.indicatorLabel, { color: colors.success }]}>✓  Sessões concluídas</Text>
              <Text style={[styles.indicatorValue, { color: colors.success }]}>{resumo.sessoes_concluidas}</Text>
            </View>
            <View style={[styles.indicator, styles.metric, { backgroundColor: colors.tint }]}>
              <Text style={[styles.indicatorLabel, { color: colors.muted }]}>▤  Entregas pendentes</Text>
              <Text style={[styles.indicatorValue, { color: colors.text }]}>{resumo.entregas_pendentes}</Text>
            </View>
          </View>
          {!resumo.sessoes_concluidas && !resumo.entregas_pendentes && <Body>Nenhuma sessão concluída ou entrega pendente.</Body>}
        </> : <Body>{carregando ? 'Carregando indicadores…' : 'Indicadores indisponíveis.'}</Body>}
      </Card>
      <Card>
        <Heading section>Organização acadêmica</Heading>
        <View style={styles.indicators}>
          <View style={[styles.indicator, styles.metric, { backgroundColor: colors.tint }]}>
            <Text style={[styles.indicatorLabel, { color: colors.muted }]}>Matérias cadastradas</Text>
            <Text style={[styles.indicatorValue, { color: colors.text }]}>{materias?.length ?? '—'}</Text>
          </View>
          <View style={[styles.indicator, styles.metric, { backgroundColor: atrasadas ? colors.dangerSurface : colors.tint }]}>
            <Text style={[styles.indicatorLabel, { color: atrasadas ? colors.danger : colors.muted }]}>Entregas atrasadas</Text>
            <Text style={[styles.indicatorValue, { color: atrasadas ? colors.danger : colors.text }]}>{atrasadas ?? '—'}</Text>
          </View>
        </View>
        <Text style={[styles.sectionLabel, { color: colors.text }]}>Próximos compromissos · 7 dias</Text>
        {proximas ? <>
          <Body>{proximas.length ? `${proximas.length} ${proximas.length === 1 ? 'entrega com vencimento próximo' : 'entregas com vencimento próximo'}.` : 'Nenhuma entrega com vencimento próximo.'}</Body>
          {proximas.slice(0, 3).map(item => <View style={[styles.listItem, { borderColor: colors.border }]} key={item.id_entregas}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>{item.titulo}</Text>
            <Body>{nomes.get(item.id_materias) ?? `Matéria #${item.id_materias}`} · {formatarVencimento(item.data_vencimento)}</Body>
          </View>)}
        </> : <Body>{carregando ? 'Consultando entregas…' : 'Prazos indisponíveis.'}</Body>}
        <Button title="Abrir Organização" variant="secondary" onPress={() => navigation.navigate('Organizacao')} />
      </Card>
      <Card>
        <Heading section>Foco nos últimos 7 dias</Heading>
        {semana ? <>
          <Body>{formatarMinutos(semana.reduce((soma, item) => soma + item.minutos, 0))} de foco no período.</Body>
          {semana.map(({ dia, minutos }) => <View key={dia} accessibilityLabel={`${formatarVencimento(dia)}: ${minutos} minutos`} style={styles.chartRow}>
            <Text style={[styles.chartDay, { color: colors.muted }]}>{formatarVencimento(dia).slice(0, 5)}</Text>
            <View style={[styles.track, { backgroundColor: colors.tint }]}>
              <View style={[styles.bar, { width: `${minutos / maximoSemana * 100}%`, backgroundColor: colors.primary }]} />
            </View>
            <Text style={[styles.chartValue, { color: colors.text }]}>{minutos} min</Text>
          </View>)}
          {semana.every(item => item.minutos === 0) && <Body>Nenhuma sessão concluída nesse período.</Body>}
        </> : <Body>{carregando ? 'Consultando sessões…' : 'Histórico indisponível.'}</Body>}
      </Card>
      <Card>
        <Heading section>Estudo e revisão</Heading>
        <View style={[styles.indicator, { backgroundColor: colors.tint }]}>
          <Text style={[styles.indicatorLabel, { color: colors.muted }]}>Anotações pendentes de revisão</Text>
          <Text style={[styles.indicatorValue, { color: colors.text }]}>{anotacoes?.filter(item => item.situacao === 'pendente_revisao').length ?? '—'}</Text>
        </View>
        <Text style={[styles.sectionLabel, { color: colors.text }]}>Sessões recentes</Text>
        {recentes ? recentes.length ? recentes.map(item => <View key={item.id_pomodoro} style={[styles.listItem, { borderColor: colors.border }]}>
          <Text style={[styles.itemTitle, { color: colors.text }]}>{nomes.get(item.id_materias) ?? `Matéria #${item.id_materias}`}</Text>
          <Body>{formatarMinutos(item.duracao_foco_min)} · {new Date(item.inicio).toLocaleDateString('pt-BR')} · {item.concluida ? 'Concluída' : 'Não concluída'}</Body>
        </View>) : <Body>Nenhuma sessão registrada.</Body> : <Body>{carregando ? 'Consultando histórico…' : 'Histórico indisponível.'}</Body>}
        <Button title="Abrir Estudo" variant="secondary" onPress={() => navigation.navigate('Estudo')} />
      </Card>
      {!erro && !carregando && <Button title="Atualizar painel" variant="secondary" onPress={carregarResumo} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 22, gap: 10, borderRadius: 20, backgroundColor: brand.navy },
  accent: { width: 32, height: 3, borderRadius: 2, backgroundColor: brand.yellow },
  title: { color: '#ffffff', fontSize: 27, lineHeight: 34, fontWeight: '800' },
  subtitle: { color: '#dcecff', fontSize: 15, lineHeight: 22 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  indicators: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { flexGrow: 1, flexBasis: '45%' },
  indicator: { borderRadius: 14, padding: 14, gap: 4 },
  indicatorLabel: { fontSize: 13, fontWeight: '700' },
  indicatorValue: { fontSize: 22, fontWeight: '800' },
  total: { fontSize: 32, fontWeight: '800' },
  sectionLabel: { fontSize: 15, fontWeight: '700' },
  listItem: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 4 },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chartDay: { minWidth: 42, fontSize: 12 },
  track: { height: 10, borderRadius: 5, flex: 1, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 5 },
  chartValue: { minWidth: 52, textAlign: 'right', fontSize: 12, fontWeight: '700' },
});
