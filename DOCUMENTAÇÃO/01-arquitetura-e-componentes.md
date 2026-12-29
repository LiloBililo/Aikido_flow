# 1. Arquitetura e componentes

[Voltar ao índice](README.md)

O sistema tem três partes em um único repositório: o cliente React (`client/`), o servidor Express (`server/`) e o código compartilhado pelos dois (`shared/`). O servidor entrega tanto a API quanto as páginas.

## Componentes do sistema

```mermaid
flowchart TB
    subgraph CLIENTE["Cliente: client/src"]
        APP["App.tsx<br/>rotas e provedores"]
        PAG["pages/<br/>telas"]
        COMP["components/<br/>Navigation, ProtectedRoute, MovementCard"]
        UI["components/ui/<br/>componentes visuais"]
        HOOK["hooks/<br/>use-auth, use-movements"]
        LIB["lib/<br/>api, i18n, queryClient"]
    end

    subgraph COMPARTILHADO["Compartilhado: shared"]
        CONTRATO["routes.ts<br/>contrato da API e validação"]
        ESQUEMA["schema.ts<br/>tabelas e tipos"]
        TEXTOS["locale.ts, belt-levels.ts<br/>idiomas e faixas"]
    end

    subgraph SERVIDOR["Servidor: server"]
        IDX["index.ts<br/>sessão e inicialização"]
        ROTAS["routes.ts<br/>rotas da API"]
        AUTH["auth.ts<br/>login com Passport"]
        STORE["storage.ts<br/>acesso a dados"]
        DB["db.ts<br/>conexão"]
    end

    PG[("PostgreSQL")]

    APP --> PAG
    APP --> COMP
    PAG --> COMP
    PAG --> UI
    COMP --> UI
    PAG --> HOOK
    COMP --> HOOK
    HOOK --> LIB
    LIB -->|"HTTP /api"| IDX
    IDX --> ROTAS
    ROTAS --> AUTH
    ROTAS --> STORE
    AUTH --> STORE
    STORE --> DB
    DB --> PG
    IDX -->|"sessões"| PG
    HOOK -.-> CONTRATO
    ROTAS -.-> CONTRATO
    STORE -.-> ESQUEMA
    LIB -.-> TEXTOS
    ROTAS -.-> TEXTOS
```

Linha contínua: chamada ou uso direto. Linha tracejada: código compartilhado importado.

## Responsabilidade de cada parte

### Cliente

| Arquivo | Responsabilidade |
|---|---|
| [App.tsx](../client/src/App.tsx) | Define as rotas e decide quando mostrar o menu |
| [Navigation.tsx](../client/src/components/Navigation.tsx) | Menu lateral no computador e menu retrátil no celular |
| [ProtectedRoute.tsx](../client/src/components/ProtectedRoute.tsx) | Envia para o login quem não está autenticado |
| [MovementCard.tsx](../client/src/components/MovementCard.tsx) | Cartão de movimento, usado na Biblioteca e no Treino |
| [use-auth.ts](../client/src/hooks/use-auth.ts) | Usuário atual, saída da conta e idioma da conta |
| [use-movements.ts](../client/src/hooks/use-movements.ts) | Lista, cria, edita e exclui movimentos |
| [api.ts](../client/src/lib/api.ts) | `fetch` que informa o idioma e traduz erros de rede |
| [i18n.tsx](../client/src/lib/i18n.tsx) | Textos em português e inglês |

### Servidor

| Arquivo | Responsabilidade |
|---|---|
| [index.ts](../server/index.ts) | Configura sessão, JSON (até 5 MB), logs, erros e porta |
| [routes.ts](../server/routes.ts) | Implementa a API e verifica a autenticação |
| [auth.ts](../server/auth.ts) | Confere e-mail e senha (bcrypt) e restaura o usuário da sessão |
| [account-routes.ts](../server/account-routes.ts) | Perfil, troca e recuperação de senha |
| [mail.ts](../server/mail.ts) e [password-reset.ts](../server/password-reset.ts) | Envio do e-mail e link de recuperação |
| [storage.ts](../server/storage.ts) | Consultas ao banco e carga dos movimentos padrão |
| [locale.ts](../server/locale.ts) | Escolhe o idioma das mensagens de erro |
| [vite.ts](../server/vite.ts) e [static.ts](../server/static.ts) | Entregam as páginas em desenvolvimento e em produção |

### Principais tecnologias

| Camada | Tecnologias |
|---|---|
| Interface | React 18, Tailwind CSS, Radix UI, Framer Motion |
| Rotas e dados no cliente | Wouter, TanStack Query |
| Servidor | Node.js, Express 4, Passport, express-session |
| Dados | PostgreSQL, Drizzle ORM, Zod |
| Áudio e vídeo | MediaRecorder e SpeechSynthesis (do navegador), React Player |
| Ferramentas | TypeScript, Vite, esbuild |

## Como uma ação percorre o sistema

Exemplo: cadastro de um movimento.

```mermaid
sequenceDiagram
    actor U as Usuário
    participant L as Library.tsx
    participant H as useCreateMovement
    participant R as routes.ts
    participant S as storage.ts
    participant B as PostgreSQL

    U->>L: Preenche o formulário e salva
    L->>L: Converte a gravação para base64, se houver
    L->>H: Envia os dados
    H->>H: Valida com Zod
    H->>R: POST /api/movements
    R->>R: Confere a sessão e valida de novo
    alt Dados válidos
        R->>S: createMovement
        S->>B: INSERT
        B-->>S: Movimento criado
        S-->>R: Movimento
        R-->>H: 201
        H->>H: Invalida a lista em cache
        H-->>L: Sucesso
        L-->>U: Aviso "Movimento criado"
    else Sem sessão ou dados inválidos
        R-->>H: 401 ou 400
        H-->>L: Mensagem de erro
        L-->>U: Aviso de erro
    end
```

## Execução

### Preparar o ambiente

Crie um arquivo `.env` na raiz. Ele já é ignorado pelo Git.

| Variável | Obrigatória | Uso |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão com o PostgreSQL |
| `SESSION_SECRET` | Sim, em produção | Assina o cookie de sessão. Sem ela, o código usa um valor padrão inseguro |
| `PORT` | Não | Porta do servidor. O padrão é 5000 |
| `NODE_ENV` | Não | `production` ativa cookie seguro e páginas compiladas |
| `APP_URL` | Para recuperar senha | Endereço público do site, como `https://meusite.com`. Usado no link enviado por e-mail |
| `SMTP_HOST` | Para recuperar senha | Servidor de e-mail |
| `SMTP_PORT` | Não | Porta do servidor de e-mail. O padrão é 587 |
| `SMTP_USER` e `SMTP_PASS` | Conforme o provedor | Acesso ao servidor de e-mail |
| `MAIL_FROM` | Para recuperar senha | Remetente, como `Seuke <contato@meusite.com>` |

Em desenvolvimento, sem servidor de e-mail, o link de recuperação aparece no terminal. Em produção, se faltar alguma das variáveis necessárias, o usuário vê que a recuperação está indisponível.

### Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run db:push` | Aplica o esquema ao banco indicado em `DATABASE_URL` |
| `npm run dev` | Inicia o servidor na porta 5000 e um Vite separado, que encaminha `/api` ao servidor |
| `npm run check` | Verifica os tipos |
| `npm run build` | Gera `dist/index.js` e `dist/public` |
| `npm run mobile:web:build` | Gera a interface PWA em `mobile-web` para o Capacitor |
| `npm start` | Executa a versão compilada. Defina `NODE_ENV=production` |
| `npm run mobile:sync` | Compila a interface e sincroniza os projetos Android/iOS do Capacitor |
| `npm run mobile:sync:android` / `npm run mobile:sync:ios` | Sincroniza somente a plataforma indicada |
| `npm run mobile:android` / `npm run mobile:ios` | Abre o projeto nativo no Android Studio ou Xcode |
| `npm run mobile:run:android` / `npm run mobile:run:ios` | Compila e executa no dispositivo ou emulador conectado |

Ao iniciar, o servidor insere os movimentos padrão que estiverem faltando.

### PWA e aplicativos móveis

A interface pode ser instalada como PWA pelo Chrome no Android ou pelo Safari no iOS. O service worker não armazena respostas nem dados; o site e a API precisam de internet.

Os projetos nativos usam Capacitor e abrem `https://seuke.onrender.com`, mantendo a sessão no mesmo domínio do site. Portanto, também precisam de internet e exibem a versão publicada no Render. Se o domínio mudar, atualize `server.url` em `capacitor.config.ts`. Como a interface nativa carrega o site remoto, a aprovação de uma versão que apenas encapsula o site depende das regras de análise de cada loja.

Os projetos nativos ficam em `android/` e `ios/`. Para atualizar os arquivos Android:

```sh
npm run mobile:sync:android
npm run mobile:android
```

No macOS, atualize e abra o projeto iOS com `npm run mobile:sync:ios` e `npm run mobile:ios`. A sincronização iOS e a compilação exigem macOS com Xcode; no Windows, sincronize somente Android. O Android também requer Android Studio e o SDK instalado. A publicação nas lojas ainda requer assinatura, metadados e aprovação das respectivas lojas.

### Desenvolvimento e produção

```mermaid
flowchart LR
    subgraph DEV["Desenvolvimento"]
        D1["Express na porta 5000<br/>API e páginas via Vite"]
        D2["Vite separado"] -->|"encaminha /api"| D1
    end
    subgraph PROD["Produção"]
        P1["npm run build"] --> P2["dist/public<br/>páginas"]
        P1 --> P3["dist/index.js<br/>servidor"]
        P3 -->|"entrega"| P2
    end
```

A aplicação precisa do servidor Node.js. Publicar somente os arquivos estáticos, como fazem `npm run deploy` (GitHub Pages) e a configuração atual do Firebase Hosting, deixa o login e a biblioteca sem funcionar.

## Partes presentes, mas não usadas pela aplicação

- `functions/`, `firestore.rules` e demais arquivos do Firebase: configuração inicial, sem funções publicáveis nem uso no cliente.
- `server/replit_integrations/` e `server/auth-local.ts`: autenticação alternativa que o servidor não carrega.
- `Gravações de som/`: a aplicação usa os áudios de `client/public/audio/`.
