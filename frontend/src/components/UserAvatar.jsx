import { Camera, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Feedback } from './Feedback';

const formatos = ['image/png', 'image/jpeg', 'image/webp'];

function lerFoto(chave) {
  try { return localStorage.getItem(chave); } catch { return null; }
}

async function lerArquivo(file) {
  if (file.size > 2 * 1024 * 1024) throw new Error('Escolha uma imagem de até 2 MiB.');
  const invalido = 'Escolha uma imagem PNG, JPEG ou WebP válida.';
  if (!formatos.includes(file.type)) throw new Error(invalido);
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const prefixo = (...valores) => valores.every((valor, i) => valor === bytes[i]);
  const webp = String.fromCharCode(...bytes);
  const valido = {
    'image/png': prefixo(137, 80, 78, 71, 13, 10, 26, 10),
    'image/jpeg': prefixo(255, 216, 255),
    'image/webp': webp.startsWith('RIFF') && webp.slice(8) === 'WEBP',
  };
  if (!valido[file.type]) throw new Error(invalido);
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reader.onabort = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
  const imagem = new window.Image();
  imagem.src = url;
  try { await imagem.decode(); } catch { throw new Error(invalido); }
  return url;
}

export function UserAvatar({ user, editable = false }) {
  const chave = 'painel_estudos_avatar_' + user.id_usuarios;
  const [src, setSrc] = useState(() => lerFoto(chave));
  const [erro, setErro] = useState('');
  const versao = useRef(0);

  useEffect(() => {
    function atualizar(event) {
      if (event.detail?.chave === chave) setSrc(event.detail.src);
    }
    window.addEventListener('avatar:changed', atualizar);
    return () => { versao.current++; window.removeEventListener('avatar:changed', atualizar); };
  }, [chave]);

  async function escolher(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const pedido = ++versao.current;
    setErro('');
    try {
      const url = await lerArquivo(file);
      if (pedido !== versao.current) return;
      try { localStorage.setItem(chave, url); } catch { throw new Error('Não foi possível armazenar a foto neste navegador. A foto anterior foi preservada.'); }
      setSrc(url);
      window.dispatchEvent(new CustomEvent('avatar:changed', { detail: { chave, src: url } }));
    } catch (falha) {
      if (pedido === versao.current) setErro(falha.message || 'Não foi possível ler a imagem.');
    }
  }

  const foto = <span className="user-avatar__picture">{src ? <img src={src} alt={'Foto de ' + user.nome} /> : <UserRound />}</span>;
  if (!editable) return <span className="user-avatar">{foto}</span>;
  return <div className="avatar-editor">
    <label className="user-avatar user-avatar--editable">{foto}<span className="user-avatar__camera"><Camera /></span>
      <span className="user-avatar__text">Alterar foto</span><input type="file" accept={formatos.join(',')} onChange={escolher} />
    </label>
    {erro && <Feedback>{erro}</Feedback>}
  </div>;
}
