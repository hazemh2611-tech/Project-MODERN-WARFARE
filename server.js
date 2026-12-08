
import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "crypto";

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 8080;
const players = new Map();

app.get("/", (req, res) => {
  res.send("PROJECT: MODERN WARFARE multiplayer server is running.");
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    players: players.size
  });
});

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcast(data, excluded = null) {
  const message = JSON.stringify(data);

  for (const client of wss.clients) {
    if (
      client !== excluded &&
      client.readyState === WebSocket.OPEN
    ) {
      client.send(message);
    }
  }
}

wss.on("connection", (ws) => {
  const id = randomUUID();

  const player = {
    id,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0
  };

  players.set(id, player);

  send(ws, {
    type: "welcome",
    id,
    players: Array.from(players.values())
  });

  broadcast({
    type: "playerJoined",
    player
  }, ws);

  ws.on("message", (raw) => {
    if (raw.length > 4096) return;

    try {
      const data = JSON.parse(raw.toString());

      if (data.type === "move") {
        const values = [
          data.x, data.y, data.z,
          data.yaw, data.pitch
        ];

        if (!values.every(Number.isFinite)) return;

        player.x = Math.max(-100, Math.min(100, data.x));
        player.y = Math.max(-10, Math.min(20, data.y));
        player.z = Math.max(-100, Math.min(100, data.z));
        player.yaw = data.yaw;
        player.pitch = data.pitch;

        broadcast({
          type: "playerMoved",
          player
        }, ws);
      }
    } catch {
      send(ws, { type: "error", message: "Invalid message" });
    }
  });

  ws.on("close", () => {
    players.delete(id);

    broadcast({
      type: "playerLeft",
      id
    });
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `PROJECT: MODERN WARFARE server listening on port ${PORT}`
  );
});

