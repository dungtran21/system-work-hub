from jinja2 import DictLoader, Environment

BASE = """<!doctype html><html lang=vi><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Work Hub</title><style>
:root{color-scheme:light dark;--line:#8884}
body{font:15px/1.5 "Segoe UI",system-ui,sans-serif;max-width:960px;margin:auto;padding:16px}
nav a{margin-right:16px;font-weight:600}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:8px;border-bottom:1px solid var(--line)}
tr.Submitted td:first-child{border-left:5px solid #d9480f}tr.In td:first-child{border-left:5px solid #1c7ed6}tr.Done td:first-child{border-left:5px solid #2b8a3e}
input,select,textarea,button{font:inherit;padding:6px}label{display:block;margin:8px 0}label input,label textarea{width:100%;box-sizing:border-box}
.msg{border-left:3px solid var(--line);padding-left:10px;white-space:pre-wrap}
</style><nav><a href="/">Ticket</a><a href="/chats">Kênh tin nhắn</a><a href="/bots">Bot và log</a></nav>{% block body %}{% endblock %}</html>"""

LIST = """{% extends "base" %}{% block body %}<h1>Ticket</h1><form>
<select name=service>{% for v,l in [("","Cả hai dịch vụ"),("VFS","Family Safe"),("SDF","S-Defender")] %}<option value="{{v}}" {{"selected" if v==service}}>{{l}}</option>{% endfor %}</select>
<select name=status>{% for v,l in [("open","Chưa xong"),("Done","Done"),("","Tất cả")] %}<option value="{{v}}" {{"selected" if v==status}}>{{l}}</option>{% endfor %}</select>
<input name=q value="{{q}}" placeholder="SĐT, MA_TB, tên khách"> <button>Lọc</button></form>
<div class=scroll><table><tr><th>Mã<th>Vấn đề<th>Người yêu cầu<th>Trạng thái<th>Tạo lúc
{% for t in rows %}<tr class="{{t.status}}"><td><a href="/tickets/{{t.id}}">{{t.code}}</a><td>{{t.title}}<td>{{t.requester}}<td>{{t.status}}<td>{{t.created_at.astimezone(tz).strftime("%d/%m %H:%M")}}
{% else %}<tr><td colspan=5>Không có ticket nào khớp bộ lọc.{% endfor %}</table></div>{% endblock %}"""

TICKET = """{% extends "base" %}{% block body %}<h1>{{t.code}}</h1><p>{{t.requester}}. Người hỗ trợ: {{t.supporter or "chưa có"}}.
{% if t.completed_at %}Xong lúc {{t.completed_at.astimezone(tz).strftime("%d/%m %H:%M")}}.{% endif %}</p>
<form method=post><label>Tiêu đề<input name=title value="{{t.title}}" required></label>
Trạng thái <select name=status>{% for v in ["Submitted","In Progress","Done"] %}<option {{"selected" if v==t.status}}>{{v}}</option>{% endfor %}</select>
Loại <select name=type>{% for v in ["","Issue","Guide"] %}<option {{"selected" if v==t.type}}>{{v}}</option>{% endfor %}</select>
Ưu tiên <select name=priority>{% for v in ["","Thấp","Thường","Cao"] %}<option {{"selected" if v==t.priority}}>{{v}}</option>{% endfor %}</select>
{% for n,l in [("phone","Số điện thoại"),("ma_tb","MA_TB"),("fiber","Fiber"),("province","Tỉnh/thành")] %}<label>{{l}}<input name={{n}} value="{{t[n]}}"></label>{% endfor %}
<label>Ghi chú<textarea name=note rows=3>{{t.note}}</textarea></label><button>Lưu ticket</button></form>
<h2>Tin nhắn</h2>{% for m in msgs %}<p class=msg><b>{{m.sender_name}}</b> {{m.sent_at.astimezone(tz).strftime("%H:%M %d/%m")}}
{{m.body}}</p>{% endfor %}{% endblock %}"""

CHATS = """{% extends "base" %}{% block body %}<h1>Kênh tin nhắn</h1><p>Chỉ kênh đang bật mới lưu tin và tạo ticket. Nhóm mới mặc định tắt.</p>
<div class=scroll><table>{% for c in rows %}<tr><td>{{c.service}}<td>{{"Nhóm" if c.thread_type=="group" else "Riêng"}}<td>{{c.name or c.thread_id}}
<td><form method=post action="/chats/{{c.id}}"><button>{{"Tắt theo dõi" if c.enabled else "Bật theo dõi"}}</button></form>
{% else %}<tr><td>Chưa có kênh nào. Chạy listener rồi nhắn thử một tin.{% endfor %}</table></div>{% endblock %}"""

env = Environment(loader=DictLoader({"base": BASE, "list": LIST, "ticket": TICKET, "chats": CHATS}), autoescape=True)
def render(name, **kw): return env.get_template(name).render(**kw)
