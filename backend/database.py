from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session

# Base de datos nueva, porque las citas ahora pertenecen a un usuario
engine = create_engine("sqlite:///app.db", connect_args={"check_same_thread": False})


class Base(DeclarativeBase):
    pass


def get_db():
    with Session(engine) as db:
        yield db