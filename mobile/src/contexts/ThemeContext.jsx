import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';

const ThemeContext = createContext(null);
const THEME_KEY = 'painel-estudos.aparencia';
const MODES = ['system', 'light', 'dark'];

export function ThemeProvider({ children }) {
  const deviceScheme = useColorScheme();
  const [mode, setMode] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY).then(
      stored => { if (active) setMode(MODES.includes(stored) ? stored : 'system'); },
      () => {
        if (!active) return;
        setMode('system');
        setError('Não foi possível carregar a aparência salva.');
      },
    );
    return () => { active = false; };
  }, []);

  async function selectMode(nextMode) {
    if (!MODES.includes(nextMode) || (nextMode === mode && !error) || writing.current) return;
    writing.current = true;
    setSaving(true);
    setError('');
    try {
      await AsyncStorage.setItem(THEME_KEY, nextMode);
      setMode(nextMode);
    } catch {
      setError('Não foi possível salvar a aparência. Tente novamente.');
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  if (mode === null) return null;

  const scheme = mode === 'system' ? deviceScheme : mode;
  return (
    <ThemeContext.Provider value={{ mode, scheme, selectMode, saving, error }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemePreference() {
  return useContext(ThemeContext);
}
