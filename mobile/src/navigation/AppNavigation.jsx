import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { EntregasList } from '../components/EntregasList.jsx';
import { Body, Button, Card, Heading, Screen } from '../components/ui.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { MateriasProvider } from '../contexts/MateriasContext.jsx';
import { DashboardScreen } from '../screens/authenticated/DashboardScreen.jsx';
import { MateriaDetailScreen } from '../screens/authenticated/MateriaDetailScreen.jsx';
import { ModuleScreen } from '../screens/authenticated/ModuleScreen.jsx';
import { OrganizationScreen } from '../screens/authenticated/OrganizationScreen.jsx';
import { ProfileScreen } from '../screens/authenticated/ProfileScreen.jsx';
import { LoginScreen } from '../screens/public/LoginScreen.jsx';
import { RegisterScreen } from '../screens/public/RegisterScreen.jsx';
import { useColors } from '../styles/theme.js';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const icones = { Painel: '▦', Organizacao: '▤', Estudo: '◷', Perfil: '◉' };

function MainTabs() {
  const colors = useColors();
  return (
    <Tabs.Navigator screenOptions={({ route }) => ({
      tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 24 }}>{icones[route.name]}</Text>,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: styles.tabLabel,
      headerTitleStyle: styles.headerTitle,
    })}>
      <Tabs.Screen name="Painel" component={DashboardScreen} />
      <Tabs.Screen name="Organizacao" component={OrganizationScreen} options={{ title: 'Organização' }} />
      <Tabs.Screen name="Estudo" component={ModuleScreen} />
      <Tabs.Screen name="Perfil" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

export function AppNavigation() {
  const { state, error, restore, logout } = useAuth();
  const colors = useColors();
  const navigationTheme = colors.dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...navigationTheme,
    colors: {
      ...navigationTheme.colors, primary: colors.primary, background: colors.background,
      card: colors.surface, text: colors.text, border: colors.border,
    },
  };

  if (state === 'loading') {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Body>Verificando a sessão…</Body>
      </View>
    );
  }

  if (state === 'restoreError' || state === 'clearError') {
    const clearing = state === 'clearError';
    return (
      <Screen publicScreen>
        <Card>
          <Heading>{clearing ? 'Finalizar saída' : 'Sessão indisponível'}</Heading>
          <Body>{error}</Body>
          <Button title="Tentar novamente" onPress={clearing ? () => logout() : restore} />
          {!clearing && <Button title="Sair da conta" variant="secondary" onPress={() => logout()} />}
        </Card>
      </Screen>
    );
  }

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator layout={({ children }) => <MateriasProvider>{children}</MateriasProvider>} screenOptions={{
        headerTitleStyle: styles.headerTitle,
        statusBarStyle: colors.dark ? 'light' : 'dark',
      }}>
        {state === 'authenticated' ? (
          <Stack.Group navigationKey="authenticated">
            <Stack.Screen name="Principal" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen name="Entregas" component={EntregasList}
              options={{ headerBackButtonDisplayMode: 'minimal' }} />
            <Stack.Screen name="MateriaDetalhe" component={MateriaDetailScreen}
              options={{ title: 'Detalhes da matéria', headerBackButtonDisplayMode: 'minimal' }} />
          </Stack.Group>
        ) : (
          <Stack.Group navigationKey="public" screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Cadastro" component={RegisterScreen} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  tabLabel: { fontSize: 12, fontWeight: '600' },
});
