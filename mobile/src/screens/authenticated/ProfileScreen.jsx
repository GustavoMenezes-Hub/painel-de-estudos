import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, Field, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useThemePreference } from '../../contexts/ThemeContext.jsx';
import { useColors } from '../../styles/theme.js';

const appearanceOptions = [
  ['system', 'Seguir o tema do aparelho'],
  ['light', 'Tema claro'],
  ['dark', 'Tema escuro'],
];

const accountDate = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric',
});
const rotaFoto = '/api/usuarios/me/foto';
const limiteFoto = 2 * 1024 * 1024;

async function limparPomodoroDaConta(idUsuario) {
  const base = 'painel-estudos.pomodoro-ativo';
  const chave = `${base}.${idUsuario}`;
  const [sessao, legado, avisos] = await Promise.allSettled([
    AsyncStorage.getItem(chave), AsyncStorage.getItem(base), Notifications.getAllScheduledNotificationsAsync(),
  ]);
  const chaves = [chave];
  // A chave antiga era compartilhada. Só pode ser removida com propriedade comprovada.
  if (sessao.status === 'fulfilled' && legado.status === 'fulfilled') {
    try {
      const idSessao = JSON.parse(sessao.value)?.id;
      if (Number.isInteger(idSessao) && idSessao === JSON.parse(legado.value)?.id) chaves.push(base);
    } catch { /* A chave específica da conta continua identificada. */ }
  }
  const cancelamentos = avisos.status === 'fulfilled' ? avisos.value.filter(aviso =>
    aviso.identifier.startsWith(`${chave}.`) || (chaves.includes(base) && !aviso.identifier.startsWith(base)
      && ['Fim do foco', 'Fim da pausa'].includes(aviso.content.title))) : [];
  const limpeza = await Promise.allSettled([
    AsyncStorage.multiRemove(chaves),
    ...cancelamentos.map(aviso => Notifications.cancelScheduledNotificationAsync(aviso.identifier)),
  ]);
  if ([sessao, legado, avisos, ...limpeza].some(resultado => resultado.status === 'rejected')) {
    throw new Error('Não foi possível limpar todos os dados locais da conta.');
  }
}

export function ProfileScreen() {
  const { user, api, logout, refreshProfile, saveProfile } = useAuth();
  const { mode, selectMode, saving, error: themeError } = useThemePreference();
  const colors = useColors();
  const [nome, setNome] = useState(user.nome);
  const [email, setEmail] = useState(user.email);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState('');
  const pedidoExclusao = useRef(null);
  const montado = useRef(true);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacaoSenha, setConfirmacaoSenha] = useState('');
  const [erroSenha, setErroSenha] = useState('');
  const [senhaOcupada, setSenhaOcupada] = useState(false);
  const pedidoSenha = useRef(null);
  const [foto, setFoto] = useState(null);
  const [imagemIndisponivel, setImagemIndisponivel] = useState(false);
  const [fotoOcupada, setFotoOcupada] = useState(false);
  const [erroLeitura, setErroLeitura] = useState('');
  const [erroFoto, setErroFoto] = useState('');
  const consultaFoto = useRef(null);
  const operacaoFoto = useRef(null);
  const tentouRenovar = useRef(false);

  const carregarFoto = useCallback(async (renovacao = false) => {
    if (pedidoExclusao.current) return;
    consultaFoto.current?.abort();
    const controller = new AbortController();
    consultaFoto.current = controller;
    if (!renovacao) tentouRenovar.current = false;
    setErroLeitura('');
    try {
      const { url } = await api(rotaFoto, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setFoto(anterior => url ? { url, versao: (anterior?.versao ?? 0) + 1 } : null);
      setImagemIndisponivel(false);
    } catch (falha) {
      if (!controller.signal.aborted) setErroLeitura(falha.message);
    }
  }, [api]);

  useFocusEffect(useCallback(() => {
    void carregarFoto();
    return () => consultaFoto.current?.abort();
  }, [carregarFoto]));

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      operacaoFoto.current?.abort();
      pedidoSenha.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    refreshProfile().then(
      profile => {
        if (!active) return;
        setNome(profile.nome);
        setEmail(profile.email);
      },
      error => { if (active) setError(error.message); },
    ).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshProfile]);

  async function submit() {
    if (loading || busy || pedidoSenha.current || pedidoExclusao.current) return;
    setError('');
    setSuccess('');
    if (!nome.trim() || !email.trim()) {
      setError('Preencha o nome e o e-mail.');
      return;
    }
    setBusy(true);
    try {
      const profile = await saveProfile({ nome: nome.trim(), email: email.trim() });
      setNome(profile.nome);
      setEmail(profile.email);
      setSuccess('Perfil atualizado.');
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function confirmarExclusao() {
    if (loading || busy || pedidoSenha.current || operacaoFoto.current || pedidoExclusao.current) return;
    pedidoExclusao.current = 'confirmando';
    setErroExclusao('');
    Alert.alert('Excluir sua conta?', 'Seus dados serão removidos permanentemente. Contas com matérias cadastradas não podem ser excluídas. Essa ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel', onPress: () => { pedidoExclusao.current = null; } },
      { text: 'Sim, excluir conta', style: 'destructive', onPress: excluirConta },
    ], { cancelable: false });
  }

  async function excluirConta() {
    if (!montado.current || pedidoExclusao.current !== 'confirmando') return;
    pedidoExclusao.current = 'excluindo';
    setExcluindo(true);
    consultaFoto.current?.abort();
    try {
      const resposta = await api(`/api/usuarios/${user.id_usuarios}`, { method: 'DELETE' });
      if (resposta !== undefined) throw new Error('A API não confirmou a exclusão da conta.');
    } catch (falha) {
      pedidoExclusao.current = null;
      if (montado.current) {
        setErroExclusao(falha.status === 409 ? 'Contas com matérias cadastradas não podem ser excluídas.' : falha.message);
        setExcluindo(false);
      }
      return;
    }

    // O logout desmonta as telas autenticadas e encerra o cronômetro em memória.
    try {
      if (montado.current) await logout('Conta excluída com sucesso.');
    } finally {
      try {
        await limparPomodoroDaConta(user.id_usuarios);
      } catch {
        Alert.alert('Conta excluída', 'A conta foi excluída, mas não foi possível limpar todos os dados locais do Pomodoro.');
      }
    }
  }

  async function alterarSenha() {
    if (pedidoSenha.current || busy || operacaoFoto.current || pedidoExclusao.current) return;
    if (!senhaAtual) return setErroSenha('Informe a senha atual.');
    const tamanho = Array.from(novaSenha).length;
    if (tamanho < 8 || tamanho > 128) return setErroSenha('A nova senha precisa ter entre 8 e 128 caracteres.');
    if (/[\u0000\uD800-\uDFFF]/u.test(novaSenha)) return setErroSenha('A nova senha contém caracteres inválidos.');
    if (novaSenha !== confirmacaoSenha) return setErroSenha('A confirmação precisa ser igual à nova senha.');

    const controller = new AbortController();
    pedidoSenha.current = controller;
    const { signal } = controller;
    setSenhaOcupada(true);
    setErroSenha('');
    try {
      let sessao;
      try {
        sessao = await api('/api/login', { method: 'POST', auth: false, signal,
          body: { email: user.email, senha: senhaAtual } });
      } catch (falha) {
        if (falha.status === 401) throw new Error('A senha atual está incorreta.');
        throw falha;
      }
      if (signal.aborted) return;
      if (sessao?.usuario?.id_usuarios !== user.id_usuarios) {
        throw new Error('Não foi possível confirmar a identidade desta conta.');
      }
      consultaFoto.current?.abort();
      await api(`/api/usuarios/${user.id_usuarios}`, { method: 'PATCH', body: { senha: novaSenha }, signal });
      if (!signal.aborted) {
        setSenhaAtual('');
        setNovaSenha('');
        setConfirmacaoSenha('');
        await logout('Senha alterada. Entre novamente com sua nova senha.');
      }
    } catch (falha) {
      if (!signal.aborted) setErroSenha(falha.message);
    } finally {
      pedidoSenha.current = null;
      if (!signal.aborted) setSenhaOcupada(false);
    }
  }

  async function alterarFoto(remover = false) {
    if (operacaoFoto.current || pedidoSenha.current || pedidoExclusao.current) return;
    const controller = new AbortController();
    operacaoFoto.current = controller;
    const { signal } = controller;
    setFotoOcupada(true);
    let etapa = remover ? 'exclusão' : 'galeria';
    try {
      if (remover) {
        setErroFoto('');
        await api(rotaFoto, { method: 'DELETE', signal });
        if (signal.aborted) return;
        consultaFoto.current?.abort();
        setFoto(null);
        setErroLeitura('');
      } else {
        // A galeria do sistema Android concede acesso à seleção sem pedir acesso a todas as fotos.
        const permissao = await ImagePicker.getMediaLibraryPermissionsAsync().catch(() => null);
        console.info('[foto][galeria] abertura', { plataforma: Platform.OS, permissao: permissao?.status ?? 'indisponível' });
        if (signal.aborted) return;
        const selecao = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
        if (signal.aborted || selecao.canceled) {
          console.info('[foto][galeria] seleção cancelada', { abortada: signal.aborted });
          return;
        }
        const arquivo = selecao.assets?.[0];
        setErroFoto('');
        etapa = 'leitura local';
        const uri = arquivo?.uri;
        const esquema = uri?.startsWith('file://') ? 'file' : uri?.startsWith('content://') ? 'content' : 'inválido';
        console.info('[foto][galeria] seleção recebida', { esquema, tamanhoInformado: arquivo?.fileSize ?? null });
        if (esquema === 'inválido') throw new Error('O seletor não devolveu um arquivo de imagem local válido.');

        // O fetch do Expo SDK 58 recebe File/Blob no FormData, e rejeita objetos com apenas uri/name/type.
        const fotoLocal = new File(uri);
        const existe = fotoLocal.exists;
        const tamanho = fotoLocal.size;
        const mime = fotoLocal.type;
        console.info('[foto][arquivo] consulta', { existe, tamanho, mime: /^image\/(jpeg|png|webp|heic|heif|gif)$/i.test(mime) ? mime : 'outro ou indeterminado' });
        if (!existe || !Number.isFinite(tamanho) || tamanho <= 0) {
          throw new Error('Não foi possível acessar a imagem selecionada. Escolha a foto novamente.');
        }
        if (tamanho > limiteFoto) {
          console.info('[foto][arquivo] rejeitado por tamanho', { tamanho, limite: limiteFoto });
          setErroFoto('Escolha uma imagem de até 2 MiB.');
          return;
        }
        const lidos = (await fotoLocal.bytes()).byteLength;
        if (!lidos || lidos > limiteFoto) throw new Error('Escolha uma imagem válida de até 2 MiB.');
        if (signal.aborted) return;
        console.info('[foto][arquivo] leitura confirmada', { bytes: lidos });
        etapa = 'multipart';
        const body = new FormData();
        body.append('foto', fotoLocal);
        console.info('[foto][multipart] campo foto preparado');
        etapa = 'envio HTTP';
        await api(rotaFoto, { method: 'PUT', body, signal });
        console.info('[foto][envio] upload confirmado');
        etapa = 'consulta da foto';
        if (!signal.aborted) await carregarFoto();
      }
    } catch (falha) {
      // A exceção nativa pode conter o caminho completo do arquivo ou a URL da requisição.
      console.info('[foto][falha]', { etapa, status: Number.isInteger(falha?.status) ? falha.status : null, abortada: signal.aborted });
      if (!signal.aborted) {
        const mensagem = etapa === 'galeria' ? 'Não foi possível abrir a galeria. Confira as permissões do aplicativo.'
          : etapa === 'leitura local' ? 'Não foi possível ler a imagem selecionada. Escolha uma imagem válida de até 2 MiB.'
          : etapa === 'multipart' ? 'Não foi possível preparar o envio da foto.' : falha.message;
        setErroFoto(mensagem);
      }
    } finally {
      operacaoFoto.current = null;
      if (!signal.aborted) setFotoOcupada(false);
    }
  }

  function renovarFoto() {
    setImagemIndisponivel(true);
    if (tentouRenovar.current) {
      setErroLeitura('Não foi possível exibir a foto.');
      return;
    }
    tentouRenovar.current = true;
    void carregarFoto(true);
  }

  const data = Date.parse(user.data_criacao);
  return (
    <Screen>
      <Card>
        <Heading>Dados pessoais</Heading>
        {foto && !imagemIndisponivel
          ? <Image key={foto.versao} accessible accessibilityLabel={'Foto de ' + user.nome}
              source={{ uri: foto.url }} style={styles.foto} onError={renovarFoto}
              onLoad={() => { tentouRenovar.current = false; }} />
          : <View accessible accessibilityLabel="Avatar padrão" style={[styles.foto, styles.avatar, { backgroundColor: colors.tint }]}>
              <Text style={[styles.inicial, { color: colors.primary }]}>{user.nome.trim().charAt(0).toUpperCase()}</Text>
            </View>}
        <Button title={foto ? 'Alterar foto' : 'Selecionar foto'} busy={fotoOcupada} disabled={senhaOcupada || excluindo} onPress={() => alterarFoto()} />
        {foto && <Button title="Remover foto" variant="secondary" disabled={fotoOcupada || senhaOcupada || excluindo} onPress={() => alterarFoto(true)} />}
        {!!erroLeitura && <Button title="Tentar carregar a foto novamente" variant="secondary" disabled={fotoOcupada || senhaOcupada || excluindo}
          onPress={() => carregarFoto()} />}
        <Notice>{erroLeitura}</Notice>
        <Notice>{erroFoto}</Notice>
        {loading && <Body>Consultando o perfil…</Body>}
        <Notice>{error}</Notice>
        <Notice success>{success}</Notice>
        <Field label="Nome" value={nome} onChangeText={setNome} autoComplete="name" editable={!loading && !busy} />
        <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address"
          autoCapitalize="none" autoComplete="email" editable={!loading && !busy} />
        {Number.isFinite(data) && <Body>Conta criada em {accountDate.format(data)}</Body>}
        <Button title="Salvar alterações" disabled={loading || senhaOcupada || excluindo || (nome.trim() === user.nome && email.trim() === user.email)}
          busy={busy} onPress={submit} />
      </Card>
      <Card>
        <Heading section>Segurança e acesso</Heading>
        <Body>Após alterar a senha, você precisará entrar novamente na conta.</Body>
        <Field label="Senha atual" password autoComplete="current-password" autoCapitalize="none"
          value={senhaAtual} onChangeText={setSenhaAtual} editable={!senhaOcupada} />
        <Field label="Nova senha" password autoComplete="new-password" autoCapitalize="none"
          value={novaSenha} onChangeText={setNovaSenha} editable={!senhaOcupada} />
        <Field label="Confirmar nova senha" password autoComplete="new-password" autoCapitalize="none"
          value={confirmacaoSenha} onChangeText={setConfirmacaoSenha} editable={!senhaOcupada} />
        <Body>Use de 8 a 128 caracteres.</Body>
        <Notice>{erroSenha}</Notice>
        <Button title="Alterar senha" onPress={alterarSenha} busy={senhaOcupada} disabled={loading || busy || fotoOcupada || excluindo} />
      </Card>
      <Card>
        <Heading section>Aparência</Heading>
        <Notice>{themeError}</Notice>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {appearanceOptions.map(([value, label]) => {
            const checked = mode === value;
            return (
              <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked, disabled: saving }}
                disabled={saving} onPress={() => selectMode(value)}
                style={[styles.option, {
                  borderColor: checked ? colors.primary : colors.border,
                  backgroundColor: checked ? colors.tint : colors.surface,
                }]}>
                <Text accessible={false} style={{ color: colors.primary }}>{checked ? '●' : '○'}</Text>
                <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      <Card>
        <Heading section>Excluir conta</Heading>
        <Body>Essa ação é permanente. Contas com matérias cadastradas não podem ser excluídas.</Body>
        <Notice>{erroExclusao}</Notice>
        <Button title="Excluir minha conta" variant="danger" busy={excluindo}
          disabled={loading || busy || fotoOcupada || senhaOcupada} onPress={confirmarExclusao} />
      </Card>
      <Button title="Sair" variant="secondary" disabled={busy || senhaOcupada || excluindo} onPress={() => logout()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  foto: { width: 84, height: 84, borderRadius: 42, alignSelf: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  inicial: { fontSize: 28, fontWeight: '700' },
  options: { gap: 8 },
  option: {
    minHeight: 48, borderWidth: 1, borderRadius: 12, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  label: { flex: 1, fontSize: 15, fontWeight: '600' },
});
