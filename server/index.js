const http = require("http");
const WebSocket = require("ws");

const port = Number(process.env.PORT || 8080);
const server = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ service: "NEXLIVE NEXLINK signaling", status: "online" }));
});
const wss = new WebSocket.Server({ server, maxPayload: 16 * 1024 });
const rooms = new Map();

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function leave(ws) {
  if (!ws.room) return;
  const peers = rooms.get(ws.room);
  if (peers) {
    peers.delete(ws);
    for (const peer of peers) send(peer, { type: "peer-left" });
    if (!peers.size) rooms.delete(ws.room);
  }
  ws.room = null;
}
wss.on("connection", ws => {
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { send(ws, { type: "error", message: "Mensagem inválida." }); return; }
    const room = String(msg.room || "").toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(room)) { send(ws, { type: "error", message: "Código de sala inválido." }); return; }
    if (msg.type === "create") {
      leave(ws);
      if (rooms.has(room)) { send(ws, { type: "error", message: "Código já utilizado. Crie outra sala." }); return; }
      rooms.set(room, new Set([ws])); ws.room = room; ws.role = "host";
      send(ws, { type: "joined", role: "host" }); return;
    }
    if (msg.type === "join") {
      const peers = rooms.get(room);
      if (!peers || peers.size !== 1) { send(ws, { type: "error", message: "Sala não encontrada ou já ocupada." }); return; }
      ws.room = room; ws.role = "guest"; peers.add(ws);
      send(ws, { type: "joined", role: "guest" });
      for (const peer of peers) if (peer !== ws) send(peer, { type: "peer-joined" });
      return;
    }
    if (!ws.room || ws.room !== room) { send(ws, { type: "error", message: "Você não está nessa sala." }); return; }
    if (!["offer", "answer", "candidate"].includes(msg.type)) return;
    const peers = rooms.get(room);
    if (peers) for (const peer of peers) if (peer !== ws) send(peer, msg);
  });
  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});
server.listen(port, "0.0.0.0", () => console.log("NEXLINK signaling listening on " + port));
