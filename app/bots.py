import hashlib, secrets
from datetime import datetime, timedelta
from typing import Literal
from fastapi import Depends, Form, Header, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse
from pydantic import BaseModel
from sqlalchemy import ForeignKey, String, Text, delete, select
from .db import Base, Session, TS, col, Mapped, now
from .views import env, render

class Bot(Base):
    __tablename__ = "bot"
    id: Mapped[int] = col(primary_key=True)
    service: Mapped[str] = col(String(10))
    name: Mapped[str] = col(String(100))
    platform: Mapped[str] = col(String(20))
    url: Mapped[str] = col(String(300), default="")
    key_hash: Mapped[str] = col(String(64), unique=True)
    max_silence: Mapped[int] = col(default=0)  # phút, 0 = không kiểm tra
    state: Mapped[str] = col(String(10), default="new")
    last_seen: Mapped[datetime | None] = col(TS)

class BotLog(Base):
    __tablename__ = "bot_log"
    id: Mapped[int] = col(primary_key=True)
    bot_id: Mapped[int] = col(ForeignKey("bot.id"), index=True)
    level: Mapped[str] = col(String(10))
    message: Mapped[str] = col(Text)
    at: Mapped[datetime] = col(TS, default=now)

class Event(BaseModel):
    level: Literal["ok", "error"] = "ok"
    message: str = ""

digest = lambda k: hashlib.sha256(k.encode()).hexdigest()

env.loader.mapping["bots"] = """{% extends "base" %}{% block body %}<h1>Bot và log</h1>
{% if key %}<p><b>Khóa của bot, chỉ hiện một lần:</b> <code>{{key}}</code></p>{% endif %}
<div class=scroll><table><tr><th>Dịch vụ<th>Bot<th>Nền tảng<th>Tình trạng<th>Tín hiệu cuối
{% for b in bots %}<tr><td>{{b.service}}<td>{{b.name}}{% if b.url.startswith("http") %} (<a href="{{b.url}}" rel=noreferrer>mở workflow</a>){% endif %}<td>{{b.platform}}
<td>{{ {"new":"Chưa có tín hiệu","ok":"Đang chạy","error":"Lỗi","silent":"Mất tín hiệu"}[b.state] }}
<td>{{b.last_seen.astimezone(tz).strftime("%d/%m %H:%M") if b.last_seen}}
{% else %}<tr><td colspan=5>Chưa có bot. Thêm bot bằng form bên dưới.{% endfor %}</table></div>
<h2>Thêm bot</h2><form method=post><label>Tên bot<input name=name required></label>
<select name=service><option value=VFS>Family Safe</option><option value=SDF>S-Defender</option></select>
<select name=platform><option>Telegram</option><option>Zalo</option><option>Khác</option></select>
<label>Link workflow n8n<input name=url></label><label>Báo mất tín hiệu sau (phút, 0 là tắt)<input name=max_silence type=number min=0 value=0></label><button>Thêm bot</button></form>
<h2>100 log gần nhất</h2><div class=scroll><table>{% for l, n in logs %}<tr><td>{{l.at.astimezone(tz).strftime("%d/%m %H:%M")}}<td>{{n}}<td>{{l.level}}<td>{{l.message}}{% endfor %}</table></div>{% endblock %}"""

def setup(app, user, notify, tz):
    def page(key=""):
        with Session() as s:
            bots = s.scalars(select(Bot).order_by(Bot.service, Bot.name)).all()
            logs = s.execute(select(BotLog, Bot.name).join(Bot).order_by(BotLog.id.desc()).limit(100)).all()
        return render("bots", bots=bots, logs=logs, key=key, tz=tz)

    @app.get("/bots", response_class=HTMLResponse)
    def list_bots(me=Depends(user)): return page()

    @app.post("/bots", response_class=HTMLResponse)
    def add_bot(name: str = Form(), service: Literal["VFS", "SDF"] = Form(), platform: str = Form(),
                url: str = Form(""), max_silence: int = Form(0, ge=0), me=Depends(user)):
        key = secrets.token_urlsafe(24)
        with Session.begin() as s:
            s.add(Bot(name=name[:100], service=service, platform=platform[:20], url=url[:300],
                      max_silence=max_silence, key_hash=digest(key)))
        return page(key)

    @app.post("/api/bots/events")
    def event(e: Event, x_bot_key: str = Header("")):
        alert = None
        with Session.begin() as s:
            b = s.scalar(select(Bot).where(Bot.key_hash == digest(x_bot_key)))
            if not b: raise HTTPException(401)
            if e.level == "error" and b.state != "error":
                alert = f"Bot {b.name} ({b.service}) lỗi: {e.message[:500]}"
            b.state, b.last_seen = e.level, now()
            if e.message: s.add(BotLog(bot_id=b.id, level=e.level, message=e.message[:2000]))
        if alert: notify(alert)
        return {}

    def watch_bots():
        alerts = []
        with Session.begin() as s:
            s.execute(delete(BotLog).where(BotLog.at < now() - timedelta(days=30)))
            for b in s.scalars(select(Bot).where(Bot.max_silence > 0, Bot.state == "ok")):
                if now() - b.last_seen > timedelta(minutes=b.max_silence):
                    b.state = "silent"; alerts.append(f"Bot {b.name} ({b.service}) mất tín hiệu.")
        for a in alerts: notify(a)
    return watch_bots
