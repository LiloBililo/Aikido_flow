# 4. Problemas conhecidos

[Voltar ao índice](README.md)

Problemas encontrados na leitura do código em 23/12/2026. Os itens já resolvidos estão marcados. Os demais não foram reproduzidos com a aplicação em execução.

## Afetam diretamente o usuário

### 1. O botão Sair não encerra a sessão (corrigido)

A saída agora usa `POST /api/logout` e limpa os dados em cache.

### 2. Links de vídeo dos movimentos iniciais

Dos 5 movimentos iniciais em [storage.ts](../server/storage.ts), ao menos quatro têm links que parecem fictícios (como `1F1h1g1j1k1`), e um está marcado como exemplo no código. Se o vídeo não abrir, o treino não avança sozinho.

**Correção:** conferir cada link e substituir os inválidos, também no banco já existente, pois a carga inicial não atualiza registros.

### 3. O treino para em movimentos sem vídeo (corrigido)

Sem vídeo, o treino passa ao próximo movimento quando a contagem acaba.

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

1. Fechar as regras do Firestore, se publicadas.
2. Substituir os links de vídeo inválidos.
3. Tratar os demais itens de segurança.
