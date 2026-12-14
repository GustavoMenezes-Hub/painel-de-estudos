import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/AuthContext.jsx';
import { AppNavigation } from './src/navigation/AppNavigation.jsx';
import { useColors } from './src/styles/theme.js';

export default function App() {
  const colors = useColors();
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={colors.dark ? 'light-content' : 'dark-content'} />
      <AuthProvider>
        <AppNavigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
