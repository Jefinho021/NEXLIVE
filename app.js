const $ = (id) => document.getElementById(id);
$("checkStream").addEventListener("click", () => {
  const server = $("server").value.trim();
  const key = $("streamKey").value.trim();
  $("streamMessage").textContent = server.startsWith("rtmp://") && key
    ? "Campos preenchidos. Conexão real ainda não está habilitada."
    : "Informe um endereço RTMP válido e uma chave para validar os campos.";
});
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
document.querySelectorAll(".scene").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".scene").forEach(item => item.classList.remove("active"));
  button.classList.add("active"); activeScene = button.dataset.scene;
  sceneName.textContent = activeScene.toUpperCase();
  document.getElementById("sceneStatus").textContent = "Cena: " + activeScene;
  document.getElementById("previewSourceName").textContent = activeScene === "Starting Soon" ? "Sua live vai começar" : activeScene === "BRB" ? "Intervalo rápido" : activeScene === "Just Chatting" ? "Câmera + Chat" : "Captura de jogo + Microfone";
}));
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
