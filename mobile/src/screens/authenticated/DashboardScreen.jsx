import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { brand, useColors } from '../../styles/theme.js';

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

export function DashboardScreen({ navigation }) {
  const { user, api } = useAuth();
  const colors = useColors();
  const [resumo, setResumo] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const requisicao = useRef(null);

  const carregarResumo = useCallback(async () => {
    if (requisicao.current) return;
    const controller = new AbortController();
    requisicao.current = controller;
    setCarregando(true);
    setErro('');
    try {
      const dados = validarResumo(await api('/api/painel/resumo', { signal: controller.signal }));
      if (!controller.signal.aborted) setResumo(dados);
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

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.accent} />
        <Text accessibilityRole="header" style={styles.title}>Olá, {user.nome}!</Text>
        <Text style={styles.subtitle}>Acompanhe seu progresso e seus próximos passos.</Text>
      </View>
      <Card>
        <Heading section>Resumo do estudo</Heading>
        <Body>Indicadores atualizados pela sua conta.</Body>
        {carregando && !resumo ? <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} /><Body>Carregando resumo…</Body>
        </View> : null}
        <Notice>{erro}</Notice>
        {resumo ? <View style={styles.indicators}>
          <View style={[styles.indicator, { backgroundColor: colors.tint }]}>
            <Text style={[styles.indicatorLabel, { color: colors.muted }]}>Minutos de foco</Text>
            <Text style={[styles.indicatorValue, { color: colors.text }]}>{formatarMinutos(resumo.total_minutos_foco)}</Text>
          </View>
          <View style={[styles.indicator, { backgroundColor: colors.tint }]}>
            <Text style={[styles.indicatorLabel, { color: colors.muted }]}>Sessões concluídas</Text>
            <Text style={[styles.indicatorValue, { color: colors.text }]}>{resumo.sessoes_concluidas}</Text>
          </View>
          <View style={[styles.indicator, { backgroundColor: colors.tint }]}>
            <Text style={[styles.indicatorLabel, { color: colors.muted }]}>Entregas pendentes</Text>
            <Text style={[styles.indicatorValue, { color: colors.text }]}>{resumo.entregas_pendentes}</Text>
          </View>
        </View> : null}
        {erro ? <Button title="Tentar novamente" variant="secondary" onPress={carregarResumo} /> : null}
      </Card>
      <Card>
        <Heading section>Organização</Heading>
        <Body>Matérias e entregas ficam nesta área.</Body>
        <Button title="Abrir Organização" variant="secondary" onPress={() => navigation.navigate('Organizacao')} />
      </Card>
      <Card>
        <Heading section>Estudo</Heading>
        <Body>Revise anotações e mantenha o foco com o Pomodoro.</Body>
        <Button title="Abrir Estudo" variant="secondary" onPress={() => navigation.navigate('Estudo')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 22, gap: 10, borderRadius: 20, backgroundColor: brand.navy },
  accent: { width: 32, height: 3, borderRadius: 2, backgroundColor: brand.yellow },
  title: { color: '#ffffff', fontSize: 27, lineHeight: 34, fontWeight: '800' },
  subtitle: { color: '#dcecff', fontSize: 15, lineHeight: 22 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  indicators: { gap: 10 },
  indicator: { borderRadius: 14, padding: 14, gap: 4 },
  indicatorLabel: { fontSize: 13, fontWeight: '700' },
  indicatorValue: { fontSize: 22, fontWeight: '800' },
});
