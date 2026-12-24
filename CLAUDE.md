# CLAUDE.md

Laudaki: sistema web para editar e gerar laudos de ultrassonografia a partir de templates dinâmicos e parametrizáveis. Este arquivo define **como trabalhar** no repositório. O contexto completo está em `docs/CONTEXTO.md`.

## 1. Natureza do trabalho

- Isto é a construção de um **protótipo inicial**. Entregue o mínimo que cumpre a tarefa.
- Não acrescente complexidade, abstração ou camada "para o futuro".
- Não sugira melhorias antes de o primeiro protótipo estar pronto.
- Funcionalidades futuras (personalização de templates, integração com a FMF, calculadoras RADS) **não devem ser implementadas nem preparadas**.

## 2. Decisões já tomadas

Respeite-as. Se achar que alguma deve mudar, diga e espere a decisão; não mude por conta própria.

- **Frontend:** React, Next.js e TypeScript.
- **Backend:** API em .NET/C# com as camadas Controller, Service e Repository.
- **Módulos do backend:** Laudos (inclui o acesso aos templates) e Acesso (autenticação).
- **Banco:** Supabase/PostgreSQL. Modelo relacional para os dados centrais e documentos JSON para os templates.
- **Motor de processamento de texto:** roda **no frontend**, como unidade isolada, sem dependência de UI nem de rede. Cada alteração de campo atualiza o laudo sem chamar o backend.
- **Infra:** monorepo, Docker e Docker Compose, GitHub Actions. Dois ambientes: testes e produção.
- Siga baixo acoplamento, alta coesão e SOLID, sem transformar isso em cerimônia.
- **Estilo do frontend:** Bootstrap, apenas o pacote `bootstrap` (CSS e grid), sem `react-bootstrap` e sem o JavaScript dele. Telas responsivas para celular, tablet, notebook e desktop. O Figma é referência, não precisa ser pixel-perfect.

## 3. Documentos de referência

Leia sob demanda, antes da tarefa que depende deles. Não duplique o conteúdo aqui.

| Arquivo | Quando ler |
|---|---|
| `docs/CONTEXTO.md` | Antes de qualquer decisão de arquitetura, escopo ou teste |
| `docs/REGRAS_DO_MOTOR.md` | Antes de qualquer tarefa que toque o motor ou o formato do template |
| `docs/exemplos/` | Para ver o formato concreto do template e da entrada do motor (a entrada traz exemplos independentes, um por chamada) |
| `docs/MODELO_DE_DADOS.md` | Antes de qualquer tarefa que toque o banco, as entidades ou as regras de laudos, templates e usuários |

Se um arquivo da tabela não existir, avise e pergunte.

Os exemplos são **incompletos**: mostram o formato, não o conjunto final de exames, campos e textos. Diante de divergência entre exemplo e regra escrita, pergunte.

## 4. Como trabalhar

1. Faça uma tarefa por vez. Não antecipe as seguintes.
2. Para mudança não trivial, apresente o plano e espere aprovação antes de escrever código.
3. Leia os arquivos relevantes antes de alterar.
4. Faça a menor mudança que cumpre a tarefa.
5. Em caso de ambiguidade ou lacuna na especificação, pergunte. Não preencha com suposição.
6. Ao concluir, rode os testes e mostre o comando e o resultado como evidência. Resuma o que mudou em poucas linhas.
7. Quando eu corrigir algo que você fez, proponha uma linha para este arquivo evitar a repetição.

## 5. Testes

Os testes são a proteção contra regressões e a forma de validar o seu trabalho. Nenhuma alteração está concluída sem eles passando.

- **Unitários:** cobrem as regras de negócio do motor de processamento, onde está o núcleo do sistema.
- **Integração:** garantem o funcionamento básico da aplicação como um todo e que novas funcionalidades não quebram as antigas.
- Cada teste deve validar um comportamento relevante. Não crie testes só para aumentar cobertura.
- Não remova nem reescreva testes existentes para fazê-los passar.
- A pipeline do GitHub Actions executa os testes e impede a publicação se algum falhar.

## 6. Comandos

- Subir o ambiente local: `docker compose up --build` (na raiz; frontend em :3000, API em :8080, `GET /health`). Antes, crie o `.env` com `cp .env.example .env` e preencha `POSTGRES_PASSWORD`, `JWT_CHAVE` e `DEV_USUARIO_SENHA`; sem eles o Compose falha. O login local usa `DEV_USUARIO_EMAIL` e `DEV_USUARIO_SENHA`.
- Build: `cd frontend && npm run build` · `cd backend && dotnet build`
- Testes: `cd frontend && npm test` · `cd backend && dotnet test` (exige o Docker rodando: o Testcontainers sobe o Postgres do teste de integração)
- Executar um único teste: `cd frontend && npx vitest run <arquivo>` · `cd backend && dotnet test --filter <Nome>`
- Lint e formatação: `cd frontend && npm run lint` · `cd backend && dotnet format --verify-no-changes`

## 7. Código e nomenclatura

- Nomes de conceitos do domínio em português, coerentes com as chaves do template (snake_case, sem acentos, nos JSON).
- Termos técnicos consagrados (Controller, Service, Repository) ficam como estão.
- No backend, cada módulo separa os arquivos em `Controllers`, `Services`, `Repositories`, `Entities` e `Dtos`, com namespace igual à pasta. DTOs têm sufixo `Dto` (`ExameDto`).
- Controllers, Services e Repositories dependem de interfaces, injetadas pelo construtor e registradas no `Program.cs`.
- TypeScript com tipagem estrita. Evite `any` e asserções que apenas silenciam o compilador.
- Comente só o porquê, quando não for óbvio.
- Padrões de projeto entram apenas quando resolvem um problema presente, nunca por convenção.
- Ações que gravam ou excluem dados no banco pedem confirmação em modal e mostram o resultado, sucesso ou erro, também em modal.
- Em tarefas de frontend, siga a skill `vercel-react-best-practices`.

## 8. Proibições

- Não ampliar o escopo da tarefa.
- Não adicionar dependência sem justificar a necessidade.
- Não mover o motor para o backend nem fazê-lo depender de UI ou rede.
- Não colocar dados reais de pacientes em código, testes, fixtures, logs ou commits.
- Não commitar segredos, chaves ou credenciais. Use variáveis de ambiente.
- Não misturar refatoração ampla com mudança funcional.

## 9. Commits

Mensagens curtas, em português, no imperativo. Um commit por unidade lógica de mudança.
