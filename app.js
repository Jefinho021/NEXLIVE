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