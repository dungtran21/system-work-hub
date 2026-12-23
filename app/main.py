import base64, hashlib, hmac, os, re, secrets, sys, time
from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Literal
from zoneinfo import ZoneInfo
import httpx
from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import Depends, FastAPI, Form, Header, HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from .db import *
from .views import render
from . import bots

TZ = ZoneInfo("Asia/Ho_Chi_Minh")
STAFF = set(filter(None, os.getenv("STAFF_ZALO_IDS", "").split(",")))
beats: dict[str, float] = {}

def notify(msg):
    token, chat = os.getenv("TELEGRAM_BOT_TOKEN"), os.getenv("TELEGRAM_CHAT_ID")
    if token and chat:
        try: httpx.post(f"https://api.telegram.org/bot{token}/sendMessage",
                        json={"chat_id": chat, "text": msg}, timeout=10)
        except httpx.HTTPError: print("Không gửi được Telegram")

def remind():
    with Session() as s:
        n = s.scalar(select(func.count()).select_from(Ticket).where(Ticket.status != "Done"))
    if n: notify(f"Còn {n} ticket chưa xử lý xong.")

def watch():
    for svc, t in list(beats.items()):
        if time.time() - t > 300: notify(f"Listener Zalo {svc} mất tín hiệu quá 5 phút.")

@asynccontextmanager
async def lifespan(_):
    Base.metadata.create_all(engine)
    job = BackgroundScheduler(timezone=TZ)
    for h, m in ((8, 10), (13, 30)): job.add_job(remind, "cron", hour=h, minute=m)
    job.add_job(watch, "interval", minutes=5)
    job.add_job(watch_bots, "interval", minutes=5)
    job.start(); yield; job.shutdown()

app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + "$" + hashlib.scrypt(pw.encode(), salt=salt.encode(), n=2**14, r=8, p=1).hex()

def user(request: Request):
    try:
        name, pw = base64.b64decode(request.headers["authorization"].split()[1]).decode().split(":", 1)
        with Session() as s: u = s.scalar(select(User).where(User.username == name))
        if u and hmac.compare_digest(hash_pw(pw, u.password_hash.split("$")[0]), u.password_hash):
            if request.method == "POST":  # chống CSRF
                origin = request.headers.get("origin", "")
                if origin.split("//")[-1] != request.headers.get("host"): raise HTTPException(403)
            return name
    except (KeyError, ValueError, IndexError): pass
    raise HTTPException(401, headers={"WWW-Authenticate": "Basic"})

def listener_auth(x_secret: str = Header("")):
    if not hmac.compare_digest(x_secret.encode(), os.environ["INBOUND_SECRET"].encode()):
        raise HTTPException(401)

class Inbound(BaseModel):
    service: Literal["VFS", "SDF"]
    thread_type: Literal["user", "group"]
    thread_id: str
    thread_name: str = ""
    message_id: str
    sender_id: str
    sender_name: str = ""
    is_self: bool = False
    quoted_sender_id: str = ""
    content: str

@app.post("/api/heartbeat/{svc}", dependencies=[Depends(listener_auth)])
def heartbeat(svc: str): beats[svc] = time.time(); return {}

@app.post("/api/inbound/messages", dependencies=[Depends(listener_auth)])
def inbound(m: Inbound):
    new = None
    try:
        with Session.begin() as s:
            c = s.scalar(select(Conversation).filter_by(
                service=m.service, thread_type=m.thread_type, thread_id=m.thread_id))
            if not c:  # nhóm mới phải được bật trên web
                c = Conversation(service=m.service, thread_type=m.thread_type, thread_id=m.thread_id,
                                 name=m.thread_name[:200], enabled=m.thread_type == "user")
                s.add(c); s.flush()
            if not c.enabled or s.scalar(select(Message.id).filter_by(conversation_id=c.id, external_id=m.message_id)):
                return {"skipped": True}
            staff = m.is_self or m.sender_id in STAFF
            q = select(Ticket).where(Ticket.conversation_id == c.id).order_by(Ticket.id.desc())
            if staff:
                target = m.quoted_sender_id if m.thread_type == "group" else m.thread_id
                t = s.scalar(q.where(Ticket.sender_id == target, Ticket.status != "Done").limit(1)) if target else None
                if t: t.status = "In Progress"
            else:
                t = s.scalar(q.where(Ticket.sender_id == m.sender_id).limit(1))
                if t and t.status == "Done" and now() - t.completed_at > timedelta(minutes=30): t = None
                if not t:
                    phone = re.search(r"(?<!\d)0\d{9}(?!\d)", m.content)
                    t = new = Ticket(service=m.service, conversation_id=c.id, sender_id=m.sender_id,
                        requester=m.sender_name[:200], title=(m.content.strip() or "Tin nhắn mới")[:120],
                        phone=phone.group() if phone else "")
                    if t.phone: link_subscriber(s, t)
                    s.add(t); s.flush()
            s.add(Message(conversation_id=c.id, ticket_id=t.id if t else None, external_id=m.message_id,
                          sender_name=m.sender_name[:200], is_self=m.is_self, body=m.content))
    except IntegrityError:
        raise HTTPException(409, "Trùng, hãy gửi lại")
    if new: notify(f"Ticket mới {new.code}: {new.requester}\n{new.title}")
    return {"ticket": t.code if t else None}

def link_subscriber(s, t):
    sub = s.scalar(select(Subscriber).filter_by(service=t.service, phone=t.phone))
    if not sub:
        sub = Subscriber(service=t.service, phone=t.phone); s.add(sub); s.flush()
    t.subscriber_id = sub.id

@app.get("/", response_class=HTMLResponse)
def tickets(service: str = "", status: str = "open", q: str = "", me=Depends(user)):
    st = select(Ticket).order_by(Ticket.id.desc()).limit(200)
    if service: st = st.where(Ticket.service == service)
    if status == "open": st = st.where(Ticket.status != "Done")
    elif status: st = st.where(Ticket.status == status)
    if q: st = st.where((Ticket.phone.contains(q)) | (Ticket.ma_tb.icontains(q)) | (Ticket.requester.icontains(q)))
    with Session() as s: rows = s.scalars(st).all()
    return render("list", rows=rows, service=service, status=status, q=q, tz=TZ)

@app.get("/tickets/{tid}", response_class=HTMLResponse)
def ticket(tid: int, me=Depends(user)):
    with Session() as s:
        t = s.get(Ticket, tid)
        if not t: raise HTTPException(404)
        msgs = s.scalars(select(Message).filter_by(ticket_id=tid).order_by(Message.id)).all()
    return render("ticket", t=t, msgs=msgs, tz=TZ)

@app.post("/tickets/{tid}")
def save(tid: int, status: Literal["Submitted", "In Progress", "Done"] = Form(), title: str = Form(),
         type: str = Form(""), priority: str = Form(""), phone: str = Form(""), ma_tb: str = Form(""),
         fiber: str = Form(""), province: str = Form(""), note: str = Form(""), me=Depends(user)):
    try:
        with Session.begin() as s:
            t = s.get(Ticket, tid)
            if not t: raise HTTPException(404)
            if status != t.status:
                t.completed_at = now() if status == "Done" else None
                if status != "Submitted": t.supporter = me
            t.status, t.title, t.type, t.priority = status, title[:200], type, priority
            t.phone, t.ma_tb, t.fiber, t.province, t.note = phone.strip()[:20], ma_tb[:50], fiber[:80], province[:80], note
            if t.phone: link_subscriber(s, t)
            else: t.subscriber_id = None
    except IntegrityError:
        raise HTTPException(409, "Người này đang có một ticket mở khác.")
    return RedirectResponse(f"/tickets/{tid}", 303)

@app.get("/chats", response_class=HTMLResponse)
def chats(me=Depends(user)):
    with Session() as s: rows = s.scalars(select(Conversation).order_by(Conversation.service, Conversation.name)).all()
    return render("chats", rows=rows)

@app.post("/chats/{cid}")
def toggle(cid: int, me=Depends(user)):
    with Session.begin() as s:
        c = s.get(Conversation, cid)
        if c: c.enabled = not c.enabled
    return RedirectResponse("/chats", 303)

watch_bots = bots.setup(app, user, notify, TZ)

if __name__ == "__main__" and sys.argv[1:2] == ["adduser"]:
    from getpass import getpass
    Base.metadata.create_all(engine)
    with Session.begin() as s: s.add(User(username=sys.argv[2], password_hash=hash_pw(getpass("Mật khẩu: "))))
