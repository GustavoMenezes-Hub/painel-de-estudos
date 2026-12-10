import { useId } from 'react';
import { Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EstadoConsulta } from './CamposEstudo';
import { MarcaMateria } from './IdentidadeMateria';
import { linkParaEstudar, linkParaRevisao, resumoDaRevisao } from '../utils/anotacoes';
import { previa } from '../utils/estudo';
import '../styles/estudo.css';

export function RevisaoAnotacoes({ consulta, nomes, idMateria, className }) {
  const titulo = useId();
  const resumo = consulta.dados && resumoDaRevisao(consulta.dados, nomes, idMateria);
  return (
    <section className={`revisao-anotacoes ${className}`} aria-labelledby={titulo}>
      <h2 id={titulo}>Revisar anotações</h2>
      <EstadoConsulta consulta={consulta} carregando="Carregando anotações para revisão…" />
      {resumo && <>
        <p>{resumo.total === 1 ? '1 anotação pendente de revisão' : `${resumo.total} anotações pendentes de revisão`}</p>
        {resumo.total === 0 ? <p>Nenhuma anotação para revisar.</p> : (
          <ul className="revisao-anotacoes__lista">
            {resumo.previas.map(nota => (
              <li key={nota.id_anotacoes}>
                <div>
                  <h3><MarcaMateria id={nota.id_materias} /> {nomes.get(nota.id_materias) ?? 'Matéria #' + nota.id_materias}</h3>
                  <p>{previa(nota.texto.trim().replace(/\s+/g, ' '))}</p>
                </div>
                <Link className="estudo-link" to={linkParaEstudar(nota)}>
                  <Timer size={16} aria-hidden="true" /> Estudar esta anotação
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>}
      <Link className="estudo-link" to={linkParaRevisao(idMateria)}>Ver todas para revisão</Link>
    </section>
  );
}
