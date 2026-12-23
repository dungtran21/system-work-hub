import os
from datetime import datetime, timezone
from sqlalchemy import (BigInteger, Boolean, DateTime, ForeignKey, Index, String, Text,
                        UniqueConstraint, create_engine, text)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column as col, sessionmaker

engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)
Session = sessionmaker(engine, expire_on_commit=False)
now = lambda: datetime.now(timezone.utc)
TS = DateTime(timezone=True)

class Base(DeclarativeBase): pass

class User(Base):
    __tablename__ = "app_user"
    id: Mapped[int] = col(primary_key=True)
    username: Mapped[str] = col(String(50), unique=True)
    password_hash: Mapped[str] = col(String(200))

class Subscriber(Base):
    __tablename__ = "subscriber"
    __table_args__ = (UniqueConstraint("service", "phone"),)
    id: Mapped[int] = col(primary_key=True)
    service: Mapped[str] = col(String(10))
    phone: Mapped[str] = col(String(20))

class Conversation(Base):
    __tablename__ = "conversation"
    __table_args__ = (UniqueConstraint("service", "thread_type", "thread_id"),)
    id: Mapped[int] = col(primary_key=True)
    service: Mapped[str] = col(String(10))
    thread_type: Mapped[str] = col(String(10))
    thread_id: Mapped[str] = col(String(50))
    name: Mapped[str] = col(String(200), default="")
    enabled: Mapped[bool] = col(Boolean)

class Ticket(Base):
    __tablename__ = "ticket"
    __table_args__ = (Index("one_open_ticket", "conversation_id", "sender_id", unique=True,
                            postgresql_where=text("status <> 'Done'")),)
    id: Mapped[int] = col(BigInteger, primary_key=True)
    service: Mapped[str] = col(String(10), index=True)
    conversation_id: Mapped[int] = col(ForeignKey("conversation.id"))
    subscriber_id: Mapped[int | None] = col(ForeignKey("subscriber.id"))
    sender_id: Mapped[str] = col(String(50))
    requester: Mapped[str] = col(String(200))
    title: Mapped[str] = col(String(200))
    status: Mapped[str] = col(String(20), default="Submitted", index=True)
    type: Mapped[str] = col(String(20), default="")
    priority: Mapped[str] = col(String(20), default="")
    phone: Mapped[str] = col(String(20), default="")
    ma_tb: Mapped[str] = col(String(50), default="")
    fiber: Mapped[str] = col(String(80), default="")
    province: Mapped[str] = col(String(80), default="")
    note: Mapped[str] = col(Text, default="")
    supporter: Mapped[str] = col(String(50), default="")
    created_at: Mapped[datetime] = col(TS, default=now)
    completed_at: Mapped[datetime | None] = col(TS)
    @property
    def code(self): return f"{self.service}-{self.id}"

class Message(Base):
    __tablename__ = "message"
    __table_args__ = (UniqueConstraint("conversation_id", "external_id"),)
    id: Mapped[int] = col(BigInteger, primary_key=True)
    conversation_id: Mapped[int] = col(ForeignKey("conversation.id"))
    ticket_id: Mapped[int | None] = col(ForeignKey("ticket.id"), index=True)
    external_id: Mapped[str] = col(String(60))
    sender_name: Mapped[str] = col(String(200))
    is_self: Mapped[bool] = col(Boolean)
    body: Mapped[str] = col(Text)
    sent_at: Mapped[datetime] = col(TS, default=now)
