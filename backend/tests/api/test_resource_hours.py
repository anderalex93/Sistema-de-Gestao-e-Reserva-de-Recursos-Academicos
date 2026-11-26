"""Horário próprio de um espaço: a administração define e ele vale na grade, na reserva, na
busca e no quadro, sempre dentro do horário do campus."""

from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.enums import ResourceType, UserRole
from app.core.opening_hours import DayHours, intersect, parse_weekly_hours
from app.models.building import Building
from app.models.resource import Resource
from app.models.user import User
from tests.conftest import login

MACEIO = ZoneInfo("America/Maceio")
RESOURCES = "/api/v1/admin/recursos"
# Laboratório que só abre à tarde, às quartas; nos outros dias fica fechado.
AFTERNOONS = [{"dia_semana": 3, "abertura": "13:00", "fechamento": "18:00"}]


def next_wednesday() -> date:
    today = datetime.now(MACEIO).date()
    return today + timedelta(days=(2 - today.weekday()) % 7 or 7)


def at(day: date, hour: int) -> str:
    return datetime.combine(day, time(hour), tzinfo=MACEIO).isoformat()


@pytest.fixture
def admin_headers(client: TestClient, make_user: Callable[..., User]) -> dict[str, str]:
    admin = make_user(email="admin@umj.edu.br", perfil=UserRole.ADMIN, nome="Admin")
    return login(client, admin.email)


@pytest.fixture
def student_headers(client: TestClient, make_user: Callable[..., User]) -> dict[str, str]:
    return login(client, make_user(email="lucas@umj.edu.br").email)


@pytest.fixture
def lab(db_session: Session) -> Resource:
    resource = Resource(
        bloco=Building(nome="Bloco C"),
        nome="Laboratório 1",
        tipo=ResourceType.LABORATORIO,
        capacidade=20,
        horario_funcionamento=AFTERNOONS,
    )
    db_session.add(resource)
    db_session.flush()
    return resource


def test_own_hours_never_go_past_the_campus() -> None:
    campus = parse_weekly_hours("seg-sex 08:00-21:00")
    own = {
        0: DayHours(time(7), time(12)),
        1: DayHours(time(13), time(23)),
        5: DayHours(time(8), time(12)),
    }

    assert dict(intersect(campus, own)) == {
        0: DayHours(time(8), time(12)),
        1: DayHours(time(13), time(21)),
    }


def test_admin_sets_reads_and_clears_the_hours(
    client: TestClient, admin_headers: dict[str, str], db_session: Session
) -> None:
    bloco = Building(nome="Bloco D")
    db_session.add(bloco)
    db_session.flush()
    payload = {"bloco_id": bloco.id, "tipo": "LABORATORIO", "nome": "Lab 2", "capacidade": 10}

    created = client.post(
        RESOURCES, headers=admin_headers, json={**payload, "horario_funcionamento": AFTERNOONS}
    )
    assert created.status_code == 201, created.text
    assert created.json()["horario_funcionamento"] == [
        {"dia_semana": 3, "abertura": "13:00:00", "fechamento": "18:00:00"}
    ]

    cleared = client.put(f"{RESOURCES}/{created.json()['id']}", headers=admin_headers, json=payload)
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["horario_funcionamento"] is None


def test_each_day_appears_once_and_closes_after_opening(
    client: TestClient, admin_headers: dict[str, str], lab: Resource
) -> None:
    base = {"bloco_id": lab.bloco_id, "tipo": "LABORATORIO", "nome": "Lab", "capacidade": 5}
    twice = [AFTERNOONS[0], {"dia_semana": 3, "abertura": "08:00", "fechamento": "10:00"}]
    inverted = [{"dia_semana": 1, "abertura": "18:00", "fechamento": "13:00"}]

    for hours in (twice, inverted):
        response = client.put(
            f"{RESOURCES}/{lab.id}",
            headers=admin_headers,
            json={**base, "horario_funcionamento": hours},
        )
        assert response.status_code == 422, response.text


def test_grid_and_reservation_follow_the_room_hours(
    client: TestClient, student_headers: dict[str, str], lab: Resource
) -> None:
    wednesday = next_wednesday()
    grid = client.get(
        f"/api/v1/recursos/{lab.id}/disponibilidade",
        headers=student_headers,
        params={"data": wednesday.isoformat()},
    ).json()["slots"]
    starts = [
        datetime.fromisoformat(s["inicio"]).astimezone(MACEIO).strftime("%H:%M") for s in grid
    ]
    assert (starts[0], starts[-1], len(starts)) == ("13:00", "17:30", 10)

    thursday = client.get(
        f"/api/v1/recursos/{lab.id}/disponibilidade",
        headers=student_headers,
        params={"data": (wednesday + timedelta(days=1)).isoformat()},
    ).json()["slots"]
    assert thursday == []

    morning = client.post(
        "/api/v1/reservas",
        headers=student_headers,
        json={"recurso_id": lab.id, "inicio": at(wednesday, 10), "fim": at(wednesday, 11)},
    )
    assert morning.status_code == 422
    assert morning.json()["code"] == "FORA_DO_FUNCIONAMENTO"

    afternoon = client.post(
        "/api/v1/reservas",
        headers=student_headers,
        json={"recurso_id": lab.id, "inicio": at(wednesday, 14), "fim": at(wednesday, 15)},
    )
    assert afternoon.status_code == 201, afternoon.text


def test_search_hides_rooms_closed_in_the_window(
    client: TestClient, student_headers: dict[str, str], lab: Resource
) -> None:
    wednesday = next_wednesday()

    def found(start: int, end: int) -> bool:
        params = {"inicio": at(wednesday, start), "fim": at(wednesday, end)}
        items = client.get("/api/v1/recursos", headers=student_headers, params=params).json()
        return lab.id in [item["id"] for item in items["items"]]

    assert found(14, 16)
    assert not found(9, 10)
    assert not found(17, 19)


def test_board_shows_each_room_hours(
    client: TestClient, student_headers: dict[str, str], lab: Resource, db_session: Session
) -> None:
    other = Resource(
        bloco=lab.bloco, nome="Sala comum", tipo=ResourceType.SALA_ESTUDO, capacidade=4
    )
    db_session.add(other)
    db_session.flush()
    wednesday = next_wednesday()

    board = client.get(
        "/api/v1/quadro", headers=student_headers, params={"data": wednesday.isoformat()}
    ).json()
    rows = {row["recurso"]["nome"]: (row["abertura"], row["fechamento"]) for row in board["linhas"]}

    assert rows["Laboratório 1"] == ("13:00:00", "18:00:00")
    assert rows["Sala comum"] == ("08:00:00", "21:00:00")
