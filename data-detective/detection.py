"""Détection des anomalies et construction du rapport de contrôle."""

import json
from collections import defaultdict
from hashlib import sha256

from calculation import calculate, delta
from corrections import apply, preview
from validation import field_issue


def detect(rows):
    groups = defaultdict(list)
    for index, row in enumerate(rows):
        if isinstance(row.get('id'), str) and row['id']:
            groups[row['id']].append(index)

    anomalies = []
    before = calculate(rows)['value']

    def add(index, kind, title, explanation, severity, proposal=None, *, original_index=None):
        row = rows[index]
        identity = json.dumps([index, kind, row], sort_keys=True, ensure_ascii=False)
        anomaly = {
            'id': sha256(identity.encode()).hexdigest()[:20],
            'index': index,
            'type': kind,
            'title': title,
            'data': row,
            'explanation': explanation,
            'severity': severity,
            'proposal': proposal,
            'impact': None,
        }
        if proposal:
            anomaly['impact'] = delta(before, calculate(apply(rows, anomaly))['value'])
        if original_index is not None:
            anomaly['original_index'] = original_index
        anomalies.append(anomaly)

    for index, row in enumerate(rows):
        issue = field_issue(row)
        indexes = groups.get(row.get('id'), [])
        conflict = len(indexes) > 1 and any(rows[i] != row for i in indexes)
        # Un identifiant partagé ne suffit pas à choisir quelle mesure est correcte.
        if conflict:
            add(index, 'contradiction', 'Sources contradictoires',
                'Plusieurs archives ont le même identifiant mais des informations différentes. Vérifier le catalogue avant de choisir.', 'critique')
        if issue:
            add(index, *issue)
        elif not conflict and indexes and index != indexes[0]:
            add(index, 'duplicate', 'Doublon exact',
                'Cette archive figure déjà dans les résultats et augmente artificiellement le compteur.', 'élevée',
                {'action': 'remove', 'new': None, 'reason': 'Retirer la ligne redondante en conservant l’archive d’origine.'},
                original_index=indexes[0])
    return anomalies


def report(rows):
    anomalies = detect(rows)
    raw = calculate(rows)
    estimate = calculate(preview(rows, anomalies))
    affected = {anomaly['index'] for anomaly in anomalies}
    return {
        'rows': rows,
        'anomalies': anomalies,
        'raw': raw,
        'estimate': estimate,
        'delta': delta(raw['value'], estimate['value']),
        'unresolved': sum(anomaly['proposal'] is None for anomaly in anomalies),
        'quality': round(100 * (len(rows) - len(affected)) / len(rows)) if rows else None,
    }
