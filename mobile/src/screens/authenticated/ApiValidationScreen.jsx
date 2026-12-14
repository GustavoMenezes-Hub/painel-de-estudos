import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, Field, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useColors } from '../../styles/theme.js';

export function ApiValidationScreen() {
  const { api } = useAuth();
  const colors = useColors();
  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const [reading, setReading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [readError, setReadError] = useState('');
  const [createError, setCreateError] = useState('');
  const [createdId, setCreatedId] = useState(null);
  const confirmacaoAberta = useRef(false);

  const consultar = useCallback(async () => {
    setReading(true);
    setReadError('');
    try {
      const [usuario, materias] = await Promise.all([api('/api/usuarios/me'), api('/api/materias')]);
      if (!usuario?.id_usuarios || !Array.isArray(materias)) throw new Error('A API devolveu dados inesperados.');
      setData({ usuario, materias });
    } catch (error) {
      setReadError(error.message);
    } finally {
      setReading(false);
    }
  }, [api]);

  useEffect(() => { void consultar(); }, [consultar]);

  async function criar(nome) {
    setCreating(true);
    setCreateError('');
    try {
      const materia = await api('/api/materias', { method: 'POST', body: { nome } });
      if (!Number.isInteger(materia?.id_materias) || materia.id_materias < 1) {
        setCreateError('A API respondeu sem um ID válido. Consulte as matérias antes de enviar de novo.');
        return;
      }
      setCreatedId(materia.id_materias);
      setData(previous => ({ ...previous, materias: [
        ...previous.materias.filter(item => item.id_materias !== materia.id_materias),
        materia,
      ] }));
      setName('');
    } catch (error) {
      setCreateError(error.status === 0
        ? error.message + ' Consulte as matérias antes de enviar de novo.'
        : error.message);
    } finally {
      confirmacaoAberta.current = false;
      setCreating(false);
    }
  }

  function confirmar() {
    if (confirmacaoAberta.current || creating || reading || !data || createdId !== null) return;
    const nome = name.trim();
    if (!nome || Array.from(nome).length > 100) {
      setCreateError('Informe o nome da matéria com até 100 caracteres.');
      return;
    }
    confirmacaoAberta.current = true;
    Alert.alert(
      'Salvar matéria de teste?',
      `A matéria “${nome}” será salva no banco compartilhado do grupo na sua conta.`,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => { confirmacaoAberta.current = false; } },
        { text: 'Salvar matéria', onPress: () => criar(nome) },
      ],
      { cancelable: false },
    );
  }

  return (
    <Screen bottomInset>
      <Card>
        <Heading>Consultar a API</Heading>
        <Body>Confira o perfil autenticado e as matérias retornadas pelo Flask.</Body>
        <Notice>{readError}</Notice>
        <Button title="Consultar perfil e matérias" busy={reading} disabled={creating} onPress={consultar} />
      </Card>
      {data && (
        <>
          <Card>
            <Heading section>{data.usuario.nome}</Heading>
            <Body>{data.usuario.email}</Body>
            <Body>ID da conta #{data.usuario.id_usuarios}</Body>
          </Card>
          <Card>
            <Heading section>Matérias ({data.materias.length})</Heading>
            {!data.materias.length && <Body>Nenhuma matéria cadastrada.</Body>}
            {data.materias.map(item => (
              <View key={item.id_materias} style={[styles.row, { borderColor: colors.border }]}>
                <Text style={[styles.name, { color: colors.text }]}>{item.nome}</Text>
                <Body>#{item.id_materias}</Body>
              </View>
            ))}
          </Card>
          <Card>
            <Heading section>Matéria de teste</Heading>
            <Body>Use um nome que identifique a validação mobile.</Body>
            <Notice>{createError}</Notice>
            <Notice success>{createdId !== null && `Matéria criada com ID #${createdId}.`}</Notice>
            {createdId === null && (
              <>
                <Field label="Nome da matéria" value={name} onChangeText={setName} placeholder="Validação mobile"
                  editable={!creating && !reading} />
                <Button title="Criar matéria de teste" variant="secondary" disabled={reading}
                  busy={creating} onPress={confirmar} />
              </>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 3 },
  name: { fontSize: 16, fontWeight: '700' },
});