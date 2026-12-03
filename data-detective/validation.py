"""Contrôles structurels et métier du catalogue MÉMORIA (2006–2046)."""
import math

MAX_ROWS = 200
FIELDS = {'id', 'title', 'year', 'room', 'era'}
ROOMS = {'health', 'earth', 'space', 'ai', 'energy', 'society'}


def validate_rows(rows):
    if not isinstance(rows, list) or len(rows) > MAX_ROWS:
        raise ValueError(f'Un tableau de {MAX_ROWS} archives maximum est attendu.')
    for row in rows:
        if not isinstance(row, dict) or set(row) - FIELDS:
            raise ValueError('Champs autorisés : id, title, year, room, era.')
        for value in row.values():
            if value is not None and type(value) not in (str, int, float, bool):
                raise ValueError('Chaque champ doit contenir une valeur simple.')
            if isinstance(value, str) and len(value) > 250:
                raise ValueError('Une valeur dépasse 250 caractères.')
            if type(value) in (int, float) and (abs(value) > 1e9 or not math.isfinite(value)):
                raise ValueError('Nombre trop grand ou non fini.')
    return rows


def field_issue(row):
    missing = sorted(f for f in FIELDS if row.get(f) is None or row.get(f) == '')
    if missing:
        return ('missing', 'Donnée manquante',
                'Champ absent : ' + ', '.join(missing) + '. Retrouver la valeur dans le catalogue.', 'élevée')
    if any(type(row[f]) is not str for f in FIELDS - {'year'}) or type(row['year']) is not int:
        return ('type', 'Erreur de type', 'L’année doit être un entier et les autres champs du texte.', 'élevée')
    if not 2006 <= row['year'] <= 2046:
        return ('range', 'Année hors limites', 'Le musée couvre uniquement la période 2006–2046.', 'élevée')
    if row['room'] not in ROOMS or row['era'] not in {'real', 'future'}:
        return ('inconsistent', 'Catégorie inconnue', 'La salle ou le type d’archive n’existe pas dans le musée.', 'élevée')
    if (row['era'] == 'future') != (row['year'] > 2026):
        return ('inconsistent', 'Époque incohérente', 'Une archive future doit être postérieure à 2026 ; une archive historique ne doit pas l’être.', 'élevée')
    return None
