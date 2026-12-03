import { MarcaMateria } from '../components/IdentidadeMateria';
import { useId } from 'react';
import { Feedback } from './Feedback';

export function Seletor({ label, children, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} {...props}>{children}</select>
    </div>
  );
}

export function SeletorMateria({ materias, opcaoVazia = 'Selecione uma matéria', label = 'Matéria', ...props }) {
  return (
    <div className="seletor-com-marca">{props.value && <MarcaMateria id={props.value} />}<Seletor label={label} {...props}>
      <option value="">{opcaoVazia}</option>
      {materias.map((materia) => <option key={materia.id_materias} value={materia.id_materias}>{materia.nome}</option>)}
    </Seletor></div>
  );
}

export function EstadoConsulta({ consulta, carregando }) {
  if (consulta.erro) return (
    <div className="estudo-estado">
      <Feedback>{consulta.erro.message}</Feedback>
      <button className="btn secondary" onClick={consulta.recarregar}>Tentar novamente</button>
    </div>
  );
  if (consulta.dados === undefined) return <p role="status">{carregando}</p>;
  return null;
}
