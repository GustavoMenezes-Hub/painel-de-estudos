import { useState } from 'react';
import { Feedback } from './Feedback';
import { FormField } from './FormField';

import { cores, MarcaMateria, nomesIcones, useIdentidades } from './IdentidadeMateria';
import { Seletor } from './CamposEstudo';

export function MateriaForm({ titulo, materia, onSave, onCancel }) {
  const { obter } = useIdentidades();
  const [aparencia, setAparencia] = useState(() => obter(materia?.id_materias));
  const [nome, setNome] = useState(materia?.nome ?? '');
  const [descricao, setDescricao] = useState(materia?.descricao ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erroFormulario, setErroFormulario] = useState('');

  async function salvar(event) {
    event.preventDefault();
    if (salvando) return;

    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErroFormulario('Informe o nome da matéria.');
      return;
    }

    setSalvando(true);
    setErroFormulario('');
    try {
      await onSave({ nome: nomeLimpo, descricao: descricao.trim() || null }, aparencia);
    } catch (erro) {
      setErroFormulario(erro instanceof Error ? erro.message : 'Não foi possível salvar a matéria.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="materias-page__form" aria-label={titulo} onSubmit={salvar}>
      {erroFormulario && <Feedback>{erroFormulario}</Feedback>}
      <FormField
        id="materia-nome"
        label="Nome"
        value={nome}
        onChange={(event) => setNome(event.target.value)}
        required
        maxLength={100}
        disabled={salvando}
        autoFocus
      />
      <div className="field">
        <label htmlFor="materia-descricao">Descrição (opcional)</label>
        <textarea
          id="materia-descricao"
          value={descricao}
          onChange={(event) => setDescricao(event.target.value)}
          rows={3}
          maxLength={2000}
          disabled={salvando}
        />
      </div>
      <fieldset className="materia-aparencia" disabled={salvando}><legend>Aparência neste navegador</legend>
        <MarcaMateria aparencia={aparencia} />
        <Seletor label="Cor" value={aparencia.cor} onChange={e => setAparencia({ ...aparencia, cor: e.target.value })}>
          {Object.entries(cores).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </Seletor>
        <Seletor label="Ícone" value={aparencia.icone} onChange={e => setAparencia({ ...aparencia, icone: e.target.value })}>
          {nomesIcones.map(nome => <option key={nome}>{nome}</option>)}
        </Seletor>
      </fieldset>
      <div className="materias-page__actions">
        <button className="btn primary" type="submit" disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar matéria'}
        </button>
        <button className="btn secondary" type="button" onClick={onCancel} disabled={salvando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
