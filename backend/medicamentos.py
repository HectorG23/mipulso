from datetime import date, datetime, time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import ForeignKey, delete, select
from sqlalchemy.orm import Mapped, Session, mapped_column

import auth
from database import Base, get_db
from horarios import tomas_del_dia


class Medicamento(Base):
    __tablename__ = "medicamentos"
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"))
    nombre: Mapped[str]
    dosis: Mapped[str]
    horas: Mapped[str]  # "08:00,20:00"; vacío si es por intervalo
    cada_horas: Mapped[int | None]
    inicio: Mapped[datetime]
    fin: Mapped[date | None]
    foto: Mapped[str | None] = mapped_column(default=None)


class Toma(Base):
    __tablename__ = "tomas"
    medicamento_id: Mapped[int] = mapped_column(ForeignKey("medicamentos.id"), primary_key=True)
    programada: Mapped[datetime] = mapped_column(primary_key=True)


class MedicamentoNuevo(BaseModel):
    nombre: str = Field(min_length=1)
    dosis: str = Field(min_length=1)
    horas: list[time] = []
    cada_horas: int | None = Field(default=None, ge=1, le=72)
    inicio: datetime
    fin: date | None = None

    @model_validator(mode="after")
    def validar(self):
        if bool(self.horas) == bool(self.cada_horas):
            raise ValueError("Indica horas fijas o un intervalo")
        if self.fin and self.fin < self.inicio.date():
            raise ValueError("La fecha final es anterior al inicio")
        return self


class TomaMarcada(BaseModel):
    programada: datetime


router = APIRouter(prefix="/api/medicamentos")


def tomas(m: Medicamento, dia: date) -> list[datetime]:
    horas = m.horas.split(",") if m.horas else []
    return tomas_del_dia(dia, m.inicio, m.fin, horas, m.cada_horas)


def propios(usuario: auth.Usuario, db: Session):
    return db.scalars(select(Medicamento).where(Medicamento.usuario_id == usuario.id))


def buscar(med_id: int, usuario: auth.Usuario, db: Session) -> Medicamento:
    m = db.get(Medicamento, med_id)
    if not m or m.usuario_id != usuario.id:
        raise HTTPException(404, "Medicamento no encontrado")
    return m


@router.get("")
def listar(usuario: auth.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    return [{"id": m.id, "nombre": m.nombre, "dosis": m.dosis, "horas": m.horas,
             "cada_horas": m.cada_horas, "fin": m.fin} for m in propios(usuario, db)]


@router.post("", status_code=201)
def crear(datos: MedicamentoNuevo, usuario: auth.Usuario = Depends(auth.usuario_actual),
          db: Session = Depends(get_db)):
    m = Medicamento(usuario_id=usuario.id, nombre=datos.nombre, dosis=datos.dosis,
                    horas=",".join(h.strftime("%H:%M") for h in datos.horas),
                    cada_horas=datos.cada_horas, inicio=datos.inicio.replace(tzinfo=None),
                    fin=datos.fin)
    db.add(m)
    db.commit()
    return {"id": m.id}


@router.get("/hoy")
def hoy(usuario: auth.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    lista = [{"medicamento_id": m.id, "nombre": m.nombre, "dosis": m.dosis, "programada": t,
              "tomada": db.get(Toma, (m.id, t)) is not None}
             for m in propios(usuario, db) for t in tomas(m, date.today())]
    return sorted(lista, key=lambda x: x["programada"])


@router.post("/{med_id}/tomas", status_code=204)
def marcar(med_id: int, datos: TomaMarcada, usuario: auth.Usuario = Depends(auth.usuario_actual),
           db: Session = Depends(get_db)):
    m = buscar(med_id, usuario, db)
    if datos.programada not in tomas(m, datos.programada.date()):
        raise HTTPException(422, "Esa toma no existe")
    toma = db.get(Toma, (m.id, datos.programada))
    if toma:
        db.delete(toma)  # permite desmarcar
    else:
        db.add(Toma(medicamento_id=m.id, programada=datos.programada))
    db.commit()


@router.delete("/{med_id}", status_code=204)
def borrar(med_id: int, usuario: auth.Usuario = Depends(auth.usuario_actual),
           db: Session = Depends(get_db)):
    m = buscar(med_id, usuario, db)
    db.execute(delete(Toma).where(Toma.medicamento_id == m.id))
    db.delete(m)
    db.commit()
