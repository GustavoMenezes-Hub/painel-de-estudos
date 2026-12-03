import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { anotacoesUrl, atualizarCamposNota } from '../services/estudo';
import { camposNota, chaveRascunho, diferencas, validarNota } from '../utils/anotacoes';

function persistivel(nota) {
  return { ...camposNota(nota), texto: nota.texto.trim() };
}

export function useAutoSalvarAnotacao(conta, nota, materias, aoConfirmar) {
  const [chave] = useState(() => chaveRascunho(conta, nota.id_anotacoes));
  const [rascunho, definir] = useState(() => camposNota(nota));
  const [recuperacao, oferecer] = useState(() => {
    try {
      const local = JSON.parse(window.sessionStorage.getItem(chave));
      if (typeof local?.texto === 'string' && Object.keys(diferencas(local, nota)).length) return local;
    } catch { /* A escrita também verifica se o armazenamento está disponível. */ }
    return null;
  });
  const [estado, status] = useState('Salvo');
  const [erro, informar] = useState('');
  const [falhaLocal, avisarLocal] = useState(false);
  const [fila] = useState(() => ({ atual: camposNota(nota), base: camposNota(nota), revisao: 0,
    timer: null, envio: null, incerta: false, ativa: true, pausada: false, prazo: 0 }));
  const opcoes = useRef({ materias, aoConfirmar });
  useEffect(() => { opcoes.current = { materias, aoConfirmar }; }, [materias, aoConfirmar]);
  useEffect(() => {
    fila.ativa = true;
    return () => { fila.ativa = false; window.clearTimeout(fila.timer); };
  }, [fila]);

  function guardar(valor) {
    try {
      if (valor) window.sessionStorage.setItem(chave, JSON.stringify(valor));
      else window.sessionStorage.removeItem(chave);
      avisarLocal(false);
    } catch { avisarLocal(true); }
  }
  function programar() {
    window.clearTimeout(fila.timer);
    if (fila.pausada) return;
    fila.timer = window.setTimeout(salvar, Math.max(0, fila.prazo - Date.now()));
  }
  function alterar(nova) {
    fila.revisao++;
    fila.atual = nova;
    definir(nova);
    guardar(nova);
    informar('');
    status(fila.envio ? 'Salvando...' : 'Alterações pendentes');
    fila.prazo = Date.now() + 800;
    programar();
  }

  async function gravar() {
    const revisao = fila.revisao;
    const enviada = persistivel(fila.atual);
    const intencao = diferencas(enviada, fila.base);
    try {
      if (fila.incerta) {
        const remota = await api(anotacoesUrl + '/' + nota.id_anotacoes);
        if (!fila.ativa) return false;
        // Reconcilia os campos do envio ambíguo, inclusive se o usuário
        // desfez sua digitação antes de tentar novamente.
        const anterior = fila.base;
        fila.base = camposNota(remota);
        for (const campo of Object.keys(fila.base)) {
          if (!(campo in fila.incerta) && !(campo in intencao) && fila.atual[campo] === anterior[campo]) {
            fila.atual = { ...fila.atual, [campo]: remota[campo] };
          }
        }
        definir(fila.atual);
        opcoes.current.aoConfirmar(remota);
        fila.incerta = false;
      }
      if (revisao !== fila.revisao) return false;
      const campos = diferencas(persistivel(fila.atual), fila.base);
      if (Object.keys(campos).length) {
        fila.incerta = campos;
        const resposta = await atualizarCamposNota(nota.id_anotacoes, campos);
        if (!fila.ativa) return false;
        fila.incerta = false;
        fila.base = camposNota(resposta);
        opcoes.current.aoConfirmar(resposta);
      }
      if (revisao !== fila.revisao) return false;
      guardar(null);
      status('Salvo');
      return true;
    } catch (e) {
      if (!fila.ativa) return false;
      if (e.status >= 400 && e.status < 500) fila.incerta = false;
      informar(e.status === 409 ? 'Há sessões vinculadas. Restaure a matéria anterior para salvar o texto.'
        : e.status === 404 ? 'Anotação indisponível. Copie o texto para recuperá-lo.' : e.message);
      status('Erro ao salvar');
      return false;
    }
  }

  async function salvar() {
    window.clearTimeout(fila.timer);
    if (fila.envio) return fila.envio;
    const aviso = validarNota(fila.atual, opcoes.current.materias);
    if (aviso) { informar(aviso); status('Alterações pendentes'); return false; }
    const revisao = fila.revisao;
    informar('');
    status('Salvando...');
    fila.envio = Promise.resolve().then(gravar);
    try { return await fila.envio; }
    finally {
      fila.envio = null;
      if (fila.ativa && revisao !== fila.revisao) {
        status('Alterações pendentes');
        programar();
      }
    }
  }

  function pausar(pausada) {
    fila.pausada = pausada;
    if (pausada) window.clearTimeout(fila.timer);
    else if (estado === 'Alterações pendentes' && !fila.envio && !erro) programar();
  }
  function descartar() {
    window.clearTimeout(fila.timer);
    guardar(null);
    oferecer(null);
  }
  return { rascunho, estado, erro, falhaLocal, recuperacao, salvar, alterar, descartar, pausar,
    recuperar() { alterar(camposNota(recuperacao)); oferecer(null); },
    pendente: estado !== 'Salvo', enviando: estado === 'Salvando...' };
}
