# Radar Inteligente de Concursos 2027–2028

Central estática de monitoramento de concursos públicos, com interface temática de radar, catálogo JSON, filtros combináveis, análises transparentes, fichas individuais e programas de estudo preservados.

## O que foi migrado

- **MPPE — Técnico Ministerial, Área Administrativa**.
- **ALRN — Técnico Legislativo, Apoio Administrativo**.
- Os **17 blocos de estudo** e **370 tópicos** foram extraídos do dossiê: 11 blocos/319 tópicos do MPPE e 6 blocos/51 tópicos da ALRN.
- Comparativo histórico de **11 critérios**, cronologias institucionais, provas anteriores, fontes, observações e contexto das seções também foram migrados para JSON.
- `dossie-original.html` preserva a cópia integral do HTML recebido para consulta e auditoria.

## Executar localmente

Na pasta do projeto, rode:

```bash
python -m http.server 8000
```

Abra `http://localhost:8000`. O catálogo usa `fetch()` e, por isso, não deve ser aberto diretamente por `file://`.

## Publicar no GitHub Pages

1. Envie todo o conteúdo desta pasta para a branch `main` do repositório.
2. No GitHub, abra **Settings → Pages** e selecione **GitHub Actions** como fonte de publicação.
3. A workflow `.github/workflows/pages.yml` recria o índice de concursos, valida os JSONs, executa os testes e publica o site automaticamente.
4. Consulte a URL gerada na execução da workflow.

A aplicação usa caminhos relativos, sem backend, banco de dados ou API própria. Também funciona em repositórios publicados sob subcaminho. O navegador consulta o manifesto novamente a cada cinco minutos e atualiza os dados quando uma nova publicação é detectada.

## Adicionar um concurso

1. Copie `modelo-concurso.json`.
2. Salve o novo registro em `dados/concursos/identificador.json`.
3. Preencha o `id` exclusivo, situação, fontes e os campos conhecidos. Use `null` quando a informação não estiver disponível.
4. Faça commit e push para `main`.
5. A workflow identifica automaticamente todos os arquivos `.json` dentro de `dados/concursos/` e reconstrói `dados/indice.json`. Não é necessário editar HTML ou JavaScript.

Consulte [`docs/ADICIONAR-CONCURSO.md`](docs/ADICIONAR-CONCURSO.md) para o contrato de dados, exemplo completo e regras editoriais.

## Estrutura

```text
.
├── index.html
├── dossie-original.html
├── modelo-concurso.json
├── package.json
├── dados/
│   ├── indice.json
│   ├── painel.json
│   ├── esquema-concurso.schema.json
│   └── concursos/
│       ├── mppe.json
│       └── alrn.json
├── estilos/global.css
├── scripts/
│   ├── app.js
│   ├── calculos.js
│   ├── filtros.js
│   ├── json-loader.js
│   ├── radar.js
│   ├── gerar-indice.py
│   ├── validar-dados.py
│   └── testar-app.js
├── docs/
└── .github/workflows/pages.yml
```

## Testes

```bash
npm test
npm run validate
npm run build:index
```

## Regras centrais

- A distância do centro do radar representa **proximidade temporal**, calculada pela próxima data futura conhecida entre edital, inscrições e prova.
- Sem data futura, o marcador permanece na órbita externa. Edital publicado recebe posição especial próxima ao centro.
- **Probabilidade, confiança e situação institucional são variáveis independentes**. Não são misturadas para calcular o raio.
- O sistema não inventa probabilidade, datas, vagas atuais, fontes ou logotipos.
- As informações dos concursos migrados refletem o dossiê fornecido, com data-base de 01/12/2026. Atualize e confira os canais oficiais antes de usar as informações como orientação.
