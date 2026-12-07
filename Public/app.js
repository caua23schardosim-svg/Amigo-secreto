const socket = io();
const $ = id => document.getElementById(id);
const home = $("home"), entry = $("entry"), roomView = $("room");
let mode = "create", myCode = null, myToken = null, isLeader = false, myResult = null, latestRoom = null;
function show(view) {
  [home, entry, roomView].forEach(el => el.classList.add("hidden"));
  view.classList.remove("hidden");
}
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}
function setMode(next) {
  mode = next;
  $("entry-title").textContent = next === "create" ? "Criar uma sala" : "Entrar em uma sala";
  $("entry-desc").textContent = next === "create" ? "Você será o administrador do sorteio." : "Peça o código para quem criou a sala.";
  $("code-wrap").classList.toggle("hidden", next === "create");
  $("room-code").required = next === "join";
  $("entry-submit").innerHTML = next === "create" ? 'Criar minha sala <span>↗</span>' : 'Entrar na sala <span>↗</span>';
  $("person-name").value = ""; $("room-code").value = "";
  show(entry); $("person-name").focus();
}
$("show-create").onclick = () => setMode("create");
$("show-join").onclick = () => setMode("join");
$("back-home").onclick = () => show(home);
$("entry-form").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("person-name").value.trim();
  if (mode === "create") socket.emit("room:create", {name});
  else socket.emit("room:join", {name, code: $("room-code").value.trim()});
});
socket.on("room:joined", data => {
  myCode = data.code; myToken = data.token; isLeader = data.isLeader;
  localStorage.setItem("secretRoom", JSON.stringify({code: myCode, token: myToken}));
  $("room-code-display").textContent = myCode;
  show(roomView);
});
socket.on("room:update", room => {
  latestRoom = room;
  $("room-code-display").textContent = room.code;
  $("room-subtitle").textContent = room.started ? "O sorteio já foi realizado!" : "Compartilhe o código com a galera.";
  $("people-count").textContent = `${room.participants.length} ${room.participants.length === 1 ? "participante" : "participantes"}`;
  $("people-list").innerHTML = "";
  room.participants.forEach((p, i) => {
    const item = document.createElement("div"); item.className = "person";
    const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = p.name.slice(0,1).toUpperCase();
    const name = document.createElement("div"); name.className = "person-name"; name.textContent = p.name;
    item.append(avatar, name);
    if (p.isLeader) { const tag = document.createElement("span"); tag.className = "leader-tag"; tag.textContent = "ADMIN"; item.append(tag); }
    $("people-list").append(item);
  });
  $("leader-area").classList.toggle("hidden", !isLeader || room.started);
  $("guest-area").classList.toggle("hidden", isLeader || room.started);
  $("start-draw").disabled = room.participants.length < 2;
  $("start-draw").style.opacity = room.participants.length < 2 ? ".5" : "1";
  if (room.started && !myResult) {
    $("guest-area").classList.add("hidden");
    if (!isLeader) $("room-subtitle").textContent = "Sorteio realizado! Confira seu resultado.";
  }
});
socket.on("draw:result", data => {
  myResult = data.name;
  $("result-name").textContent = data.name;
  $("result").classList.remove("hidden");
  $("leader-area").classList.add("hidden"); $("guest-area").classList.add("hidden");
  $("room-subtitle").textContent = "Sorteio concluído. Guarde seu segredo!";
});
socket.on("app:error", message => toast(message));
$("start-draw").onclick = () => {
  if (!latestRoom || latestRoom.participants.length < 2) return toast("Chame pelo menos mais uma pessoa.");
  if (confirm(`Iniciar o sorteio com ${latestRoom.participants.length} participantes? Depois disso não será possível alterar.`))
    socket.emit("draw:start", {code: myCode, token: myToken});
};
$("copy-code").onclick = async () => {
  try { await navigator.clipboard.writeText(myCode); toast("Código copiado!"); }
  catch { toast("Seu código é: " + myCode); }
};
$("copy-result").onclick = async () => {
  try { await navigator.clipboard.writeText(`Meu amigo secreto é ${myResult}!`); toast("Resultado copiado!"); }
  catch { toast("Seu amigo secreto é " + myResult); }
};
// Recupera a sala e o resultado caso a página seja atualizada no mesmo navegador.
try {
  const saved = JSON.parse(localStorage.getItem("secretRoom") || "null");
  if (saved && saved.code && saved.token) socket.on("connect", () => socket.emit("room:reconnect", saved));
} catch {}
