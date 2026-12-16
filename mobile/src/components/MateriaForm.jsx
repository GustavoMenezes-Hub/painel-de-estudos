import { useFocusEffect, usePreventRemove } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Button, Card, Field, Heading, Notice } from './ui.jsx';

function textoInvalido(texto) {
  return texto.includes('\0') || /[\uD800-\uDFFF]/u.test(texto);
}

export function MateriaForm({ materia, onSave, onCancel }) {
  const { api } = useAuth();
  const requisicao = useRef(null);
  const [nome, setNome] = useState(materia?.nome ?? '');
  const [descricao, setDescricao] = useState(materia?.descricao ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const cancelar = useCallback(() => {
    if (!requisicao.current) onCancel();
  }, [onCancel]);

  usePreventRemove(Boolean(materia), cancelar);
  useEffect(() => () => requisicao.current?.abort(), []);

  useFocusEffect(useCallback(() => {
    const voltar = BackHandler.addEventListener('hardwareBackPress', () => {
      cancelar();
      return true;
    });
    return () => voltar.remove();
  }, [cancelar]));

  async function salvar() {
    if (requisicao.current) return;

    const nomeLimpo = nome.trim();
    if (!nomeLimpo || [...nomeLimpo].length > 100) {
      setErro('Informe um nome com 1 a 100 caracteres.');
      return;
    }
    if ([...descricao].length > 2000) {
      setErro('A descrição deve ter até 2.000 caracteres.');
      return;
    }
    if (textoInvalido(nome) || textoInvalido(descricao)) {
      setErro('Remova os caracteres inválidos do nome ou da descrição.');
      return;
    }

    const controller = new AbortController();
    requisicao.current = controller;
    setErro('');
    setSalvando(true);

    try {
      const destino = materia ? `/api/materias/${materia.id_materias}` : '/api/materias';
      const atualizada = await api(destino, {
        method: materia ? 'PUT' : 'POST',
        body: { nome: nomeLimpo, descricao: descricao.trim() || null },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!Number.isInteger(atualizada?.id_materias) || typeof atualizada.nome !== 'string' ||
          (materia && atualizada.id_materias !== materia.id_materias)) {
        throw new Error('A API devolveu dados inválidos para esta matéria.');
      }
      onSave(atualizada);
    } catch (error) {
      if (!controller.signal.aborted) {
        setErro(error instanceof Error ? error.message : 'Não foi possível salvar a matéria.');
      }
    } finally {
      if (!controller.signal.aborted) {
        requisicao.current = null;
        setSalvando(false);
      }
    }
  }

  return (
    <Card>
      <Heading>{materia ? 'Editar matéria' : 'Nova matéria'}</Heading>
      <Notice>{erro}</Notice>
      <Field label="Nome" value={nome} onChangeText={setNome} editable={!salvando} />
      <Field label="Descrição (opcional)" value={descricao} onChangeText={setDescricao}
        multiline editable={!salvando} />
      <Button title="Salvar matéria" onPress={salvar} busy={salvando} />
      <Button title="Cancelar" variant="secondary" onPress={cancelar} disabled={salvando} />
    </Card>
  );
}
