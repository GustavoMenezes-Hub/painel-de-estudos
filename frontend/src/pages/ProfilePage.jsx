import { useEffect, useState } from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Feedback } from '../components/Feedback';
import { FormField } from '../components/FormField';
import { UserAvatar } from '../components/UserAvatar';
import { PreferenciasForm } from '../components/PreferenciasForm';
import { useAuth } from '../contexts/AuthContext';
import { useConsulta } from '../hooks/useEstudo';
import { api } from '../services/api';

export function ProfilePage() {
  const { user, refresh, logout } = useAuth();
  const { fotoPerfil } = useOutletContext();
  const [nome, setNome] = useState(user.nome);
  const [email, setEmail] = useState(user.email);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(false);
  const perfil = useConsulta(user.data_criacao === undefined ? '/api/usuarios/me' : null);
  const criacao = user.data_criacao ?? perfil.dados?.data_criacao;
  const dataValida = criacao && Number.isFinite(Date.parse(criacao));

  useEffect(() => { setNome(user.nome); setEmail(user.email); }, [user.nome, user.email]);

  async function save(event) {
    event.preventDefault();
    setBusy('profile');
    setMessage(null);
    try {
      await api('/api/usuarios/' + user.id_usuarios, { method: 'PATCH', body: JSON.stringify({ nome, email }) });
      await refresh();
      setMessage({ type: 'success', text: 'Seus dados foram atualizados.' });
    } catch (erro) {
      setMessage({ type: 'error', text: erro.message });
    } finally {
      setBusy('');
    }
  }

  async function remove() {
    setBusy('delete');
    try {
      await api('/api/usuarios/' + user.id_usuarios, { method: 'DELETE' });
      logout();
      location.href = '/entrar';
    } catch (erro) {
      setMessage({ type: 'error', text: erro.message });
      setConfirm(false);
      setBusy('');
    }
  }

  return <div className="profile-grid">
    {message && <div className="span-all"><Feedback type={message.type}>{message.text}</Feedback></div>}
    <form className="panel profile-data" onSubmit={save}>
      <div className="panel__heading"><div><h2>Dados pessoais</h2></div>
        <UserAvatar user={user} fotoPerfil={fotoPerfil} editable />
      </div>
      <FormField id="profile-name" label="Nome completo" value={nome} onChange={(e) => setNome(e.target.value)} />
      <FormField id="profile-email" label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <div className="data-conta"><strong>Data de criação da conta</strong>
        {dataValida ? <time dateTime={criacao}>{new Date(criacao).toLocaleDateString('pt-BR')}</time> :
          <span>{user.data_criacao === undefined && !perfil.dados && !perfil.erro ? 'Carregando…' : 'Indisponível'}</span>}
        {perfil.erro && <button className="btn secondary" type="button" onClick={perfil.recarregar}>Tentar carregar a data novamente</button>}
      </div>
      <button className="btn primary fit" disabled={!!busy}><Save size={18} />{busy === 'profile' ? 'Salvando…' : 'Salvar alterações'}</button>
    </form>
    <PreferenciasForm />
    <section className="panel danger-zone span-all">
      <div className="panel__heading"><div><h2>Excluir conta</h2><p>Essa ação é permanente. Contas com matérias cadastradas não podem ser excluídas.</p></div></div>
      <button className="btn danger fit" onClick={() => setConfirm(true)} disabled={!!busy}><Trash2 size={18} />Excluir minha conta</button>
    </section>
    {confirm && <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <span className="warning-icon"><AlertTriangle /></span><h2 id="modal-title">Excluir sua conta?</h2>
      <p>Seus dados serão removidos permanentemente. Essa ação não pode ser desfeita.</p>
      <div className="modal__actions">
        <button className="btn secondary" onClick={() => setConfirm(false)} disabled={!!busy}>Cancelar</button>
        <button className="btn danger" onClick={remove} disabled={!!busy}>{busy === 'delete' ? 'Excluindo...' : 'Sim, excluir conta'}</button>
      </div>
    </div></div>}
  </div>;
}
