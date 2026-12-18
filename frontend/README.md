# Painel de Estudos - Frontend

Frontend em React, JavaScript e Vite.

## Executar

1. Nesta pasta, execute `npm.cmd ci` para instalar as dependências conforme o lockfile.
2. Na raiz do projeto, execute `node dev.mjs backend` em um terminal e `node dev.mjs web` em outro. O comando `node dev.mjs` inicia também o Mobile.
3. Abra [http://localhost:5173/](http://localhost:5173/). Para encerrar os serviços, use `Ctrl+C` em seus terminais.

O Vite encaminha automaticamente chamadas `/api` para `http://127.0.0.1:3000`. A configuração do Flask e do Storage está no [guia de instalação](../docs/guia_instalacao.md).

## Estrutura compartilhada

- `src/services/api.js`: cliente HTTP, token Bearer e tratamento de erros.
- `src/contexts/AuthContext.jsx`: login, validação de sessão e logout.
- `src/routes/ProtectedRoute.jsx`: acesso às páginas autenticadas.
- `src/layouts/AppLayout.jsx`: navegação, cabeçalho e área de conteúdo.
- `src/pages`: telas públicas e autenticadas.
- `src/components`: campos, avisos e componentes reutilizáveis.
- `src/styles`: estilos globais, temas e ajustes compartilhados.
