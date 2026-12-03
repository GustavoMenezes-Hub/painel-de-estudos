import { useState } from 'react';
import { usePreferencias } from '../contexts/PreferenciasContext';
import { metaValida } from '../utils/progressoEstudos';
import { duracao } from '../utils/estatisticasMaterias';
import { Feedback } from './Feedback';
import { Seletor } from './CamposEstudo';

function ConfigurarMeta({ periodoAtual, total, salvar, fechar }) {
  const [periodo, escolher] = useState(periodoAtual);
  const [horas, definirHoras] = useState(String(Math.floor(total / 60)));
  const [minutos, definirMinutos] = useState(String(total % 60));
  const [erro, informar] = useState('');
  function trocar(valor) {
    escolher(valor);
    const sugestao = valor === periodoAtual ? total : valor === 'semanal' ? 600 : 120;
    definirHoras(String(Math.floor(sugestao / 60)));
    definirMinutos(String(sugestao % 60));
    informar('');
  }
  function confirmar(event) {
    event.preventDefault();
    const quantidade = Number(horas) * 60 + Number(minutos);
    if (periodo !== 'desativada' && (!/^\d+$/.test(horas) || !/^\d+$/.test(minutos) ||
      Number(minutos) >= 60 || !metaValida(periodo, quantidade))) {
      informar('Informe horas e minutos inteiros, com duração de 1 minuto a ' + (periodo === 'diaria' ? '24' : '168') + ' horas.');
      return;
    }
    if (periodoAtual !== 'desativada' && periodoAtual !== periodo &&
      !window.confirm(periodo === 'desativada' ? 'Desativar a meta de foco?' :
        'Substituir a meta atual pela meta ' + (periodo === 'semanal' ? 'semanal' : 'diária') + ' de ' + duracao(quantidade) + '?')) return;
    try {
      salvar({ metaFocoPeriodo: periodo, metaFocoMinutos: periodo === 'desativada' ? 120 : quantidade });
      fechar();
    } catch { informar('Não foi possível salvar a meta nas preferências deste navegador.'); }
  }
  return <form className="painel-meta-form" onSubmit={confirmar}>
    <Seletor label="Periodicidade" value={periodo} onChange={e => trocar(e.target.value)}>
      <option value="desativada">Desativada</option><option value="diaria">Diária</option><option value="semanal">Semanal</option>
    </Seletor>
    {periodo !== 'desativada' && <div className="painel-duracao">
      <label>Horas<input type="number" required min="0" max={periodo === 'diaria' ? 24 : 168} step="1" value={horas} onChange={e => definirHoras(e.target.value)} /></label>
      <label>Minutos<input type="number" required min="0" max="59" step="1" value={minutos} onChange={e => definirMinutos(e.target.value)} /></label>
    </div>}
    {erro && <Feedback>{erro}</Feedback>}
    <div className="painel-page__atalhos"><button className="btn primary">Salvar meta</button>
      <button className="btn secondary" type="button" onClick={fechar}>Cancelar</button></div>
  </form>;
}

export function MetaFoco({ progresso, erroHistorico }) {
  const { preferencias, salvar, erroLeitura } = usePreferencias();
  const [editando, editar] = useState(false);
  const { metaFocoPeriodo: periodo, metaFocoMinutos: meta } = preferencias;
  const diario = periodo === 'diaria';
  const acumulado = diario ? progresso?.diario : progresso?.semanal;
  return <section className="painel-page__pendencias" aria-label="Meta de foco">
    <h2>Meta de foco</h2>
    {erroLeitura && <Feedback>{erroLeitura}</Feedback>}
    {periodo === 'desativada' ? <p>Meta de tempo desativada.</p> : <>
      <p>Meta {diario ? 'diária' : 'semanal'} de <strong>{duracao(meta)}</strong></p>
      {progresso ? <>
        <p>{duracao(acumulado)} de foco em sessões concluídas {diario ? 'hoje' : 'nesta semana'}.</p>
        <p>{(100 * acumulado / meta).toLocaleString('pt-BR', {maximumFractionDigits:1})}% da meta</p>
        <progress max={meta} value={Math.min(meta, acumulado)} aria-label="Progresso da meta de foco" />
        <p>{acumulado >= meta ? 'Meta de foco atingida!' : 'Tempo restante: ' + duracao(meta - acumulado) + '.'}</p>
      </> : <p role="status">{erroHistorico ? 'Progresso indisponível.' : 'Carregando progresso…'}</p>}
    </>}
    {editando ? <ConfigurarMeta key={periodo + meta} periodoAtual={periodo} total={meta} salvar={salvar} fechar={() => editar(false)} /> :
      <button type="button" className="btn secondary fit" onClick={() => editar(true)}>Configurar meta</button>}
  </section>;
}
