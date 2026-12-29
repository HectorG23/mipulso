import re
from datetime import date
from io import BytesIO

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from pypdf import PdfReader
from sqlalchemy import ForeignKey, delete, select
from sqlalchemy.orm import Mapped, Session, mapped_column

import auth
from database import Base, get_db


class Examen(Base):
    __tablename__ = "examenes"
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"))
    nombre: Mapped[str]
    fecha: Mapped[date]


class ResultadoExamen(Base):
    __tablename__ = "resultados_examen"
    id: Mapped[int] = mapped_column(primary_key=True)
    examen_id: Mapped[int] = mapped_column(ForeignKey("examenes.id"))
    nombre: Mapped[str]
    valor: Mapped[float]
    unidad: Mapped[str]
    referencia: Mapped[str]


class ResultadoEntrada(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    valor: float
    unidad: str = Field(default="", max_length=40)
    referencia: str = Field(default="", max_length=100)


class ExamenNuevo(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    fecha: date
    resultados: list[ResultadoEntrada] = Field(min_length=1, max_length=300)


router = APIRouter(prefix="/api/examenes")


def serializar(examen: Examen, db: Session) -> dict:
    resultados = db.scalars(
        select(ResultadoExamen).where(ResultadoExamen.examen_id == examen.id).order_by(ResultadoExamen.id)
    )
    return {
        "id": examen.id,
        "nombre": examen.nombre,
        "fecha": examen.fecha.isoformat(),
        "resultados": [
            {"nombre": resultado.nombre, "valor": resultado.valor,
             "unidad": resultado.unidad, "referencia": resultado.referencia}
            for resultado in resultados
        ],
    }


@router.get("")
def listar(usuario: auth.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    examenes = db.scalars(
        select(Examen).where(Examen.usuario_id == usuario.id).order_by(Examen.fecha.desc(), Examen.id.desc())
    )
    return [serializar(examen, db) for examen in examenes]


@router.post("", status_code=201)
def crear(datos: ExamenNuevo, usuario: auth.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    examen = Examen(usuario_id=usuario.id, nombre=datos.nombre.strip(), fecha=datos.fecha)
    db.add(examen)
    db.flush()
    db.add_all([
        ResultadoExamen(
            examen_id=examen.id,
            nombre=resultado.nombre.strip(),
            valor=resultado.valor,
            unidad=resultado.unidad.strip(),
            referencia=resultado.referencia.strip(),
        )
        for resultado in datos.resultados
    ])
    db.commit()
    return serializar(examen, db)


def extraer_resultados(texto: str) -> list[dict]:
    fila = re.compile(
        r"^\s*(?P<nombre>[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9 .()%/+_-]{1,79}?)"
        r"\s+(?P<valor>[<>≤≥]?\s*-?\d+(?:[.,]\d+)?)\s*(?P<resto>.*)$"
    )
    numero = re.compile(r"^[<>≤≥]?\s*(-?\d+(?:[.,]\d+)?)$")
    unidad_valida = re.compile(r"^[a-zA-Zµμ%][a-zA-Zµμ0-9/%^.*-]*$")
    unidad_cientifica = re.compile(r"^\d+(?:\^\d+)?/(?:u|µ|μ)?L$", re.I)
    linea_sola = re.compile(r"^\s*([<>≤≥]?\s*-?\d+(?:[.,]\d+)?)\s*$")
    unidades_conocidas = {
        "%", "mg/dl", "g/dl", "mmol/l", "ng/dl", "ng/ml", "pg", "fl", "u/l", "iu/l",
        "uiu/ml", "µiu/ml", "µl/ml", "c/µl", "c/ul", "10^3/µl", "10^3/ul", "10^6/µl", "10^6/ul",
    }
    etiqueta_sola = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9 .()%/+_-]{1,79}$")
    resultados = []
    vistos = set()
    pendiente: tuple[str, str] | None = None

    for linea in texto.splitlines():
        linea = " ".join(linea.split())
        coincidencia = fila.match(linea)
        if not coincidencia:
            valor_solo = linea_sola.match(linea)
            if valor_solo and pendiente:
                valor_match = numero.match(valor_solo.group(1).replace(" ", ""))
                if valor_match:
                    try:
                        valor = float(valor_match.group(1).replace(",", "."))
                    except ValueError:
                        pendiente = None
                        continue
                    nombre, unidad = pendiente
                    clave = (nombre.casefold(), valor, unidad.casefold())
                    if clave not in vistos:
                        vistos.add(clave)
                        resultados.append({"nombre": nombre, "valor": valor, "unidad": unidad, "referencia": ""})
                        if len(resultados) >= 300:
                            break
                pendiente = None
                continue

            etiqueta = etiqueta_sola.match(linea)
            if etiqueta:
                partes = linea.rsplit(" ", 1)
                unidad_candidata = partes[-1].casefold().replace("μ", "µ")
                if unidad_candidata in unidades_conocidas or unidad_cientifica.fullmatch(partes[-1]):
                    nombre = partes[0].strip(" .:-")
                    unidad = partes[-1]
                else:
                    nombre = linea.strip(" .:-")
                    unidad = ""
                nombre_limpio = re.sub(
                    r"[^a-z0-9]", "", nombre.casefold().translate(str.maketrans("áéíóúüñ", "aeiouun"))
                )
                if not nombre_limpio.startswith(("pagina", "pgina")) and nombre_limpio not in {"tp", "tpt"}:
                    pendiente = (nombre, unidad)
                    continue
            pendiente = None
            continue
        pendiente = None
        nombre = coincidencia.group("nombre").strip(" .:-")
        valor_texto = coincidencia.group("valor").replace(" ", "")
        valor_match = numero.match(valor_texto)
        if not nombre or not valor_match:
            continue
        # Do not treat report metadata and identifiers as laboratory analytes.
        nombre_limpio = re.sub(r"[^a-z0-9]", "", nombre.casefold().translate(str.maketrans("áéíóúüñ", "aeiouun")))
        if nombre_limpio.startswith(("pagina", "pgina")) or nombre_limpio in {"tp", "tpt"}:
            continue
        if re.search(
            r"\b(fecha|paciente|documento|identificaci[oó]n|c[oó]digo|orden|p[aá]gina|"
            r"historia|tel[eé]fono|m[eé]dico|sexo|edad|nacimiento|ingreso|impresi[oó]n|valid[oó])\b",
            nombre,
            re.I,
        ):
            continue
        try:
            valor = float(valor_match.group(1).replace(",", "."))
        except ValueError:
            continue
        resto = coincidencia.group("resto").strip()
        tokens = resto.split()
        if re.match(r"^-\s*\d", resto):
            # A range such as "0-2" is not a single numeric result.
            continue
        unidad = tokens[0] if tokens and (unidad_valida.fullmatch(tokens[0]) or unidad_cientifica.fullmatch(tokens[0])) else ""
        referencia = " ".join(tokens[1:] if unidad else tokens)
        clave = (nombre.casefold(), valor, unidad.casefold())
        if clave in vistos:
            continue
        vistos.add(clave)
        resultados.append({"nombre": nombre, "valor": valor, "unidad": unidad, "referencia": referencia[:100]})
        if len(resultados) >= 300:
            break
    return resultados


def extraer_resultados_por_columnas(paginas) -> list[dict]:
    """Read selectable lab reports whose PDF text preserves table coordinates."""
    numero = re.compile(r"^[<>≤≥]?\s*-?\d+(?:[.,]\d+)?$")
    resultados = []
    vistos = set()

    for pagina in paginas:
        fragmentos: list[tuple[float, float, str]] = []

        def guardar_fragmento(texto, _cm, tm, _fuente, _tamano):
            limpio = " ".join(texto.split())
            if limpio:
                fragmentos.append((float(tm[5]), float(tm[4]), limpio))

        pagina.extract_text(visitor_text=guardar_fragmento)
        valores = [
            (y, texto)
            for y, x, texto in fragmentos
            if 220 <= x < 320 and numero.fullmatch(texto)
        ]

        for y, valor_texto in valores:
            fila = [(x, texto) for fy, x, texto in fragmentos if abs(fy - y) <= 2]
            nombre = " ".join(texto for x, texto in sorted(fila) if x < 220).strip(" .:-")
            unidad = " ".join(texto for x, texto in sorted(fila) if 350 <= x < 440).strip()
            if not nombre:
                continue
            nombre = re.sub(r"\s+", " ", nombre)
            valor_match = numero.fullmatch(valor_texto)
            try:
                valor = float(valor_match.group(0).replace(" ", "").replace(",", "."))
            except (AttributeError, ValueError):
                continue
            clave = (nombre.casefold(), valor, unidad.casefold())
            if clave not in vistos:
                vistos.add(clave)
                resultados.append({"nombre": nombre, "valor": valor, "unidad": unidad, "referencia": ""})
    return resultados


@router.post("/leer-pdf")
def leer_pdf(
    archivo: UploadFile = File(...),
    usuario: auth.Usuario = Depends(auth.usuario_actual),
):
    del usuario  # The file is parsed locally and is not stored.
    if archivo.content_type != "application/pdf" and not archivo.filename.lower().endswith(".pdf"):
        raise HTTPException(415, "Selecciona un archivo PDF")
    contenido = archivo.file.read(20 * 1024 * 1024 + 1)
    if len(contenido) > 20 * 1024 * 1024:
        raise HTTPException(413, "El PDF supera el límite de 20 MB")
    try:
        lector = PdfReader(BytesIO(contenido))
        paginas = lector.pages[:100]
        texto = "\n".join((pagina.extract_text(extraction_mode="layout") or "") for pagina in paginas)
        resultados = extraer_resultados_por_columnas(paginas)
    except Exception as error:
        raise HTTPException(422, "No se pudo abrir el PDF") from error
    texto = texto.replace("�lU/ml", "uIU/mL").replace("�L", "uL").replace("\ufffd", "")
    if not texto.strip():
        raise HTTPException(422, "El PDF no contiene texto seleccionable. Si es un escaneo, registra sus resultados manualmente.")
    return {"resultados": resultados or extraer_resultados(texto)}


@router.delete("/{examen_id}", status_code=204)
def borrar(examen_id: int, usuario: auth.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    examen = db.get(Examen, examen_id)
    if not examen or examen.usuario_id != usuario.id:
        raise HTTPException(404, "Examen no encontrado")
    db.execute(delete(ResultadoExamen).where(ResultadoExamen.examen_id == examen.id))
    db.delete(examen)
    db.commit()
