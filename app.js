const $ = (id) => document.getElementById(id);
$("checkStream").addEventListener("click", () => {
  const server = $("server").value.trim();
  const key = $("streamKey").value.trim();
  $("streamMessage").textContent = server.startsWith("rtmp://") && key
    ? "Campos preenchidos. Conexão real ainda não está habilitada."
    : "Informe um endereço RTMP válido e uma chave para validar os campos.";
});

// NEXLIVE Multistream: seleção local de destinos e cadastro visual de RTMP personalizado.
(() => {
  const checks = [...document.querySelectorAll(".destination-check")];
  const summary = $("destinationSummary");
  const custom = [];
  function updateSummary() {
    const selected = checks.filter(x => x.checked).map(x => x.value).concat(custom.map(x => x.name));
    summary.textContent = selected.length
      ? selected.length + " destino(s) selecionado(s): " + selected.join(", ") + ". Configuração salva apenas nesta sessão."
      : "Nenhuma plataforma selecionada.";
  }
  checks.forEach(x => x.addEventListener("change", updateSummary));
  $("addCustomDestination").addEventListener("click", () => {
    const name = $("customPlatformName").value.trim();
    const url = $("customPlatformUrl").value.trim();
    const key = $("customPlatformKey").value.trim();
    if (!name || !/^rtmps?:\/\//i.test(url) || !key) {
      $("customDestinationList").textContent = "Informe nome, endereço RTMP/RTMPS válido e chave.";
      return;
    }
    custom.push({ name, url, key });
    const item = document.createElement("div");
    item.className = "custom-destination-item";
    const label = document.createElement("span");
    label.textContent = name + " · RTMP personalizado";
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "button ghost"; remove.textContent = "Remover";
    remove.addEventListener("click", () => {
      const index = custom.findIndex(x => x.name === name && x.url === url && x.key === key);
      if (index >= 0) custom.splice(index, 1);
      item.remove(); updateSummary();
    });
    item.append(label, remove);
    $("customDestinationList").append(item);
    $("customPlatformName").value = ""; $("customPlatformUrl").value = ""; $("customPlatformKey").value = "";
    updateSummary();
  });
  updateSummary();
})();
$("simulate").addEventListener("click", () => {
  const amount = Number($("donation").value);
  if (!Number.isFinite(amount) || amount <= 0) {
    $("donationResult").textContent = "Digite um valor maior que zero.";
    return;
  }
  const fee = amount <= 5 ? 0 : amount * 0.025;
  $("donationResult").textContent = "Simulação: apoio de " + amount.toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) +
    " · taxa ilustrativa NEXLIVE: " + fee.toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) +
    ". Nenhum dinheiro foi movimentado.";
});
const ideas = ["Rumo à vitória: bora subir de rank!","Gameplay insana com a tropa ao vivo!","Desafio de hoje: só vale jogar pra ganhar!"];
$("aiIdea").addEventListener("click", () => {
  $("aiResult").textContent = ideas[Math.floor(Math.random()*ideas.length)] + " (sugestão demonstrativa; IA ainda não conectada)";
});
$("pet").addEventListener("change", (event) => {
  const pet = event.target.value;
  const faces = {"NEX Roxinho":"◕‿◕","NEX Azul":"(•‿•)","NEX Gatinho":"ฅ^•ﻌ•^ฅ","NEX Robô":"[ o_o ]"};
  $("petPreview").innerHTML = faces[pet] + "<small>" + pet + "</small>";
});
// NEXLIVE Studio Pro: controles de interface demonstrativos
let activeScene = "Gameplay";
const sceneName = document.getElementById("previewSceneName");
function setScene(scene) {
  const allowed = ["Gameplay","Starting Soon","Just Chatting","BRB"];
  if (!allowed.includes(scene)) return;
  document.querySelectorAll(".scene").forEach(item => item.classList.toggle("active", item.dataset.scene === scene));
  activeScene = scene;
  sceneName.textContent = activeScene.toUpperCase();
  document.getElementById("sceneStatus").textContent = "Cena: " + activeScene;
  document.getElementById("previewSourceName").textContent = activeScene === "Starting Soon" ? "Sua live vai começar" : activeScene === "BRB" ? "Intervalo rápido" : activeScene === "Just Chatting" ? "Câmera + Chat" : "Captura de jogo + Microfone";
}
document.querySelectorAll(".scene").forEach(button => button.addEventListener("click", () => setScene(button.dataset.scene)));
function updateSources(){const enabled=[...document.querySelectorAll("[data-source]")].filter(x=>x.checked).map(x=>x.dataset.source);document.getElementById("sourceStatus").textContent=enabled.length+" fonte(s) selecionada(s): "+(enabled.join(", ")||"nenhuma");document.getElementById("previewSourceName").textContent=enabled.join(" + ")||"Cena sem fontes";}
document.querySelectorAll("[data-source]").forEach(x=>x.addEventListener("change",updateSources));
[["micVolume","micValue"],["gameVolume","gameValue"]].forEach(([input,out])=>document.getElementById(input).addEventListener("input",e=>document.getElementById(out).textContent=e.target.value+"%"));
let live=false;document.getElementById("startLive").addEventListener("click",e=>{live=!live;e.target.textContent=live?"Parar transmissão teste":"Iniciar transmissão teste";document.getElementById("sceneStatus").textContent=live?"Prévia em modo teste · "+activeScene:"Cena: "+activeScene;});
let recording=false;document.getElementById("recordBtn").addEventListener("click",e=>{recording=!recording;e.target.textContent=recording?"Parar gravação teste":"Iniciar gravação teste";});

// Navegação das três áreas principais
document.querySelectorAll(".main-tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".main-tab").forEach(item => {
    item.classList.remove("active");
    item.setAttribute("aria-selected","false");
  });
  document.querySelectorAll(".tab-panel").forEach(panel => {
    panel.classList.remove("active");
    panel.hidden = true;
  });
  tab.classList.add("active");
  tab.setAttribute("aria-selected","true");
  const panel = document.getElementById(tab.dataset.tab);
  panel.hidden = false;
  panel.classList.add("active");
}));


// NEXLINK: pareamento WebRTC entre dois aparelhos (vídeo ponto a ponto).
(() => {
  const el = id => document.getElementById(id);
  const status = message => { if (el("pairStatus")) el("pairStatus").textContent = message; };
  let socket = null, pc = null, localStream = null, room = "", role = "", channel = null, pendingOffer = null, pendingCandidates = [];
  const config = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
  function signalUrl() {
    const value = el("signalUrl").value.trim();
    if (!value.startsWith("wss://")) throw new Error("Informe o endereço WSS seguro do servidor NEXLINK.");
    return value;
  }
  function send(data) {
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error("Servidor desconectado.");
    socket.send(JSON.stringify({ ...data, room }));
  }
  function connectSocket() {
    return new Promise((resolve, reject) => {
      try { socket = new WebSocket(signalUrl()); } catch (e) { reject(e); return; }
      socket.onopen = () => resolve();
      socket.onerror = () => reject(new Error("Não foi possível conectar ao servidor NEXLINK."));
      socket.onmessage = async event => {
        let msg; try { msg = JSON.parse(event.data); } catch { return; }
        try {
          if (msg.type === "joined") status("Conectado à sala " + room + ". " + (role === "host" ? "Aguardando o segundo celular." : "Aguardando o celular principal."));
          if (msg.type === "peer-joined" && role === "host") {
            pc.addTransceiver("video", { direction: "recvonly" });
            pc.addTransceiver("audio", { direction: "recvonly" });
            const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
            send({ type: "offer", description: pc.localDescription });
          }
          if (msg.type === "offer" && role === "guest") {
            pendingOffer = msg.description;
            status("Celular principal encontrado. Toque em Enviar câmera ou Compartilhar tela.");
          }
          if (msg.type === "answer" && role === "host") await pc.setRemoteDescription(msg.description);
          if (msg.type === "candidate" && msg.candidate && pc) { if (pc.remoteDescription) await pc.addIceCandidate(msg.candidate); else pendingCandidates.push(msg.candidate); }
          if (msg.type === "peer-left") status("O outro celular saiu da conexão.");
          if (msg.type === "error") status(msg.message || "Erro na sala.");
        } catch (e) { status("Falha na conexão de vídeo: " + e.message); }
      };
    });
  }
  function preparePeer() {
    pc = new RTCPeerConnection(config);
    pc.onicecandidate = event => { if (event.candidate && socket?.readyState === WebSocket.OPEN) send({ type: "candidate", candidate: event.candidate }); };
    pc.onconnectionstatechange = () => status("Conexão de vídeo: " + pc.connectionState);
    pc.ontrack = event => {
      const video = el("remoteVideo");
      video.srcObject = event.streams[0];
      el("remotePlaceholder").hidden = true;
      video.hidden = false;
      video.play().catch(() => {});
    };
    pc.ondatachannel = event => {
      channel = event.channel;
      channel.onopen = () => {
        if (role === "guest") {
          el("remoteControls").hidden = false;
          el("remoteControlStatus").textContent = "Controle conectado ao estúdio principal.";
        }
      };
      channel.onmessage = messageEvent => {
        if (role !== "host") return;
        try {
          const command = JSON.parse(messageEvent.data);
          if (command.type === "set-scene") setScene(command.scene);
        } catch {}
      };
    };
    if (role === "host") {
      channel = pc.createDataChannel("nexlink-control");
      channel.onmessage = messageEvent => {
        try {
          const command = JSON.parse(messageEvent.data);
          if (command.type === "set-scene") setScene(command.scene);
        } catch {}
      };
    }
  }
  async function startRoom(nextRole, nextRoom) {
    room = nextRoom.toUpperCase(); role = nextRole;
    await connectSocket();
    preparePeer();
    send({ type: role === "host" ? "create" : "join" });
  }
  el("createRoom").addEventListener("click", async () => {
    try {
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      el("joinCode").value = code;
      status("Criando sala…");
      await startRoom("host", code);
    } catch (e) { status(e.message); }
  });
  el("joinRoom").addEventListener("click", async () => {
    const code = el("joinCode").value.trim();
    if (!/^[A-Z0-9]{6}$/i.test(code)) { status("Digite o código de 6 caracteres mostrado no celular principal."); return; }
    try { status("Conectando…"); await startRoom("guest", code); }
    catch (e) { status(e.message); }
  });
  async function publish(stream) {
    if (!pc || role !== "guest" || !pendingOffer) { stream.getTracks().forEach(t => t.stop()); status("No segundo celular, conecte-se à sala e aguarde o celular principal."); return; }
    if (localStream) localStream.getTracks().forEach(t => t.stop());
    localStream = stream;
    await pc.setRemoteDescription(pendingOffer);
    const senders = pc.getSenders();
    for (const track of stream.getTracks()) {
      const sender = senders.find(item => item.track && item.track.kind === track.kind) || pc.getTransceivers().find(item => item.receiver.track.kind === track.kind)?.sender;
      if (sender) await sender.replaceTrack(track);
    }
    for (const candidate of pendingCandidates) await pc.addIceCandidate(candidate);
    pendingCandidates = [];
    const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
    send({ type: "answer", description: pc.localDescription });
    status("Enviando vídeo do segundo celular…");
  }
  el("sendCamera").addEventListener("click", async () => {
    try { await publish(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: true })); }
    catch (e) { status("Não foi possível abrir câmera/microfone: " + e.message); }
  });
  el("sendScreen").addEventListener("click", async () => {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Este navegador não oferece captura de tela. Use Chrome compatível ou o app Android nativo NEXLIVE.");
      await publish(await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }));
    } catch (e) { status("Compartilhamento de tela indisponível: " + e.message); }
  });
  document.querySelectorAll("[data-remote-scene]").forEach(button => button.addEventListener("click", () => {
    if (!channel || channel.readyState !== "open") {
      el("remoteControlStatus").textContent = "Controle ainda não conectado. Aguarde o pareamento.";
      return;
    }
    channel.send(JSON.stringify({ type: "set-scene", scene: button.dataset.remoteScene }));
    el("remoteControlStatus").textContent = "Comando enviado: " + button.dataset.remoteScene;
  }));
  el("stopPair").addEventListener("click", () => {
    if (localStream) localStream.getTracks().forEach(t => t.stop());
    if (pc) pc.close(); if (socket) socket.close();
    localStream = null; pc = null; socket = null; channel = null; pendingOffer = null; pendingCandidates = [];
    el("remoteVideo").srcObject = null; el("remoteVideo").hidden = true; el("remotePlaceholder").hidden = false; el("remoteControls").hidden = true;
    el("stopPair").disabled = true; status("Conexão encerrada.");
  });
  ["createRoom","joinRoom"].forEach(id => el(id).addEventListener("click", () => { el("stopPair").disabled = false; }));
})();
