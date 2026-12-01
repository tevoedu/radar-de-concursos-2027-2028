import { loadCatalog } from './json-loader.js';
import { filterContests, populateFilters } from './filtros.js';
import { renderRadar, renderRadarFocus } from './radar.js';
import { formatBRL, formatDate, getFutureMilestones, getNextMilestone, daysSince, confidenceLabel } from './calculos.js';

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plural = (n, one, many = `${one}s`) => n === 1 ? one : many;
const fmtInt = n => new Intl.NumberFormat('pt-BR').format(n);

let contests = [], panel = {}, index = {}, filtered = [], selectedId = null, zoom = 1;
let syllabusSearch = '', syllabusSide = 'all', syllabusType = 'all';

function filtersFromUI() {
  return {
    query: $('#searchInput')?.value.trim() || '',
    state: $('#stateFilter')?.value || '',
    sphere: $('#sphereFilter')?.value || '',
    level: $('#levelFilter')?.value || '',
    status: $('#statusFilter')?.value || '',
    probability: $('#probabilityFilter')?.value || '',
    year: $('#yearFilter')?.value || '',
    recent: $('#recentFilter')?.value || ''
  };
}

function applyFilters() {
  const now = new Date();
  filtered = filterContests(contests, filtersFromUI(), now)
    .sort((a, b) => (b.ultima_movimentacao || '').localeCompare(a.ultima_movimentacao || ''));
  const summary = Object.values(filtersFromUI()).filter(Boolean).length;
  $('#filterSummary').textContent = summary ? `${summary} filtro(s) combinado(s) · ${filtered.length} resultado(s)` : 'Nenhum filtro aplicado.';
  $('#resultCount').textContent = `${filtered.length} ${plural(filtered.length, 'REGISTRO', 'REGISTROS')}`;
  $('#radarCount').textContent = `${filtered.length} SINAIS`;
  renderContestCards(filtered);
  const selected = filtered.find(c => c.id === selectedId) || (filtered[0] || null);
  if (selected) selectedId = selected.id;
  renderRadar(filtered, { markers: $('#radarMarkers') }, selectedId, chooseContest, now, zoom);
  renderRadarFocus(selected, $('#radarFocus'), openDetails);
  if (!filtered.length) $('#emptyState').hidden = false;
  else $('#emptyState').hidden = true;
}

function chooseContest(id) {
  selectedId = id;
  renderRadar(filtered, { markers: $('#radarMarkers') }, selectedId, chooseContest, new Date(), zoom);
  const contest = contests.find(c => c.id === id);
  renderRadarFocus(contest, $('#radarFocus'), openDetails);
}

function signalColor(c) {
  const colors = { verde:'#73dfa7', ciano:'#50d8e8', amarelo:'#efc56a', laranja:'#f09a59', vermelho:'#ff6b74', cinza:'#84939c' };
  return colors[c?.situacao?.cor] || colors.ciano;
}

function renderContestCards(list) {
  const host = $('#contestGrid');
  if (!list.length) { host.innerHTML = ''; return; }
  host.innerHTML = list.map(c => {
    const job = c.cargos?.[0] || {};
    const pay = c.remuneracao?.total_base_alimentacao ?? c.remuneracao?.vencimento_base;
    const date = getNextMilestone(c);
    const last = c.ultima_movimentacao || c.atualizado_em;
    return `<article class="contest-card" style="--signal:${signalColor(c)}">
      <div class="card-head"><div class="card-identity">${validHttpUrl(c.imagens?.logo) ? `<span class="contest-logo-wrap"><span class="contest-logo-fallback">${esc(c.sigla)}</span><img class="contest-logo" src="${safeUrl(c.imagens.logo)}" alt="Logotipo ${esc(c.sigla)}" loading="lazy" onerror="this.remove()"></span>` : `<span class="contest-logo-fallback">${esc(c.sigla)}</span>`}<div><div class="card-kicker">${esc(c.uf)} · ${esc(c.sigla)} · ${esc(c.esfera || 'esfera não informada')}</div><h3>${esc(job.nome || c.nome)}</h3><div class="card-subtitle">${esc(job.area || c.instituicao)} · ${esc(c.municipio || 'Município não informado')}</div></div></div><span class="card-status">${esc(c.situacao?.rotulo || 'Não informado')}</span></div>
      <div class="card-stats"><div><small>BASE + ALIMENTAÇÃO</small><b>${formatBRL(pay)}</b></div><div><small>JORNADA</small><b>${Number.isFinite(c.jornada_horas_semanais) ? `${c.jornada_horas_semanais}h/sem` : 'N/I'}</b></div><div><small>PRÓXIMA DATA</small><b>${date ? formatDate(date.date.toISOString().slice(0,10), {day:'2-digit',month:'short',year:'2-digit',timeZone:'UTC'}) : 'Não prevista'}</b></div></div>
      <div class="card-note"><b>Próximo movimento:</b> ${esc(c.proximo_movimento || c.situacao?.descricao || 'Acompanhar fontes oficiais.')}</div>
      <div class="card-foot"><span>ATUALIZADO ${esc(last || 'SEM DATA')}</span><button type="button" data-details="${esc(c.id)}">FICHA COMPLETA ↗</button></div></article>`;
  }).join('');
  host.querySelectorAll('[data-details]').forEach(btn => btn.addEventListener('click', () => openDetails(btn.dataset.details)));
}

function renderMetrics() {
  const now = new Date();
  const formal = contests.filter(c => ['comissao_formada','autorizado','edital_publicado'].includes(c.situacao?.codigo)).length;
  const recent = contests.filter(c => { const age = daysSince(c.ultima_movimentacao || c.atualizado_em, now); return age !== null && age >= 0 && age <= 90; }).length;
  const dates = contests.filter(c => getFutureMilestones(c, now).length > 0).length;
  $('#heroTotal').textContent = fmtInt(contests.length);
  $('#metricTotal').textContent = fmtInt(contests.length);
  $('#metricFormal').textContent = fmtInt(formal);
  $('#metricRecent').textContent = fmtInt(recent);
  $('#metricDates').textContent = fmtInt(dates);
  $('#dataVersion').textContent = `BASE ${index.versao || '1.0'}`;
  $('#baseDate').textContent = formatDate(index.atualizado_em, {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).toUpperCase();
  $('#lastUpdate').textContent = formatDate(index.atualizado_em, {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'});
}

function renderAnalysis() {
  const now = new Date();
  const withDate = contests.filter(c => getFutureMilestones(c, now).length);
  const withProb = contests.filter(c => Number.isFinite(c.probabilidade_realizacao?.valor));
  const recent = contests.filter(c => { const age = daysSince(c.ultima_movimentacao || c.atualizado_em, now); return age !== null && age >= 0 && age <= 90; });
  const bestPay = [...contests].filter(c => Number.isFinite(c.remuneracao?.total_base_alimentacao)).sort((a,b) => b.remuneracao.total_base_alimentacao-a.remuneracao.total_base_alimentacao)[0];
  const maxVacancies = [...contests].filter(c => Number.isFinite(c.vagas?.ultima_oferta)).sort((a,b) => b.vagas.ultima_oferta-a.vagas.ultima_oferta)[0];
  const cards = [
    ['DATAS FUTURAS CADASTRADAS', `${withDate.length}/${contests.length}`, withDate.length ? 'Registros com ao menos um marco futuro no JSON.' : 'Nenhum edital, inscrição ou prova possui data futura cadastrada.'],
    ['PROBABILIDADE CALCULÁVEL', `${withProb.length}/${contests.length}`, 'Probabilidade permanece separada da confirmação oficial; dados ausentes não são estimados pelo sistema.'],
    ['MOVIMENTAÇÃO ≤ 90 DIAS', `${recent.length}`, 'Contagem baseada na última movimentação registrada no histórico.'],
    ['MAIOR REFERÊNCIA REMUNERATÓRIA', bestPay ? formatBRL(bestPay.remuneracao.total_base_alimentacao) : 'N/I', bestPay ? `${bestPay.sigla} · base + alimentação, referência ${bestPay.remuneracao.referencia || 'não informada'}.` : 'Sem valores comparáveis no catálogo.'],
    ['MAIOR OFERTA HISTÓRICA', maxVacancies ? `${maxVacancies.vagas.ultima_oferta} vagas` : 'N/I', maxVacancies ? `${maxVacancies.sigla} · edital ${maxVacancies.vagas.ano_ultima_oferta}. Não representa vagas atuais.` : 'Não há quantidade histórica informada.'],
    ['NÍVEL MÉDIO', `${contests.filter(c => (c.escolaridade || []).includes('médio')).length}`, 'Contagem de registros com nível médio declarado nos dados.']
  ];
  $('#analysisGrid').innerHTML = cards.map(([label,value,desc]) => `<article class="analysis-card"><small>${esc(label)}</small><strong>${esc(value)}</strong><p>${esc(desc)}</p></article>`).join('');
  const nearest = contests.map(c=>({c,next:getNextMilestone(c,now)})).filter(x=>x.next).sort((a,b)=>a.next.date-b.next.date);
  const rankedProbability = [...withProb].sort((a,b)=>b.probabilidade_realizacao.valor-a.probabilidade_realizacao.valor).map(c=>({c}));
  const latest = [...contests].sort((a,b)=>(b.ultima_movimentacao||'').localeCompare(a.ultima_movimentacao||'')).map(c=>({c}));
  const wages = [...contests].filter(c=>Number.isFinite(c.remuneracao?.total_base_alimentacao)).sort((a,b)=>b.remuneracao.total_base_alimentacao-a.remuneracao.total_base_alimentacao).map(c=>({c}));
  const vacancies = [...contests].filter(c=>Number.isFinite(c.vagas?.ultima_oferta)).sort((a,b)=>b.vagas.ultima_oferta-a.vagas.ultima_oferta).map(c=>({c}));
  const stageOrder = {edital_publicado:6,banca_contratada:5,autorizado:4,comissao_formada:3,grupo_trabalho:2,solicitado:1,anunciado:1,acompanhamento:0};
  const confirmation = [...contests].sort((a,b)=>(stageOrder[b.situacao?.codigo]??0)-(stageOrder[a.situacao?.codigo]??0)).map(c=>({c}));
  const rank = (title, list, formatter, empty) => `<article class="rank-card"><h3>${esc(title)}</h3>${list.length ? `<ol>${list.slice(0,5).map((item,i)=>`<li><span class="rank-index">0${i+1}</span><div><b>${esc(item.c.sigla)} · ${esc(item.c.nome)}</b><small>${esc(formatter(item))}</small></div></li>`).join('')}</ol>` : `<p class="rank-empty">${esc(empty)}</p>`}</article>`;
  $('#analysisRankings').innerHTML = [
    rank('PRÓXIMOS MARCOS CADASTRADOS',nearest,x=>`${formatDate(x.next.date.toISOString().slice(0,10))} · ${x.next.kind} · confiança ${confidenceLabel(x.next.confidence)}`,'Nenhum edital, inscrição ou prova tem data futura cadastrada.'),
    rank('PROBABILIDADE ESTIMADA',rankedProbability,x=>`${x.c.probabilidade_realizacao.valor}% · estimativa cadastrada`,'Nenhum percentual foi informado; não há ranking probabilístico calculável.'),
    rank('MOVIMENTAÇÃO MAIS RECENTE',latest,x=>`Último registro: ${x.c.ultima_movimentacao || 'data ausente'} · ${x.c.situacao?.rotulo || 'situação não informada'}`,'Sem movimentações datadas.'),
    rank('MAIOR REFERÊNCIA REMUNERATÓRIA',wages,x=>`${formatBRL(x.c.remuneracao.total_base_alimentacao)} · base + alimentação (${x.c.remuneracao.referencia || 'ano não informado'})`,'Sem valores remuneratórios disponíveis.'),
    rank('MAIOR OFERTA HISTÓRICA CONHECIDA',vacancies,x=>`${x.c.vagas.ultima_oferta} vagas no edital ${x.c.vagas.ano_ultima_oferta || 'anterior'} · não representa vagas atuais`,'Nenhum quantitativo histórico foi informado.'),
    rank('ETAPA INSTITUCIONAL',confirmation,x=>`${x.c.situacao?.rotulo || 'Não informada'} · ${x.c.situacao?.descricao || ''}`,'Sem estágio institucional disponível.')
  ].join('');
  $('#analysisNote').textContent = `A base contém ${contests.length} concursos. ${withProb.length === 0 ? 'Nenhum percentual de probabilidade foi fornecido ou calculado.' : `${withProb.length} registro(s) têm estimativa explícita.`} A etapa institucional é ordenada por categoria documentada (edital, banca, autorização, comissão, grupo de trabalho e solicitação); não é uma probabilidade. Datas e confiança não são inferidas automaticamente.`;
}

function renderComparison() {
  const rows = panel.comparativo || [];
  if (!rows.length) { $('#comparisonTable').textContent = 'Comparativo não disponível.'; return; }
  const header = `<thead><tr><th>CRITÉRIO</th><th>MPPE · PERNAMBUCO</th><th>ALRN · RIO GRANDE DO NORTE</th></tr></thead>`;
  const body = rows.map(r => `<tr><th>${esc(r.criterio)}</th><td>${esc(r.mppe)}</td><td>${esc(r.alrn)}</td></tr>`).join('');
  $('#comparisonTable').innerHTML = `<table>${header}<tbody>${body}</tbody></table>`;
}

function renderContext() {
  const contexts = panel.contextos || {};
  const order = ['panorama','atribuicoes','situacao','escolaridade','salarios','provas','sobreposicao','plano'];
  const titles = {panorama:'Panorama',atribuicoes:'Atribuições',situacao:'Situação institucional',escolaridade:'Escolaridade',salarios:'Remuneração e jornada',provas:'Provas anteriores',sobreposicao:'Sobreposição de conteúdos',plano:'Plano de estudo'};
  $('#contextGrid').innerHTML = order.filter(key => contexts[key]).map(key => {
    const c = contexts[key];
    const items = (c.itens || []).slice(0,5);
    return `<article class="context-card"><h3>${esc(titles[key] || c.titulo)}</h3><p>${esc(c.introducao || '')}</p><details><summary>VER DETALHES MIGRADOS</summary><ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></article>`;
  }).join('') + (panel.nota_remuneracao ? `<article class="context-card context-note-wide"><h3>NOTA SOBRE REMUNERAÇÃO</h3><p>${esc(panel.nota_remuneracao)}</p></article>` : '');
}

function renderSyllabus() {
  const search = norm(syllabusSearch);
  const columns = [{id:'mppe',label:'MPPE · REFERÊNCIA 2018'}, {id:'alrn',label:'ALRN · REFERÊNCIA 2022'}];
  let visibleCount = 0;
  const html = columns.filter(col => syllabusSide === 'all' || syllabusSide === col.id).map(col => {
    const contest = contests.find(c => c.sigla.toLowerCase() === col.id);
    const subjects = (contest?.programa_estudos || []).filter(subject => {
      if (syllabusType !== 'all' && subject.categoria !== syllabusType) return false;
      const content = norm([subject.materia,subject.subtitulo,...subject.blocos.flatMap(b=>[b.titulo,...b.topicos])].join(' '));
      return !search || content.includes(search);
    });
    visibleCount += subjects.length;
    return `<div class="syllabus-column"><header><span>${col.label}</span><span>${subjects.length} BLOCOS</span></header>${subjects.map(subject => `<details class="syllabus-card"><summary><span class="subject-no">${esc(subject.numero)}</span><span class="subject-name"><b>${esc(subject.materia)}</b><small>${esc(subject.subtitulo)}</small></span><span class="subject-chip">${esc(col.id.toUpperCase())}</span></summary><div class="syllabus-body">${subject.blocos.map(block => `<section class="topic-block ${block.tipo === 'complemento_sugerido' ? 'suggested' : ''}"><h4>${esc(block.titulo)}</h4><small>${esc(block.rotulo)}</small><ul>${block.topicos.map(topic=>`<li>${esc(topic)}</li>`).join('')}</ul></section>`).join('')}</div></details>`).join('')}</div>`;
  }).join('');
  $('#syllabusColumns').innerHTML = html || '<div class="loading-card">Nenhuma matéria corresponde à busca.</div>';
  $('#syllabusCount').textContent = `${visibleCount} BLOCOS`;
  renderPlanner();
}

function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); }

function renderPlanner() {
  const stages = panel.etapas_plano_estudo || [];
  const split = panel.distribuicao_plano || [];
  const overlap = panel.contextos?.sobreposicao?.itens || [];
  const exam = panel.provas_historicas || [];
  const examHTML = exam.map((e,i) => `<li><b>${esc(e.tag || e.titulo)}</b>: ${esc(e.resumo)} ${esc(e.metricas.join(' · '))}</li>`).join('');
  $('#plannerWrap').innerHTML = `<article class="planner-panel"><h3>ETAPAS DE PREPARAÇÃO</h3><ol>${stages.map(p=>`<li><b>${esc(p.titulo)}</b> — ${esc(p.descricao)} ${p.topicos?.length ? `(${esc(p.topicos.join(', '))})` : ''}</li>`).join('')}</ol>${split.length ? `<h3>DISTRIBUIÇÃO SEMANAL PRESERVADA</h3><ul>${split.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>` : ''}</article><article class="planner-panel"><h3>REFERÊNCIAS DAS PROVAS ANTERIORES</h3><ul>${examHTML}</ul><p>${esc(panel.nota_programas || '')}</p></article>`;
}

function renderSources() {
  const items = contests.map(c => `<article class="source-group"><h3>${esc(c.sigla)} · ${esc(c.uf)}</h3>${(c.fontes || []).map(src => `<a class="source-link" href="${safeUrl(src.url)}" target="_blank" rel="noopener noreferrer"><span class="source-code">${esc(src.rotulo || 'FONTE')}</span><span class="source-copy"><b>${esc(src.titulo)}</b><small>${esc(src.descricao)}</small></span></a>`).join('')}</article>`).join('');
  $('#sourcesGrid').innerHTML = items;
  $('#sourceMethod').textContent = panel.metodologia_fontes || 'As fontes foram migradas do dossiê original. Verifique sempre o conteúdo e a atualidade de cada publicação oficial.';
}

function validHttpUrl(value) {
  try { const url = new URL(value); return ['https:','http:'].includes(url.protocol); } catch { return false; }
}

function safeUrl(value) {
  try { const url = new URL(value); return ['https:','http:'].includes(url.protocol) ? esc(url.href) : '#'; }
  catch { return '#'; }
}

function openDetails(id) {
  const c = contests.find(x => x.id === id);
  if (!c) return;
  selectedId = id;
  const next = getNextMilestone(c);
  const history = c.historico_movimentacoes || [];
  const sources = c.fontes || [];
  const programs = c.programa_estudos || [];
  const salary = c.remuneracao || {};
  const banner = validHttpUrl(c.imagens?.banner) ? `<img class="detail-banner" src="${safeUrl(c.imagens.banner)}" alt="Imagem institucional ${esc(c.sigla)}" loading="lazy" onerror="this.hidden=true">` : '';
  const proof = c.prova_anterior || {};
  const examDetail = (panel.provas_historicas || []).find(item => String(item.tag || '').toLowerCase().includes(c.sigla.toLowerCase()));
  const detail = `
    <div class="eyebrow">FICHA INDIVIDUAL / ${esc(c.sigla)}</div>${banner}<h2 id="modalTitle">${esc(c.nome)}</h2><p>${esc(c.instituicao)} · ${esc(c.uf)} · ${esc(c.municipio || 'Município não informado')}</p>
    <span class="status-pill">${esc(c.situacao?.rotulo)}</span>
    <div class="detail-grid"><div><small>STATUS</small><b>${esc(c.situacao?.rotulo)}</b></div><div><small>PRÓXIMO MARCO</small><b>${next ? formatDate(next.date.toISOString().slice(0,10)) : 'Sem data futura'}</b></div><div><small>CONFIANÇA DA DATA</small><b>${esc(confidenceLabel(next?.confidence))}</b></div><div><small>PROBABILIDADE</small><b>${Number.isFinite(c.probabilidade_realizacao?.valor) ? `${c.probabilidade_realizacao.valor}%` : 'Não estimada'}</b></div><div><small>REMUNERAÇÃO TOTAL REF.</small><b>${formatBRL(salary.total_base_alimentacao)}</b></div><div><small>JORNADA</small><b>${Number.isFinite(c.jornada_horas_semanais) ? `${c.jornada_horas_semanais} h/semana` : 'Não informada'}</b></div></div>
    <section class="modal-section"><h3>IDENTIFICAÇÃO E CARGOS</h3><ul>${(c.cargos || []).map(j=>`<li>${esc(j.nome)} — ${esc(j.area)} · escolaridade histórica: ${esc(j.escolaridade)}. ${esc(j.requisito_historico)}</li>`).join('')}</ul><p>${esc(c.atribuicoes_resumo || '')}</p></section>
    <section class="modal-section"><h3>REMUNERAÇÃO E REFERÊNCIA HISTÓRICA</h3><ul><li>Vencimento-base: ${formatBRL(salary.vencimento_base)}</li><li>Auxílio-alimentação: ${formatBRL(salary.auxilio_alimentacao)}</li><li>Total base + alimentação: ${formatBRL(salary.total_base_alimentacao)}</li><li>Último edital: ${esc(c.ultimo_edital || 'Não informado')} · última banca: ${esc(c.ultima_banca || 'Não informada')}</li><li>Prova anterior: ${esc(proof.data || 'Não informada')} · ${esc(proof.descricao || '')}</li><li>Vagas: ${esc(c.vagas?.detalhe || 'Não informado')}</li>${examDetail ? `<li>Métricas da prova: ${esc(examDetail.metricas.join(' · '))}</li><li>Distribuição/pesos divulgados no levantamento: ${esc(examDetail.pesos.join(' · '))}</li>` : ''}</ul><p>${esc(salary.observacao || '')}</p>${examDetail?.observacao ? `<p>${esc(examDetail.observacao)}</p>` : ''}${(c.beneficios || []).length ? `<ul>${c.beneficios.map(b=>`<li>${esc(b.nome)}: ${b.valor_maximo != null ? formatBRL(b.valor_maximo) : 'valor não informado'}. ${esc(b.condicao || '')}</li>`).join('')}</ul>` : ''}</section>
    <section class="modal-section"><h3>PREVISÕES E GRAU DE CERTEZA</h3><ul>${Object.entries(c.previsoes || {}).map(([k,v])=>`<li>${esc(k)}: ${esc(v.data || 'sem data')} · confiança: ${esc(confidenceLabel(v.confianca))}</li>`).join('')}</ul><p>${esc(c.probabilidade_realizacao?.observacao || '')}</p></section>
    <section class="modal-section"><h3>HISTÓRICO DE MOVIMENTAÇÕES</h3><ul>${history.map(h=>`<li><b>${esc(h.data_texto)}</b> — ${esc(h.titulo)}: ${esc(h.descricao)}</li>`).join('')}</ul><p><b>O que falta:</b> ${esc((c.o_que_falta || []).join(' · '))}</p></section>
    <section class="modal-section"><h3>PROGRAMA DE ESTUDOS (${programs.length} blocos)</h3>${programs.map(p=>`<details><summary>${esc(p.materia)} — ${esc(p.subtitulo)}</summary>${p.blocos.map(b=>`<p><b>${esc(b.titulo)}</b> (${esc(b.rotulo)}): ${esc(b.topicos.join(' · '))}</p>`).join('')}</details>`).join('')}</section>
    <section class="modal-section"><h3>FONTES (${sources.length})</h3><ul>${sources.map(s=>`<li><a href="${safeUrl(s.url)}" target="_blank" rel="noopener">${esc(s.titulo)}</a> — ${esc(s.descricao)}</li>`).join('')}</ul></section>
    <section class="modal-section"><h3>OBSERVAÇÕES</h3><ul>${(c.observacoes || []).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`;
  $('#modalContent').innerHTML = detail;
  $('#detailModal').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeDetails() { $('#detailModal').hidden = true; document.body.style.overflow = ''; }

function initializeEvents() {
  ['searchInput','stateFilter','sphereFilter','levelFilter','statusFilter','probabilityFilter','yearFilter','recentFilter'].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', applyFilters);
  });
  $('#clearFilters')?.addEventListener('click', () => {
    ['searchInput','stateFilter','sphereFilter','levelFilter','statusFilter','probabilityFilter','yearFilter','recentFilter'].forEach(id => { const el=$(`#${id}`); if(el) el.value=''; });
    applyFilters();
  });
  $('#zoomIn')?.addEventListener('click',()=>setZoom(zoom+.1));
  $('#zoomOut')?.addEventListener('click',()=>setZoom(zoom-.1));
  $('#zoomReset')?.addEventListener('click',()=>setZoom(1));
  $('#modalClose')?.addEventListener('click',closeDetails);
  $('#detailModal')?.addEventListener('click',e=>{if(e.target.id==='detailModal')closeDetails();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDetails();});
  $('#menuToggle')?.addEventListener('click',()=>$('.main-nav')?.classList.toggle('open'));
  $('.main-nav')?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>$('.main-nav').classList.remove('open')));
  $('#syllabusSearch')?.addEventListener('input',e=>{syllabusSearch=e.target.value;renderSyllabus();});
  $('#syllabusSide')?.addEventListener('change',e=>{syllabusSide=e.target.value;renderSyllabus();});
  $('#syllabusType')?.addEventListener('change',e=>{syllabusType=e.target.value;renderSyllabus();});
  window.addEventListener('scroll',()=>$('#backtop')?.classList.toggle('show',window.scrollY>500));
  $('#backtop')?.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
}

function setZoom(value) {
  zoom = Math.max(.7, Math.min(1.5, Math.round(value*10)/10));
  $('#zoomValue').textContent = `${Math.round(zoom*100)}%`;
  renderRadar(filtered, { markers: $('#radarMarkers') }, selectedId, chooseContest, new Date(), zoom);
}

function tick() {
  const now = new Date();
  $('#radarClock').textContent = now.toLocaleTimeString('pt-BR');
  // Recompute temporal radius; the radial position advances as dates approach.
  renderRadar(filtered, { markers: $('#radarMarkers') }, selectedId, chooseContest, now, zoom);
  const active = filtered.find(c=>c.id===selectedId);
  renderRadarFocus(active, $('#radarFocus'), openDetails);
}

async function refreshCatalog() {
  try {
    const data = await loadCatalog();
    if (!data.contests.length) throw new Error(data.warnings.join(' | ') || 'A nova versão não contém concursos válidos; catálogo anterior mantido.');
    const previousStamp = index.gerado_em || index.atualizado_em;
    const nextStamp = data.index.gerado_em || data.index.atualizado_em;
    const sameFiles = JSON.stringify(index.concursos || []) === JSON.stringify(data.index.concursos || []);
    if (previousStamp === nextStamp && sameFiles) return;
    const savedFilters = filtersFromUI();
    const previousSelection = selectedId;
    index = data.index; contests = data.contests; panel = data.panel;
    populateFilters(contests, {state:$('#stateFilter'),sphere:$('#sphereFilter'),status:$('#statusFilter')});
    Object.entries({searchInput:savedFilters.query,stateFilter:savedFilters.state,sphereFilter:savedFilters.sphere,levelFilter:savedFilters.level,statusFilter:savedFilters.status,probabilityFilter:savedFilters.probability,yearFilter:savedFilters.year,recentFilter:savedFilters.recent}).forEach(([id,value])=>{
      const el = document.getElementById(id); if (el) el.value = value;
    });
    selectedId = contests.some(c=>c.id===previousSelection) ? previousSelection : (contests[0]?.id || null);
    renderMetrics(); renderAnalysis(); renderComparison(); renderContext(); renderSyllabus(); renderSources(); applyFilters();
    $('#loadStatus').textContent = `Base sincronizada automaticamente · ${contests.length} registro(s)`;
    if (data.warnings.length) console.warn('Avisos na atualização da base:', data.warnings);
  } catch (error) {
    console.warn('Atualização periódica do catálogo não concluída:', error);
  }
}

async function boot() {
  initializeEvents();
  try {
    const data = await loadCatalog();
    index = data.index; contests = data.contests; panel = data.panel;
    if (!contests.length) throw new Error(data.warnings.join(' | ') || 'Nenhum concurso válido no catálogo.');
    populateFilters(contests, {state:$('#stateFilter'),sphere:$('#sphereFilter'),status:$('#statusFilter')});
    selectedId = contests[0].id;
    renderMetrics(); renderAnalysis(); renderComparison(); renderContext(); renderSyllabus(); renderSources(); applyFilters();
    $('#loadStatus').textContent = data.warnings.length ? `${contests.length} registro(s) carregados · ${data.warnings.length} aviso(s)` : `${contests.length} registro(s) carregados sem erros de leitura.`;
    if (data.warnings.length) console.warn('Avisos da base:', data.warnings);
    tick(); window.setInterval(tick, 60_000);
    window.setInterval(refreshCatalog, 300_000);
  } catch (error) {
    console.error(error);
    $('#loadStatus').textContent = `Falha ao carregar dados: ${error.message}`;
    $('#contestGrid').innerHTML = `<div class="loading-card">Não foi possível carregar o catálogo JSON. Execute o site por um servidor HTTP local e valide dados/indice.json.</div>`;
    $('#analysisGrid').innerHTML = '';
  }
}

boot();
