# REGRAS_DO_MOTOR.md

Regras de comportamento do motor de processamento de texto. Descrevem **o que** o motor deve fazer, não **como**. A forma de implementar fica para a tarefa correspondente. Cada regra deve poder virar um teste unitário.

Contexto geral: `CONTEXTO.md`. Formato dos dados: `exemplos/`.

## 1. Papel do motor

- Compõe o texto do laudo (Análise e Opinião) a partir de um template e das escolhas do usuário.
- Roda no frontend, como unidade isolada, sem dependência de UI nem de rede.
- É um núcleo único: serve a qualquer template e a qualquer tipo de campo. O comportamento vem dos dados de entrada, não de código específico de um exame.
- Os campos `nome` e `descricao` do template (na raiz e nas estruturas anatômicas) servem só à exibição. O motor os ignora.
- Estrutura anatômica sem campos é válida e não gera texto.

## 2. Laudo inicial

- Ao selecionar o tipo de exame, o template é carregado e o laudo nasce com a opção normal de cada estrutura anatômica.
- A Opinião inicial é a `opiniao_padrao` do template. Ela é única para todo o exame e representa o exame inteiramente normal.

## 3. Edição por campo

- Cada alteração de campo no formulário dispara uma chamada ao motor para **editar aquele campo**.
- O motor substitui, no parágrafo da estrutura anatômica correspondente, **somente o texto do campo alterado**. O restante do parágrafo permanece.
- O texto de cada campo é um fragmento do parágrafo. Os fragmentos são separados por ponto de continuação.
- A atualização é feita no frontend, sem chamada ao backend.

## 4. Entrada do motor

Cada chamada informa o tipo de exame, a estrutura anatômica e o campo alterado. Conforme o caso, informa também:

- a opção escolhida, identificada por `identificador`;
- os campos filhos da opção, cada um com a sua escolha;
- os valores dos placeholders, sempre em uma lista de objetos.

Os identificadores recebidos devem corresponder aos do template. O formato de referência está em `exemplos/`.

## 5. Tipos de campo

### 5.1. Seleção única

- Exatamente uma opção está aplicada por vez. Trocar a opção substitui o texto do campo.
- A opção pode ser:
  - **Folha:** tem `constatacoes` (`analise` e `opiniao`). A `opiniao` pode ser vazia.
  - **Composta:** tem `campos_filhos`, que só entram no preenchimento quando a opção é escolhida.
- Cada campo filho é um fragmento do parágrafo da estrutura e segue a mesma regra de substituição e de separação da seção 3.
- A ordem de recebimento e de montagem dos campos filhos é decidida na implementação.

### 5.2. Caixa de seleção (verdadeiro ou falso)

- Campos com opções `true` e `false` aparecem no formulário como caixa de seleção.
- Desmarcar aplica a opção `false`, cuja análise e opinião são vazias, e o texto do campo some.
- Todo campo desse tipo deve ter as duas opções no template.

### 5.3. Achado

- Possui `introducao`, escrita uma única vez, e as opções `unico` e `multiplos`.
- A lista de `placeholders` define a opção:
  - um objeto: `unico`;
  - mais de um objeto: `multiplos`.
- A Análise tem uma linha para cada objeto da lista, cada uma com os seus placeholders.
- A Opinião aparece **uma só vez**, qualquer que seja o número de objetos.

## 6. Placeholders

- Marcação `{nome}` dentro dos textos da `analise` e da `opiniao`. O nome deve coincidir com o enviado na entrada.
- Um placeholder pode estar na Análise, na Opinião ou nas duas. O mesmo valor preenche todas as ocorrências.
- Se o valor for uma lista de textos:
  - dois itens: "A e B";
  - mais de dois: "A, B, ... e N".
- Letras maiúsculas e minúsculas seguem o valor recebido do formulário. O motor não as altera.

## 7. Opinião

- Enquanto todo o exame estiver normal, vale a `opiniao_padrao`.
- Quando uma escolha gera opinião de anormalidade, a `opiniao_padrao` é removida e as novas opiniões a substituem.
- Opiniões vazias não adicionam conteúdo.

## 8. Em aberto

Decidir na hora da implementação, sem preencher por suposição:

- ordem de montagem dos fragmentos e dos campos filhos;
- tratamento de maiúsculas e minúsculas dos valores;
- se a `opiniao_padrao` volta quando o usuário retorna todas as escolhas para normal;
- comportamento quando falta um placeholder, ou quando o identificador recebido não existe no template;
