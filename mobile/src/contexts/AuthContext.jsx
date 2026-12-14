import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { createApi } from '../services/api.js';

const SessionContext = createContext(null);
const TOKEN_KEY = 'painel-estudos.access-token';

function validarPerfil(usuario) {
  if (!Number.isInteger(usuario?.id_usuarios) || usuario.id_usuarios < 1 ||
      typeof usuario.nome !== 'string' || typeof usuario.email !== 'string') {
    throw new Error('A API devolveu um perfil inválido.');
  }
  return usuario;
}

export function AuthProvider({ children }) {
  const token = useRef(null);
  const [session, setSession] = useState({ state: 'loading' });

  const logout = useCallback(async (notice) => {
    token.current = null;
    setSession({ state: 'loading' });
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      setSession({ state: 'public', notice });
    } catch {
      setSession({ state: 'clearError', error: 'Não foi possível limpar a sessão deste aparelho.' });
    }
  }, []);

  const api = useMemo(() => createApi({
    getToken: () => token.current,
    onUnauthorized: async (rejectedToken) => {
      if (rejectedToken === token.current) await logout('Sua sessão expirou. Entre novamente.');
    },
  }), [logout]);

  const restore = useCallback(async () => {
    setSession({ state: 'loading' });
    try {
      token.current = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token.current) {
        setSession({ state: 'public' });
        return;
      }
      const user = validarPerfil(await api('/api/usuarios/me'));
      setSession({ state: 'authenticated', user });
    } catch (error) {
      if (error.status !== 401) setSession({ state: 'restoreError', error: error.message });
    }
  }, [api]);

  useEffect(() => { void restore(); }, [restore]);

  async function login(email, senha) {
    const result = await api('/api/login', {
      method: 'POST', auth: false, body: { email, senha },
    });
    const user = validarPerfil(result?.usuario);
    if (typeof result.access_token !== 'string' || !result.access_token.trim()) {
      throw new Error('A API não devolveu o token de acesso.');
    }
    try {
      await SecureStore.setItemAsync(TOKEN_KEY, result.access_token);
    } catch {
      throw new Error('Não foi possível guardar a sessão com segurança neste aparelho.');
    }
    token.current = result.access_token;
    setSession({ state: 'authenticated', user });
  }

  function register({ nome, email, senha }) {
    return api('/api/usuarios', { method: 'POST', auth: false, body: { nome, email, senha } });
  }

  const atualizarUsuario = useCallback((user, requestToken) => {
    const perfil = validarPerfil(user);
    if (token.current === requestToken) setSession({ state: 'authenticated', user: perfil });
    return perfil;
  }, []);

  const refreshProfile = useCallback(async () => {
    const requestToken = token.current;
    return atualizarUsuario(await api('/api/usuarios/me'), requestToken);
  }, [api, atualizarUsuario]);

  async function saveProfile({ nome, email }) {
    const requestToken = token.current;
    const path = `/api/usuarios/${session.user.id_usuarios}`;
    const user = await api(path, { method: 'PATCH', body: { nome, email } });
    return atualizarUsuario(user, requestToken);
  }

  return (
    <SessionContext.Provider value={{ ...session, api, login, logout, register, restore, refreshProfile, saveProfile }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useAuth() {
  return useContext(SessionContext);
}