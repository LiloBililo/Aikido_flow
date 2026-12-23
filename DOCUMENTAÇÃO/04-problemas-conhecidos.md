# 4. Problemas conhecidos

[Voltar ao índice](README.md)

Problemas encontrados na leitura do código em 23/12/2026. Nenhum foi corrigido nesta documentação. Eles não foram reproduzidos com a aplicação em execução.

## Afetam diretamente o usuário

### 1. O botão Sair não encerra a sessão

[use-auth.ts](../client/src/hooks/use-auth.ts) abre `/api/logout` no navegador, o que gera um `GET`. O servidor só aceita `POST` nesse endereço, então entrega a própria aplicação, que mostra "Página não encontrada". A sessão continua ativa, um risco em computadores compartilhados.

**Correção:** enviar `POST` com `fetch` e só então limpar o usuário em cache e ir para o login. Limpar também a lista de movimentos, para que a próxima pessoa não veja os da conta anterior.

### 2. Links de vídeo dos movimentos iniciais

Dos 5 movimentos iniciais em [storage.ts](../server/storage.ts), ao menos quatro têm links que parecem fictícios (como `1F1h1g1j1k1`), e um está marcado como exemplo no código. Se o vídeo não abrir, o treino não avança sozinho.

**Correção:** conferir cada link e substituir os inválidos, também no banco já existente, pois a carga inicial não atualiza registros.

### 3. O treino para em movimentos sem vídeo

Os 33 movimentos padrão da faixa amarela não têm vídeo. Neles, a sessão mostra uma área preta e espera o usuário tocar em Próximo.

**Correção:** definir o que ocorre sem vídeo, por exemplo avançar após um tempo configurável.

### 4. A ordem aleatória falha ao repetir a lista

Ao reiniciar, `nextMovement` embaralha a fila, mas anuncia o primeiro item da fila antiga. Um movimento pode se repetir e outro ficar de fora naquela volta.

**Correção:** guardar a nova fila em uma variável e usar o primeiro item dela.

### 5. Detalhes da interface

- "Watch Video" aparece sempre em inglês, e "Configurações da Sessão", sempre em português.
- "Watch Video" aparece também em movimentos sem vídeo e, nesse caso, não faz nada.
- Ao editar, é possível substituir uma gravação salva, mas não removê-la.
- Não há recuperação de senha nem edição de nome, e-mail ou senha.
- O Início continua mostrando Entrar para quem já entrou.

## Segurança

| Problema | Local | Recomendação |
|---|---|---|
| Regras do Firestore permitem leitura e escrita a qualquer pessoa até 21/01/2027 | [firestore.rules](../firestore.rules) | A aplicação não usa o Firestore: negar tudo, se as regras estiverem publicadas |
| Segredo de sessão tem valor padrão conhecido | [index.ts](../server/index.ts) | Impedir a inicialização em produção sem `SESSION_SECRET` |
| Cadastro não valida e-mail nem tamanho da senha no servidor | [routes.ts](../server/routes.ts) | Validar com Zod, como nos movimentos |
| Login não limita tentativas | [routes.ts](../server/routes.ts) | Adicionar limite por IP e por conta |
| Logs gravam respostas completas da API, com nome e e-mail | [index.ts](../server/index.ts) | Registrar só método, rota, código e duração |

## Manutenção

- `run_script_instructions.md` cita `npm run db:seed`, que não existe. O script relacionado usa o pacote `postgres`, que não está instalado.
- `nanoid` é usado em `server/vite.ts`, mas não está declarado em `package.json`.
- `npm run deploy` publica apenas arquivos estáticos e não coloca a API no ar.
- Não há testes automatizados no `package.json`, apenas scripts manuais de autenticação.
- O código não usado listado em [Arquitetura](01-arquitetura-e-componentes.md#partes-presentes-mas-não-usadas-pela-aplicação) pode ser removido após confirmação.

## Ordem sugerida

1. Corrigir a saída da conta.
2. Fechar as regras do Firestore, se publicadas.
3. Substituir os links de vídeo inválidos.
4. Definir o avanço do treino sem vídeo.
5. Tratar os demais itens de segurança.
