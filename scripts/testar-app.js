import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterContests, BRAZIL_STATES } from './filtros.js';
import { normalizeContest, validateContest } from './json-loader.js';
import { radarRadius, getNextMilestone, deterministicAngle } from './calculos.js';

const readJSON = async p => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const index = await readJSON('../dados/indice.json');
const contests = await Promise.all(index.concursos.map(p => readJSON(`../dados/${p}`)));
const panel = await readJSON('../dados/painel.json');

test('catálogo contém IDs únicos e registros obrigatórios', () => {
  assert.equal(contests.length, 2);
  assert.equal(new Set(contests.map(c=>c.id)).size, contests.length);
  assert.deepEqual(contests.map(c=>c.sigla).sort(), ['ALRN','MPPE']);
});

test('todos os tópicos e blocos do dossiê foram migrados', () => {
  const subjects = contests.reduce((n,c)=>n+c.programa_estudos.length,0);
  const topics = contests.reduce((n,c)=>n+c.programa_estudos.reduce((m,s)=>m+s.blocos.reduce((k,b)=>k+b.topicos.length,0),0),0);
  assert.equal(subjects,17);
  assert.equal(topics,370);
  assert.equal(panel.comparativo.length,11);
});

test('probabilidade e previsões permanecem ausentes quando não documentadas', () => {
  for (const c of contests) {
    assert.equal(c.probabilidade_realizacao.valor, null);
    assert.equal(c.previsoes.edital.data, null);
    assert.equal(c.previsoes.prova.data, null);
  }
});

test('filtros combinados selecionam estado e escolaridade', () => {
  assert.equal(filterContests(contests,{state:'PE',level:'medio'}).length,1);
  assert.equal(filterContests(contests,{sphere:'estadual',status:'grupo_trabalho'}).length,1);
  assert.equal(filterContests(contests,{year:'2028'}).length,2);
  assert.equal(filterContests(contests,{probability:'unknown'}).length,2);
});

test('raio usa exclusivamente datas e status do edital', () => {
  const noDate={situacao:{codigo:'comissao_formada'},previsoes:{edital:{data:null},inscricoes:{data:null},prova:{data:null}},probabilidade_realizacao:{valor:99}};
  assert.equal(radarRadius(noDate,new Date('2026-12-01T12:00:00Z')),0.86);
  const future={situacao:{codigo:'grupo_trabalho'},previsoes:{edital:{data:'2027-01-01',confianca:'baixa'}}};
  const r1=radarRadius(future,new Date('2026-12-01T00:00:00Z'));
  const r2=radarRadius(future,new Date('2026-12-20T00:00:00Z'));
  assert.ok(r2<r1,'o ponto aproxima-se do centro com a passagem do tempo');
  const published={situacao:{codigo:'edital_publicado'},previsoes:{}};
  assert.equal(radarRadius(published),0.12);
  assert.equal(getNextMilestone(noDate),null);
});

test('posição angular é estável entre renderizações e filtros', () => {
  assert.equal(deterministicAngle('mppe-id'),deterministicAngle('mppe-id'));
  assert.notEqual(deterministicAngle('mppe-id'),deterministicAngle('alrn-id'));
});

test('filtro de UF oferece os 27 estados, mesmo sem concursos cadastrados em todos', () => {
  assert.equal(BRAZIL_STATES.length,27);
  assert.ok(BRAZIL_STATES.includes('CE'));
  assert.ok(BRAZIL_STATES.includes('DF'));
});

test('JSONs incompletos recebem padrões seguros sem perder campos existentes', () => {
  const minimal = {schema_version:'1.0.0',id:'registro-minimo',nome:'Registro mínimo',sigla:'RM'};
  assert.equal(validateContest(minimal).valid,true);
  const normalized = normalizeContest(minimal);
  assert.equal(normalized.situacao.cor,'cinza');
  assert.equal(normalized.previsoes.prova.data,null);
  assert.equal(normalized.probabilidade_realizacao.valor,null);
  assert.deepEqual(normalized.programa_estudos,[]);
  assert.deepEqual(normalized.fontes,[]);
});
