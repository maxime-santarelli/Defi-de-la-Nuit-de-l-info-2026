"""Le compteur de la chronologie de MÉMORIA utilise list.length."""


def calculate(rows):
    return {'value': len(rows), 'count': len(rows)}


def delta(before, after):
    return after - before
