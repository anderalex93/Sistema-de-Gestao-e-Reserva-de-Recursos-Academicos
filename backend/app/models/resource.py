from typing import Any

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    ForeignKey,
    SmallInteger,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.checkin_tokens import new_checkin_token
from app.core.enums import ResourceType
from app.core.opening_hours import WeeklyHours, weekly_hours_from_json
from app.db.base import Base, IdMixin, TimestampMixin
from app.db.types import str_enum
from app.models.building import Building
from app.models.feature import Feature

resource_feature = Table(
    "recurso_caracteristica",
    Base.metadata,
    Column(
        "recurso_id", BigInteger, ForeignKey("recurso.id", ondelete="CASCADE"), primary_key=True
    ),
    Column(
        "caracteristica_id",
        BigInteger,
        ForeignKey("caracteristica.id", ondelete="RESTRICT"),
        primary_key=True,
        index=True,
    ),
)


class Resource(IdMixin, TimestampMixin, Base):
    """Tudo o que pode ser reservado: sala de estudo, laboratório, auditório ou equipamento."""

    __tablename__ = "recurso"
    __table_args__ = (
        UniqueConstraint("bloco_id", "nome"),
        CheckConstraint("capacidade > 0", name="capacidade_positiva"),
        CheckConstraint(
            "tipo = 'EQUIPAMENTO' OR capacidade IS NOT NULL", name="capacidade_obrigatoria"
        ),
    )

    bloco_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("bloco.id", ondelete="RESTRICT"), index=True
    )
    nome: Mapped[str] = mapped_column(String(80))
    tipo: Mapped[ResourceType] = mapped_column(str_enum(ResourceType, name="tipo"), index=True)
    capacidade: Mapped[int | None] = mapped_column(SmallInteger)
    andar: Mapped[str | None] = mapped_column(String(20))
    descricao: Mapped[str | None] = mapped_column(Text)
    ativo: Mapped[bool] = mapped_column(default=True, server_default="true")
    # Vai no QR Code afixado no espaço (#43). Renovar invalida os QR Codes já impressos.
    checkin_token: Mapped[str] = mapped_column(String(32), unique=True, default=new_checkin_token)
    # Horário próprio, no formato de `configuracao.horario_funcionamento`. Nulo: segue o campus.
    # Vale sempre dentro do horário do campus (`CampusSchedule.for_resource`).
    horario_funcionamento: Mapped[list[dict[str, Any]] | None] = mapped_column(JSONB)

    # Sempre exibidos junto com o recurso: carregados na mesma consulta (bloco) ou logo em seguida.
    bloco: Mapped[Building] = relationship(lazy="joined", innerjoin=True)
    caracteristicas: Mapped[list[Feature]] = relationship(
        secondary=resource_feature, order_by=Feature.nome, lazy="selectin"
    )

    @property
    def own_hours(self) -> WeeklyHours | None:
        if self.horario_funcionamento is None:
            return None
        return weekly_hours_from_json(self.horario_funcionamento)
