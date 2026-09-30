from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


class Provider(Base):
    __tablename__ = "providers"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)  # openrouter, anthropic, etc.
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    icon: Mapped[str] = mapped_column(String(10), nullable=True)  # 2-letter abbreviation
    base_url: Mapped[str] = mapped_column(String(255), nullable=True)
    docs_url: Mapped[str] = mapped_column(String(255), nullable=True)

    api_keys: Mapped[list["ApiKey"]] = relationship(back_populates="provider")  # noqa: F821
    models: Mapped[list["LlmModel"]] = relationship(back_populates="provider", cascade="all, delete-orphan")  # noqa: F821
