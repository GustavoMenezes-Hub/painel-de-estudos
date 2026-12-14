# Inspeção do backend para o mobile

Escopo da inspeção: código Flask e Swagger da cópia local. O Swagger serviu `/apispec_1.json` com HTTP 200 e confirmou os métodos e os corpos de login, cadastro, perfil e matérias usados na Entrega 1. As três pendências abaixo serão tratadas em uma etapa própria.

| Pendência | Estado verificado | Base que pode ser reaproveitada na integração com `main` |
| --- | --- | --- |
| `GET /api/painel/resumo` | A rota não aparece no Swagger nem nos blueprints locais. A consulta retornou 404. | Já existem consultas autenticadas de matérias, entregas, anotações e Pomodoro. O Web calcula indicadores com essas coleções. Antes de expor um resumo, alinhar campos, recortes por usuário e por período e regra de data civil com a equipe. |
| Imagem vinculada a anotações | As rotas locais de anotação usam JSON com texto, situação e matéria. O contrato não define upload, download ou referência a imagem. | Reaproveitar a autorização por proprietário das anotações e o fluxo de edição. Definir formato de upload, limites, persistência, leitura autenticada e ciclo de exclusão. O cliente mobile já aceita FormData e respostas binárias, e o seletor de imagem está disponível. |
| Limite de tentativas e HTTP 429 | Login e cadastro estão públicos no gancho do Flask. O código e o Swagger locais não mostram contagem de tentativas nem resposta 429 nesses fluxos. | Reaproveitar as rotas de autenticação e o tratamento de erros existente ao definir os limites, as chaves de contagem, a janela e a resposta. Verificar também os limites do ambiente de hospedagem, que não podem ser inferidos pela cópia local. |

A lista indica candidatos a reaproveitamento a partir da implementação disponível. O conteúdo específico da branch `main` não foi verificado nesta etapa. O responsável pode confirmar essas partes pelo GitHub Desktop na integração.
