# App de apoyo a pacientes

Citas, medicamentos y comparacion de examenes de sangre. Proyecto de portafolio; no reemplaza el consejo medico.

## Ejecutar el backend
    cd backend
    python -m venv .venv
    source .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    uvicorn main:app --reload

Probar en http://127.0.0.1:8000/docs
