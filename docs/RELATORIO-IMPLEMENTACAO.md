# Relatório de implementação — Radar Inteligente de Concursos

**Data-base dos dados migrados:** 01/12/2026  
**Formato de publicação:** HTML/CSS/JavaScript estáticos no GitHub Pages

## Arquivos criados e organizados

- `index.html`: interface principal, com central de comando, radar, catálogo, análises, comparativo, estudos e fontes.
- `estilos/global.css`: identidade visual escura e tecnológica, responsividade, animações e suporte a redução de movimento.
- `scripts/app.js`: inicialização, renderização, filtros conectados, ficha individual, indicadores, comparativo, programa e fontes.
- `scripts/calculos.js`: leitura de datas, raio temporal, formatação e funções auxiliares.
- `scripts/radar.js`: posicionamento polar determinístico, marcadores, seleção e painel de leitura.
- `scripts/filtros.js`: filtros combináveis.
- `scripts/json-loader.js`: manifesto, carregamento sem backend, validação básica e prevenção de IDs duplicados.
- `scripts/gerar-indice.py`: descoberta de todos os JSONs no diretório de concursos e regeneração do manifesto.
- `scripts/validar-dados.py`: verificação de campos, IDs, datas e probabilidades.
- `scripts/testar-app.js` e `package.json`: testes automatizados e comandos npm.
- `dados/indice.json`, `dados/painel.json`, `dados/esquema-concurso.schema.json` e os arquivos individuais de cada concurso.
- `modelo-concurso.json`: contrato inicial para novos cadastros.
- `docs/ADICIONAR-CONCURSO.md`: documentação do processo de inclusão de concursos.
- `.github/workflows/pages.yml`: construção do índice, validação e deploy automático no GitHub Pages.
- `README.md`: instruções de execução, publicação e manutenção.
- `dossie-original.html`: cópia integral do HTML de entrada, preservada como referência.

## Concursos migrados

1. **MPPE — Técnico Ministerial, Área Administrativa (PE).** Foram migrados o status de comissão constituída, histórico de movimentações, referências de remuneração e jornada, última banca e edital, prova anterior, observações, 10 fontes e 11 blocos de conteúdo programático (319 tópicos).
2. **ALRN — Técnico Legislativo, Apoio Administrativo (RN).** Foram migrados o status de grupo de trabalho/estruturação, cronologia institucional, referências de remuneração e jornada, última banca e edital, prova anterior, observações, 9 fontes e 6 blocos de conteúdo programático (51 tópicos).

Também foi migrado o comparativo de 11 critérios, o material contextual das seções do dossiê, os registros de provas anteriores e as etapas/plano de estudos.

**Total migrado:** 2 concursos, 17 blocos de matérias e 370 tópicos de estudo. Os 19 links de fontes presentes no documento foram organizados por órgão.

## Funcionalidades implementadas

- Radar com varredura visual animada, anéis, pontos selecionáveis, zoom e foco do concurso selecionado.
- Posição radial calculada pela data futura mais próxima de edital, inscrições ou prova; distância atualizada periodicamente.
- Posição angular determinística pelo ID, sem reposicionamento causado por filtros.
- Cores de sinal associadas ao estágio institucional.
- Probabilidade estimada, confiança das datas e situação apresentadas separadamente.
- Banco de concursos com busca e filtros combináveis por UF, esfera, escolaridade, situação, probabilidade, horizonte e recência.
- Indicadores derivados dos JSONs, comparativo migrado, fichas individuais, histórico, remuneração, provas, fontes e conteúdo programático completo.
- Planejador/etapas de estudo e filtros de matérias/tópicos.
- Carregamento por manifesto JSON com tratamento de erros, prevenção de IDs repetidos, cache revalidado e sincronização automática do catálogo a cada cinco minutos.
- Fallback visual para campos ou imagens opcionais ausentes; nenhum endereço de imagem fictício foi incluído.
- Workflow para descobrir automaticamente os novos JSONs e publicar no Pages.

## Limites mantidos de propósito

O dossiê não forneceu datas futuras oficiais para edital, inscrições ou provas, nem percentuais metodologicamente documentados de probabilidade. Esses campos permanecem `null`/“não estimado”. O horizonte 2027–2028 significa janela de acompanhamento, não previsão de ocorrência. Nenhum novo concurso foi inventado.

## Testes

A suíte Node concluiu **8 testes, com 8 aprovações e zero falhas**: catálogo e IDs, migração dos 17 blocos/370 tópicos, ausência de previsões não documentadas, filtros combinados, cálculo temporal do raio, estabilidade angular, lista dos 27 estados e normalização segura de JSONs incompletos. A validação Python passou pelo JSON Schema e pelas regras de integridade do catálogo. Também foram verificadas a sintaxe dos módulos JavaScript e scripts Python, 56 IDs HTML sem duplicidade, todas as âncoras e referências locais, CSS sem erros de parsing e respostas HTTP 200 para sete caminhos principais (página, CSS, JavaScript, manifesto e JSONs). A cópia de `dossie-original.html` foi comparada byte a byte com o arquivo recebido.

A execução automatizada de navegação visual em Chromium não foi concluída neste ambiente porque o navegador foi bloqueado pela política do ambiente (`ERR_BLOCKED_BY_ADMINISTRATOR`). Portanto, não declaro teste visual ponta a ponta. Recomenda-se abrir a prévia via `python -m http.server 8000` antes de ativar o Pages no repositório.

## Publicação

1. Extraia este pacote para a raiz do repositório GitHub.
2. Envie os arquivos para a branch `main`.
3. Em `Settings → Pages`, escolha **GitHub Actions**.
4. Verifique a execução da workflow **Publicar Radar no GitHub Pages**.
5. Abra a URL apresentada no resultado do deploy.

## Como acrescentar um JSON

Copie `modelo-concurso.json`, edite o identificador e os dados, salve em `dados/concursos/novo-concurso.json` e faça push para `main`. A workflow executa `scripts/gerar-indice.py`, que inclui todos os arquivos JSON válidos no índice. Consulte o manual para o exemplo e o significado dos campos.
