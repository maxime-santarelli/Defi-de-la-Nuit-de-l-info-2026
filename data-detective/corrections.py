"""Les corrections travaillent uniquement sur une copie de l'instantané."""

from copy import deepcopy


def apply(rows, anomaly):
    proposal = anomaly['proposal']
    if not proposal or proposal['action'] != 'remove':
        raise ValueError('Aucune correction automatique justifiable.')
    result = deepcopy(rows)
    result.pop(anomaly['index'])
    return result


def preview(rows, anomalies):
    result = deepcopy(rows)
    indexes = {a['index'] for a in anomalies if a['proposal']}
    # Supprimer en partant de la fin pour conserver les indices des autres lignes.
    for index in sorted(indexes, reverse=True):
        result.pop(index)
    return result
