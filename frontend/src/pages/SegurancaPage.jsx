import { useEffect, useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api, conferirSenhaAtual, tokenStorage } from '../services/api';
import { Feedback } from '../components/Feedback';
import { FormField } from '../components/FormField';

export function SegurancaPage() {
  const { user, logout } = useAuth();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const pedido = useRef(null);
  useEffect(() => () => pedido.current?.abort(), []);

  async function alterar(event) {
    event.preventDefault();
    if (pedido.current) return;
    if (!atual) return setErro('Informe a senha atual.');
    const tamanho = Array.from(nova).length;
    if (tamanho < 8 || tamanho > 128) return setErro('A nova senha precisa ter entre 8 e 128 caracteres.');
    if (/[\u0000\uD800-\uDFFF]/u.test(nova)) return setErro('A nova senha contém caracteres inválidos.');
    if (nova !== confirmacao) return setErro('A confirmação precisa ser igual à nova senha.');

    const tokenOriginal = tokenStorage.get();
    const controller = new AbortController();
    pedido.current = controller;
    setOcupado(true);
    setErro('');
    try {
      await conferirSenhaAtual(user, atual, controller.signal);
      if (controller.signal.aborted) return;
      if (!tokenOriginal || tokenStorage.get() !== tokenOriginal) throw new Error('A sessão mudou. Entre novamente para alterar a senha.');
      await api('/api/usuarios/' + user.id_usuarios, { method: 'PATCH', body: JSON.stringify({ senha: nova }) });
      if (tokenStorage.get() === tokenOriginal) {
        logout('Senha alterada. Entre novamente com sua nova senha.');
      }
    } catch (falha) {
      if (!controller.signal.aborted) setErro(falha.message);
    } finally {
      pedido.current = null;
      if (!controller.signal.aborted) setOcupado(false);
    }
  }

  return <form className="panel seguranca" onSubmit={alterar} noValidate>
    <div className="panel__heading"><span className="panel__icon"><LockKeyhole /></span>
      <div><h2>Alterar senha</h2><p>Após salvar, entre novamente com sua nova senha.</p></div>
    </div>
    <fieldset disabled={ocupado}>
      <FormField id="senha-atual" label="Senha atual" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} />
      <FormField id="nova-senha" label="Nova senha" type="password" autoComplete="new-password" hint="Use de 8 a 128 caracteres." value={nova} onChange={(e) => setNova(e.target.value)} />
      <FormField id="confirmar-senha" label="Confirmar nova senha" type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
      {erro && <Feedback>{erro}</Feedback>}
      <button className="btn primary fit">{ocupado ? 'Alterando…' : 'Alterar senha'}</button>
    </fieldset>
  </form>;
}
