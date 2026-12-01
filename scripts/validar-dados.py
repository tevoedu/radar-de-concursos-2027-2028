#!/usr/bin/env python3
"""Valida manifesto, IDs, campos, datas, percentuais e JSON Schema."""
from pathlib import Path
from datetime import date
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'dados'
errors = []
records = []

try:
    index = json.loads((DATA / 'indice.json').read_text(encoding='utf-8'))
except Exception as exc:
    print(f'ERRO: dados/indice.json inválido: {exc}')
    sys.exit(1)

paths = index.get('concursos') if isinstance(index, dict) else None
if not isinstance(paths, list):
    print('ERRO: indice.json precisa conter "concursos" como uma lista.')
    sys.exit(1)

seen = set()
for rel in paths:
    if not isinstance(rel, str):
        errors.append(f'Caminho inválido no índice: {rel!r}')
        continue
    path = (DATA / rel).resolve()
    if DATA.resolve() not in path.parents:
        errors.append(f'Caminho fora de dados/: {rel}')
        continue
    try:
        record = json.loads(path.read_text(encoding='utf-8'))
    except Exception as exc:
        errors.append(f'{rel}: JSON inválido: {exc}')
        continue
    if not isinstance(record, dict):
        errors.append(f'{rel}: cada arquivo deve conter um objeto JSON.')
        continue
    records.append((rel, record))
    for key in ('schema_version', 'id', 'nome', 'sigla'):
        if key not in record:
            errors.append(f'{rel}: campo obrigatório ausente: {key}')
    cid = record.get('id')
    if not isinstance(cid, str):
        errors.append(f'{rel}: id deve ser texto.')
    else:
        if cid in seen:
            errors.append(f'{rel}: ID duplicado: {cid}')
        seen.add(cid)
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]+', cid):
            errors.append(f'{rel}: ID deve usar letras minúsculas, números e hífens.')

    predictions = record.get('previsoes', {})
    if predictions is None:
        predictions = {}
    if not isinstance(predictions, dict):
        errors.append(f'{rel}: previsoes deve ser um objeto ou omitido.')
        predictions = {}
    for name, item in predictions.items():
        if item is None:
            continue
        if not isinstance(item, dict):
            errors.append(f'{rel}: previsoes.{name} deve ser objeto ou null.')
            continue
        value = item.get('data')
        if value:
            try:
                date.fromisoformat(value)
            except (TypeError, ValueError):
                errors.append(f'{rel}: data inválida em previsoes.{name}.data: {value!r}')

    probability_obj = record.get('probabilidade_realizacao', {})
    if probability_obj is None:
        probability_obj = {}
    if not isinstance(probability_obj, dict):
        errors.append(f'{rel}: probabilidade_realizacao deve ser um objeto ou omitido.')
        probability_obj = {}
    probability = probability_obj.get('valor')
    if probability is not None and (not isinstance(probability, (int, float)) or not 0 <= probability <= 100):
        errors.append(f'{rel}: probabilidade_realizacao.valor deve estar entre 0 e 100 ou ser null.')

    for field in ('programa_estudos', 'fontes', 'noticias', 'cargos', 'historico_movimentacoes'):
        value = record.get(field)
        if value is not None and not isinstance(value, list):
            errors.append(f'{rel}: {field} deve ser uma lista ou omitido.')

schema_status = 'regras básicas'
try:
    from jsonschema import Draft202012Validator, FormatChecker
    schema = json.loads((DATA / 'esquema-concurso.schema.json').read_text(encoding='utf-8'))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    for rel, record in records:
        for issue in validator.iter_errors(record):
            location = '.'.join(str(part) for part in issue.absolute_path) or 'raiz'
            errors.append(f'{rel}: JSON Schema em {location}: {issue.message}')
    schema_status = 'JSON Schema + regras básicas'
except ImportError:
    schema_status = 'regras básicas (instale requirements.txt para JSON Schema)'
except Exception as exc:
    errors.append(f'Falha ao carregar/validar o JSON Schema: {exc}')

if errors:
    print('\n'.join('ERRO: ' + error for error in errors))
    sys.exit(1)
print(f'OK: {len(records)} arquivo(s), {len(seen)} ID(s) único(s), {schema_status} validado.')
