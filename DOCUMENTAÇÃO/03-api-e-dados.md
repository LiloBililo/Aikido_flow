# 3. API e banco de dados

[Voltar ao índice](README.md)

## Rotas da API

| Método | Rota | Exige sessão | Função | Sucesso |
|---|---|:---:|---|---|
| POST | `/api/auth/signup` | Não | Cria a conta e já inicia a sessão | 201 |
| POST | `/api/auth/login` | Não | Inicia a sessão | 200 |
| GET | `/api/auth/user` | Sim | Retorna o usuário atual, sem a senha | 200 |
| PATCH | `/api/auth/language` | Sim | Salva o idioma (`pt` ou `en`) | 200 |
| POST | `/api/logout` | Não | Encerra a sessão e redireciona para `/` | 302 |
| GET | `/api/movements` | Não | Lista os movimentos visíveis | 200 |
| POST | `/api/movements` | Sim | Cria um movimento | 201 |
| PATCH | `/api/movements/:id` | Sim, do dono | Altera um movimento | 200 |
| DELETE | `/api/movements/:id` | Sim, do dono | Exclui um movimento | 204 |
| GET | `/api/movements/:id/audio` | Sim, do dono | Retorna a gravação de voz | 200 |

Erros retornam `{ "message": "..." }`, em português ou inglês. Erros de validação de movimentos incluem também `field`.

| Código | Significado |
|---|---|
| 400 | Dados inválidos ou gravação acima de 3 MB |
| 401 | Sem sessão, ou e-mail e senha incorretos |
| 404 | Movimento ou áudio inexistente, ou de outro usuário |
| 409 | E-mail já cadastrado |
| 500 | Erro interno |

As rotas de movimentos e suas validações estão em [shared/routes.ts](../shared/routes.ts); a implementação está em [server/routes.ts](../server/routes.ts).

## Quem pode ver e alterar um movimento

| Tipo de movimento | `user_id` | Quem vê | Quem altera ou exclui |
|---|---|---|---|
| Padrão | vazio | Todos | Ninguém, pela aplicação |
| Pessoal | id do usuário | Só o dono | Só o dono |

## Login e sessão

```mermaid
sequenceDiagram
    actor U as Usuário
    participant C as Login.tsx
    participant R as routes.ts
    participant P as Passport (auth.ts)
    participant B as PostgreSQL

    U->>C: Informa e-mail e senha
    C->>R: POST /api/auth/login
    R->>P: authenticate("local")
    P->>B: Busca o usuário pelo e-mail
    B-->>P: Usuário e hash da senha
    P->>P: Compara com bcrypt
    alt Credenciais corretas
        P-->>R: Usuário
        R->>B: Grava a sessão
        R-->>C: 200 com cookie de sessão
        C-->>U: Vai para o Início
    else Credenciais incorretas
        P-->>R: Recusado
        R-->>C: 401
        C-->>U: "E-mail ou senha inválidos."
    end
```

A sessão dura 30 dias e é renovada a cada uso. O cookie é `httpOnly`, `sameSite=lax` e, em produção, trafega apenas por HTTPS.

## Modelo de dados

```mermaid
erDiagram
    USERS ||--o{ MOVEMENTS : "cria"

    USERS {
        serial id PK
        text email UK "obrigatório"
        text password "hash bcrypt"
        text first_name
        text last_name
        text preferred_locale "pt ou en"
    }

    MOVEMENTS {
        serial id PK
        text name "obrigatório"
        text description
        text category "obrigatório"
        text video_url
        integer user_id "vazio = padrão"
        integer order "padrão 0"
        bytea audio_data "gravação de voz"
        text audio_mime_type
        text belt_level "obrigatório"
    }
```

O vínculo entre as tabelas existe apenas no código: `movements.user_id` não tem chave estrangeira no banco. Uma terceira tabela, `session`, é criada automaticamente pela biblioteca de sessões.

O esquema está em [shared/schema.ts](../shared/schema.ts) e o histórico em [migrations/](../migrations/).

## Valores usados

- **Categorias:** fundacional, imobilização, projeção, rolamento, atemi, esquivas e armas.
- **Faixas iniciais:** amarela (5º kyu), roxa (4º kyu) e verde (3º kyu). O usuário pode criar outros níveis, com até 80 caracteres; o nível existe enquanto algum movimento o utilizar.
- **Gravação:** até 30 segundos no formulário e até 3 MB no servidor, em WebM, OGG, MP4, MPEG ou WAV.

## Movimentos padrão

Na inicialização, o servidor compara os nomes já existentes e insere o que falta:

| Grupo | Quantidade | Quando é inserido |
|---|:---:|---|
| Iniciais, com Gravação 1 e 2 | 5 | Somente se a tabela estiver vazia |
| Faixa amarela | 33 | Sempre que faltar algum |

Todos os 38 pertencem à faixa amarela. Os filtros roxa e verde ficam vazios até o usuário cadastrar movimentos nesses níveis.
