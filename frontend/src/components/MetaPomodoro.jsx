import { useState } from 'react';
import { usePreferencias } from '../contexts/PreferenciasContext';
import { Seletor } from './CamposEstudo';
import { Feedback } from './Feedback';

export function MetaPomodoro({ indicadores }) {
  const { preferencias, salvar } = usePreferencias();
  const { metaAtiva, metaDiaria } = preferencias;
  const [erro, informar] = useState('');
  function configurar(campos) {
    try { salvar(campos); informar(''); }
    catch { informar('Não foi possível guardar a preferência neste navegador.'); }
  }
  const faltam = indicadores && Math.max(0, metaDiaria - indicadores.concluidasHoje);
  return <section className="estudo-card estudo-form" aria-label="Progresso de estudo">
    <label><input type="checkbox" checked={metaAtiva} onChange={e => configurar({metaAtiva:e.target.checked})} /> Meta diária de sessões</label>
    {metaAtiva && <Seletor label="Sessões por dia" value={metaDiaria} onChange={e => configurar({metaDiaria:Number(e.target.value)})}>
        {Array.from({length:50}, (_, i) => <option key={i} value={i+1}>{i+1}</option>)}
      </Seletor>}
    {erro && <Feedback>{erro}</Feedback>}
    {indicadores && <>
      {metaAtiva && <div><p>{indicadores.concluidasHoje} de {metaDiaria} sessões concluídas hoje</p>
        <progress aria-label="Progresso da meta diária" max={metaDiaria} value={Math.min(metaDiaria, indicadores.concluidasHoje)} />
        <p>{faltam === 0 ? 'Meta diária concluída!' : faltam === 1 ? 'Falta 1 sessão para alcançar sua meta.' : 'Faltam '+faltam+' sessões para alcançar sua meta.'}</p></div>}
      <p>{indicadores.sequencia === 0 ? 'Nenhuma sessão concluída em sequência.' :
        indicadores.sequencia + (indicadores.sequencia === 1 ? ' sessão concluída em sequência.' : ' sessões concluídas em sequência.')}
        <br /><small>Contagem a partir da sessão mais recente, até a primeira não concluída.</small></p>
    </>}
  </section>;
}
