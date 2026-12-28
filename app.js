const $ = (id) => document.getElementById(id);
$("checkStream").addEventListener("click", () => {
  const server = $("server").value.trim();
  const key = $("streamKey").value.trim();
  const validUrl = /^rtmps?:\/\//i.test(server);
  $("streamMessage").textContent = validUrl && key
    ? "Formato do destino e chave preenchidos. Isso não testa o servidor nem inicia uma live."
    : "Informe um endereço RTMP/RTMPS válido e a chave de transmissão.";
});

// NEXLIVE Multistream: seleção local de destinos e cadastro visual de RTMP personalizado.
(() => {
  const checks = [...document.querySelectorAll(".destination-check")];
  const summary = $("destinationSummary");
  const custom = [];
  const storageKey = "nexlive.destinationSelections.v1";
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(saved)) checks.forEach(x => { x.checked = saved.includes(x.value); });
  } catch {}
  function updateSummary() {
    const selected = checks.filter(x => x.checked).map(x => x.value).concat(custom.map(x => x.name));
    try { localStorage.setItem(storageKey, JSON.stringify(checks.filter(x => x.checked).map(x => x.value))); } catch {}
    summary.textContent = selected.length
      ? selected.length + " destino(s) selecionado(s): " + selected.join(", ") + ". Seleções salvas neste aparelho; chaves RTMP não são armazenadas."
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
  const fee = amount <= 5 ? 0 : Math.round(amount * 2) / 100;
  const streamerNet = Math.round((amount - fee) * 100) / 100;
  const money = value => value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  $("donationResult").textContent = "Simulação: apoio de " + money(amount) +
    " · streamer: " + money(streamerNet) + " · NEXLIVE: " + money(fee) +
    ". Nenhum dinheiro foi movimentado.";
  const breakdown = $("feeBreakdown");
  if (breakdown) breakdown.textContent = "De " + money(amount) + ": streamer " + money(streamerNet) +
    " · margem bruta prevista NEXLIVE " + money(fee) + ". A tarifa do provedor ainda precisa ser descontada/negociada.";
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



// NEXLIVE Capture: gravação real no navegador quando a API de captura é suportada.
(() => {
  const $r = id => document.getElementById(id);
  const prepare = $r("prepareRecord"), start = $r("recordBtn"), pause = $r("pauseRecord"), stop = $r("stopRecord");
  if (!prepare || !start) return;
  let capture = null, recorder = null, chunks = [], startedAt = 0, elapsed = 0, ticker = null, paused = false, count = 0;
  const setStatus = (state, message) => { $r("recordState").textContent = state; $r("recordStatusText").textContent = message; };
  const formatTime = ms => { const s = Math.floor(ms/1000); return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0"); };
  const updateTimer = () => $r("recordTimer").textContent = formatTime(elapsed + (paused ? 0 : Date.now()-startedAt));
  $r("recordQuality").addEventListener("change", e => $r("recordQualityLabel").textContent = e.target.value+"p · 30 FPS");
  function clearCapture(){ if(capture) capture.getTracks().forEach(t=>t.stop()); capture=null; $r("recordPreview").srcObject=null; $r("recordPreview").hidden=true; $r("recordPlaceholder").hidden=false; }
  prepare.addEventListener("click", async () => {
    try {
      const nativeCapture = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.NexCapture;
      if (nativeCapture) {
        // Android 13+: a notificação mantém visível o estado da gravação.
        try { await nativeCapture.requestPermissions({ permissions: ["notifications"] }); } catch {}
        const nativeAudioMode = $r("recordAudio").value;
        const useMicrophone = nativeAudioMode === "mic" || nativeAudioMode === "system-mic";
        if (useMicrophone) {
          const audioPermission = await nativeCapture.requestPermissions({ permissions: ["microphone"] });
          if (audioPermission?.microphone !== "granted" && audioPermission?.microphone?.granted !== true) {
            throw new Error("Permissão do microfone não concedida.");
          }
        }
        const permission = await nativeCapture.requestCapturePermission();
        if (!permission?.granted) throw new Error("Permissão de captura não concedida.");
        window.__nexNativeCapture = nativeCapture;
        start.disabled = false;
        setStatus("PERMISSÃO LIBERADA","Pronta para gravar a tela do Android");
        $r("recordNotice").textContent = useMicrophone
          ? "Permissão concedida. A gravação nativa usará o microfone; o áudio interno do jogo ainda não está integrado."
          : "Permissão concedida. A gravação nativa será feita sem áudio. Escolha Microfone e prepare novamente para incluir sua voz.";
        return;
      }
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Este navegador não oferece captura de tela. Tente pelo Chrome atualizado em uma conexão HTTPS.");
      const selectedQuality = Number($r("recordQuality").value || 720);
      const videoStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 }, width: { ideal: selectedQuality === 1080 ? 1920 : 1280 }, height: { ideal: selectedQuality === 1080 ? 1080 : 720 } },
        audio: true
      });
      const audioMode = $r("recordAudio").value;
      let tracks = [...videoStream.getVideoTracks()];
      if (audioMode === "system" || audioMode === "system-mic") tracks.push(...videoStream.getAudioTracks());
      if (audioMode === "mic" || audioMode === "system-mic") {
        try { const mic = await navigator.mediaDevices.getUserMedia({audio:true}); tracks.push(...mic.getAudioTracks()); }
        catch(e) { if(audioMode==="mic") throw e; $r("recordNotice").textContent="Microfone não autorizado; a captura seguirá sem ele. "+e.message; }
      }
      capture = new MediaStream(tracks);
      videoStream.getVideoTracks().forEach(track => track.addEventListener("ended", () => { if(recorder?.state==="recording") finishRecording(); }));
      const preview=$r("recordPreview"); preview.srcObject=capture; preview.hidden=false; $r("recordPlaceholder").hidden=true;
      start.disabled=false; setStatus("CAPTURA PRONTA","Pronta para gravar");
      $r("recordNotice").textContent="Captura preparada. O navegador pode não permitir áudio interno em alguns celulares.";
    } catch(e) { setStatus("INDISPONÍVEL","Falha ao preparar"); $r("recordNotice").textContent="Não foi possível preparar a captura: "+e.message; }
  });
  function startTimer(){ startedAt=Date.now(); ticker=setInterval(updateTimer,500); }
  function finishRecording(){
    if(!recorder || recorder.state==="inactive") return;
    recorder.stop();
  }
  start.addEventListener("click", async () => {
    if (window.__nexNativeCapture) {
      try {
        const nativeAudioMode = $r("recordAudio").value;
        const useMicrophone = nativeAudioMode === "mic" || nativeAudioMode === "system-mic";
        await window.__nexNativeCapture.startCapture({ audioEnabled: useMicrophone });
        start.disabled = true; pause.disabled = true; stop.disabled = false; prepare.disabled = true;
        $r("recordLiveIndicator").hidden = false;
        setStatus("GRAVANDO","Captura nativa Android em andamento");
        $r("recordNotice").textContent = useMicrophone
          ? "Gravando tela e microfone. O áudio interno do jogo ainda não está disponível nesta versão."
          : "Gravando tela sem áudio. O Android exibirá uma notificação durante a captura.";
      } catch (e) { $r("recordNotice").textContent = "Falha ao iniciar captura nativa: " + e.message; }
      return;
    }
    if(!capture) return;
    try {
      const mime = ["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(type=>MediaRecorder.isTypeSupported(type));
      const quality = Number($r("recordQuality").value || 720);
      const recorderOptions = { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: quality === 1080 ? 6000000 : 3000000, audioBitsPerSecond: 128000 };
      recorder = new MediaRecorder(capture, recorderOptions); chunks=[];
      recorder.ondataavailable = e => { if(e.data?.size) chunks.push(e.data); };
      recorder.onstop = () => {
        clearInterval(ticker); if (!paused) elapsed += Date.now()-startedAt; updateTimer();
        const blob=new Blob(chunks,{type:recorder.mimeType||"video/webm"});
        if(blob.size){ count++; const url=URL.createObjectURL(blob); const item=document.createElement("div"); item.className="record-item";
          const title=document.createElement("b"); title.textContent="Gravação "+count+" · "+formatTime(elapsed);
          const size=document.createElement("small"); size.textContent=(blob.size/1048576).toFixed(1)+" MB";
          const link=document.createElement("a"); link.href=url; link.download="nexlive-gravacao-"+Date.now()+".webm"; link.className="button secondary"; link.textContent="Baixar vídeo";
          item.append(title,size,link); $r("recordLibrary").prepend(item); $r("recordCount").textContent=count+" VÍDEO(S)";
        }
        start.disabled=true; pause.disabled=true; stop.disabled=true; prepare.disabled=false; $r("recordLiveIndicator").hidden=true;
        setStatus("SALVO","Gravação finalizada"); $r("recordNotice").textContent="Vídeo criado em WebM ("+(Number($r("recordQuality").value)===1080?"1080p":"720p")+" alvo). A resolução final depende do navegador. Toque em Baixar vídeo para salvar no aparelho.";
        if(capture){capture.getTracks().forEach(t=>t.stop());capture=null;} $r("recordPreview").srcObject=null; $r("recordPreview").hidden=true; $r("recordPlaceholder").hidden=false;
        elapsed=0; $r("recordTimer").textContent="00:00"; paused=false;
      };
      recorder.start(1000); elapsed=0; paused=false; startTimer(); start.disabled=true; pause.disabled=false; stop.disabled=false; prepare.disabled=true; $r("recordLiveIndicator").hidden=false;
      setStatus("GRAVANDO","Em andamento"); $r("recordNotice").textContent="Gravando. A captura termina se você parar o compartilhamento da tela.";
    } catch(e){$r("recordNotice").textContent="Não foi possível iniciar a gravação: "+e.message;}
  });
  pause.addEventListener("click",()=>{if(!recorder)return;if(!paused){recorder.pause();elapsed+=Date.now()-startedAt;paused=true;clearInterval(ticker);pause.textContent="Retomar";setStatus("PAUSADO","Em pausa");}else{recorder.resume();paused=false;startTimer();pause.textContent="Pausar";setStatus("GRAVANDO","Em andamento");}});
  stop.addEventListener("click", async () => {
    if (window.__nexNativeCapture) {
      try {
        const result = await window.__nexNativeCapture.stopCapture();
        window.__nexNativeCapture = null;
        start.disabled = true; pause.disabled = true; stop.disabled = true; prepare.disabled = false;
        $r("recordLiveIndicator").hidden = true;
        setStatus("FINALIZADO","Captura nativa encerrada");
        $r("recordNotice").textContent = result?.galleryUri
          ? "MP4 salvo na galeria, em Filmes/NEXLIVE. " + (result.filePath ? "Cópia interna: " + result.filePath : "")
          : result?.filePath
            ? "MP4 salvo no armazenamento do NEXLIVE, mas não foi possível copiá-lo para a galeria: " + result.filePath
            : "Captura encerrada. Não foi possível confirmar o arquivo salvo.";
      } catch (e) { $r("recordNotice").textContent = "Falha ao finalizar captura: " + e.message; }
      return;
    }
    finishRecording();
  });
})();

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
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const random = new Uint8Array(6);
      if (!window.crypto?.getRandomValues) throw new Error("Este aparelho não oferece geração segura de código.");
      window.crypto.getRandomValues(random);
      const code = [...random].map(value => alphabet[value % alphabet.length]).join("");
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
    try {
      const nativeCapture = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.NexCapture;
      if (nativeCapture) await nativeCapture.requestPermissions({ permissions: ["camera", "microphone"] });
      await publish(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: true }));
    } catch (e) { status("Permissão ou acesso à câmera/microfone não concedido: " + e.message); }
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


// Atalhos da tela inicial: abrem a área correspondente sem duplicar a lógica das abas.
document.querySelectorAll("[data-open-tab]").forEach(button => button.addEventListener("click", () => {
  const tab = document.querySelector('.main-tab[data-tab="' + button.dataset.openTab + '"]');
  if (tab) tab.click();
  const target = button.dataset.focus === "nexlink"
    ? document.querySelector(".pair-panel")
    : button.dataset.focus === "multistream"
      ? document.querySelector(".destinations-panel")
      : document.getElementById(button.dataset.openTab);
  if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
}));


// NEXLIVE Capture Library: guarda os vídeos localmente no IndexedDB para sobreviver ao recarregamento.
(() => {
  const DB_NAME = "nexlive-capture-library";
  const STORE = "recordings";
  const library = document.getElementById("recordLibrary");
  const counter = document.getElementById("recordCount");
  if (!library || !("indexedDB" in window)) return;
  let db;
  const openDB = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => { db = request.result; resolve(db); };
    request.onerror = () => reject(request.error);
  });
  const transaction = (mode, work) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const result = work(store);
    tx.oncomplete = () => resolve(result?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  const fmt = ms => {
    const seconds = Math.floor(ms / 1000);
    return String(Math.floor(seconds / 60)).padStart(2,"0") + ":" + String(seconds % 60).padStart(2,"0");
  };
  const render = item => {
    const row = document.createElement("div"); row.className = "record-item"; row.dataset.recordId = item.id;
    const title = document.createElement("b"); title.textContent = item.name;
    const size = document.createElement("small"); size.textContent = (item.blob.size / 1048576).toFixed(1) + " MB · salvo neste aparelho";
    const download = document.createElement("a"); download.className = "button secondary"; download.textContent = "Baixar vídeo";
    const url = URL.createObjectURL(item.blob); download.href = url; download.download = item.fileName;
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "button ghost"; remove.textContent = "Excluir";
    remove.addEventListener("click", async () => {
      try {
        await transaction("readwrite", store => store.delete(item.id));
        URL.revokeObjectURL(url); row.remove(); updateCount();
        if (!library.querySelector(".record-item")) showEmpty();
      } catch { size.textContent = "Não foi possível excluir este vídeo."; }
    });
    row.append(title, size, download, remove); library.prepend(row);
  };
  const showEmpty = () => {
    if (library.querySelector(".empty-record")) return;
    const empty = document.createElement("div"); empty.className = "empty-record";
    empty.innerHTML = '<span>▣</span><b>Nenhuma gravação ainda</b><small>Gravações salvas neste aparelho aparecerão aqui.</small>';
    library.append(empty);
  };
  const updateCount = () => {
    if (counter) counter.textContent = library.querySelectorAll(".record-item").length + " VÍDEO(S)";
  };
  async function load() {
    await openDB();
    const all = await transaction("readonly", store => store.getAll());
    library.querySelectorAll(".record-item").forEach(x => x.remove());
    (all || []).sort((a,b) => b.createdAt - a.createdAt).forEach(render);
    if (!all?.length) showEmpty();
    updateCount();
  }
  const observer = new MutationObserver(async mutations => {
    for (const mutation of mutations) for (const node of mutation.addedNodes) {
      if (!(node instanceof HTMLElement) || !node.classList.contains("record-item") || node.dataset.persisted) continue;
      const link = node.querySelector('a[download]');
      if (!link?.href.startsWith("blob:")) continue;
      node.dataset.persisted = "pending";
      try {
        const blob = await (await fetch(link.href)).blob();
        const id = "rec-" + Date.now() + "-" + Math.random().toString(36).slice(2,8);
        const item = { id, name: node.querySelector("b")?.textContent || "Gravação NEXLIVE", fileName: link.download || "nexlive-video.webm", blob, createdAt: Date.now() };
        await transaction("readwrite", store => store.put(item));
        node.dataset.persisted = "yes";
        node.querySelector("small").textContent += " · biblioteca local";
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "button ghost"; remove.textContent = "Excluir";
        remove.addEventListener("click", async () => {
          await transaction("readwrite", store => store.delete(id));
          node.remove(); URL.revokeObjectURL(link.href); updateCount();
          if (!library.querySelector(".record-item")) showEmpty();
        });
        node.append(remove);
        updateCount();
      } catch {
        node.dataset.persisted = "failed";
        const note = document.createElement("small"); note.textContent = "Não foi possível salvar permanentemente; baixe o vídeo antes de sair.";
        node.append(note);
      }
    }
  });
  observer.observe(library, { childList: true });
  load().catch(() => {
    const note = document.createElement("p"); note.className = "notice";
    note.textContent = "Biblioteca permanente indisponível neste navegador. Baixe os vídeos após gravar.";
    library.prepend(note);
  });
})();


// NEXLIVE PWA: permite instalar o app no Android e manter a interface disponível offline.
// O cache guarda apenas arquivos públicos da interface; nunca chaves, senhas ou dados financeiros.


// NEXPIX carteira de demonstração: registra apenas simulações locais, sem criar cobranças.
(() => {
  const amountInput = document.getElementById("donation");
  const simulateButton = document.getElementById("simulate");
  const available = document.getElementById("walletAvailable");
  const pending = document.getElementById("walletPending");
  const list = document.getElementById("demoLedgerList");
  const clear = document.getElementById("clearDemoWallet");
  if (!amountInput || !simulateButton || !available || !list) return;
  const KEY = "nexlive.demoWallet.v1";
  const money = value => Number(value || 0).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
  let entries = [];
  try { const saved = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(saved)) entries = saved.slice(0,50); } catch {}
  function render() {
    const total = entries.reduce((sum, item) => sum + Number(item.net || 0), 0);
    available.textContent = money(total);
    if (pending) pending.textContent = money(0);
    list.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement("span"); empty.className = "muted"; empty.textContent = "Nenhum apoio simulado ainda."; list.append(empty); return;
    }
    entries.forEach(item => {
      const row = document.createElement("div"); row.className = "demo-ledger-row";
      const label = document.createElement("span"); label.textContent = item.when + " · Apoio de teste";
      const value = document.createElement("strong"); value.textContent = "+" + money(item.net);
      row.append(label, value); list.append(row);
    });
  }
  simulateButton.addEventListener("click", () => {
    const amount = Number(amountInput.value);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const fee = amount <= 5 ? 0 : Math.round(amount * 2) / 100;
    const net = Math.max(0, Math.round((amount - fee) * 100) / 100);
    entries.unshift({net, when:new Date().toLocaleString("pt-BR")});
    entries = entries.slice(0,50);
    try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch {}
    render();
  });
  clear?.addEventListener("click", () => {
    entries = [];
    try { localStorage.removeItem(KEY); } catch {}
    render();
  });
  render();
})();

// NEX AI — chamada ao endpoint seguro do Supabase (a chave da OpenAI fica somente no servidor).
(() => {
  const ask = document.getElementById("nexAiAsk");
  const prompt = document.getElementById("nexAiPrompt");
  const output = document.getElementById("aiResult");
  if (!ask || !prompt || !output) return;
  const projectUrl = "https://aanvpmywpbcobcdixggi.supabase.co";
  const publishableKey = "sb_publishable_88ALYbwS37zhsyosuF8VNw_W1mMW_am";
  ask.addEventListener("click", async () => {
    const question = prompt.value.trim();
    if (!question) { output.textContent = "Escreva uma pergunta para a NEX AI."; return; }
    ask.disabled = true;
    output.textContent = "NEX AI está pensando…";
    try {
      const accessToken = await window.NEXLIVE_AUTH?.getAccessToken?.();
      if (!accessToken) throw new Error("Entre na sua conta NEXLIVE para conversar com a NEX AI.");
      const response = await fetch(projectUrl + "/functions/v1/nex-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": publishableKey,
          "Authorization": "Bearer " + accessToken
        },
        body: JSON.stringify({ message: question })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente no NEXLIVE.");
        if (response.status === 404) throw new Error("A função NEX AI ainda não foi publicada no Supabase.");
        if (response.status === 503) throw new Error("Falta configurar OPENAI_API_KEY nos Secrets do Supabase.");
        throw new Error(data.error || data.message || "Erro " + response.status + " ao consultar a NEX AI.");
      }
      output.textContent = data.reply || "A NEX AI não retornou uma resposta.";
    } catch (error) {
      output.textContent = error.message.includes("Failed to fetch")
        ? "Não foi possível conectar ao servidor. Confira sua internet e se a função NEX AI foi publicada."
        : error.message;
    } finally { ask.disabled = false; }
  });
})();
