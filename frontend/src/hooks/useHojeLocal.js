import { useEffect, useState } from 'react';
import { dataLocal } from '../utils/entregas';

export function useHojeLocal() {
  const [hoje, setHoje] = useState(() => dataLocal());
  useEffect(() => {
    let timer;
    function atualizar() {
      window.clearTimeout(timer);
      const agora = new Date();
      setHoje(dataLocal(agora));
      const amanha = new Date(agora);
      amanha.setHours(24, 0, 0, 0);
      timer = window.setTimeout(atualizar, amanha - agora);
    }
    atualizar();
    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('focus', atualizar);
    };
  }, []);
  return hoje;
}
