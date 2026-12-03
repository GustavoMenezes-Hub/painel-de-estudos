import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { minutosValidos, usePreferencias } from '../contexts/PreferenciasContext';
import { Feedback } from './Feedback';
import { FormField } from './FormField';
import { Seletor } from './CamposEstudo';

export function PreferenciasForm() {
  const { preferencias, salvar } = usePreferencias();
  const [tema, setTema] = useState(preferencias.tema);
  const [foco, setFoco] = useState(String(preferencias.foco));
  const [pausa, setPausa] = useState(String(preferencias.pausa));
  const [mensagem, setMensagem] = useState(null);

  function gravar(event) {
    event.preventDefault();
    if (!foco || !pausa || !minutosValidos(Number(foco), 1) || !minutosValidos(Number(pausa), 0)) {
      setMensagem({ tipo: 'error', texto: 'Informe minutos inteiros. O foco começa em 1 minuto e a pausa pode ser zero.' });
      return;
    }
    try {
      salvar({ tema, foco: Number(foco), pausa: Number(pausa) });
      setMensagem({ tipo: 'success', texto: 'Preferências salvas neste navegador.' });
    } catch {
      setMensagem({ tipo: 'error', texto: 'O navegador não conseguiu salvar as preferências.' });
    }
  }

  return <form className="panel preferencias" onSubmit={gravar} onChange={() => setMensagem(null)}>
    <div className="panel__heading"><span className="panel__icon"><SlidersHorizontal /></span>
      <div><h2>Preferências</h2><p>Escolha o tema e os tempos iniciais das novas sessões Pomodoro.</p></div>
    </div>
    <Seletor label="Tema" value={tema} onChange={(e) => setTema(e.target.value)}>
      <option value="claro">Claro</option><option value="escuro">Escuro</option>
    </Seletor>
    <FormField id="foco-padrao" label="Foco padrão (minutos)" type="number" required min="1" max="2147483647" step="1" value={foco} onChange={(e) => setFoco(e.target.value)} />
    <FormField id="pausa-padrao" label="Pausa padrão (minutos)" type="number" required min="0" max="2147483647" step="1" value={pausa} onChange={(e) => setPausa(e.target.value)} />
    {mensagem && <Feedback type={mensagem.tipo}>{mensagem.texto}</Feedback>}
    <button className="btn primary fit">Salvar preferências</button>
  </form>;
}
