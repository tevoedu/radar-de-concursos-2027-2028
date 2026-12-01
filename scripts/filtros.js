import { daysSince } from './calculos.js';

export const BRAZIL_STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filterContests(contests, filters = {}, now = new Date()) {
  return contests.filter(c => {
    const haystack = norm([
      c.nome, c.sigla, c.instituicao, c.uf, c.municipio, c.esfera,
      ...(c.cargos || []).map(x => `${x.nome} ${x.area}`),
      ...(c.observacoes || []), c.situacao?.rotulo
    ].join(' '));
    if (filters.query && !haystack.includes(norm(filters.query))) return false;
    if (filters.state && c.uf !== filters.state) return false;
    if (filters.sphere && c.esfera !== filters.sphere) return false;
    if (filters.level && !(c.escolaridade || []).map(norm).includes(norm(filters.level))) return false;
    if (filters.status && c.situacao?.codigo !== filters.status) return false;
    if (filters.year && !(c.horizonte_monitoramento || []).includes(Number(filters.year))) return false;
    const p = c.probabilidade_realizacao?.valor;
    if (filters.probability === 'estimated' && !Number.isFinite(p)) return false;
    if (filters.probability === 'unknown' && Number.isFinite(p)) return false;
    if (filters.probability === 'gte50' && !(Number.isFinite(p) && p >= 50)) return false;
    if (filters.probability === 'gte80' && !(Number.isFinite(p) && p >= 80)) return false;
    if (filters.recent === '90') {
      const age = daysSince(c.ultima_movimentacao || c.atualizado_em, now);
      if (age === null || age < 0 || age > 90) return false;
    }
    return true;
  });
}

export function populateFilters(contests, elements) {
  const fill = (select, values, labeler = x => x) => {
    if (!select) return;
    const first = select.options[0]?.cloneNode(true);
    select.replaceChildren(...(first ? [first] : []));
    [...new Set(values.filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b),'pt-BR')).forEach(value => {
      const option = document.createElement('option'); option.value = value; option.textContent = labeler(value); select.append(option);
    });
  };
  fill(elements.state, BRAZIL_STATES);
  fill(elements.sphere, contests.map(c => c.esfera), value => ({federal:'Federal',estadual:'Estadual',municipal:'Municipal',distrital:'Distrital'}[value] || value));
  fill(elements.status, contests.map(c => c.situacao?.codigo), value => contests.find(c => c.situacao?.codigo === value)?.situacao?.rotulo || value);
}
