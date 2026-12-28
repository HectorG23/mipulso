from datetime import datetime, timedelta


def calcular_recordatorios(fecha_cita: datetime, ahora: datetime) -> list[datetime]:
    """Un aviso cada semana antes de la cita, mas uno el dia anterior y otro 2 horas antes."""
    avisos = {fecha_cita - timedelta(days=1), fecha_cita - timedelta(hours=2)}
    semanal = fecha_cita - timedelta(weeks=1)
    while semanal > ahora:
        avisos.add(semanal)
        semanal -= timedelta(weeks=1)
    return sorted(a for a in avisos if a > ahora)
