import { useEffect, useState } from 'react';
import { Body, Button, Card, Field, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';

export function ProfileScreen() {
  const { user, logout, refreshProfile, saveProfile } = useAuth();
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
        {Number.isFinite(data) && <Body>Conta criada em {new Date(data).toLocaleDateString('pt-BR')}</Body>}
        <Button title="Salvar alterações" disabled={loading || (nome.trim() === user.nome && email.trim() === user.email)}
          busy={busy} onPress={submit} />
      </Card>
      <Button title="Sair" variant="secondary" disabled={busy} onPress={() => logout()} />
    </Screen>
  );
}