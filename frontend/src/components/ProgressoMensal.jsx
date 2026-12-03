import { duracao } from '../utils/estatisticasMaterias';

export function ProgressoMensal({ progresso }) {
  const { dias, mes, mensal } = progresso;
  const maximo = Math.max(1, ...dias.map(d => d.minutos));
  return <>
    <p className="painel-mes">{mes} · <strong>{duracao(mensal)}</strong></p>
    <p>Soma das durações de foco configuradas.</p>
    <div className="painel-grafico" aria-hidden="true">
      {dias.map(({ dia, minutos, futuro }) => <div className="painel-coluna" key={dia}
        title={'Dia ' + dia + (futuro ? ' · futuro' : ' · ' + minutos + ' min')}>
        <div className={'painel-trilho' + (futuro ? ' futuro' : '')}>
          <span style={{ height: 100 * minutos / maximo + '%' }} />
        </div>
        <small>{dia === 1 || dia % 5 === 0 ? dia : ''}</small>
      </div>)}
    </div>
    <details><summary>Consultar minutos por dia</summary>
      <table><caption>{mes}</caption><thead><tr><th scope="col">Dia</th><th scope="col">Foco configurado</th></tr></thead>
        <tbody>{dias.map(d => <tr key={d.dia}><th scope="row">{d.dia}</th>
          <td>{d.futuro ? 'Dia futuro' : d.minutos + ' min'}</td></tr>)}</tbody></table>
    </details>
  </>;
}
