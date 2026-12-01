# Manual de cadastro de concursos via JSON

O site é estático. Cada concurso ocupa um arquivo independente em `dados/concursos/`. O índice é reconstruído pela workflow do GitHub Actions quando arquivos são enviados para a branch `main`.

## Passo a passo

1. Copie `modelo-concurso.json`.
2. Dê ao arquivo um nome curto e único, por exemplo `tribunal-ce.json`.
3. Preencha `id` com identificador exclusivo em minúsculas, sem acentos e com hífens.
4. Atualize somente informações sustentadas por fonte identificada.
5. Salve em `dados/concursos/` e envie o commit.
6. Acompanhe a execução de **Publicar Radar no GitHub Pages** em **Actions**.

Não edite o HTML, os módulos de JavaScript ou `dados/indice.json`: o índice é gerado durante a publicação. Ao executar localmente, use `python scripts/gerar-indice.py` para reconstruí-lo.

## Campos importantes

| Campo | Uso |
|---|---|
| `id` | Identificador único e estável; não reutilize IDs. |
| `nome`, `sigla`, `instituicao` | Identificação do concurso. |
| `esfera`, `uf`, `municipio` | Localização e esfera administrativa. |
| `cargos` | Cargos, áreas, escolaridade e requisito histórico. |
| `remuneracao` | Valores numéricos em reais, sem formatação textual. |
| `situacao` | Código e rótulo do estágio institucional, com cor semanticamente consistente. |
| `previsoes` | Datas em `AAAA-MM-DD` ou `null`, acompanhadas de confiança. |
| `probabilidade_realizacao.valor` | Percentual de 0 a 100 ou `null`; só preencher com método explicitado. |
| `ultima_movimentacao` | Data da última movimentação documentada. |
| `historico_movimentacoes` | Cronologia com data, título e descrição. |
| `fontes` | Título, descrição, URL e tipo da fonte. Dê preferência a documentos oficiais. |
| `imagens` | URLs HTTP(S) válidas; deixe vazias quando não houver imagem confiável. |
| `programa_estudos` | Matérias e tópicos. Identifique conteúdos sugeridos como complementos, sem apresentá-los como edital oficial. |

Campos desconhecidos devem ser `null`, `[]` ou string vazia conforme o tipo esperado. Não use `0` para representar valor desconhecido. `0` é um valor numérico real.

## Situação e cores

- `verde`: comissão ou ato formal confirmado, autorização, ou etapa formal favorável.
- `ciano`: acompanhamento sem ato formal de maior avanço.
- `amarelo`: informação em análise ou com incerteza relevante.
- `laranja`: movimentação/estruturação institucional relevante.
- `vermelho`: edital publicado.
- `cinza`: suspenso, encerrado ou sem movimentação relevante.

O campo `situacao.codigo` deve ser estável (ex.: `comissao_formada`, `grupo_trabalho`, `edital_publicado`, `suspenso`). O rótulo é a apresentação legível.

## Como o raio do radar é calculado

O sistema encontra a menor data futura não nula entre `previsoes.prova.data`, `previsoes.edital.data` e `previsoes.inscricoes.data`.

- Sem data futura cadastrada: raio relativo **0,86**, próximo da borda.
- Com data futura: raio contínuo `0,14 + (dias até o marco / 730) × 0,68`, limitado ao intervalo **0,14–0,82**.
- Edital publicado: raio especial **0,12**.

O marcador avança gradualmente em direção ao centro à medida que o tempo passa. A posição angular é determinística, derivada do ID, e não muda quando os filtros são alterados.

**A probabilidade e a confiança não participam da fórmula.** Um concurso pode ter probabilidade desconhecida e data prevista; ou percentual estimado sem data. O painel os apresenta em campos separados. A ausência de datas nunca é substituída por uma previsão automática.

## Exemplo mínimo

```json
{
  "schema_version": "1.0.0",
  "id": "orgao-ce-tecnico-administrativo",
  "nome": "Órgão Público do Ceará — Técnico Administrativo",
  "sigla": "OPCE",
  "instituicao": "Órgão Público do Ceará",
  "esfera": "estadual",
  "uf": "CE",
  "municipio": "Fortaleza",
  "horizonte_monitoramento": [2027, 2028],
  "cargos": [
    {
      "nome": "Técnico Administrativo",
      "area": "Apoio administrativo",
      "escolaridade": "médio",
      "requisito_historico": null
    }
  ],
  "escolaridade": ["médio"],
  "vagas": {"quantidade_atual": null, "detalhe": "Não informado em fonte oficial."},
  "remuneracao": {
    "vencimento_base": null,
    "auxilio_alimentacao": null,
    "total_base_alimentacao": null,
    "moeda": "BRL",
    "referencia": null
  },
  "jornada_horas_semanais": null,
  "situacao": {
    "codigo": "acompanhamento",
    "rotulo": "Em acompanhamento",
    "cor": "ciano",
    "descricao": "Monitoramento sem nova etapa formal identificada."
  },
  "previsoes": {
    "edital": {"data": null, "confianca": "desconhecida"},
    "inscricoes": {"data": null, "confianca": "desconhecida"},
    "prova": {"data": null, "confianca": "desconhecida"}
  },
  "probabilidade_realizacao": {
    "valor": null,
    "metodo": null,
    "observacao": "Sem percentual sustentado por metodologia e fontes."
  },
  "ultima_movimentacao": null,
  "atualizado_em": "2026-12-01",
  "historico_movimentacoes": [],
  "fontes": [],
  "imagens": {"logo": "", "banner": ""},
  "programa_estudos": []
}
```

Esse exemplo demonstra o formato, não um concurso real. Substitua o identificador, as informações e a data-base pelos dados efetivamente pesquisados.

## Validação local

```bash
python scripts/validar-dados.py
npm test
```

Antes do commit, valide se o ID é único, se as datas seguem ISO (`AAAA-MM-DD`), se percentuais estão entre 0 e 100 e se as URLs das fontes apontam para os documentos corretos.
