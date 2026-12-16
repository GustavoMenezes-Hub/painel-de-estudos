import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MateriaForm } from '../../components/MateriaForm.jsx';
import { Body, Button, Card, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useMaterias } from '../../contexts/MateriasContext.jsx';
import { useColors } from '../../styles/theme.js';

export function OrganizationScreen({ navigation }) {
  const { api } = useAuth();
  const colors = useColors();
  const requisicao = useRef(null);
  const [materias, alterarMaterias] = useMaterias();
  const [carregamento, setCarregamento] = useState('carregando');
  const [erro, setErro] = useState('');
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [sucesso, setSucesso] = useState('');

  const carregarMaterias = useCallback(async (atualizacaoManual = false) => {
    if (requisicao.current) {
      if (atualizacaoManual) setCarregamento('atualizando');
      return;
    }

    const controller = new AbortController();
    requisicao.current = controller;
    setCarregamento(atualizacaoManual ? 'atualizando' : 'carregando');
    setErro('');

    try {
      const lista = await api('/api/materias', { signal: controller.signal });
      if (!Array.isArray(lista)) throw new Error('A API devolveu uma lista de matérias inválida.');
      if (!controller.signal.aborted) {
        alterarMaterias({ tipo: 'listar', materias: lista });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setErro(error instanceof Error ? error.message : 'Não foi possível carregar as matérias.');
      }
    } finally {
      if (!controller.signal.aborted) {
        requisicao.current = null;
        setCarregamento(null);
      }
    }
  }, [api, alterarMaterias]);

  const cancelarConsulta = useCallback(() => {
    requisicao.current?.abort();
    requisicao.current = null;
  }, []);

  useFocusEffect(useCallback(() => {
    void carregarMaterias();
    return cancelarConsulta;
  }, [carregarMaterias, cancelarConsulta]));

  const fecharFormulario = useCallback(() => setFormularioAberto(false), []);

  function abrirFormulario() {
    setSucesso('');
    setFormularioAberto(true);
  }

  function concluirCadastro(materia) {
    alterarMaterias({ tipo: 'salvar', materia });
    setSucesso('Matéria cadastrada com sucesso.');
    fecharFormulario();

    // Uma consulta iniciada antes do POST pode devolver a lista antiga.
    cancelarConsulta();
    if (navigation.isFocused()) void carregarMaterias();
  }

  function abrirDetalhe(materia) {
    setSucesso('');
    navigation.navigate('MateriaDetalhe', { idMateria: materia.id_materias });
  }

  if (formularioAberto) {
    return (
      <Screen>
        <MateriaForm onSave={concluirCadastro} onCancel={fecharFormulario} />
      </Screen>
    );
  }

  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={materias}
        keyExtractor={materia => String(materia.id_materias)}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={carregamento === 'atualizando'}
            onRefresh={() => carregarMaterias(true)}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.group}>
            <Heading>Matérias</Heading>
            <Button title="Nova matéria" onPress={abrirFormulario} />
            <Button title="Ver todas as entregas" variant="secondary" onPress={() => navigation.navigate('Entregas')} />
            <Notice success>{sucesso}</Notice>
            {erro ? (
              <Card>
                <Notice>{erro}</Notice>
                <Button title="Tentar novamente" variant="secondary" onPress={() => carregarMaterias()} />
              </Card>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          carregamento === 'carregando' ? (
            <Card>
              <View style={styles.loading} accessibilityLiveRegion="polite">
                <ActivityIndicator color={colors.primary} />
                <Body>Carregando matérias…</Body>
              </View>
            </Card>
          ) : materias?.length === 0 && !carregamento && !erro ? (
            <Card>
              <Heading section>Nenhuma matéria cadastrada</Heading>
            </Card>
          ) : null
        }
        ItemSeparatorComponent={MateriaSeparator}
        renderItem={({ item }) => (
          <Card accessibilityLabel={`Ver detalhes de ${item.nome}`}
            onPress={() => abrirDetalhe(item)}>
            <View style={styles.titleRow}>
              <Text accessible={false} style={[styles.mark, { color: colors.primary, backgroundColor: colors.tint }]}>▤</Text>
              <View style={styles.title}>
                <Heading section>{item.nome}</Heading>
              </View>
              <Text accessible={false} style={[styles.chevron, { color: colors.primary }]}>›</Text>
            </View>
            {item.descricao ? <Body>{item.descricao}</Body> : null}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

function MateriaSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingVertical: 24 },
  group: { gap: 16, marginBottom: 16 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1 },
  mark: { width: 32, borderRadius: 9, textAlign: 'center', fontSize: 20, lineHeight: 32, overflow: 'hidden' },
  chevron: { fontSize: 24 },
  separator: { height: 14 },
});
