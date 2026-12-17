import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '../../components/ChoiceChips.jsx';
import { Body, Button, Card, Field, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useMaterias } from '../../contexts/MateriasContext.jsx';
import { consultarAnotacoes, excluirAnotacao, rotulosSituacao, salvarAnotacao } from '../../services/estudo.js';
import { useColors } from '../../styles/theme.js';
import { PomodoroSection } from './PomodoroSection.jsx';

const situacoes = Object.entries(rotulosSituacao).map(([value, label]) => ({ value, label }));

export function StudyScreen({ route }) {
  const colors = useColors();
  const [aba, setAba] = useState(route.params?.idAnotacao ? 'anotacoes' : 'anotacoes');
  const [anotacoes, setAnotacoes] = useState([]);
  const [materias, alterarMaterias] = useMaterias();
  const { api } = useAuth();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('');
    try {
      const [listaAnotacoes, listaMaterias] = await Promise.all([
        consultarAnotacoes(api), materias ? Promise.resolve(materias) : api('/api/materias'),
      ]);
      setAnotacoes(listaAnotacoes);
      if (!materias) alterarMaterias({ tipo: 'listar', materias: listaMaterias });
    } catch (error) { setErro(error.message || 'Não foi possível carregar a área de estudo.'); }
    finally { setCarregando(false); }
  }, [api, materias, alterarMaterias]);

  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));
  return (
    <Screen bottomInset>
      <Heading>Estudo</Heading>
      <View style={[styles.tabs, { backgroundColor: colors.tint }]}>
        {['anotacoes', 'pomodoro'].map(item => (
          <Pressable key={item} onPress={() => setAba(item)} style={[
            styles.tab, aba === item && { backgroundColor: colors.primary },
          ]}>
            <Text style={{ color: aba === item ? colors.onPrimary : colors.text, fontWeight: '800' }}>
              {item === 'anotacoes' ? 'Anotações' : 'Pomodoro'}
            </Text>
          </Pressable>
        ))}
      </View>
      <Notice>{erro}</Notice>
      {carregando && <Body>Atualizando dados…</Body>}
      {aba === 'anotacoes' ? (
        <AnnotationsSection materias={materias ?? []} anotacoes={anotacoes} setAnotacoes={setAnotacoes}
          initialMateria={route.params?.idMateria} initialAnotacao={route.params?.idAnotacao} />
      ) : (
        <PomodoroSection materias={materias ?? []} anotacoes={anotacoes} onRefresh={carregar} />
      )}
    </Screen>
  );
}

function AnnotationsSection({ materias, anotacoes, setAnotacoes, initialMateria, initialAnotacao }) {
  const { api } = useAuth();
  const [filtro, setFiltro] = useState(initialMateria ?? null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const opcoesMaterias = materias.map(item => ({ value: item.id_materias, label: item.nome }));
  const filtradas = useMemo(() => anotacoes.filter(item => !filtro || item.id_materias === filtro), [anotacoes, filtro]);

  function novo() { setForm({ texto: '', situacao: 'pendente_revisao', id_materias: filtro ?? materias[0]?.id_materias }); setErro(''); }
  function editar(item) { setForm({ ...item }); setErro(''); }
  async function salvar() {
    setBusy(true); setErro('');
    try {
      const salva = await salvarAnotacao(api, form);
      setAnotacoes(lista => [salva, ...lista.filter(item => item.id_anotacoes !== salva.id_anotacoes)]);
      setForm(null); setSucesso('Anotação salva com sucesso.');
    } catch (error) { setErro(error.message); } finally { setBusy(false); }
  }
  function confirmarExclusao(item) {
    Alert.alert('Excluir anotação?', 'A sessão Pomodoro será preservada, mas perderá o vínculo com esta anotação.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        try { await excluirAnotacao(api, item.id_anotacoes); setAnotacoes(lista => lista.filter(x => x.id_anotacoes !== item.id_anotacoes)); }
        catch (error) { setErro(error.message); }
      } },
    ]);
  }

  if (form) return (
    <Card>
      <Heading section>{form.id_anotacoes ? 'Editar anotação' : 'Nova anotação'}</Heading>
      <Field label="Texto" multiline value={form.texto} maxLength={10000}
        onChangeText={texto => setForm(atual => ({ ...atual, texto }))} />
      <Body>Matéria</Body><ChoiceChips options={opcoesMaterias} value={form.id_materias}
        onChange={id_materias => setForm(atual => ({ ...atual, id_materias }))} />
      <Body>Situação</Body><ChoiceChips options={situacoes} value={form.situacao}
        onChange={situacao => setForm(atual => ({ ...atual, situacao }))} />
      <Notice>{erro}</Notice><Button title="Salvar anotação" onPress={salvar} busy={busy} />
      <Button title="Cancelar" variant="secondary" onPress={() => setForm(null)} disabled={busy} />
    </Card>
  );

  return <View style={styles.group}>
    <Button title="Nova anotação" onPress={novo} disabled={!materias.length} />
    {!materias.length && <Notice>Cadastre uma matéria antes de criar anotações.</Notice>}
    <Body>Filtrar por matéria</Body><ChoiceChips options={opcoesMaterias} value={filtro} onChange={setFiltro} allowAll />
    <Notice success>{sucesso}</Notice><Notice>{erro}</Notice>
    {!filtradas.length ? <Card><Heading section>Nenhuma anotação encontrada</Heading></Card> : filtradas.map(item => (
      <Card key={item.id_anotacoes}>
        <Heading section>{materias.find(m => m.id_materias === item.id_materias)?.nome ?? 'Matéria'}</Heading>
        <Body>{item.texto}</Body><Body>{rotulosSituacao[item.situacao] ?? item.situacao}</Body>
        <Button title="Editar" variant="secondary" onPress={() => editar(item)} />
        <Button title="Excluir" variant="danger" onPress={() => confirmarExclusao(item)} />
      </Card>
    ))}
  </View>;
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 14 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  group: { gap: 14 },
});
