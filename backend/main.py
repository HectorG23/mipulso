from datetime import datetime

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, inspect, select, text
from sqlalchemy.orm import Mapped, Session, mapped_column

import auth
import examenes
import medicamentos                         # debajo de "import auth"
import movil
from database import Base, engine, get_db
from recordatorios import calcular_recordatorios


class Cita(Base):
    __tablename__ = "citas"
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"))
    especialidad: Mapped[str]
    lugar: Mapped[str]
    fecha: Mapped[datetime]


class CitaNueva(BaseModel):
    especialidad: str = Field(min_length=1)
    lugar: str = Field(min_length=1)
    fecha: datetime


Base.metadata.create_all(engine)
if "foto" not in {columna["name"] for columna in inspect(engine).get_columns("medicamentos")}:
    with engine.begin() as conexion:
        conexion.execute(text("ALTER TABLE medicamentos ADD COLUMN foto TEXT"))

app = FastAPI(title="API de pacientes")
app.include_router(auth.router)
app.include_router(medicamentos.router)     # debajo de include_router(auth.router)
app.include_router(movil.router)
app.include_router(examenes.router)


def respuesta(c: Cita) -> dict:
    return {"id": c.id, "especialidad": c.especialidad, "lugar": c.lugar, "fecha": c.fecha,
            "recordatorios": calcular_recordatorios(c.fecha, datetime.now())}


@app.post("/api/citas", status_code=201)
def crear_cita(datos: CitaNueva, usuario: auth.Usuario = Depends(auth.usuario_actual),
               db: Session = Depends(get_db)):
    fecha = datos.fecha.replace(tzinfo=None)
    if fecha <= datetime.now():
        raise HTTPException(422, "La fecha de la cita debe ser futura")
    cita = Cita(usuario_id=usuario.id, especialidad=datos.especialidad,
                lugar=datos.lugar, fecha=fecha)
    db.add(cita)
    db.commit()
    return respuesta(cita)


@app.get("/api/citas")
def listar_citas(usuario: auth.Usuario = Depends(auth.usuario_actual),
                 db: Session = Depends(get_db)):
    consulta = select(Cita).where(Cita.usuario_id == usuario.id).order_by(Cita.fecha)
    return [respuesta(c) for c in db.scalars(consulta)]


@app.delete("/api/citas/{cita_id}", status_code=204)
def borrar_cita(cita_id: int, usuario: auth.Usuario = Depends(auth.usuario_actual),
                db: Session = Depends(get_db)):
    cita = db.get(Cita, cita_id)
    if not cita or cita.usuario_id != usuario.id:
        raise HTTPException(404, "Cita no encontrada")
    db.delete(cita)
    db.commit()
