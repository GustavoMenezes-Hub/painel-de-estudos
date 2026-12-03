import { createContext,useCallback,useContext,useEffect,useState } from 'react';
import { api,tokenStorage } from '../services/api';

const AuthContext=createContext(null);
export function AuthProvider({children}){
 const [avisoSaida, setAvisoSaida] = useState(null);
 const [user,setUser]=useState(null); const [checking,setChecking]=useState(true);
 const logout=useCallback((aviso = null) => { tokenStorage.clear(); setAvisoSaida(aviso); setUser(null); }, []);
 const refresh=useCallback(async()=>{if(!tokenStorage.get()){setUser(null);return} try{setUser(await api('/api/usuarios/me'))}catch(e){if(!tokenStorage.get())setUser(null);throw e}},[]);
 const login=useCallback(async(email,password)=>{const session=await api('/api/login',{method:'POST',body:JSON.stringify({email,senha:password})});tokenStorage.set(session.access_token);setUser(session.usuario)},[]);
 useEffect(()=>{refresh().catch(()=>{}).finally(()=>setChecking(false));const expired=()=>setUser(null);window.addEventListener('session:expired',expired);return()=>window.removeEventListener('session:expired',expired)},[refresh]);
 return <AuthContext.Provider value={{user,checking,login,logout,refresh,avisoSaida,setAvisoSaida}}>{children}</AuthContext.Provider>
}
export function useAuth(){const value=useContext(AuthContext);if(!value)throw new Error('useAuth deve ser usado dentro de AuthProvider');return value}
