import { Camera, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Feedback } from './Feedback';

const formatos = ['image/png', 'image/jpeg', 'image/webp'];

export function UserAvatar({ user, fotoPerfil, editable = false }) {
  const { url, temFoto, erro, erroAcao, ocupado, carregar, falhou, carregou, salvar, remover } = fotoPerfil;
  const [erroArquivo, setErroArquivo] = useState('');

  function escolher(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setErroArquivo('');
    if (file.size > 2 * 1024 * 1024) {
      setErroArquivo('Escolha uma imagem de até 2 MiB.');
    } else if (!formatos.includes(file.type)) {
      setErroArquivo('Escolha uma imagem PNG, JPEG ou WebP válida.');
    } else {
      salvar(file);
    }
  }

  const foto = <span className="user-avatar__picture">{url
    ? <img key={url} src={url} alt={'Foto de ' + user.nome} onLoad={carregou} onError={falhou} />
    : <UserRound />}</span>;
  if (!editable) return <span className="user-avatar">{foto}</span>;
  return <div className="avatar-editor">
    <label className="user-avatar user-avatar--editable">{foto}<span className="user-avatar__camera"><Camera /></span>
      <span className="user-avatar__text">{ocupado ? 'Salvando foto…' : 'Alterar foto'}</span>
      <input type="file" accept={formatos.join(',')} onChange={escolher} disabled={ocupado} />
    </label>
    {temFoto && <button type="button" className="btn secondary" disabled={ocupado} onClick={() => {
      setErroArquivo('');
      remover();
    }}>Remover foto</button>}
    {erro && <button type="button" className="btn secondary" disabled={ocupado} onClick={carregar}>Tentar carregar a foto novamente</button>}
    {(erroArquivo || erroAcao || erro) && <Feedback>{erroArquivo || erroAcao || erro}</Feedback>}
  </div>;
}
