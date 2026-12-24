# Contexto do Projeto

## 0. Documentos auxiliares de referência para auxiliar no entendimento do contexto

- `docs/exemplos/entrada_motor.json`: exemplos independentes de entrada do motor, um por evento de alteração de campo
- `docs/exemplos/template_abdome_total.json`: cópia do template do Abdome Total carregado pelo backend

## 1. Visão geral

O projeto consiste em um sistema web para **edição e geração de laudos de ultrassonografia por meio de templates dinâmicos e parametrizáveis**.

O objetivo central é permitir que o profissional selecione o tipo de exame e caracterize suas constatações por meio de um formulário. Com base nas opções e nos valores informados, o sistema atualiza o texto do laudo em tempo real, sem depender de uma requisição ao backend a cada alteração de campo.

O laudo é composto por:
- Título com o Tipo do Exame de ultrassonografia (Abdome Total, Axilas, Região Inguinal).
- Uma seção de Análise com um parágrafo reservado para cada estrutura anatômica analisada (Fígado, Pâncreas, Tecido Mamário, Linfonodos)
- Uma seção de opinião com um parágrafo reservado para cada estrutura anatômica analisada (Fígado, Pâncreas, Tecido Mamário, Linfonodos)

O laudo registra também o nome do paciente, a data de nascimento e a data do exame. O sistema não possui cadastro de pacientes: esses dados são apenas características do laudo.

## 2. Funcionamento do núcleo do sistema

### 2.1. Seleção do exame e carregamento do template

1. O usuário seleciona o tipo de exame que deseja realizar, como **Abdome Total**.
2. O sistema carrega o template padrão correspondente ao exame. Seguindo a estrutura do arquivo de exemplo: `docs/exemplos/template_abdome_total.json`
3. Inicialmente, o laudo é apresentado com os textos predefinidos para um exame em que todas as estruturas estejam dentro da normalidade.

### 2.2. Parametrização das constatações

Após o carregamento do template, o usuário utiliza um formulário para caracterizar as constatações do exame.

- O formulário é organizado de acordo com as estruturas anatômicas avaliadas, como Fígado, Pâncreas e outras.
- Cada campo do formulário representa um parâmetro relacionado a uma estrutura anatômica.
- A alteração de um campo deve refletir, em tempo real, no parágrafo correspondente do laudo, e só nele: os parágrafos das demais estruturas anatômicas não são recalculados pelo motor nem renderizados de novo na tela.
- O texto exibido deve ser atualizado no próprio frontend, sem a necessidade de uma chamada ao backend a cada evento de alteração.
- A cada evento de alteração em um campo específico será feito uma chamada ao motor de processamento de texto. Esse motor receberá, na entrada, parâmetros exemplificados no arquivo: `docs/exemplos/entrada_motor.json`. Esses parâmetros serão utilizados pelo algoritmo do motor para escolher no arquivo de template o texto que representa a parametrização do usuário, além de preencheer os placeholders que o personalizam.

**Achados no formulário**

- Cada achado tem um botão para adicionar item e outro para remover o último. Sem itens, o achado sai do laudo.
- Cada item é um subformulário, e cada subformulário vira um objeto da lista de `placeholders` do achado.
- Os campos do subformulário são somente os placeholders previstos no template para aquele achado.
- O formulário é montado a partir do template, que declara o rótulo, o tipo de controle e as opções de cada campo e placeholder (`REGRAS_DO_MOTOR.md`, seção 5.4).
- Referência do modelo de interação: `docs/referencias/subformulario-achados.png`. Os campos, os textos e as cores do print não valem; as cores são as do Laudaki.
- O modelo de achados desenhado na Tela 3 do Figma ("1", "2 ou mais", "Múltiplos") foi abandonado.

### 2.3. Composição dos textos do laudo

Os dados específicos de cada tipo de exame serão armazenados em uma base de dados no formato de documentos JSON, com uma estrutura de chave e valor.

Esses dados funcionarão como templates e permitirão que o algoritmo do motor de processamento selecione qual o fragmento de texto será utilizado para determinado campo que compõe um parágrafo

Os textos poderão conter placeholders para receber valores dinâmicos.

### 2.4. Salvamento e consulta de laudos

Após finalizar o exame, o usuário poderá:

- Salvar o laudo no banco de dados.
- Salvar o laudo e exportá-lo em PDF, para enviá-lo à clínica.
- Consultar posteriormente os laudos salvos, em uma lista paginada.
- Pesquisar e aplicar filtros para localizar um laudo entre os registros existentes.
- Excluir os próprios laudos salvos.

Na tela do laudo, o item "Informações", no topo do menu lateral, reúne nome do paciente, data de nascimento e data do exame (preenchida com o dia atual). Os três são obrigatórios para salvar e não entram no texto do editor; aparecerão no cabeçalho do PDF. Marcações não preenchidas não impedem salvar, mas impedem exportar. Não há botão "Finalizar": o laudo só é encerrado pela exportação.

"Salvar e Exportar PDF" pede confirmação, porque o laudo exportado não pode mais ser editado. Na lista, ele aparece como "Exportado", e "Visualizar" abre o PDF, gerado de novo a cada vez e nunca armazenado.

A consulta fica na tela "Laudos", que lista número, paciente, data de nascimento, data do exame, tipo de exame e última alteração (data e hora no fuso do navegador).

Clicar em um laudo da lista o abre na tela do laudo, com os dados, o formulário e o texto como foram salvos, para revisar e salvar no mesmo registro. Se o template mudou desde o salvamento, os campos de parâmetros não são exibidos, e uma explicação ocupa o lugar deles; o texto e as "Informações" continuam editáveis.

**Navegação:** um botão no cabeçalho, junto ao nome do usuário, abre uma barra lateral com "Início", "Laudos" e "Sair". "Meu perfil" e "Configurações" aparecem desabilitados, como "Em breve": não têm tela nem rota. "Sair" é o botão de logout que antes ficava no cabeçalho. Na tela do laudo, escolher qualquer item da barra, inclusive "Sair", pede confirmação.

## 3. Escopo funcional

### 3.1. Requisitos centrais

Os requisitos primordiais do núcleo do sistema são:

1. Selecionar o tipo de exame e carregar seu template padrão.
2. Apresentar um formulário com os parâmetros das estruturas anatômicas avaliadas.
3. Relacionar os campos do formulário aos textos predefinidos do template.
4. Permitir a inserção de valores dinâmicos nos textos por meio de placeholders.
5. Atualizar o laudo em tempo real conforme as alterações realizadas no formulário.
6. Salvar os laudos finalizados.
7. Consultar e filtrar os laudos salvos.
8. Exportar o laudo em PDF.
9. Excluir laudos salvos.

### 3.2. Funcionalidades previstas para etapas futuras

As funcionalidades abaixo fazem parte das possibilidades de evolução do sistema, mas não integram o escopo inicial do núcleo. Seus requisitos poderão ser detalhados quando chegar o momento de implementá-las.

- **Personalização de templates:** permitir que cada usuário edite os templates para adaptá-los às suas preferências.
- **Integração com a Fetal Medicine Foundation (FMF):** utilizar serviços da fundação para realizar cálculos de riscos gestacionais.
- **Calculadoras de classificações RADS:** disponibilizar calculadoras internas para classificações de cistos e outras aplicações pertinentes.

Essas funcionalidades devem ser tratadas como evoluções futuras, e não como requisitos já detalhados ou necessários para a primeira versão do núcleo do sistema.

## 4. Decisões técnicas e arquiteturais

As decisões desta seção representam as diretrizes técnicas já estabelecidas para o projeto e devem ser consideradas durante o desenvolvimento.

### 4.1. Frontend

**Tecnologias:** React, Next.js e TypeScript.

O motor responsável pela edição e composição dos laudos deverá executar no frontend.

Essa decisão se deve principalmente à necessidade de atualizar o texto do laudo instantaneamente sempre que o usuário alterar um campo do formulário, sem realizar uma chamada ao backend para cada evento.

O TypeScript também deverá contribuir para:

- Garantir maior segurança na tipagem dos objetos utilizados na integração com a API.
- Estruturar os componentes e objetos envolvidos no motor de composição dos laudos.
- Facilitar a aplicação de padrões de projeto no mecanismo que relaciona os parâmetros do formulário aos textos predefinidos dos templates.

**Editor do laudo:** Quill (pacote `quill`, sem wrapper de React).

- Fica no lado direito da Tela 3. O texto do laudo é exibido, formatado e editado nele.
- Uma alteração no formulário substitui no editor só os parágrafos da Análise e da Opinião da estrutura editada. Edições manuais nos demais trechos permanecem; as feitas nos trechos substituídos se perdem.
- Ctrl+Z desfaz só o que foi digitado no editor, não o que veio do formulário.
- Se o formulário substitui um trecho editado à mão, ou se o usuário apagou por inteiro o trecho de outra estrutura, o histórico do Ctrl+Z é limpo. Sem isso, o texto antigo voltaria no lugar errado.
- Trocar a opção de um campo descarta os placeholders e os campos filhos da opção anterior. Ao voltar a ela, tudo começa no padrão.
- Se o usuário apagou o parágrafo de uma estrutura e depois alterou o formulário dela, o parágrafo volta na posição da estrutura, na ordem do template.
- No formulário, o dropdown de placeholder começa vazio, e a marcação fica visível no laudo até a escolha. Estrutura sem campos avisa que não há parâmetros.
- Trocar de estrutura e alterar um campo devem responder em menos de 100 ms, no build de produção e com a CPU limitada em 4x. A meta não vale para a abertura de um laudo salvo, que pode demorar mais e mostra um indicador de carregamento até a tela estar completa.
- O trecho da estrutura selecionada (Análise e Opinião) fica destacado só pelo estilo, sem mudar o texto, o Ctrl+Z, o que é copiado ou o que será exportado. A tela rola até ele apenas ao trocar de estrutura, e só quando formulário e laudo estão lado a lado.
- Quando formulário e laudo estão lado a lado, o formulário fica fixo na tela enquanto o laudo rola.

### 4.2. Backend

**Tecnologia:** API em .NET, utilizando C#.

A API deverá seguir uma organização em três camadas:

1. **Controller:** receber as requisições e intermediar a comunicação com a camada de serviços.
2. **Service:** concentrar as operações e regras de responsabilidade do backend.
3. **Repository:** abstrair o acesso e a persistência dos dados.

O backend terá como responsabilidades principais:

- Disponibilizar uma interface para acesso aos dados armazenados no banco, entregando-os ao frontend de forma adequada.
- Salvar os laudos no banco de dados.
- Controlar a autenticação dos usuários
- Viabilizar futuras integrações com serviços externos.

O motor de edição e composição instantânea dos laudos, por sua vez, deverá permanecer no frontend.

### 4.3. Banco de dados

**Tecnologia:** Supabase, utilizando PostgreSQL.

O banco de dados terá uma abordagem híbrida:

- **Modelo relacional:** utilizado para sustentar os dados e as relações centrais do sistema.
- **Documentos JSON:** utilizados para armazenar os templates específicos de cada tipo de exame, de forma não relacional.

Assim, a estrutura relacional do PostgreSQL será aproveitada para os dados convencionais da aplicação, enquanto os templates serão armazenados como documentos JSON.

### 4.4. Arquitetura

O backend seguirá a arquitetura de camadas: (Controller - Service - Repository) e possuirá dois módulos Inicialmente. Laudos (inclui o acesso aos templates como parte interna) e Acesso.

No frontend, o núcleo de composição (Motor de Processamento de texto) como unidade isolada, sem dependência de UI ou de rede. É a única fronteira que o próprio sistema impõe. O restante do frontend pode seguir organização simples por funcionalidade seguindo os padrões de código limpo e sustentável.

Os objetivos dessa organização são para manter baixo acoplamento, alta coesão e seguir as boas práticas do SOLID.

### 4.5. Estratégia de testes

Os testes serão imprescindíveis para servir como guard-rail do Agente de IA. Dessa forma, suas alterações no código deverão ser validadas previamente pela cobertura de testes e assegurar que realmente funcionam sem quebrar o sistema.

Para isso deve ter uma cobertura razoável de testes automatizados unitários voltados para o cumprimento das principais regras de negócio do motor de processamento, pois é lá que mora o núcleo do principal requisito do sistema.

Além disso, também deve existir uma cobertura de testes de integração para garantir o funcionamento básico da aplicação como um todo. Garantido integração contínua de novas funcionalidades sem afetar funcionalidades antigas. Além de balizar o Agente de IA nas próprias tasks em que ele esteja envolvido, seja de adição, refatoração ou bug fixing.

Os testes deverão ajudar a garantir que:

- Novas funcionalidades não comprometam comportamentos já existentes.
- Alterações preservem os contratos e comportamentos esperados pelos módulos.
- Cada solução implementada pelo agente possa ser validada por meio de testes automatizados.

Portanto, os testes não serão apenas uma etapa posterior à implementação: deverão atuar como mecanismos de validação durante o processo de desenvolvimento.

### 4.6. Organização do repositório

O projeto deverá utilizar a abordagem de **monorepo**, mantendo frontend, backend e os demais componentes relacionados em um mesmo repositório.

Essa escolha busca:

- Facilitar a execução de testes de integração.
- Manter os componentes do sistema em um único contexto de versionamento.
- Permitir que o agente de IA tenha acesso ao contexto do projeto em um mesmo repositório, facilitando a compreensão das dependências e das relações entre suas partes.

### 4.7. CI/CD

A automação do processo de integração e entrega contínuas deverá utilizar **GitHub Actions**.

A pipeline deverá executar as verificações e os testes automatizados necessários para impedir que alterações sejam publicadas quando os testes não tiverem sido aprovados.

### 4.8. Containerização e execução local

As aplicações deverão ser containerizadas com **Docker** e orquestradas localmente por meio do **Docker Compose**.

Essa abordagem busca:

- Padronizar a inicialização das aplicações.
- Reduzir a necessidade de configurar manualmente os ambientes de desenvolvimento.
- Facilitar a reprodução do ambiente.
- Preparar a aplicação para um futuro processo de deploy.

### 4.9. Ambientes

O projeto deverá possuir dois ambientes distintos:

- **Testes:** destinado à execução e validação das alterações.
- **Produção:** destinado à utilização efetiva do sistema.

### 4.10. Segurança do texto do laudo

- **XSS:** o que vem do template, do formulário ou do editor é tratado como dado. O texto é inserido no editor como texto, nunca como HTML.
- O editor aceita somente os formatos de texto necessários. Imagem, vídeo, fórmula e link ficam desabilitados.
- O código da aplicação não exporta HTML do editor (`getSemanticHTML`), e os formatos de fórmula e vídeo nunca são registrados: a versão 2.0.3 tem neles uma falha de XSS sem correção (CVE-2025-15056). O copiar e o recortar padrão do Quill são mantidos.
- **SQL Injection:** o banco é acessado só pelo EF Core, com consultas parametrizadas. Nenhum SQL é montado por concatenação.
- O backend valida o que recebe e não confia em restrições feitas no frontend.

### 4.11. Autenticação

- Login por e-mail e senha. A API emite um token JWT válido por 8 horas, sem renovação automática, e o Next.js o guarda em cookie `HttpOnly`.
- Senha com o `PasswordHasher` do ASP.NET, sem o Identity completo.
- Protegidos: as telas de exames, a tela "Laudos" e os endpoints `/exames` e `/laudos`. `/health` e o login ficam abertos.
- A falha de login tem a mesma mensagem para e-mail inexistente, senha errada e usuário inativo.
- O cabeçalho mostra o nome do usuário; o "Sair" fica na barra lateral.
- Não há cadastro nem recuperação de senha pelo sistema.
- Antes da produção é obrigatório limitar as tentativas de login e definir como criar usuários.

## 5. Diretrizes para o desenvolvimento assistido por IA

As decisões e os requisitos descritos neste documento devem servir como contexto para o desenvolvimento do projeto com o Claude Code.

Durante a implementação, é importante preservar as diretrizes estabelecidas:

- Respeitar as tecnologias e as decisões arquiteturais definidas neste documento.
- Manter o motor de composição dos laudos no frontend, garantindo a atualização em tempo real sem chamadas ao backend a cada alteração de campo.
- Preservar os limites e as responsabilidades dos módulos.
- Utilizar testes automatizados como proteção contra regressões e como mecanismo de validação das alterações.
- Não antecipar a implementação das funcionalidades classificadas como futuras sem que seus requisitos sejam previamente especificados.
- Não trazer mais complexidade para o sistema. Só sugerir melhoras depois do primeiro protótipo criado.

Este documento registra o contexto e as decisões já tomadas. Detalhes de implementação, regras de negócio específicas e requisitos ainda não definidos deverão ser tratados em especificações próprias, conforme forem necessários ao desenvolvimento.
