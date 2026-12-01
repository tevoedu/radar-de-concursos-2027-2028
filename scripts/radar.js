import { radarRadius, deterministicAngle, getNextMilestone, formatDate } from './calculos.js';

export function radarPoint(contest, now = new Date(), zoom = 1) {
  const angle = deterministicAngle(contest.id);
  const radius = radarRadius(contest, now) * zoom;
  return { x: 50 + Math.cos(angle) * radius * 46, y: 50 + Math.sin(angle) * radius * 46, radius };
}

const colorClass = color => ({verde:'green',laranja:'orange',ciano:'cyan',amarelo:'yellow',vermelho:'red',cinza:'grey'}[color] || 'cyan');

export function renderRadar(contests, elements, selectedId, onSelect, now = new Date(), zoom = 1) {
  const host = elements.markers;
  if (!host) return;
  host.replaceChildren();
  contests.forEach(contest => {
    const point = radarPoint(contest, now, zoom);
    const marker = document.createElement('button');
    const side = point.x > 50 ? 'marker-left' : 'marker-right';
    marker.type = 'button';
    marker.className = `radar-marker ${colorClass(contest.situacao?.cor)} ${side}${contest.id === selectedId ? ' selected' : ''}`;
    marker.style.left = `${point.x}%`;
    marker.style.top = `${point.y}%`;
    marker.setAttribute('aria-label', `${contest.sigla}: ${contest.nome}; ${contest.situacao?.rotulo || 'situação não informada'}`);
    marker.innerHTML = `<span class="dot"></span><span class="marker-label">${escapeHTML(contest.sigla)}</span>`;
    marker.addEventListener('click', () => onSelect(contest.id));
    host.append(marker);
  });
}

export function renderRadarFocus(contest, host, onOpen) {
  if (!host) return;
  if (!contest) {
    host.innerHTML = '<div class="focus-empty">Selecione um marcador para abrir a ficha do concurso.</div>';
    return;
  }
  const next = getNextMilestone(contest);
  const dateText = next ? `${formatDate(next.date.toISOString().slice(0,10))} · ${next.kind}` : 'Nenhuma data futura cadastrada';
  const prob = contest.probabilidade_realizacao?.valor;
  host.innerHTML = `<div class="focus-top"><div class="focus-icon">${escapeHTML(contest.sigla)}</div><div><h3>${escapeHTML(contest.nome)}</h3><p>${escapeHTML(contest.uf)} · ${escapeHTML(contest.municipio || 'Município não informado')}</p></div></div><span class="status-pill">${escapeHTML(contest.situacao?.rotulo || 'Situação não informada')}</span><div class="focus-data"><div><small>PRÓXIMO MARCO</small><b>${escapeHTML(dateText)}</b></div><div><small>PROBABILIDADE</small><b>${Number.isFinite(prob) ? `${prob}%` : 'Não estimada'}</b></div><div><small>ÚLTIMA MOVIMENTAÇÃO</small><b>${escapeHTML(contest.ultima_movimentacao || 'Não informada')}</b></div><div><small>CONFIANÇA DA DATA</small><b>${escapeHTML(next?.confidence || 'Desconhecida')}</b></div></div><p class="focus-detail">${escapeHTML(contest.proximo_movimento || contest.situacao?.descricao || '')}</p><button class="focus-action" type="button" data-open-detail>ABRIR FICHA COMPLETA ↗</button>`;
  host.querySelector('[data-open-detail]')?.addEventListener('click', () => onOpen(contest.id));
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
