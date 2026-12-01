const ROOT = new URL('../', import.meta.url);
const localUrl = path => new URL(path.replace(/^\//, ''), ROOT).href;

export function validateContest(record) {
  const issues = [];
  for (const key of ['schema_version', 'id', 'nome', 'sigla']) {
    if (!(key in (record || {}))) issues.push(`Campo obrigatório ausente: ${key}`);
  }
  if (record?.id && (typeof record.id !== 'string' || !/^[a-z0-9][a-z0-9-]+$/.test(record.id))) issues.push('ID deve usar letras minúsculas, números e hífens.');
  if (record?.situacao !== undefined && (!record.situacao || typeof record.situacao !== 'object' || Array.isArray(record.situacao))) issues.push('situacao deve ser um objeto.');
  if (record?.previsoes !== undefined && (!record.previsoes || typeof record.previsoes !== 'object' || Array.isArray(record.previsoes))) issues.push('previsoes deve ser um objeto.');
  for (const [kind, prediction] of Object.entries(record?.previsoes || {})) {
    if (prediction?.data && !/^\d{4}-\d{2}-\d{2}$/.test(prediction.data)) issues.push(`Data inválida em previsoes.${kind}.data`);
  }
  if (record?.probabilidade_realizacao !== undefined && (!record.probabilidade_realizacao || typeof record.probabilidade_realizacao !== 'object' || Array.isArray(record.probabilidade_realizacao))) issues.push('probabilidade_realizacao deve ser um objeto.');
  const probability = record?.probabilidade_realizacao?.valor;
  if (probability !== null && probability !== undefined && (!Number.isFinite(probability) || probability < 0 || probability > 100)) {
    issues.push('probabilidade_realizacao.valor deve estar entre 0 e 100 ou ser null.');
  }
  if (record?.programa_estudos !== undefined && !Array.isArray(record.programa_estudos)) issues.push('programa_estudos deve ser uma lista.');
  if (record?.fontes !== undefined && !Array.isArray(record.fontes)) issues.push('fontes deve ser uma lista.');
  return { valid: issues.length === 0, issues };
}

export function normalizeContest(record) {
  const predictions = record.previsoes && typeof record.previsoes === 'object' ? record.previsoes : {};
  const dateSlot = key => ({ data: null, confianca: 'desconhecida', ...(predictions[key] && typeof predictions[key] === 'object' ? predictions[key] : {}) });
  const rawStatus = record.situacao && typeof record.situacao === 'object' ? record.situacao : {};
  const status = { codigo: 'acompanhamento', rotulo: 'Situação não informada', cor: 'cinza', descricao: 'O JSON não trouxe um estágio institucional.', ...rawStatus };
  const study = Array.isArray(record.programa_estudos) ? record.programa_estudos.map(subject => ({
    ...subject, blocos: Array.isArray(subject.blocos) ? subject.blocos.map(block => ({ ...block, topicos: Array.isArray(block.topicos) ? block.topicos : [] })) : []
  })) : [];
  const normalizedPredictions = { edital: dateSlot('edital'), inscricoes: dateSlot('inscricoes'), prova: dateSlot('prova') };
  const probability = record.probabilidade_realizacao && typeof record.probabilidade_realizacao === 'object'
    ? record.probabilidade_realizacao : {};
  return {
    ...record,
    instituicao: record.instituicao || record.nome || record.sigla,
    esfera: record.esfera || 'outro',
    uf: record.uf || null,
    municipio: record.municipio || null,
    cargos: Array.isArray(record.cargos) ? record.cargos : [],
    escolaridade: Array.isArray(record.escolaridade) ? record.escolaridade : [],
    horizonte_monitoramento: Array.isArray(record.horizonte_monitoramento) ? record.horizonte_monitoramento : [],
    remuneracao: record.remuneracao && typeof record.remuneracao === 'object' ? record.remuneracao : {},
    situacao: status,
    previsoes: normalizedPredictions,
    probabilidade_realizacao: { valor: null, metodo: null, ...probability },
    historico_movimentacoes: Array.isArray(record.historico_movimentacoes) ? record.historico_movimentacoes : [],
    fontes: Array.isArray(record.fontes) ? record.fontes : [],
    observacoes: Array.isArray(record.observacoes) ? record.observacoes : [],
    beneficios: Array.isArray(record.beneficios) ? record.beneficios : [],
    imagens: record.imagens && typeof record.imagens === 'object' ? record.imagens : { logo: '', banner: '' },
    programa_estudos: study
  };
}

async function fetchJSON(path, signal) {
  const response = await fetch(localUrl(path), { cache: 'no-cache', signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export async function loadCatalog() {
  const controller = new AbortController();
  const index = await fetchJSON('dados/indice.json', controller.signal);
  if (!Array.isArray(index.concursos)) throw new Error('dados/indice.json: campo concursos deve ser uma lista.');
  const seen = new Set();
  const contests = [];
  const warnings = [];
  const settled = await Promise.allSettled(index.concursos.map(path => fetchJSON(`dados/${path}`, controller.signal)));
  settled.forEach((result, i) => {
    if (result.status === 'rejected') {
      warnings.push(`Falha ao carregar ${index.concursos[i]}: ${result.reason?.message || result.reason}`);
      return;
    }
    const rawRecord = result.value;
    const check = validateContest(rawRecord);
    if (!check.valid) {
      warnings.push(`${rawRecord?.id || index.concursos[i]} ignorado: ${check.issues.join('; ')}`);
      return;
    }
    if (seen.has(rawRecord.id)) {
      warnings.push(`ID duplicado ignorado: ${rawRecord.id}`);
      return;
    }
    seen.add(rawRecord.id);
    contests.push(normalizeContest(rawRecord));
  });
  let panel = {};
  if (index.painel) {
    try { panel = await fetchJSON(`dados/${index.painel}`, controller.signal); }
    catch (error) { warnings.push(`Painel complementar indisponível: ${error.message}`); }
  }
  return { index, contests, panel, warnings };
}
