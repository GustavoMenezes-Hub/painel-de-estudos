# Painel de Estudos - Frontend

Frontend em React, JavaScript e Vite.

## Executar

1. Inicie o backend Flask na porta `3000`.
2. Nesta pasta, execute `npm install`.
3. Execute `npm run dev` e abra `http://localhost:5173`.

O Vite encaminha automaticamente chamadas `/api` para `http://127.0.0.1:3000`.

## Estrutura compartilhada

- `src/services/api.js`: cliente HTTP, token Bearer e tratamento de erros.
- `src/contexts/AuthContext.jsx`: login, validação de sessão e logout.
- `src/routes/ProtectedRoute.jsx`: acesso às páginas autenticadas.
- `src/layouts/AppLayout.jsx`: navegação, cabeçalho e área de conteúdo.
- `src/pages`: telas públicas e autenticadas.
- `src/components`: campos, avisos e componentes reutilizáveis.
- `src/styles`: estilos globais, temas e ajustes compartilhados.
