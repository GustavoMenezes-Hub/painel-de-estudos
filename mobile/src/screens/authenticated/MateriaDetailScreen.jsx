import { usePreventRemove } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { EntregasList } from '../../components/EntregasList.jsx';
import { MateriaForm } from '../../components/MateriaForm.jsx';
import { Body, Button, Card, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useMaterias } from '../../contexts/MateriasContext.jsx';
import { useColors } from '../../styles/theme.js';

const dataDaMateria = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric',
});

export function MateriaDetailScreen({ navigation, route }) {
  const { idMateria } = route.params ?? {};
  const id = typeof idMateria === 'string' && /^\d+$/.test(idMateria) ? Number(idMateria) : idMateria;
  const idValido = Number.isInteger(id) && id > 0 && id <= 2147483647;

  return (
    <Screen bottomInset>
      {idValido ? (
        <MateriaDetalhe key={id} id={id} navigation={navigation} />
      ) : (
        <Card>
          <Notice>Matéria não encontrada.</Notice>
        </Card>
      )}
    </Screen>
  );
}

function MateriaDetalhe({ id, navigation }) {
  const { api } = useAuth();
  const colors = useColors();
  const [, alterarMaterias] = useMaterias();
  const requisicaoExclusao = useRef(null);
  const [resultado, setResultado] = useState({ status: 'carregando' });
  const [tentativa, setTentativa] = useState(0);
  const [editando, setEditando] = useState(false);
  const [sucesso, setSucesso] = useState('');
  const [exclusao, setExclusao] = useState('fechada');
  const [erroExclusao, setErroExclusao] = useState('');
  const excluindo = exclusao === 'excluindo';

  usePreventRemove(excluindo, () => {});
  useEffect(() => () => requisicaoExclusao.current?.abort(), []);

  useEffect(() => {
    if (exclusao === 'excluida') navigation.goBack();
  }, [exclusao, navigation]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function consultarMateria() {
      try {
        const materia = await api(`/api/materias/${id}`, { signal });
        if (signal.aborted) return;
        if (materia?.id_materias !== id || typeof materia.nome !== 'string') {
          throw new Error('A API devolveu dados inválidos para esta matéria.');
        }
        setResultado({ status: 'pronto', materia });
      } catch (error) {
        if (signal.aborted) return;
        if (error?.status === 404) {
          setResultado({ status: 'erro', mensagem: 'Matéria não encontrada.' });
        } else {
          setResultado({
            status: 'erro',
            mensagem: error instanceof Error ? error.message : 'Não foi possível carregar a matéria.',
          });
        }
      }
    }

    void consultarMateria();
    return () => controller.abort();
  }, [api, id, tentativa]);

  function tentarNovamente() {
    setResultado({ status: 'carregando' });
    setTentativa(atual => atual + 1);
  }

  function concluirEdicao(materia) {
    alterarMaterias({ tipo: 'salvar', materia });
    setResultado({ status: 'pronto', materia });
    setSucesso('Matéria atualizada com sucesso.');
    setEditando(false);
  }

  function pedirConfirmacao() {
    setSucesso('');
    setErroExclusao('');
    setExclusao('confirmando');
  }

  function cancelarExclusao() {
    if (!requisicaoExclusao.current) setExclusao('fechada');
  }

  async function excluirMateria() {
    if (exclusao !== 'confirmando' || requisicaoExclusao.current) return;

    const controller = new AbortController();
    requisicaoExclusao.current = controller;
    setErroExclusao('');
    setExclusao('excluindo');

    try {
      await api(`/api/materias/${id}`, { method: 'DELETE', signal: controller.signal });
      if (controller.signal.aborted) return;
      alterarMaterias({ tipo: 'excluir', idMateria: id });
      setExclusao('excluida');
    } catch (error) {
      if (!controller.signal.aborted) {
        requisicaoExclusao.current = null;
        setErroExclusao(error instanceof Error ? error.message : 'Não foi possível excluir a matéria.');
        setExclusao('confirmando');
      }
    }
  }

  if (resultado.status === 'carregando') {
    return (
      <Card>
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Body>Carregando matéria…</Body>
        </View>
      </Card>
    );
  }

  if (resultado.status === 'erro') {
    return (
      <Card>
        <Notice>{resultado.mensagem}</Notice>
        <Button title="Tentar novamente" onPress={tentarNovamente} variant="secondary" />
      </Card>
    );
  }

  const { materia } = resultado;
  if (editando) {
    return <MateriaForm materia={materia} onSave={concluirEdicao} onCancel={() => setEditando(false)} />;
  }
  if (exclusao === 'excluida') return null;

  const descricao = typeof materia.descricao === 'string' && materia.descricao;
  const data = Date.parse(materia.data_criacao);

  return (
    <EntregasList materia={materia} acoesBloqueadas={exclusao !== 'fechada'}>
      {gerenciandoEntrega => (
        <>
          <Card>
            <Heading>{materia.nome}</Heading>
            <Body>{descricao || 'Sem descrição.'}</Body>
            {Number.isFinite(data) && <Body>Cadastrada em {dataDaMateria.format(data)}</Body>}
            <Notice success>{sucesso}</Notice>
            {exclusao === 'fechada' && (
              <>
                <Button title="Editar matéria" onPress={() => setEditando(true)}
                  variant="secondary" disabled={gerenciandoEntrega} />
                <Button title="Excluir matéria" onPress={pedirConfirmacao}
                  variant="danger" disabled={gerenciandoEntrega} />
              </>
            )}
          </Card>
          {exclusao !== 'fechada' && (
            <Card>
              <Heading section>Excluir “{materia.nome}”?</Heading>
              <Body>As entregas, anotações e sessões de Pomodoro vinculadas também serão excluídas permanentemente.</Body>
              <Notice>{erroExclusao}</Notice>
              <Button title="Excluir definitivamente" onPress={excluirMateria} variant="danger" busy={excluindo} />
              <Button title="Cancelar" onPress={cancelarExclusao} variant="secondary" disabled={excluindo} />
            </Card>
          )}
        </>
      )}
    </EntregasList>
  );
}

const styles = StyleSheet.create({
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
