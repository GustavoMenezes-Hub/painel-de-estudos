# Painel de Estudos

## Sobre o projeto

O **Painel de Estudos** reúne informações da rotina acadêmica que costumam ficar dispersas entre calendários, listas de tarefas e anotações. Cada estudante organiza suas matérias, acompanha os prazos das entregas, registra conteúdos para revisão e usa a técnica Pomodoro para planejar períodos de foco e pausa. O sistema pode ser acessado pelo navegador ou pelo aplicativo Mobile com a mesma conta.

## Funcionalidades

O estudante pode cadastrar matérias, registrar entregas com data de vencimento e situação, organizar anotações para revisão e acompanhar sessões de foco e pausa. As sessões ficam vinculadas a uma matéria e podem ser associadas a uma anotação da mesma disciplina. A aplicação oferece temporizador Pomodoro, histórico de sessões e acompanhamento de prazos. A API também fornece `GET /api/painel/resumo`, que retorna os minutos de foco, as sessões concluídas e as entregas pendentes da conta autenticada.

Web e Mobile oferecem cadastro, login, edição dos dados pessoais, alteração de senha e gerenciamento da foto de perfil. A foto pode ser consultada, substituída ou removida pelos dois clientes. O painel Mobile apresenta os indicadores da API, os próximos prazos, as anotações pendentes de revisão e o tempo de foco dos últimos sete dias.

## Arquitetura e dados

O backend usa Python e Flask para autenticar usuários e disponibilizar uma API REST documentada com Flasgger e Swagger. O Frontend Web usa React, React Router e Vite. O aplicativo usa React Native, Expo e React Navigation. Os dois clientes utilizam a mesma API e enviam um token Bearer nas operações protegidas.

O PostgreSQL armazena as entidades **Usuário**, **Matéria**, **Entrega**, **Anotação** e **Pomodoro**. Cada matéria pertence a um usuário e reúne entregas, anotações e sessões. Uma chave estrangeira composta garante que a anotação vinculada a uma sessão pertença à mesma matéria. Consulte o [diagrama da modelagem](docs/modelagem-conceitual.png) e o [guia de instalação](docs/guia_instalacao.md#integridade-e-exclusão) para ver as regras de integridade.

O Supabase Storage guarda as fotos como objetos JPEG no bucket privado `fotos-perfil`, em `usuarios/<id_usuario>/avatar.jpg`. O Flask valida as imagens de até 2 MiB, normaliza o conteúdo e emite URLs assinadas para leitura. A configuração `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e `SUPABASE_AVATAR_BUCKET` fica no ambiente privado do backend. A chave secreta deve ficar fora do GitHub e dos frontends.

## Organização do repositório

| Caminho | Conteúdo |
| --- | --- |
| [`backend/`](backend/) | API Flask, migrations, dados de demonstração e testes. |
| [`frontend/`](frontend/) | Interface Web em React. |
| [`mobile/`](mobile/) | Aplicativo em React Native e Expo. |
| [`docs/`](docs/) | Guia de instalação e diagrama da modelagem. |

O arquivo [Atividade 1](ativ1.md) registra as decisões da primeira entrega acadêmica.

## Instalação e execução

Siga o [guia de instalação](docs/guia_instalacao.md) para preparar o ambiente Python, instalar as dependências Web e Mobile, configurar os arquivos `.env` e preparar o banco da aplicação. Depois, execute um dos comandos abaixo na raiz do repositório, pelo PowerShell ou terminal do VS Code.

| Comando | Serviço |
| --- | --- |
| `node dev.mjs backend` | Flask na porta `3000`. |
| `node dev.mjs web` | Web em [http://localhost:5173/](http://localhost:5173/). |
| `node dev.mjs mobile` | Expo Go na porta `8081`. |
| `node dev.mjs` | Backend, Web e Mobile simultaneamente. |

Use `Ctrl+C` para encerrar os serviços iniciados pelo comando. Para o Mobile, siga a [configuração da rede local](mobile/README.md#como-executar) e escaneie o QR code do Expo.

Com o Flask ativo, consulte a [documentação Swagger](http://127.0.0.1:3000/apidocs/) ou a [especificação JSON](http://127.0.0.1:3000/apispec_1.json). O [guia de testes](docs/guia_instalacao.md#testes) descreve a execução da suíte com PostgreSQL local e descartável.
