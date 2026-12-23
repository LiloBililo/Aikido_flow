# Aikido Flow: documentação

O Aikido Flow é uma aplicação web para praticantes de Aikido. O usuário consulta e cadastra movimentos em uma biblioteca e monta sessões de treino em que o sistema anuncia cada técnica em voz alta.

## Documentos

| Documento | Para quem | O que responde |
|---|---|---|
| [Tutorial do usuário](TUTORIAL-DO-USUARIO.md) | Usuário final | Como criar a conta, usar a biblioteca e treinar |
| [1. Arquitetura e componentes](01-arquitetura-e-componentes.md) | Desenvolvedor | Quais são as partes do sistema e como se conectam |
| [2. Páginas e navegação](02-paginas-e-navegacao.md) | Desenvolvedor | Que telas existem e como o usuário passa de uma a outra |
| [3. API e banco de dados](03-api-e-dados.md) | Desenvolvedor | Rotas do servidor, regras de acesso e tabelas |
| [4. Problemas conhecidos](04-problemas-conhecidos.md) | Desenvolvedor | Defeitos encontrados na análise e como corrigi-los |

## Visão geral

```mermaid
flowchart LR
    U(["Praticante"]) --> N["Navegador<br/>Aplicação React"]
    N -->|"/api"| S["Servidor<br/>Express"]
    S --> B[("PostgreSQL")]
    N -->|"vídeos por link"| V["YouTube, Vimeo<br/>ou arquivo"]
```

## Como ver os diagramas

Os diagramas usam Mermaid. O GitHub os exibe automaticamente. No VS Code, abra a visualização do Markdown (`Ctrl+Shift+V`); se aparecer apenas o código, instale uma extensão de Mermaid para Markdown.

## Base da análise

Esta documentação descreve o código da pasta de trabalho em 23/12/2026, incluindo alterações ainda não commitadas (idiomas e página de Configurações). Ela foi feita por leitura do código e verificação de tipos; a aplicação não foi executada, para não gravar dados no banco configurado.
