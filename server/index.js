const http = require("http");
const WebSocket = require("ws");

const port = Number(process.env.PORT || 8080);
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 1000);
const MAX_MESSAGES_PER_SECOND = 30;

const server = http.createServer((req, res) => {
  if (req.url === "/health" || req.url === "/") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ service: "NEXLIVE NEXLINK signaling", status: "online" }));
    return;
  }
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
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
    if (ws.role === "host") {
      for (const peer of peers) { peer.room=null;peer.role=null; }
      rooms.delete(ws.room);
    } else if (!peers.size) rooms.delete(ws.room);
  }
  ws.room = null;
  ws.role = null;
}

wss.on("connection", ws => {
  ws.isAlive = true;
  ws.messageWindow = Date.now();
  ws.messageCount = 0;
  ws.on("pong", () => { ws.isAlive = true; });

  ws.on("message", raw => {
    const now = Date.now();
    if (now - ws.messageWindow >= 1000) {
      ws.messageWindow = now;
      ws.messageCount = 0;
    }
    ws.messageCount += 1;
    if (ws.messageCount > MAX_MESSAGES_PER_SECOND) {
      send(ws, { type: "error", message: "Muitas mensagens. Aguarde um instante." });
      ws.close(1008, "Rate limit");
      return;
    }

    let msg;
    try { msg = JSON.parse(raw.toString()); }
    catch { send(ws, { type: "error", message: "Mensagem inválida." }); return; }

    if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
      send(ws, { type: "error", message: "Mensagem inválida." });return;
    }
    const room = String(msg.room || "").toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(room)) {
      send(ws, { type: "error", message: "Código de sala inválido." });
      return;
    }

    if (msg.type === "create") {
      if (ws.room) leave(ws);
      if (rooms.has(room)) {
        send(ws, { type: "error", message: "Código já utilizado. Crie outra sala." });
        return;
      }
      if (rooms.size >= MAX_ROOMS) {
        send(ws, { type: "error", message: "Servidor cheio no momento. Tente novamente." });
        return;
      }
      rooms.set(room, new Set([ws]));
      ws.room = room;
      ws.role = "host";
      send(ws, { type: "joined", role: "host" });
      return;
    }

    if (msg.type === "join") {
      if (ws.room) leave(ws);
      const peers = rooms.get(room);
      if (!peers || peers.size !== 1 || ![...peers].some(peer=>peer.role==="host")) {
        send(ws, { type: "error", message: "Sala não encontrada ou já ocupada." });
        return;
      }
      ws.room = room;
      ws.role = "guest";
      peers.add(ws);
      send(ws, { type: "joined", role: "guest" });
      for (const peer of peers) if (peer !== ws) send(peer, { type: "peer-joined" });
      return;
    }

    if (!ws.room || ws.room !== room) {
      send(ws, { type: "error", message: "Você não está nessa sala." });
      return;
    }
    if (!["offer", "answer", "candidate"].includes(msg.type)) return;
    if ((msg.type==="offer"&&ws.role!=="host")||(msg.type==="answer"&&ws.role!=="guest"))return;
    const peers = rooms.get(room);
    if (peers) for (const peer of peers) if (peer !== ws) send(peer, msg);
  });

  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      leave(ws);
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

wss.on("close", () => clearInterval(heartbeat));
server.listen(port, "0.0.0.0", () => console.log("NEXLINK signaling listening on " + port));
