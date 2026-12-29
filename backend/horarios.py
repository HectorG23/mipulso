from datetime import date, datetime, time, timedelta


def tomas_del_dia(dia: date, inicio: datetime, fin: date | None,
                  horas: list[str], cada_horas: int | None) -> list[datetime]:
    if dia < inicio.date() or (fin and dia > fin):
        return []
    if cada_horas:
        paso = timedelta(hours=cada_horas)
        desde = datetime.combine(dia, time.min)
        toma = inicio
        if toma < desde:
            toma += -((inicio - desde) // paso) * paso
        tomas = []
        while toma.date() == dia:
            tomas.append(toma)
            toma += paso
        return tomas
    return sorted({datetime.combine(dia, time.fromisoformat(h)) for h in horas})