import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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

export function ProfileScreen() {
  const { user, logout, refreshProfile, saveProfile } = useAuth();
  const { mode, selectMode, saving, error: themeError } = useThemePreference();
  const colors = useColors();
  const [nome, setNome] = useState(user.nome);
  const [email, setEmail] = useState(user.email);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

  const data = Date.parse(user.data_criacao);
  return (
    <Screen>
      <Card>
        <Heading>Dados pessoais</Heading>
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
  options: { gap: 8 },
  option: {
    minHeight: 48, borderWidth: 1, borderRadius: 12, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  label: { flex: 1, fontSize: 15, fontWeight: '600' },
});
