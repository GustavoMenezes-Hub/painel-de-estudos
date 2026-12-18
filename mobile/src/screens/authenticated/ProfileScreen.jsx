import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
  const [foto, setFoto] = useState(null);
  const [imagemIndisponivel, setImagemIndisponivel] = useState(false);
  const [fotoOcupada, setFotoOcupada] = useState(false);
  const [erroLeitura, setErroLeitura] = useState('');
  const [erroFoto, setErroFoto] = useState('');
  const consultaFoto = useRef(null);
  const operacaoFoto = useRef(null);
  const tentouRenovar = useRef(false);

  const carregarFoto = useCallback(async (renovacao = false) => {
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

  useEffect(() => () => operacaoFoto.current?.abort(), []);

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
    if (loading || busy) return;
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

  async function alterarFoto(remover = false) {
    if (operacaoFoto.current) return;
    const controller = new AbortController();
    operacaoFoto.current = controller;
    const { signal } = controller;
    setFotoOcupada(true);
    try {
      if (remover) {
        setErroFoto('');
        await api(rotaFoto, { method: 'DELETE', signal });
        if (signal.aborted) return;
        consultaFoto.current?.abort();
        setFoto(null);
        setErroLeitura('');
      } else {
        const selecao = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
        if (signal.aborted || selecao.canceled) return;
        const arquivo = selecao.assets[0];
        if (!arquivo?.uri) return;
        setErroFoto('');
        if (arquivo.fileSize > limiteFoto) {
          setErroFoto('Escolha uma imagem de até 2 MiB.');
          return;
        }
        const body = new FormData();
        body.append('foto', {
          uri: arquivo.uri, name: arquivo.fileName || 'foto', type: arquivo.mimeType || 'application/octet-stream',
        });
        await api(rotaFoto, { method: 'PUT', body, signal });
        if (!signal.aborted) await carregarFoto();
      }
    } catch (falha) {
      if (!signal.aborted) setErroFoto(falha.message);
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
        <Button title={foto ? 'Alterar foto' : 'Selecionar foto'} busy={fotoOcupada} onPress={() => alterarFoto()} />
        {foto && <Button title="Remover foto" variant="secondary" disabled={fotoOcupada} onPress={() => alterarFoto(true)} />}
        {!!erroLeitura && <Button title="Tentar carregar a foto novamente" variant="secondary" disabled={fotoOcupada}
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
        <Button title="Salvar alterações" disabled={loading || (nome.trim() === user.nome && email.trim() === user.email)}
          busy={busy} onPress={submit} />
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
      <Button title="Sair" variant="secondary" disabled={busy} onPress={() => logout()} />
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
