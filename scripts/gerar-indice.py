#!/usr/bin/env python3
"""Reconstrói dados/indice.json a partir de todos os JSONs em dados/concursos."""
from pathlib import Path
import json
from datetime import datetime
from zoneinfo import ZoneInfo
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'dados'
folder = DATA / 'concursos'
paths = sorted(folder.glob('*.json'))
index_path = DATA / 'indice.json'
old = json.loads(index_path.read_text(encoding='utf-8')) if index_path.exists() else {}
index = {
    'versao': old.get('versao', '1.0.0'),
    'atualizado_em': datetime.now(ZoneInfo('America/Fortaleza')).date().isoformat(),
    'gerado_em': datetime.now(ZoneInfo('America/Fortaleza')).isoformat(timespec='seconds'),
    'concursos': [f'concursos/{p.name}' for p in paths],
    'painel': old.get('painel', 'painel.json'),
    'schema': old.get('schema', 'esquema-concurso.schema.json')
}
index_path.write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f"Índice atualizado: {len(paths)} arquivo(s) de concurso.")
