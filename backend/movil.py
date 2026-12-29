from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import auth
from database import get_db
from medicamentos import Medicamento, MedicamentoNuevo, buscar, propios


router = APIRouter(prefix="/api/movil/medicamentos")


class FotoMedicamento(BaseModel):
    foto: str = Field(min_length=1)


def aplicar_cambios(medicamento: Medicamento, datos: MedicamentoNuevo) -> None:
    medicamento.nombre = datos.nombre
    medicamento.dosis = datos.dosis
    medicamento.horas = ",".join(h.strftime("%H:%M") for h in datos.horas)
    medicamento.cada_horas = datos.cada_horas
    medicamento.inicio = datos.inicio.replace(tzinfo=None)
    medicamento.fin = datos.fin


@router.get("")
def listar(usuario: auth.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    return [
        {
            "id": medicamento.id,
            "nombre": medicamento.nombre,
            "dosis": medicamento.dosis,
            "horas": medicamento.horas,
            "cada_horas": medicamento.cada_horas,
            "inicio": medicamento.inicio,
            "fin": medicamento.fin,
            "foto": medicamento.foto,
        }
        for medicamento in propios(usuario, db)
    ]


@router.put("/{med_id}")
def actualizar(
    med_id: int,
    datos: MedicamentoNuevo,
    usuario: auth.Usuario = Depends(auth.usuario_actual),
    db: Session = Depends(get_db),
):
    medicamento = buscar(med_id, usuario, db)
    aplicar_cambios(medicamento, datos)
    db.commit()
    return {"ok": True}


@router.put("/{med_id}/foto")
def guardar_foto(
    med_id: int,
    datos: FotoMedicamento,
    usuario: auth.Usuario = Depends(auth.usuario_actual),
    db: Session = Depends(get_db),
):
    medicamento = buscar(med_id, usuario, db)
    medicamento.foto = f"data:image/jpeg;base64,{datos.foto}"
    db.commit()
    return {"ok": True}
