import { BookMarked,CalendarDays,ChevronDown,FileText,LayoutDashboard,LogOut,LockKeyhole,Menu,Timer,UserRound,X } from 'lucide-react';
import { useRef, useState } from 'react';
import { NavLink,Outlet,useLocation,useNavigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { UserAvatar } from '../components/UserAvatar';
import { useAuth } from '../contexts/AuthContext';
import { useAcao, useConsulta } from '../hooks/useEstudo';
import { api } from '../services/api';
const rotaFoto = '/api/usuarios/me/foto';
const links=[['/painel','Painel',LayoutDashboard],['/materias','Matérias',BookMarked],['/entregas','Entregas',CalendarDays],['/anotacoes','Anotações',FileText],['/pomodoro','Pomodoro',Timer]];
const meta= {seguranca:['Segurança e acesso','Gerencie sua senha de acesso.'],painel:['Painel','Acompanhe seu progresso e seus próximos passos.'],materias:['Matérias','Organize as disciplinas do seu curso.'],entregas:['Entregas','Acompanhe prazos e atividades.'],anotacoes:['Anotações','Registre e revise o que aprendeu.'],pomodoro:['Pomodoro','Mantenha o foco em cada sessão.'],perfil:['Meu perfil','Gerencie seus dados e sua conta.']};
export function AppLayout(){const [open,setOpen]=useState(false);const {user,logout}=useAuth();const nav=useNavigate();const key=useLocation().pathname.split('/')[1]||'painel';const [title,subtitle]=meta[key]||['Painel de Estudos',''];const exit=()=>{logout();nav('/entrar',{replace:true})};
  const foto = useConsulta(rotaFoto);
  const acaoFoto = useAcao();
  const tentativa = useRef(null);
  const [imagemIndisponivel, setImagemIndisponivel] = useState(false);
  const url = foto.dados?.url;

  function carregarFoto() {
    tentativa.current = null;
    setImagemIndisponivel(false);
    foto.recarregar();
  }

  const fotoPerfil = {
    url: imagemIndisponivel ? null : url,
    temFoto: Boolean(url),
    erro: foto.erro?.message || (imagemIndisponivel ? 'Não foi possível exibir a foto.' : null),
    erroAcao: acaoFoto.erro?.message,
    ocupado: acaoFoto.ocupado,
    carregar: carregarFoto,
    carregou: () => { tentativa.current = null; },
    falhou() {
      const anterior = tentativa.current;
      if (anterior === foto.dados) return;
      tentativa.current = foto.dados;
      if (anterior) setImagemIndisponivel(true);
      else foto.recarregar();
    },
    salvar(file) {
      const body = new globalThis.FormData();
      body.append('foto', file);
      acaoFoto.executar(() => api(rotaFoto, { method: 'PUT', body }), carregarFoto);
    },
    remover() {
      acaoFoto.executar(() => api(rotaFoto, { method: 'DELETE' }), carregarFoto);
    },
  };

  return <div className="app-shell"><aside className={`sidebar ${open?'is-open':''}`}><div className="sidebar__top"><Brand light/><button className="icon-btn sidebar__close" onClick={()=>setOpen(false)} aria-label="Fechar menu"><X/></button></div><nav aria-label="Navegação principal">{links.map(([to,label,Icon])=><NavLink key={to} to={to} onClick={()=>setOpen(false)} className={({isActive})=>isActive?'active':''}><Icon size={22}/>{label}</NavLink>)}</nav><div className="sidebar__bottom"><NavLink to="/perfil" onClick={()=>setOpen(false)} className={({isActive})=>isActive?'active':''}><UserRound size={22}/>Meu perfil</NavLink><NavLink to="/seguranca" onClick={()=>setOpen(false)} className={({isActive})=>isActive?'active':''}><LockKeyhole size={22}/>Segurança e acesso</NavLink><button onClick={exit}><LogOut size={22}/>Sair</button></div></aside>{open&&<button className="backdrop" onClick={()=>setOpen(false)} aria-label="Fechar menu"/>}<main className="main"><header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setOpen(true)} aria-label="Abrir menu"><Menu/></button><div className="topbar__title"><h1>{title}</h1><p>{subtitle}</p></div><NavLink to="/perfil" className="account"><UserAvatar user={user} fotoPerfil={fotoPerfil}/><span><strong>{user?.nome}</strong><small>{user?.email}</small></span><ChevronDown size={17}/></NavLink></header><section className="content"><Outlet context={{ fotoPerfil }}/></section></main></div>}
