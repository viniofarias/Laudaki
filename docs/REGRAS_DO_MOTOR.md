# REGRAS_DO_MOTOR.md

Regras de comportamento do motor de processamento de texto. Descrevem **o que** o motor deve fazer, não **como**. A forma de implementar fica para a tarefa correspondente. Cada regra deve poder virar um teste unitário.

Contexto geral: `CONTEXTO.md`. Formato dos dados: `exemplos/`.

## 1. Papel do motor

- Compõe o texto do laudo (Análise e Opinião) a partir de um template e das escolhas do usuário.
- Roda no frontend, como unidade isolada, sem dependência de UI nem de rede.
- É um núcleo único: serve a qualquer template e a qualquer tipo de campo. O comportamento vem dos dados de entrada, não de código específico de um exame.
- Os campos `nome` e `descricao` do template servem só à exibição, e o motor os ignora. Têm `nome` a raiz, as estruturas anatômicas, os campos, os campos filhos e as opções de seleção única (exceto as de caixa de seleção).
- Os atributos `controle` e `placeholders` do template (seção 5.4) servem só ao formulário, e o motor os ignora.
- Estrutura anatômica sem campos é válida e não gera texto.

## 2. Laudo inicial

- Ao selecionar o tipo de exame, o template é carregado e o laudo nasce com a opção padrão de cada campo de cada estrutura anatômica.
- Opção padrão, a mesma com que o formulário renderiza o campo:
  - seleção única: a primeira opção do campo, na ordem do template. Por isso, nos campos de nível superior, a opção normal deve ser a primeira;
  - caixa de seleção: `false`;
  - achado: ausente, sem texto.
- A Opinião inicial é a `opiniao_padrao` do template. Ela é única para todo o exame e representa o exame inteiramente normal.

## 3. Edição por campo

- Cada alteração de campo no formulário dispara uma chamada ao motor para **editar aquele campo**.
- O motor substitui, no parágrafo da estrutura anatômica correspondente, **somente o texto do campo alterado**. O restante do parágrafo permanece.
- O laudo completo é montado uma única vez, no laudo inicial. Depois, cada chamada reescreve **apenas** os textos (Análise e Opinião) da estrutura anatômica da entrada. Os textos das demais estruturas não são recalculados.
- O texto de cada campo é um fragmento do parágrafo. Os fragmentos são separados por ponto de continuação.
- A atualização é feita no frontend, sem chamada ao backend.

## 4. Entrada do motor

Cada chamada informa o tipo de exame, a estrutura anatômica e o campo alterado. Conforme o caso, informa também:

- a opção escolhida, identificada por `identificador`;
- os campos filhos da opção, cada um com a sua escolha;
- os valores dos placeholders, sempre em uma lista de objetos.

Os identificadores recebidos devem corresponder aos do template.

Cada chamada descreve o campo inteiro: opção, campos filhos e placeholders. O que ela traz substitui tudo o que havia naquele campo. Quando a opção escolhida é composta, a entrada traz a escolha de todos os seus campos filhos (o formulário os renderiza já com a opção padrão).

`exemplos/entrada_motor.json` é uma coleção de exemplos **independentes**: cada objeto da lista é a entrada de uma única chamada, referente a um evento de alteração de um campo (com seus filhos). A lista não é uma sequência de eventos.

## 5. Tipos de campo

Em todo tipo de campo, `opcoes` é uma lista, e cada opção tem o seu `identificador`. A ordem da lista é a ordem das opções. Os identificadores não se repetem dentro do mesmo campo.

### 5.1. Seleção única

- Exatamente uma opção está aplicada por vez. Trocar a opção substitui o texto do campo.
- A opção pode ser:
  - **Folha:** tem `constatacoes` (`analise` e `opiniao`). A `opiniao` pode ser vazia.
  - **Composta:** tem `campos_filhos`, que só entram no preenchimento quando a opção é escolhida.
- Cada campo filho é um fragmento do parágrafo da estrutura e segue a mesma regra de substituição e de separação da seção 3.
- A ordem em que os campos filhos chegam na entrada não importa. A montagem segue a seção 7.

### 5.2. Caixa de seleção (verdadeiro ou falso)

- Campos com opções `true` e `false` aparecem no formulário como caixa de seleção.
- Desmarcar aplica os textos da opção `false`. Quando são vazios, o texto do campo some.
- Todo campo desse tipo deve ter as duas opções no template.

### 5.3. Achado

- Possui `introducao`, escrita uma única vez, e as opções `unico` e `multiplos`.
- A lista de `placeholders` define a opção:
  - um objeto: `unico`;
  - mais de um objeto: `multiplos`;
  - lista vazia: o achado é removido do laudo (Análise e Opinião).
- A Análise tem uma linha para cada objeto da lista, na ordem recebida, cada uma com os seus placeholders.
- A Opinião aparece **uma só vez**, qualquer que seja o número de objetos.
- A opinião do achado não tem placeholders.

### 5.4. Declaração para o formulário

Os campos de seleção única e os placeholders são descritos no template para orientar a montagem do formulário.

- Todo campo e campo filho de seleção única tem `controle`: `radio`, `dropdown` ou `checkbox`. `checkbox` vale somente para campos com opções `true` e `false` (seção 5.2). Achado não tem `controle`: o `tipo_campo` já indica os subformulários.
- `placeholders` é uma lista que declara os placeholders dos textos. No achado, fica no campo e vale para `unico` e `multiplos`. Na seleção única, fica na opção folha que usa os placeholders.
- Cada item tem `identificador` (o nome usado entre chaves), `nome` (rótulo) e `controle`: `texto`, `numero`, `dropdown`, `radio` ou `caixas` (várias escolhas).
- `dropdown`, `radio` e `caixas` têm `opcoes`: uma lista de textos, escritos como entram na frase. `texto` e `numero` não têm.
- `numero` aceita somente números não negativos, com vírgula decimal opcional, e tem passo de 1 (6,5 vira 7,5). O ponto digitado vira vírgula, e as casas decimais chegam ao laudo como foram digitadas. A restrição é do formulário: o motor não valida o valor.
- O valor enviado ao motor é sempre texto. Com `caixas`, é uma lista de textos (seção 6).
- A ordem da lista é a ordem dos campos no subformulário.

## 6. Placeholders

- Marcação `{nome}` dentro dos textos da `analise` e da `opiniao`. O nome deve coincidir com o enviado na entrada.
- Um placeholder pode estar na Análise, na Opinião ou nas duas. O mesmo valor preenche todas as ocorrências.
- Se o valor for uma lista de textos:
  - um item: o próprio item;
  - dois itens: "A e B";
  - mais de dois: "A, B, ... e N".
- **Placeholder ausente ou vazio** (presente no texto, mas sem valor na entrada, com texto vazio ou lista vazia): não é erro. A marcação `{nome}` permanece visível no texto até ser preenchida.
- **Placeholder enviado que não existe** nos textos aplicados pelo campo (incluindo os campos filhos): é erro (seção 9).

## 7. Ordem de montagem

- **Análise:** as estruturas anatômicas seguem a ordem do template. Dentro de cada estrutura, os campos e os campos filhos também seguem a ordem do template. Os fragmentos ficam na mesma linha, separados por um espaço.
- **Achado:** começa em nova linha com a `introducao`, seguida de uma linha por objeto, na ordem recebida.
- No template, os achados são sempre os últimos campos da estrutura anatômica. Não há fragmento comum depois de um achado.
- Os parágrafos de estruturas anatômicas diferentes são separados por uma linha em branco. Estrutura anatômica sem texto não gera parágrafo.
- **Opinião:** somente as opiniões não vazias, na ordem de estrutura, campo e campo filho do template. Cada estrutura tem um parágrafo, em que as opiniões dos seus campos, inclusive as dos achados, ficam na mesma linha, separadas por um espaço. Os parágrafos de estruturas diferentes são separados por uma quebra de linha, sem linha em branco.

## 8. Opinião e maiúsculas

- A Opinião sempre reflete o estado atual das escolhas. Se nenhuma escolha vigente tiver opinião não vazia, vale a `opiniao_padrao`. Se houver pelo menos uma, a `opiniao_padrao` não aparece. Quando o usuário retorna todas as escolhas para normal, a `opiniao_padrao` volta.
- Opiniões vazias não adicionam conteúdo.
- O motor não altera maiúsculas e minúsculas, nem dos textos do template nem dos valores recebidos. A grafia correta é responsabilidade do template e dos valores do formulário: valores inseridos no meio de uma frase devem chegar com a caixa adequada.

## 9. Erros

- O motor recusa a chamada, com um erro que nomeia o problema, quando recebe:
  - identificador inexistente no template (tipo de exame, estrutura anatômica, campo, opção ou campo filho);
  - placeholder que não existe nos textos aplicados pelo campo;
  - opção composta sem a escolha de algum dos seus campos filhos;
  - entrada fora do formato do tipo de campo: seleção única sem opção ou com mais de um objeto de placeholders; achado com opção (ela vem da quantidade de objetos).
- Na recusa, o laudo permanece exatamente como estava.

## 10. Consistência entre template e entrada

- Cada exemplo de `exemplos/entrada_motor.json`, aplicado isoladamente sobre o template real (`backend/src/Laudaki.Api/Laudos/Templates/abdome_total.json`, o que é carregado no banco), deve ser aceito pelo motor sem erro.
- Essa verificação é um teste automatizado. Qualquer mudança de identificador ou de placeholder no template que quebre os exemplos deve falhar o teste antes de o template ser atualizado em definitivo.
- Um teste automatizado verifica que, no template real, nenhum campo ou campo filho repete o identificador de uma opção.
- Um teste automatizado verifica que, no template real, não falta nenhum `nome` de exibição exigido na seção 1.
- Um teste automatizado verifica, no template real, a declaração da seção 5.4: todo placeholder dos textos está declarado, nenhuma declaração fica sem uso, `opcoes` só existe nos controles que a pedem e `checkbox` só aparece em campos `true`/`false`.

## 11. Em aberto

Nenhum ponto no momento.
