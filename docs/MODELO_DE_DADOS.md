# MODELO_DE_DADOS.md

Rascunho. Modelo do banco de dados (PostgreSQL, Supabase) para o protótipo. Define tabelas, regras e o que ainda está em aberto. Contexto geral: `CONTEXTO.md`. Regras do motor: `REGRAS_DO_MOTOR.md`.

## 1. Princípios

- Não existe entidade paciente. Nome e data de nascimento são atributos do laudo.
- Só o backend acessa o banco. As tabelas não podem ser alcançadas pela API pública do Supabase.
- Relacional para o que é convencional; `jsonb` para os templates e para o preenchimento do formulário.
- Nomes em português, `snake_case`, sem acentos.
- Dados de paciente são dados de saúde: guardar apenas o que consta do laudo.

## 2. Tabelas

### 2.1. `tipos_exame`

Um registro por tipo de exame.

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | inteiro | Chave primária, gerada pelo banco |
| `identificador` | texto | Único. Igual ao `identificador` da raiz do template, copiado dele na carga |
| `template` | jsonb | Documento completo do template. Fonte da verdade de nomes, descrição, estruturas e textos |
| `versao` | inteiro | Começa em 1 e aumenta a cada atualização do template |
| `criado_em`, `atualizado_em` | data e hora | |

### 2.2. `laudos`

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | inteiro grande | Chave. Número sequencial gerado pelo banco; é o número do laudo exibido |
| `tipo_exame_id` | inteiro | Chave estrangeira para `tipos_exame.id` |
| `versao_template` | inteiro | Versão do template usada no preenchimento |
| `usuario_id` | referência | Usuário que criou o laudo |
| `nome_paciente` | texto | |
| `data_nascimento` | data | |
| `data_exame` | data | |
| `preenchimento` | jsonb | Escolhas feitas no formulário (ver 3.1) |
| `conteudo` | jsonb | Conteúdo inteiro do editor, no formato do Quill (Delta), como foi salvo |
| `exportado_em` | data e hora | Vazio até a exportação em PDF. Preenchido, o laudo não pode mais ser alterado |
| `criado_em`, `atualizado_em` | data e hora | |

### 2.3. `usuarios`

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | identificador único | Chave |
| `email` | texto | Único, guardado em minúsculas |
| `senha_hash` | texto | Somente o hash. Nunca a senha |
| `nome` | texto | |
| `ativo` | verdadeiro ou falso | |
| `criado_em` | data e hora | |

## 3. Regras

### 3.1. Laudos

- O laudo pertence ao usuário que o criou. Toda leitura e toda busca é restrita a ele.
- O número sequencial identifica o laudo, mas não autoriza o acesso a ele.
- `conteudo` guarda o texto inteiro do editor, com a formatação e as edições manuais, sem HTML. A Análise e a Opinião não são separadas em colunas. O `preenchimento` permite reconstruir o formulário e o laudo ao editar.
- O `preenchimento` guarda as escolhas do usuário por estrutura anatômica e campo, com os mesmos identificadores do template e a mesma forma das entradas do motor. Reconstruir é reaplicar essas escolhas ao motor, sobre o template. O que não está no `preenchimento` fica na opção normal do template. Formato: objeto `estrutura → campo → { opcoes, placeholders }`, só com os campos que diferem da opção padrão.
- Dados do paciente: somente nome e data de nascimento. Sexo e médico solicitante não entram.
- Nome do paciente, data de nascimento e data do exame são obrigatórios para salvar.
- O primeiro "Salvar" cria o laudo; os seguintes, na mesma tela, atualizam o mesmo registro.
- "Salvar" aceita marcações `{nome}` não preenchidas. "Salvar e Exportar PDF" bloqueia e lista o que falta.
- Há duas ações de gravação: "Salvar" e "Salvar e Exportar PDF". O laudo pode ser editado depois de salvo, até ser exportado.
- Exportar é definitivo: exige confirmação, salva o laudo e registra `exportado_em`. A API recusa qualquer alteração em laudo exportado, que só pode ser visualizado em PDF.
- A exportação também é recusada se o texto ou o nome do paciente tiver caractere que a fonte do PDF não tem, como emoji. O laudo continua editável.
- Abrir um laudo salvo na tela do laudo restaura as "Informações", o formulário a partir do `preenchimento` e o editor a partir do `conteudo`, com as edições manuais. O texto não é gerado de novo na abertura; uma alteração posterior no formulário substitui só os parágrafos da estrutura alterada. "Salvar" atualiza o mesmo registro.
- Laudo desatualizado é aquele cuja `versao_template` difere da `versao` atual do seu tipo de exame. O banco guarda só a versão atual do template, então o formulário não é restaurado: o laudo abre com o texto editável e uma explicação no lugar dos campos de parâmetros.
- O usuário pode excluir os próprios laudos pela lista, inclusive os exportados, com confirmação. A exclusão é definitiva e remove o registro, e o número não é reutilizado.
- A lista de laudos é paginada, dos mais recentes para os mais antigos pela última alteração (`atualizado_em`; no empate, maior número primeiro), com 20 laudos por página. Vale também para os resultados de busca.
- O PDF é gerado no backend, com QuestPDF (licença Community), a partir dos dados salvos, e não é armazenado. Traz o número do laudo, nome e data de nascimento do paciente, data do exame e o texto com a formatação. O nome do arquivo é `laudo-{numero}.pdf`, sem dados do paciente. Por enquanto não leva assinatura nem CRM.

### 3.2. Templates

- O JSON é a fonte da verdade. A coluna `identificador` é cópia derivada dele, definida na carga.
- A carga é repetível: rodar de novo atualiza o registro existente, localizado pelo `identificador`, e aumenta a `versao` quando o template mudou. Qualquer mudança no JSON, inclusive de texto, aumenta a versão e torna desatualizados os laudos feitos com a anterior.
- A lista de exames da Tela 2 (identificador, nome, descrição e estruturas) é lida dos templates salvos.
- O template tem `nome` e `descricao` na raiz e `nome` nas estruturas anatômicas, nos campos, nos campos filhos e nas opções de seleção única (exceto as de caixa de seleção). O motor os ignora.
- O template também declara o `controle` dos campos de seleção única e os `placeholders`, com rótulo, controle e opções (`REGRAS_DO_MOTOR.md`, seção 5.4).
- Estrutura anatômica sem campos é válida e não gera texto.

### 3.3. Usuários

- Senha somente como hash, com o algoritmo padrão do framework de autenticação. Nunca em texto, log ou resposta da API.
- Não há perfis diferentes por enquanto.
- Sem cadastro pelo sistema no protótipo: os usuários são criados por carga manual.
- Em desenvolvimento, a carga manual é um usuário criado ao subir a API, com e-mail, senha e nome lidos do `.env`. Se ele já existe, senha e nome são atualizados.

### 3.4. Busca de laudos

- Por número do laudo, nome do paciente, data de nascimento e data do exame.
- Nome do paciente: busca parcial, sem diferenciar maiúsculas de minúsculas nem acentos.
- Sempre restrita aos laudos do usuário.
- Os filtros podem ser combinados, e todos os informados precisam ser atendidos.
- Os filtros não vão no endereço da página nem da API, que costumam ficar em logs e no histórico.
- A busca sem acentos usa a extensão `unaccent` do PostgreSQL, habilitada por migration.
- Sem índices além das chaves por enquanto. Contam como chaves as primárias, as únicas e as estrangeiras (`laudos.tipo_exame_id` e `laudos.usuario_id`).

### 3.5. Segurança

- As tabelas não devem ser acessíveis pela API pública do Supabase (RLS ligado sem políticas, ou schema não exposto). Conferir na documentação do Supabase antes de criar.
- A conexão do backend vem de variável de ambiente. Sem segredos no repositório.
- Dados de paciente não entram em código, testes, fixtures, logs nem commits.

## 4. Em aberto

Nenhum ponto em aberto no momento.
