import { useEffect, useState } from 'react';
import { BrandPanel } from '../../components/BrandPanel.jsx';
import { Body, Button, Card, Field, Heading, Notice, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';

export function LoginScreen({ navigation, route }) {
  const { login, notice } = useAuth();
  const emailCadastrado = route.params?.email;
  const [email, setEmail] = useState(emailCadastrado ?? '');
  const [senha, setSenha] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (emailCadastrado) setEmail(emailCadastrado);
  }, [emailCadastrado]);

  async function submit() {
    if (busy) return;
    setError('');
    if (!email.trim() || !senha) {
      setError('Preencha o e-mail e a senha.');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), senha);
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
        <Heading>Entrar</Heading>
        <Body>Acesse sua conta para acompanhar seus estudos.</Body>
        <Notice success>{route.params?.cadastrado && 'Conta criada. Entre com seu e-mail e senha.'}</Notice>
        <Notice>{error || notice}</Notice>
        <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none"
          keyboardType="email-address" autoComplete="email" editable={!busy} />
        <Field label="Senha" value={senha} onChangeText={setSenha} password autoCapitalize="none"
          autoComplete="current-password" editable={!busy} returnKeyType="go" onSubmitEditing={submit} />
        <Button title="Entrar" busy={busy} onPress={submit} />
      </Card>
      <Button title="Criar conta" variant="secondary" disabled={busy} onPress={() => navigation.navigate('Cadastro')} />
    </Screen>
  );
}
