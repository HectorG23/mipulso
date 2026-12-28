import hashlib
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from database import Base, get_db


class Usuario(Base):
    __tablename__ = "usuarios"
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str]
    correo: Mapped[str] = mapped_column(unique=True)
    sal: Mapped[bytes]
    clave_hash: Mapped[bytes]


class Sesion(Base):
    __tablename__ = "sesiones"
    token_hash: Mapped[str] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"))
    expira: Mapped[datetime]


class Credenciales(BaseModel):
    correo: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    clave: str = Field(min_length=8, max_length=128)


class Registro(Credenciales):
    nombre: str = Field(min_length=1, max_length=80)


router = APIRouter(prefix="/api/auth")
esquema = HTTPBearer()


def cifrar(clave: str, sal: bytes) -> bytes:
    return hashlib.scrypt(clave.encode(), salt=sal, n=2**14, r=8, p=1)


def huella(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def abrir_sesion(usuario: Usuario, db: Session) -> dict:
    token = secrets.token_urlsafe(32)
    db.add(Sesion(token_hash=huella(token), usuario_id=usuario.id,
                  expira=datetime.now() + timedelta(days=7)))
    db.commit()
    return {"token": token, "nombre": usuario.nombre}


@router.post("/registro", status_code=201)
def registrar(datos: Registro, db: Session = Depends(get_db)):
    correo = datos.correo.lower()
    if db.scalar(select(Usuario).where(Usuario.correo == correo)):
        raise HTTPException(409, "Ese correo ya está registrado")
    sal = secrets.token_bytes(16)
    usuario = Usuario(nombre=datos.nombre, correo=correo, sal=sal,
                      clave_hash=cifrar(datos.clave, sal))
    db.add(usuario)
    db.commit()
    return abrir_sesion(usuario, db)


@router.post("/login")
def iniciar_sesion(datos: Credenciales, db: Session = Depends(get_db)):
    usuario = db.scalar(select(Usuario).where(Usuario.correo == datos.correo.lower()))
    if not usuario or not secrets.compare_digest(usuario.clave_hash, cifrar(datos.clave, usuario.sal)):
        raise HTTPException(401, "Correo o contraseña incorrectos")
    return abrir_sesion(usuario, db)


def usuario_actual(cred: HTTPAuthorizationCredentials = Depends(esquema),
                   db: Session = Depends(get_db)) -> Usuario:
    sesion = db.get(Sesion, huella(cred.credentials))
    if not sesion or sesion.expira < datetime.now():
        raise HTTPException(401, "Sesión no válida")
    return db.get(Usuario, sesion.usuario_id)


@router.post("/logout", status_code=204)
def cerrar_sesion(cred: HTTPAuthorizationCredentials = Depends(esquema),
                  db: Session = Depends(get_db)):
    sesion = db.get(Sesion, huella(cred.credentials))
    if sesion:
        db.delete(sesion)
        db.commit()