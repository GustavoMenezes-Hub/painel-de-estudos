import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/AuthContext.jsx';
import { ThemeProvider } from './src/contexts/ThemeContext.jsx';
import { AppNavigation } from './src/navigation/AppNavigation.jsx';
import { useColors } from './src/styles/theme.js';

function AppContent() {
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

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
