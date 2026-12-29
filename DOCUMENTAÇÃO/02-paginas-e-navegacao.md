# 2. Páginas e navegação

[Voltar ao índice](README.md)

## Mapa das páginas

```mermaid
flowchart TD
    HOME["Início<br/>/"]
    LOGIN["Entrar<br/>/login"]
    SIGNUP["Criar conta<br/>/signup"]
    FORGOT["Redefinir senha<br/>/forgot-password"]
    RESET["Criar nova senha<br/>/reset-password"]
    LIB["Biblioteca<br/>/library"]
    TRAIN["Treino<br/>/training"]
    SET["Configurações<br/>/settings"]
    NF["Página não encontrada<br/>qualquer outro endereço"]

    HOME -->|"Entrar"| LOGIN
    HOME -->|"Gerenciar Biblioteca"| LIB
    HOME -->|"Começar Treino"| TRAIN
    LOGIN <-->|"Cadastre-se / Entrar"| SIGNUP
    LOGIN -->|"login correto"| HOME
    SIGNUP -->|"conta criada"| HOME
    LOGIN <-->|"Esqueci minha senha / Voltar"| FORGOT
    FORGOT -.->|"link por e-mail"| RESET
    RESET -->|"senha alterada"| LOGIN
    RESET -->|"Pedir um novo link"| FORGOT
    LIB <-->|"menu"| SET
    LIB -->|"menu"| TRAIN
    SET -->|"menu"| TRAIN
    TRAIN -->|"seta de voltar"| HOME

    classDef publica fill:#e3f2fd,stroke:#1565c0,color:#0d2b45
    classDef protegida fill:#fff3e0,stroke:#e65100,color:#4a2100
    class HOME,LOGIN,SIGNUP,FORGOT,RESET,NF publica
    class LIB,TRAIN,SET protegida
```

Azul: página pública. Laranja: exige login.

O menu também aparece no Início e em "Página não encontrada", com acesso à Biblioteca, ao Treino e, para quem entrou, às Configurações. Ele não aparece em Entrar, Criar conta, Redefinir senha, Criar nova senha e Treino. O menu não tem um link para o Início.

## Resumo das páginas

| Página | Endereço | Exige login | Menu | Arquivo |
|---|---|:---:|:---:|---|
| Início | `/` | Não | Sim | [Home.tsx](../client/src/pages/Home.tsx) |
| Entrar | `/login` | Não | Não | [Login.tsx](../client/src/pages/Login.tsx) |
| Criar conta | `/signup` | Não | Não | [SignUp.tsx](../client/src/pages/SignUp.tsx) |
| Redefinir senha | `/forgot-password` | Não | Não | [ForgotPassword.tsx](../client/src/pages/ForgotPassword.tsx) |
| Criar nova senha | `/reset-password` | Não | Não | [ResetPassword.tsx](../client/src/pages/ResetPassword.tsx) |
| Biblioteca | `/library` | Sim | Sim | [Library.tsx](../client/src/pages/Library.tsx) |
| Treino | `/training` | Sim | Não | [Training.tsx](../client/src/pages/Training.tsx) |
| Configurações | `/settings` | Sim | Sim | [Settings.tsx](../client/src/pages/Settings.tsx) |
| Não encontrada | outros | Não | Sim | [not-found.tsx](../client/src/pages/not-found.tsx) |

## Acesso às páginas protegidas

```mermaid
flowchart TD
    A["Usuário abre Biblioteca,<br/>Treino ou Configurações"] --> B["ProtectedRoute consulta<br/>o usuário atual"]
    B --> C{"Resposta recebida?"}
    C -->|"ainda não"| D["Mostra 'Carregando...'"]
    D --> C
    C -->|"sim"| E{"Está autenticado?"}
    E -->|"sim"| F["Mostra a página"]
    E -->|"não"| G["Vai para Entrar"]
    G -->|"após o login"| H["Vai para o Início"]
```

Depois do login, o usuário sempre vai para o Início, e não para a página que tentou abrir.

## Componentes e dados de cada página

```mermaid
flowchart LR
    subgraph PAGINAS["Páginas"]
        LOGIN["Entrar"]
        SIGNUP["Criar conta"]
        SET["Configurações"]
        LIB["Biblioteca"]
        TRAIN["Treino"]
    end
    subgraph COMUNS["Componentes e hooks"]
        CARD["MovementCard"]
        MOV["use-movements"]
        AUTH["use-auth"]
    end
    subgraph API["API"]
        AAUTH["/api/auth/*"]
        AMOV["/api/movements"]
    end

    LOGIN --> AAUTH
    SIGNUP --> AAUTH
    SET --> AAUTH
    LIB --> CARD
    TRAIN --> CARD
    LIB --> MOV
    LIB --> AUTH
    TRAIN --> MOV
    CARD --> AUTH
    MOV --> AMOV
    AUTH --> AAUTH
```

Biblioteca e Treino usam a mesma lista em cache. Por isso, um movimento criado na Biblioteca aparece também no Treino.

## Biblioteca

```mermaid
flowchart TD
    LISTA["Lista de movimentos"]
    LISTA --> BUSCA["Busca por nome<br/>e filtro por faixa"]
    BUSCA --> LISTA
    LISTA -->|"Adicionar Movimento"| FORM["Janela de cadastro"]
    LISTA -->|"lápis, só do próprio usuário"| FORM
    FORM -->|"salvar"| LISTA
    LISTA -->|"lixeira, só do próprio usuário"| CONF{"Confirma a exclusão?"}
    CONF -->|"sim ou não"| LISTA
    LISTA -->|"Watch Video, se houver link"| VIDEO["Janela de vídeo"]
    VIDEO -->|"fechar"| LISTA
```

## Treino

A página tem uma tela de configuração e uma tela de sessão, ambas no endereço `/training`. O diagrama usa os nomes dos estados presentes no código.

```mermaid
stateDiagram-v2
    [*] --> setup
    setup --> announcing: Começar Treino
    announcing --> delay: Anúncio termina
    announcing --> weapon-count: Anúncio termina no modo de armas
    weapon-count --> weapon-count: Próxima repetição
    weapon-count --> playing: Última repetição, com vídeo
    weapon-count --> announcing: Última repetição, sem vídeo
    delay --> playing: Contagem chega a zero, com vídeo
    delay --> announcing: Contagem chega a zero, sem vídeo
    playing --> announcing: Vídeo termina ou Próximo
    announcing --> announcing: Próximo ou Anterior
    delay --> announcing: Próximo ou Anterior
    weapon-count --> announcing: Próximo ou Anterior
    playing --> announcing: Anterior
    playing --> setup: Fim da lista sem repetição
    announcing --> setup: Encerrar
    delay --> setup: Encerrar
    weapon-count --> setup: Encerrar
    playing --> setup: Encerrar

    setup: setup - configuração
    announcing: announcing - nome em voz alta
    delay: delay - contagem regressiva
    weapon-count: weapon-count - contagem japonesa e intervalo entre repetições
    playing: playing - área do vídeo
```

Detalhes importantes:

- Com vídeo, o avanço automático ocorre quando ele termina. Sem vídeo, a sessão passa ao próximo movimento assim que a contagem acaba.
- O modo de repetição de armas pode abranger todo o treino ou categorias escolhidas; cada movimento correspondente é repetido com contagem japonesa e intervalo configurável. Ele pode ser combinado com o modo exame.
- Na última técnica, Próximo volta à primeira se a repetição estiver ligada; caso contrário, encerra a sessão.
- Pausar interrompe a gravação e a contagem. O vídeo tem controles próprios.
- A voz escolhida fica salva no navegador. As demais escolhas da sessão não são salvas ao sair da página.

### Origem da voz do anúncio

```mermaid
flowchart TD
    A{"O movimento tem<br/>gravação do usuário?"}
    A -->|"sim"| B["Toca a gravação"]
    A -->|"não"| C{"Foi escolhida a Gravação 1 ou 2<br/>para este movimento?"}
    C -->|"sim"| D["Toca a gravação escolhida"]
    C -->|"não"| F{"É um movimento padrão?"}
    F -->|"sim"| G["Toca a voz japonesa<br/>escolhida no treino"]
    F -->|"não"| E["Voz do aparelho, em japonês<br/>quando disponível"]
    B -->|"falha"| E
    D -->|"falha"| E
    G -->|"falha"| E
```

As cinco vozes japonesas são arquivos MP3 em `client/public/audio/voices/`, criados com o modelo aberto Kokoro-82M (licença Apache 2.0). Mantenha o arquivo de [créditos](../client/public/audio/voices/CREDITOS.txt) publicado com elas. Para incluir um movimento ou corrigir uma pronúncia, edite a leitura em [movement-voices.json](../client/src/lib/movement-voices.json) e execute [generate-movement-voices.py](../scripts/generate-movement-voices.py); as instruções estão no início do arquivo.

## Idioma

A interface começa em português. Ao entrar, vale o idioma salvo na conta. A troca é feita em Configurações, gravada no banco e também no navegador (`localStorage`).
