const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, "rooms.json");

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

let rooms = {};
try {
  if (fs.existsSync(DB_FILE)) rooms = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
} catch (e) {
  console.error("Não foi possível ler rooms.json:", e.message);
}
function save() {
  fs.writeFileSync(DB_FILE, JSON.stringify(rooms, null, 2));
}
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from({length: 5}, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  } while (rooms[code]);
  return code;
}
function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 32);
}
function publicRoom(room) {
  return {
    code: room.code,
    leaderName: room.leaderName,
    participants: room.participants.map(p => ({ name: p.name, isLeader: p.token === room.leaderToken })),
    started: !!room.draw,
    createdAt: room.createdAt
  };
}
function sendRoom(code) {
  const room = rooms[code];
  if (room) io.to(code).emit("room:update", publicRoom(room));
}
function error(socket, message) {
  socket.emit("app:error", message);
}
function findParticipant(room, token) {
  return room.participants.find(p => p.token === token);
}

io.on("connection", socket => {
  socket.on("room:create", ({name} = {}) => {
    name = cleanName(name);
    if (!name) return error(socket, "Digite seu nome para criar a sala.");
    const code = makeCode();
    const token = crypto.randomBytes(24).toString("hex");
    rooms[code] = {
      code, leaderName: name, leaderToken: token,
      participants: [{name, token, socketId: socket.id}],
      draw: null, createdAt: Date.now()
    };
    save();
    socket.join(code);
    socket.emit("room:joined", {code, token, isLeader: true});
    sendRoom(code);
  });

  socket.on("room:join", ({code, name} = {}) => {
    code = String(code || "").trim().toUpperCase();
    name = cleanName(name);
    const room = rooms[code];
    if (!room) return error(socket, "Não encontrei essa sala. Confere o código.");
    if (!name) return error(socket, "Digite seu nome.");
    if (room.draw) return error(socket, "Esse sorteio já foi realizado.");
    if (room.participants.some(p => p.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR")))
      return error(socket, "Já existe alguém com esse nome na sala. Usa um nome diferente.");
    if (room.participants.length >= 50) return error(socket, "Essa sala já atingiu o limite de 50 pessoas.");
    const token = crypto.randomBytes(24).toString("hex");
    room.participants.push({name, token, socketId: socket.id});
    save();
    socket.join(code);
    socket.emit("room:joined", {code, token, isLeader: false});
    sendRoom(code);
  });

  socket.on("room:reconnect", ({code, token} = {}) => {
    code = String(code || "").toUpperCase();
    const room = rooms[code];
    if (!room || !token) return error(socket, "Não foi possível recuperar sua participação.");
    const participant = findParticipant(room, token);
    if (!participant) return error(socket, "Sua participação não foi encontrada.");
    participant.socketId = socket.id;
    socket.join(code);
    socket.emit("room:joined", {code, token, isLeader: token === room.leaderToken});
    sendRoom(code);
    if (room.draw && room.draw[token]) socket.emit("draw:result", {name: room.draw[token]});
  });

  socket.on("draw:start", ({code, token} = {}) => {
    const room = rooms[String(code || "").toUpperCase()];
    if (!room) return error(socket, "Sala não encontrada.");
    if (token !== room.leaderToken) return error(socket, "Somente o administrador pode iniciar o sorteio.");
    if (room.draw) return error(socket, "O sorteio já foi realizado.");
    if (room.participants.length < 2) return error(socket, "É necessário ter pelo menos 2 participantes.");
    const people = [...room.participants];
    // Embaralhamento e rotação garantem que ninguém tire a si mesmo.
    for (let i = people.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [people[i], people[j]] = [people[j], people[i]];
    }
    const result = {};
    people.forEach((person, i) => {
      result[person.token] = people[(i + 1) % people.length].name;
    });
    room.draw = result;
    save();
    room.participants.forEach(p => {
      const recipient = result[p.token];
      if (p.socketId) io.to(p.socketId).emit("draw:result", {name: recipient});
    });
    sendRoom(code);
  });

  socket.on("disconnect", () => {
    // Participantes permanecem na sala; podem voltar pelo mesmo navegador.
  });
});

server.listen(PORT, () => console.log(`Amigo Secreto rodando na porta ${PORT}`));