# Painel de Estudos Mobile

Entrega 1 em JavaScript e JSX, com Expo SDK 58, React Native 0.88 e React Navigation 7. O aplicativo usa a API Flask do Painel de Estudos. O visual aproveita a marca, os azuis, os cartões e os campos do Web, com tema claro ou escuro conforme o sistema do aparelho.

## Executar no Android

Use o Node.js 22.13+ na série 22 ou 24.3+ na série 24 e o Expo Go compatível com o SDK 58. No PowerShell, a partir da raiz do repositório:

```powershell
Set-Location mobile
npm ci
Copy-Item .env.example .env
```

Edite `mobile/.env` e substitua o IP ilustrativo pelo IPv4 privado do computador na rede Wi-Fi. O comando `ipconfig` mostra o endereço IPv4 do adaptador Wi-Fi. Use apenas o endereço do Flask, sem o sufixo `/api`.

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.0.15:3000
```

O valor é incluído no aplicativo. Mantenha credenciais no ambiente do servidor. `mobile/.env` é ignorado, e `.env.example` pode ser versionado.

Em outro terminal, a partir da raiz do repositório, inicie o Flask com o ambiente virtual já configurado:

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -B -m flask --app src.app run --host 0.0.0.0 --port 3000
```

Se já houver um Flask escutando apenas em `127.0.0.1:3000`, encerre essa instância antes de iniciar o processo para o celular. Se preferir limitar a escuta ao adaptador Wi-Fi, passe seu IPv4 privado a `--host`. O Android físico precisa usar esse mesmo endereço na configuração. `localhost` no celular aponta para o próprio celular.

Na pasta `mobile/`, inicie o Metro:

```powershell
npm start -- --lan --go
```

Conecte PC e Android à mesma rede Wi-Fi e leia o QR no Expo Go. No navegador do próprio celular, abra `http://<IP-DO-PC>:3000/apidocs/` para testar a rota até o Flask. Se o QR ou a documentação ficarem inacessíveis, confira a rede e o firewall do Windows para as portas do Metro, normalmente 8081, e do Flask, 3000, no perfil privado. Use HTTP apenas em rede de desenvolvimento confiável. O Flask de desenvolvimento deve ficar na rede local.

[Compatibilidade com Expo Go](https://expo.dev/go) · [Variáveis públicas do Expo](https://docs.expo.dev/guides/environment-variables/)

## Telas e sessão

- A pilha pública contém **Login** e **Cadastro**. O cadastro cria uma conta pelo Flask e retorna ao login com o e-mail preenchido.
- A área autenticada tem as abas **Painel**, **Organização**, **Estudo** e **Perfil**. O Perfil consulta o usuário e permite editar nome e e-mail.
- O contexto persiste somente o Bearer token com `expo-secure-store`. Ao abrir, apresenta carregamento até verificar `/api/usuarios/me`. Em caso de `401`, apaga o token. Se a API estiver indisponível, permite repetir a consulta sem apagar a sessão.
- **Sair** limpa a sessão em memória e no SecureStore. A troca de pilha retira as rotas privadas do histórico do aplicativo.

## Cliente HTTP

Importe `useAuth` de `src/contexts/AuthContext.jsx` e use o `api` fornecido pelo contexto. O cliente compartilhado em `src/services/api.js` usa a URL configurada, injeta Bearer nas rotas privadas e padroniza erros em `ApiError` com `status`. O status `0` representa falhas locais, como conexão, configuração ou tempo limite.

```js
const { api } = useAuth();
const materias = await api('/api/materias');
const perfil = await api('/api/usuarios/me', { signal });
```

As opções incluem `method`, `body`, `headers`, `signal`, `auth` e `responseType`. O cliente converte objetos em JSON, encaminha `FormData` para o transporte gerar o cabeçalho com a boundary e devolve `undefined` em HTTP 204. Use `responseType: 'blob'` ou `'arrayBuffer'` para conteúdo binário, conforme a rota que vier a ser definida pelo backend.

| Método e rota | Uso |
| --- | --- |
| `POST /api/login` | Envia `email` e `senha`. Recebe `access_token` e `usuario`. |
| `POST /api/usuarios` | Cadastro público com `nome`, `email` e `senha`. |
| `GET /api/usuarios/me` | Restauração da sessão, Perfil e tela de validação. |
| `PATCH /api/usuarios/:id_usuario` | Atualiza nome e e-mail da própria conta. |
| `GET /api/materias` | Consulta a coleção na tela de validação. |
| `POST /api/materias` | Cria a matéria de teste com `nome`, após confirmação explícita. |

## Validar com uma conta existente

1. Abra o aplicativo, confira a navegação entre Login e Cadastro e entre com uma conta existente.
2. No Painel, abra **Validação da API**. Confira o usuário e as matérias.
3. Se o grupo quiser registrar essa evidência, preencha um nome de teste, toque em **Criar matéria de teste** e confirme a gravação. Anote o ID exibido. A abertura da tela faz somente consultas.
4. Feche e reabra o projeto no Expo Go para conferir a restauração. Em **Perfil**, use **Sair** e reabra o aplicativo para conferir que a sessão foi removida.

`npm test` executa os testes do cliente HTTP com respostas simuladas, sem gravações no banco. `npx expo install --check` confere as dependências, e `npx expo export --platform android` verifica o empacotamento Android. O empacotamento e o Metro, por si só, não validam a execução no aparelho nem o acesso ao Flask pela rede.

## Repasse aos integrantes

O responsável cria `mobile` no GitHub Desktop a partir de `FrontendJS`, que preserva a versão Web. O commit-base de `mobile` serve de origem para `mobile-organizacao` e `mobile-estudo`. A integração dos módulos volta para `mobile`, que será integrada a `main` para a entrega acadêmica.

| Frente | Onde continuar |
| --- | --- |
| Organização | Substituir a tela reservada da aba `Organizacao` pelos fluxos de matérias e entregas. |
| Estudo | Substituir a tela reservada da aba `Estudo` pelos fluxos de anotações, revisão e Pomodoro. |
| Base e validação | Manter `AppNavigation.jsx`, o contexto e a tela temporária de comunicação sob responsabilidade de Ian. |

O arquivo `src/navigation/AppNavigation.jsx` registra as telas e as abas. Os módulos podem ler `route.params` para receber `idMateria` e `idAnotacao` como identificadores numéricos. Exemplo de navegação a partir das abas:

```js
navigation.navigate('Estudo', { idMateria: 10, idAnotacao: 8 });
```

Esses nomes são parâmetros internos da navegação. Para chamar a API, os módulos devem usar os nomes de campo previstos no contrato Flask.

### Dependências disponíveis

- `expo`, `react` e `react-native` fornecem o ambiente de execução.
- `@react-navigation/native`, `@react-navigation/native-stack` e `@react-navigation/bottom-tabs` organizam a pilha e as abas. `react-native-screens` e `react-native-safe-area-context` dão suporte aos componentes nativos e às áreas seguras.
- `expo-secure-store` guarda a sessão no dispositivo. `expo-image-picker` fica disponível para a futura seleção de imagens.
- `expo-notifications` está instalado e configurado como plugin. O módulo de Pomodoro deverá criar um canal Android com som e solicitar permissão quando o estudante habilitar os avisos. A ele caberá agendar e cancelar as notificações locais de fim de foco e pausa, inclusive ao testar o segundo plano. A inicialização do app não pede permissão.

[React Navigation](https://reactnavigation.org/docs/getting-started/) · [Notificações locais no Expo](https://docs.expo.dev/versions/latest/sdk/notifications/)

As pendências da API estão em [Inspeção do backend](BACKEND.md).
