import { usePreventRemove } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../contexts/AuthContext.jsx';
import { consultarMateriasParaEntrega, dadosDaEntrega } from '../services/entregas.js';
import { useColors } from '../styles/theme.js';
import { Body, Button, Card, Field, Heading, Notice } from './ui.jsx';
import { VencimentoField } from './VencimentoField.jsx';

export function EntregaForm({ materiaVinculada, valoresIniciais, onSave, onSaved, onCancel }) {
  const { api } = useAuth();
  const requisicao = useRef(null);
  const [titulo, setTitulo] = useState(valoresIniciais?.titulo ?? '');
  const [vencimento, setVencimento] = useState(valoresIniciais?.data_vencimento ?? '');
  const [idMateria, setIdMateria] = useState(valoresIniciais?.id_materias ?? null);
  const [materias, setMaterias] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [erroMaterias, setErroMaterias] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const materia = materiaVinculada ?? materias?.find(item => item.id_materias === idMateria);

  function cancelar() {
    if (!requisicao.current) onCancel();
  }

  usePreventRemove(true, cancelar);
  useEffect(() => () => requisicao.current?.abort(), []);

  useEffect(() => {
    if (materiaVinculada) return;
    const controller = new AbortController();
    const { signal } = controller;

    void consultarMateriasParaEntrega(api, { signal }).then(
      lista => { if (!signal.aborted) setMaterias(lista); },
      error => {
        if (!signal.aborted) {
          setErroMaterias(error instanceof Error ? error.message : 'Não foi possível carregar as matérias.');
        }
      },
    );
    return () => controller.abort();
  }, [api, materiaVinculada, tentativa]);

  function consultarNovamente() {
    setErroMaterias('');
    setTentativa(atual => atual + 1);
  }

  async function salvar() {
    if (requisicao.current) return;

    let dados;
    try {
      dados = dadosDaEntrega({ titulo, data_vencimento: vencimento, id_materias: materia?.id_materias });
    } catch (error) {
      setErro(error.message);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    requisicao.current = controller;
    setErro('');
    setSalvando(true);

    let entrega;
    try {
      entrega = await onSave(dados, { signal });
    } catch (error) {
      if (!signal.aborted) {
        setErro(error instanceof Error ? error.message : 'Não foi possível salvar a entrega.');
        requisicao.current = null;
        setSalvando(false);
      }
      return;
    }
    if (!signal.aborted) onSaved(entrega, materia);
  }

  const semMaterias = materias?.length === 0;
  return (
    <Card>
      <Heading section={Boolean(materiaVinculada)}>{valoresIniciais ? 'Editar entrega' : 'Nova entrega'}</Heading>
      <Notice>{erro}</Notice>
      {materiaVinculada ? <Body>Matéria: {materiaVinculada.nome}</Body> : (
        <View style={styles.campos}>
          <Notice>{erroMaterias}</Notice>
          {erroMaterias ? (
            <Button title="Tentar novamente" variant="secondary" onPress={consultarNovamente} />
          ) : materias === null ? (
            <Body>Carregando matérias…</Body>
          ) : semMaterias ? (
            <Body>Cadastre uma matéria em Organização antes de criar uma entrega.</Body>
          ) : (
            <SeletorMateria materias={materias} materia={materia} onSelect={setIdMateria} disabled={salvando} />
          )}
        </View>
      )}
      {(materiaVinculada || materias?.length > 0) && (
        <>
          <Field label="Título" value={titulo} onChangeText={setTitulo} editable={!salvando} />
          <VencimentoField value={vencimento} onChange={setVencimento} disabled={salvando}
            onError={() => setErro('Não foi possível abrir o calendário. Tente novamente.')} />
          <Button title="Salvar entrega" onPress={salvar} busy={salvando} />
        </>
      )}
      <Button title="Cancelar" variant="secondary" onPress={cancelar} disabled={salvando} />
    </Card>
  );
}

function SeletorMateria({ materias, materia, onSelect, disabled }) {
  const colors = useColors();
  const [aberto, setAberto] = useState(false);
  return (
    <View style={styles.campos}>
      {materia && <Body>Matéria: {materia.nome}</Body>}
      <Button title={aberto ? 'Fechar seleção de matéria' : materia ? 'Alterar matéria' : 'Selecionar matéria'}
        variant="secondary" onPress={() => setAberto(!aberto)} disabled={disabled} />
      {aberto && (
        <View accessibilityRole="radiogroup" style={styles.campos}>
          {materias.map(item => {
            const selecionada = item.id_materias === materia?.id_materias;
            return (
              <Pressable key={item.id_materias} accessibilityRole="radio" accessibilityState={{ checked: selecionada }}
                onPress={() => {
                  onSelect(item.id_materias);
                  setAberto(false);
                }}
                style={[styles.materia, {
                  borderColor: selecionada ? colors.primary : colors.border,
                  backgroundColor: selecionada ? colors.tint : colors.surface,
                }]}>
                <Text style={{ color: colors.text }}>{item.nome}</Text>
                {item.descricao ? <Body>{item.descricao}</Body> : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  campos: { gap: 8 },
  materia: { borderWidth: 1, borderRadius: 10, minHeight: 48, justifyContent: 'center', padding: 12 },
});
