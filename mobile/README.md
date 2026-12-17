# Painel de Estudos Mobile

## Sobre o aplicativo

O Painel de Estudos Mobile é o aplicativo do projeto para acompanhar a rotina de estudos pelo celular. Ele roda separado da versão Web. Os dois usam a mesma API Flask, então quem já tem uma conta na Web pode usar o mesmo login.

## Funcionalidades implementadas

- **Conta e sessão.** Você pode se cadastrar, entrar e sair. Ao abrir o app, ele verifica o token salvo com `GET /api/usuarios/me` para restaurar a sessão. Se a API responder com 401 ou você tocar em **Sair**, o app limpa o token e volta ao Login.
- **Painel.** Os atalhos levam às abas Organização e Estudo, que já estão preparadas para receber os módulos.
- **Perfil.** Você pode editar o nome e o e-mail e consultar a data de criação da conta, quando a API fornece esse dado.
- **Aparência.** O app segue o tema do aparelho por padrão. No Perfil, você pode escolher Claro ou Escuro. A escolha vale para todo o app e continua salva ao reabrir.

## Tecnologias utilizadas

- JavaScript e JSX com React Native e Expo SDK 58.
- React Navigation para a pilha de telas e as abas.
- Expo SecureStore para guardar o token e AsyncStorage para guardar o tema.
- API REST em Flask, compartilhada com o Painel Web.

## Como executar

Você vai precisar do Node.js 22.13 ou superior na série 22 (ou 24.3 ou superior na série 24), do Expo Go compatível com o SDK 58 e do ambiente virtual do backend já configurado. Deixe o computador e o celular na mesma rede Wi-Fi.

**Instale as dependências.** No PowerShell, a partir da raiz do projeto, entre em `mobile` e prepare o arquivo de configuração local.

```powershell
Set-Location mobile
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

**Configure a URL da API.** Rode `ipconfig` no computador e copie o IPv4 do adaptador Wi-Fi. Em `mobile/.env`, use esse IP em `EXPO_PUBLIC_API_URL`, com a porta do Flask e sem o sufixo `/api`. Substitua o IP do exemplo pelo seu.

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.0.15:3000
```

O `mobile/.env` configura o aplicativo. O `.env` da raiz é usado pelo backend. Guarde as credenciais no ambiente do servidor, pois os valores com prefixo `EXPO_PUBLIC_` ficam disponíveis no app.

**Inicie o Flask.** Em outro terminal, a partir da raiz do projeto, execute o comando abaixo. Se já houver um Flask rodando só em `127.0.0.1`, encerre essa instância antes de iniciar a que aceita conexões da rede.

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -B -m flask --app src.app run --host 0.0.0.0 --port 3000
```

**Abra o app no Expo Go.** Volte ao terminal da pasta `mobile` e execute:

```powershell
npm.cmd start
```

Escaneie o QR mostrado no terminal. Se a porta 8081 estiver ocupada, o Expo oferece outra porta e mostra o QR correspondente.

Para conferir o acesso ao Flask, abra `http://IP-DO-COMPUTADOR:3000/apidocs/` no navegador do celular, substituindo o endereço pelo seu IPv4. Se a conexão falhar, confira se o firewall do Windows permite a porta 3000 (Flask) e a porta indicada pelo Expo na rede privada.

## Estrutura do projeto

- `App.js` conecta a sessão, o tema e a navegação. `app.json` tem a configuração do Expo.
- `src/screens` guarda as telas públicas e autenticadas. `src/navigation` registra as telas e as abas.
- `src/contexts` reúne a sessão e a preferência de aparência. `src/components` e `src/styles` têm os componentes comuns e as cores.
- `src/services/api.js` centraliza as chamadas ao Flask. Nos módulos, use o `api` fornecido por `useAuth()`. Ele envia o token nas rotas privadas e aceita JSON, FormData, respostas binárias e HTTP 204.
- `assets` guarda a marca do app. `tests` contém os testes do cliente HTTP. Rode `npm.cmd test` dentro de `mobile` para executá-los.

## Próximas etapas

| Integrante | Tarefa |
| --- | --- |
| 2, em `mobile-organizacao` | Implementar matérias e entregas na aba Organização. |
| 3, em `mobile-estudo` | Implementar anotações, revisão e Pomodoro na aba Estudo. O seletor de imagens e a biblioteca de notificações locais já estão instalados. |

O responsável cria a branch `mobile` a partir da `FrontendJS` pelo GitHub Desktop. Os integrantes partem do commit-base de `mobile` nas próprias branches. Os dois módulos entram primeiro em `mobile`. Depois de testar tudo junto, a equipe integra `mobile` à `main` para a entrega acadêmica.

Para abrir uma tela de módulo com contexto, passe `idMateria` ou `idAnotacao` nos parâmetros da navegação. O arquivo [BACKEND.md](BACKEND.md) reúne as pendências da API.
# Módulo Estudo

A aba **Estudo** reutiliza a autenticação, o cliente HTTP e o tema compartilhados e oferece:

- CRUD de anotações com filtro por matéria e situações de revisão;
- criação de Pomodoro ligado a uma matéria e, opcionalmente, a uma anotação;
- pausa, retomada e recuperação do cronômetro após o app voltar do segundo plano;
- notificações locais ao fim do foco e da pausa;
- conclusão persistida na API e histórico com exclusão.

O upload de imagem de anotação não foi habilitado porque a branch atual do Backend ainda não publica as rotas autenticadas `/api/anotacoes/{id}/imagem`. A interface não simula esse recurso.
