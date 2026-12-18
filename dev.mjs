import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('.', import.meta.url));
const windows = process.platform === 'win32';
const python = join(raiz, '.venv', windows ? 'Scripts/python.exe' : 'bin/python');
const vite = join(raiz, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js');
const expo = join(raiz, 'mobile', 'node_modules', 'expo', 'bin', 'cli');

const servicos = {
  backend: {
    nome: 'Backend', pasta: 'backend', executavel: python, entrada: python,
    args: ['-B', '-m', 'flask', '--app', 'src.app:app', 'run', '--host', '0.0.0.0', '--port', '3000', '--no-reload', '--no-debugger'],
    host: '0.0.0.0', porta: 3000, endereco: 'http://127.0.0.1:3000/apidocs/',
  },
  web: {
    nome: 'Web', pasta: 'frontend', executavel: process.execPath, entrada: vite,
    args: [vite, '--host', '127.0.0.1', '--port', '5173', '--strictPort'],
    host: '127.0.0.1', porta: 5173, endereco: 'http://127.0.0.1:5173/',
  },
  mobile: {
    nome: 'Mobile', pasta: 'mobile', executavel: process.execPath, entrada: expo,
    args: [expo, 'start', '--lan', '--go', '--port', '8081'],
    host: '0.0.0.0', porta: 8081, endereco: 'Expo Go (QR code na porta 8081)',
  },
};

const opcao = process.argv[2] ?? 'todos';
if (opcao === '--help' || !Object.hasOwn(servicos, opcao) && opcao !== 'todos') {
  console.log('Uso: node dev.mjs [backend|web|mobile|todos]');
  process.exit(opcao === '--help' ? 0 : 1);
}
const selecionados = opcao === 'todos' ? Object.values(servicos) : [servicos[opcao]];

function portasEmUsoNoWindows() {
  const resultado = spawnSync('netstat.exe', ['-an'], { encoding: 'utf8', windowsHide: true });
  if (resultado.status !== 0) throw new Error('Não foi possível consultar as portas em uso no Windows.');
  const portas = new Set();
  for (const linha of resultado.stdout.split(/\r?\n/)) {
    const [protocolo, local, remoto] = linha.trim().split(/\s+/);
    // Um listener TCP tem a porta remota zero, independentemente do idioma do Windows.
    if (protocolo === 'TCP' && remoto?.endsWith(':0')) portas.add(Number(local.split(':').at(-1)));
  }
  return portas;
}

function verificarPorta({ host, porta, nome }) {
  return new Promise((resolve, reject) => {
    const teste = createServer();
    teste.once('error', () => reject(new Error(`${nome}: porta ${porta} indisponível. Confira se já existe um servidor aberto.`)));
    teste.listen({ host, port: porta, exclusive: true }, () => teste.close(resolve));
  });
}

try {
  // No Windows, um bind em 0.0.0.0 pode coexistir com um listener em endereço específico.
  const emUso = windows ? portasEmUsoNoWindows() : new Set();
  for (const servico of selecionados) {
    if (!existsSync(servico.entrada)) {
      throw new Error(`${servico.nome}: ambiente ou dependências ausentes. Consulte docs/guia_instalacao.md.`);
    }
    if (emUso.has(servico.porta)) {
      throw new Error(`${servico.nome}: porta ${servico.porta} indisponível. Confira se já existe um servidor aberto.`);
    }
    await verificarPorta(servico);
  }
} catch (erro) {
  console.error(erro.message);
  process.exit(1);
}

// O Flask lê o .env da raiz. Vite e Expo conservam os próprios diretórios e configurações.
const ambienteClientes = Object.fromEntries(Object.entries(process.env).filter(([nome]) =>
  !/^(DATABASE_URL|SECRET_KEY|PGPASSWORD|SUPABASE_.*)$/i.test(nome)));
const processos = new Map();
let encerrando = false;

function encerrar(codigo) {
  if (encerrando) return;
  encerrando = true;
  process.exitCode = codigo;
  console.log('\nEncerrando os serviços iniciados por este comando...');
  for (const [filho, servico] of processos) {
    if (filho.exitCode !== null || filho.signalCode !== null || !filho.pid) continue;
    // No Windows, encerra também a árvore de processos (Metro, workers e similares).
    if (windows) {
      const resultado = spawnSync('taskkill.exe', ['/PID', String(filho.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      if (resultado.status !== 0) filho.kill();
    } else {
      filho.kill('SIGTERM');
    }
    console.log(`[${servico.nome}] encerrando`);
  }
}

process.on('SIGINT', () => encerrar(130));
process.on('SIGTERM', () => encerrar(143));
if (windows) process.on('SIGBREAK', () => encerrar(130));

for (const servico of selecionados) {
  const interativo = selecionados.length === 1 || servico === servicos.mobile;
  console.log(`[${servico.nome}] iniciando — ${servico.endereco}`);
  const filho = spawn(servico.executavel, servico.args, {
    cwd: join(raiz, servico.pasta),
    env: servico === servicos.backend ? process.env : ambienteClientes,
    stdio: interativo ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });
  processos.set(filho, servico);
  if (!interativo) {
    for (const [fluxo, saida] of [[filho.stdout, process.stdout], [filho.stderr, process.stderr]]) {
      createInterface({ input: fluxo }).on('line', linha => saida.write(`[${servico.nome}] ${linha}\n`));
    }
  }
  filho.once('error', () => {
    console.error(`[${servico.nome}] não foi possível iniciar o processo.`);
    encerrar(1);
  });
  filho.once('exit', (codigo, sinal) => {
    processos.delete(filho);
    console.log(`[${servico.nome}] processo finalizado (${codigo ?? sinal})`);
    if (!encerrando) encerrar(codigo ?? 1);
  });
}
console.log('Pressione Ctrl+C para encerrar. No modo conjunto, o terminal interativo é o do Expo.');
