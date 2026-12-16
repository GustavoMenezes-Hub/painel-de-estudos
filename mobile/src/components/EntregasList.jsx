import { useFocusEffect, usePreventRemove } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext.jsx';
import {
  alterarSituacaoEntrega, aplicarEntregaSalva, cadastrarEntrega, consultarEntregas,
  editarEntrega, excluirEntrega, formatarVencimento,
} from '../services/entregas.js';
import { useColors } from '../styles/theme.js';
import { EntregaForm } from './EntregaForm.jsx';
import { Body, Button, Card, Heading, Notice, Screen } from './ui.jsx';

export function EntregasList({ materia, acoesBloqueadas = false, children }) {
  const { api } = useAuth();
  const colors = useColors();
  const requisicao = useRef(null);
  const requisicaoAcao = useRef(null);
  const [entregas, setEntregas] = useState([]);
  const [carregamento, setCarregamento] = useState('carregando');
  const [erro, setErro] = useState('');
  const [formulario, setFormulario] = useState(null);
  const [sucesso, setSucesso] = useState('');
  const [confirmacao, setConfirmacao] = useState(null);
  const [acao, setAcao] = useState(null);
  const [erroAcao, setErroAcao] = useState(null);
  const idMateria = materia?.id_materias;
  const porMateria = idMateria != null;
  const gerenciandoEntrega = confirmacao !== null || acao !== null;

  usePreventRemove(acao !== null, () => {});
  useEffect(() => () => requisicaoAcao.current?.abort(), []);

  const carregar = useCallback(async (manual = false) => {
    if (requisicao.current) return;

    const controller = new AbortController();
    const { signal } = controller;
    requisicao.current = controller;
    setCarregamento(manual ? 'atualizando' : 'carregando');
    setErro('');

    try {
      const lista = await consultarEntregas(api, { idMateria, signal });
      if (!signal.aborted) {
        setEntregas(lista);
        setConfirmacao(id => lista.some(entrega => entrega.id_entregas === id) ? id : null);
      }
    } catch (error) {
      if (!signal.aborted) {
        setErro(error instanceof Error ? error.message : 'Não foi possível carregar as entregas.');
      }
    } finally {
      if (!signal.aborted) {
        requisicao.current = null;
        setCarregamento(null);
        controller.abort();
      }
    }
  }, [api, idMateria]);

  useFocusEffect(useCallback(() => {
    void carregar();
    return () => {
      requisicao.current?.abort();
      requisicao.current = null;
    };
  }, [carregar]));

  function abrirFormulario(entrega = null) {
    if (acoesBloqueadas || requisicaoAcao.current) return;
    setSucesso('');
    setErroAcao(null);
    setFormulario({ entrega });
  }

  function reconsultarAposMudanca() {
    // Uma consulta iniciada antes da alteração pode devolver a lista antiga.
    requisicao.current?.abort();
    requisicao.current = null;
    void carregar();
  }

  function concluirFormulario(entrega, materiaSelecionada) {
    const editando = formulario.entrega !== null;
    const mudouDeMateria = porMateria && entrega.id_materias !== idMateria;
    setEntregas(lista => aplicarEntregaSalva(lista, entrega, { idMateria, nomeMateria: materiaSelecionada.nome }));
    setFormulario(null);
    setSucesso(mudouDeMateria ? 'Entrega movida para outra matéria.'
      : editando ? 'Entrega atualizada com sucesso.' : 'Entrega cadastrada com sucesso.');
    reconsultarAposMudanca();
  }

  function pedirExclusao(entrega) {
    if (acoesBloqueadas || requisicaoAcao.current) return;
    setSucesso('');
    setErroAcao(null);
    setConfirmacao(entrega.id_entregas);
  }

  function cancelarExclusao() {
    if (requisicaoAcao.current) return;
    setConfirmacao(null);
    setErroAcao(null);
  }

  async function executarAcao(entrega, tipo) {
    if (requisicaoAcao.current || acoesBloqueadas) return;

    const id = entrega.id_entregas;
    const excluindo = tipo === 'excluir';
    const situacao = entrega.situacao === 'pendente' ? 'realizado' : 'pendente';
    const controller = new AbortController();
    const { signal } = controller;
    requisicaoAcao.current = controller;
    setAcao({ id, tipo });
    setErroAcao(null);
    setSucesso('');

    try {
      if (excluindo) {
        await excluirEntrega(api, id, { signal });
        if (signal.aborted) return;
        setEntregas(lista => lista.filter(item => item.id_entregas !== id));
        setConfirmacao(null);
        setSucesso('Entrega excluída.');
      } else {
        const atualizada = await alterarSituacaoEntrega(api, id, situacao, { signal });
        if (signal.aborted) return;
        setEntregas(lista => aplicarEntregaSalva(lista, atualizada, { idMateria }));
        setSucesso(situacao === 'realizado' ? 'Entrega marcada como realizada.' : 'Entrega voltou para pendente.');
      }
      reconsultarAposMudanca();
    } catch (error) {
      if (!signal.aborted) {
        setErroAcao({ id, mensagem: error instanceof Error ? error.message : 'Não foi possível atualizar a entrega.' });
      }
    } finally {
      if (!signal.aborted) {
        requisicaoAcao.current = null;
        setAcao(null);
      }
    }
  }

  if (formulario) {
    const { entrega } = formulario;
    const campos = (
      <EntregaForm materiaVinculada={entrega ? undefined : materia} valoresIniciais={entrega}
        onSave={(dados, opcoes) => entrega
          ? editarEntrega(api, entrega.id_entregas, dados, opcoes)
          : cadastrarEntrega(api, dados, opcoes)}
        onSaved={concluirFormulario} onCancel={() => setFormulario(null)} />
    );
    return porMateria ? campos : <Screen bottomInset>{campos}</Screen>;
  }

  const cabecalho = (
    <Card>
      {porMateria && <Heading section>Entregas</Heading>}
      <Button title="Nova entrega" onPress={() => abrirFormulario()} disabled={acoesBloqueadas || gerenciandoEntrega} />
      <Notice success>{sucesso}</Notice>
      {erro ? <Notice>{erro}</Notice> : null}
      {entregas.length === 0 && !erro && (
        <View accessibilityLiveRegion="polite">
          <Body>{carregamento ? 'Carregando entregas…' : porMateria
            ? 'Nenhuma entrega para esta matéria.'
            : 'Nenhuma entrega cadastrada.'}</Body>
        </View>
      )}
      <Button title={erro ? 'Tentar novamente' : 'Atualizar entregas'} variant="secondary"
        busy={Boolean(carregamento)} onPress={() => carregar(true)} />
    </Card>
  );

  function renderizarEntrega(entrega) {
    const id = entrega.id_entregas;
    return (
      <EntregaCard key={id} entrega={entrega} mostrarMateria={!porMateria}
        bloqueado={acoesBloqueadas || gerenciandoEntrega}
        confirmarExclusao={confirmacao === id} acao={acao?.id === id ? acao.tipo : null}
        erro={erroAcao?.id === id ? erroAcao.mensagem : null}
        onEdit={() => abrirFormulario(entrega)} onToggle={() => executarAcao(entrega, 'situacao')}
        onPedirExclusao={() => pedirExclusao(entrega)} onCancelarExclusao={cancelarExclusao}
        onExcluir={() => executarAcao(entrega, 'excluir')} />
    );
  }

  if (porMateria) {
    return (
      <>
        {children(gerenciandoEntrega)}
        {cabecalho}
        {entregas.map(renderizarEntrega)}
      </>
    );
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={entregas}
        keyExtractor={entrega => String(entrega.id_entregas)}
        renderItem={({ item }) => renderizarEntrega(item)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={cabecalho}
        refreshControl={
          <RefreshControl refreshing={carregamento === 'atualizando'} onRefresh={() => carregar(true)}
            colors={[colors.primary]} progressBackgroundColor={colors.surface} tintColor={colors.primary} />
        }
      />
    </SafeAreaView>
  );
}

function EntregaCard({
  entrega, mostrarMateria, bloqueado, confirmarExclusao, acao, erro,
  onEdit, onToggle, onPedirExclusao, onCancelarExclusao, onExcluir,
}) {
  const colors = useColors();
  const realizada = entrega.situacao === 'realizado';
  return (
    <Card>
      <Heading section>{entrega.titulo}</Heading>
      <View>
        {mostrarMateria && <Body>Matéria: {entrega.nomeMateria}</Body>}
        <Body>Vencimento: {formatarVencimento(entrega.data_vencimento)}</Body>
      </View>
      <Text style={[styles.situacao, {
        color: realizada ? colors.success : colors.primary,
        backgroundColor: realizada ? colors.successSurface : colors.tint,
      }]}>{realizada ? 'Realizada' : 'Pendente'}</Text>
      <Notice>{erro}</Notice>
      {confirmarExclusao ? (
        <View style={styles.acoes}>
          <Body>Excluir permanentemente a entrega “{entrega.titulo}”?</Body>
          <Button title="Excluir definitivamente" variant="danger" busy={acao === 'excluir'} onPress={onExcluir} />
          <Button title="Cancelar" variant="secondary" disabled={acao === 'excluir'} onPress={onCancelarExclusao} />
        </View>
      ) : (
        <View style={styles.acoes}>
          <Button title={realizada ? 'Voltar para pendente' : 'Marcar como realizada'} variant="secondary"
            disabled={bloqueado} busy={acao === 'situacao'} onPress={onToggle} />
          <View style={styles.linha}>
            <View style={styles.acao}>
              <Button title="Editar entrega" variant="secondary" disabled={bloqueado} onPress={onEdit} />
            </View>
            <View style={styles.acao}>
              <Button title="Excluir entrega" variant="danger" disabled={bloqueado} onPress={onPedirExclusao} />
            </View>
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center',
    paddingHorizontal: 20, paddingVertical: 24, gap: 14,
  },
  situacao: {
    alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
    fontSize: 14, fontWeight: '700',
  },
  acoes: { gap: 8 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  acao: { flexGrow: 1, flexBasis: 120 },
});
