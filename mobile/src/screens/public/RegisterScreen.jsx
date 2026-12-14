import { useState } from 'react';
import { BrandPanel } from '../../components/BrandPanel.jsx';
import { Body, Button, Card, Field, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';

export function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    setError('');
    if (!nome.trim() || !email.trim()) {
      setError('Preencha o nome e o e-mail.');
      return;
    }
    const tamanho = Array.from(senha).length;
    if (tamanho < 8 || tamanho > 128) {
      setError('Use uma senha de 8 a 128 caracteres.');
      return;
    }
    setBusy(true);
    try {
      await register({ nome: nome.trim(), email: email.trim(), senha });
      navigation.popTo('Login', { email: email.trim(), cadastrado: true });
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen publicScreen>
      <BrandPanel />
      <Card>
        <Heading>Criar conta</Heading>
        <Notice>{error}</Notice>
        <Field label="Nome" value={nome} onChangeText={setNome} autoComplete="name" editable={!busy} />
        <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address"
          autoCapitalize="none" autoComplete="email" editable={!busy} />
        <Field label="Senha" value={senha} onChangeText={setSenha} password autoCapitalize="none"
          autoComplete="new-password" editable={!busy} returnKeyType="go" onSubmitEditing={submit} />
        <Body>Use de 8 a 128 caracteres.</Body>
        <Button title="Criar conta" busy={busy} onPress={submit} />
      </Card>
      <Button title="Voltar para entrar" variant="secondary" disabled={busy} onPress={() => navigation.goBack()} />
    </Screen>
  );
}
