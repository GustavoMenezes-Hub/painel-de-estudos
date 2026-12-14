import { StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, Heading, Screen } from '../../components/ui.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { brand } from '../../styles/theme.js';

export function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.accent} />
        <Text accessibilityRole="header" style={styles.title}>Olá, {user.nome}!</Text>
        <Text style={styles.subtitle}>Acompanhe seu progresso e seus próximos passos.</Text>
      </View>
      <Card>
        <Heading section>Organização</Heading>
        <Body>Matérias e entregas ficam nesta área.</Body>
        <Button title="Abrir Organização" variant="secondary" onPress={() => navigation.navigate('Organizacao')} />
      </Card>
      <Card>
        <Heading section>Estudo</Heading>
        <Body>Área reservada para anotações, revisão e Pomodoro.</Body>
        <Button title="Abrir Estudo" variant="secondary" onPress={() => navigation.navigate('Estudo')} />
      </Card>
      <Button title="Validação da API" variant="secondary" onPress={() => navigation.navigate('ValidacaoApi')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 22, gap: 10, borderRadius: 20, backgroundColor: brand.navy },
  accent: { width: 32, height: 3, borderRadius: 2, backgroundColor: brand.yellow },
  title: { color: '#ffffff', fontSize: 27, lineHeight: 34, fontWeight: '800' },
  subtitle: { color: '#dcecff', fontSize: 15, lineHeight: 22 },
});