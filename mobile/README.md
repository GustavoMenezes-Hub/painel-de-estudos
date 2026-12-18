# Painel de Estudos Mobile

## Sobre o aplicativo

O Painel de Estudos Mobile é o aplicativo do projeto para acompanhar a rotina de estudos pelo celular. Ele roda separado da versão Web. Os dois usam a mesma API Flask, então quem já tem uma conta na Web pode usar o mesmo login.

## Funcionalidades implementadas

O aplicativo tem telas públicas de cadastro e login. Ao abrir o app, a sessão salva é verificada com `GET /api/usuarios/me`. O logout ou uma resposta `401` em uma chamada autenticada encerra a sessão local e leva o usuário à tela de login.

Na área autenticada, o **Painel** oferece atalhos para **Organização** e **Estudo**. Em Organização, o usuário gerencia matérias e entregas, pode abrir os detalhes de uma disciplina e acompanhar prazos e situações. Em Estudo, é possível gerenciar anotações, filtrá-las por matéria e acompanhar as situações de revisão. O Pomodoro permite iniciar, pausar e retomar o cronômetro, receber notificações ao fim dos períodos de foco e pausa e consultar o histórico de sessões.

Em **Perfil**, o usuário pode atualizar nome e e-mail, consultar a data de criação da conta e selecionar, substituir ou remover a foto compartilhada com a versão Web. A tela também reúne as preferências de aparência. O aplicativo segue o tema do aparelho por padrão e guarda a escolha entre sistema, claro e escuro para as próximas sessões.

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

O `mobile/.env` configura o aplicativo. O `.env` da raiz é usado pelo backend. A configuração `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e `SUPABASE_AVATAR_BUCKET` pertence ao Flask. Mantenha a chave secreta fora do GitHub e dos frontends, pois os valores com prefixo `EXPO_PUBLIC_` ficam disponíveis no app. Consulte o [guia de instalação](../docs/guia_instalacao.md#supabase-storage-para-a-foto-de-perfil).

O app usa `GET`, `PUT` e `DELETE /api/usuarios/me/foto` com o token da conta. O envio aceita imagens de até 2 MiB. O Flask normaliza a foto para JPEG e a guarda no bucket privado `fotos-perfil` em `usuarios/<id_usuario>/avatar.jpg`. A leitura usa uma URL assinada de cinco minutos.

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

## Comunicação com a API

As telas de Organização consultam `/api/materias` e `/api/entregas`. A área de Estudo utiliza `/api/anotacoes` e `/api/pomodoro`, inclusive para persistir a conclusão das sessões. O detalhe de uma matéria pode abrir a área de Estudo com `idMateria` ou `idAnotacao` como parâmetro da navegação. As anotações são textuais, e o upload de imagem é exclusivo do perfil.

O backend também disponibiliza `GET /api/painel/resumo` com os indicadores de foco e entregas pendentes. No Mobile, a aba Painel reúne a saudação e os atalhos para as demais áreas. O [contrato da API no guia geral](../docs/guia_instalacao.md#contrato-da-api) descreve os campos e as respostas dos endpoints.
