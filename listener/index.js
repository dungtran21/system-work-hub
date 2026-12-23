import { Zalo, ThreadType } from "zca-js";

const { API_URL = "http://127.0.0.1:8000", INBOUND_SECRET, SERVICE = "VFS" } = process.env;
const post = (path, body) => fetch(API_URL + path, {
  method: "POST", signal: AbortSignal.timeout(10000),
  headers: { "content-type": "application/json", "x-secret": INBOUND_SECRET },
  body: body && JSON.stringify(body),
});

async function send(body) {
  for (let i = 1; i <= 5; i++) {
    try { const r = await post("/api/inbound/messages", body); if (r.ok) return; console.error("API", r.status); }
    catch (e) { console.error(e.message); }
    await new Promise((ok) => setTimeout(ok, i * 2000));
  }
  console.error("Bỏ tin", body.message_id);
}

const api = await new Zalo().loginQR();
let queue = Promise.resolve();
api.listener.on("message", (m) => {
  const d = m.data, group = m.type === ThreadType.Group;
  const body = {
    service: SERVICE, thread_type: group ? "group" : "user", thread_id: String(m.threadId),
    thread_name: group || m.isSelf ? "" : d.dName || "",
    message_id: String(d.msgId), sender_id: String(d.uidFrom), sender_name: d.dName || "",
    is_self: m.isSelf, quoted_sender_id: String(d.quote?.ownerId ?? ""),
    content: typeof d.content === "string" ? d.content : d.content?.href || "[Tệp đính kèm]",
  };
  queue = queue.then(() => send(body));
});
api.listener.on("closed", () => process.exit(1));
api.listener.start();
setInterval(() => post(`/api/heartbeat/${SERVICE}`).catch(() => {}), 60000);
