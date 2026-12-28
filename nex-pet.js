(() => {
  const overlay = document.getElementById("nexPetOverlay");
  const sprite = document.getElementById("nexPetSprite");
  const toggle = document.getElementById("toggleNexPet");
  const size = document.getElementById("nexPetSize");
  const status = document.getElementById("nexPetStatus");
  const selector = document.getElementById("pet");
  const preview = document.getElementById("petPreview");
  if (!overlay || !sprite || !toggle || !size) return;
  const STORE = "nexlive.pet.enabled.v1";
  let enabled = false, targetX = Math.max(60, window.innerWidth * .5), hideTimer, moveFrame = 0, pendingX = targetX;
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  function setEnabled(value) {
    enabled = value;
    overlay.hidden = !enabled;
    overlay.setAttribute("aria-hidden", String(!enabled));
    toggle.textContent = enabled ? "Desativar NEX PET" : "Ativar NEX PET";
    toggle.setAttribute("aria-pressed", String(enabled));
    status.textContent = enabled
      ? "NEX Gatinho ativo! Ele acompanha o mouse e pula quando você digita."
      : "Desativado. Ative para o gatinho acompanhar o mouse e reagir às teclas.";
    try { localStorage.setItem(STORE, enabled ? "1" : "0"); } catch {}
  }
  function moveTo(x) {
    targetX = clamp(x, 52, window.innerWidth - 52);
    sprite.style.setProperty("--pet-x", targetX + "px");
  }
  function react(message) {
    if (!enabled) return;
    sprite.classList.remove("typing","talking");
    void sprite.offsetWidth;
    sprite.classList.add("typing","talking");
    const bubble = document.getElementById("nexPetBubble");
    if (bubble) bubble.textContent = message;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => sprite.classList.remove("talking","typing"), 650);
  }
  toggle.addEventListener("click", () => setEnabled(!enabled));
  size.addEventListener("input", () => {
    const px = Number(size.value);
    sprite.style.width = px + "px";
    sprite.style.height = (px * 1.16) + "px";
  });
  document.addEventListener("pointermove", event => {
    if (!enabled || document.hidden) return;
    pendingX = event.clientX;
    if (moveFrame) return;
    moveFrame = requestAnimationFrame(() => {
      moveFrame = 0;
      moveTo(pendingX);
    });
  }, {passive:true});
  document.addEventListener("keydown", event => {
    if (!enabled || event.repeat || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || "") || event.target.isContentEditable) return;
    react(event.key === " " ? "pulo! 🐾" : "miau! ⌨️");
  });
  document.addEventListener("click", event => {
    if (enabled && event.target.closest("button,a")) react("vamos lá! 📸");
  });
  window.addEventListener("resize", () => moveTo(clamp(targetX,52,window.innerWidth-52)));
  document.addEventListener("visibilitychange", () => {
    overlay.classList.toggle("is-paused", document.hidden);
    if (document.hidden && moveFrame) { cancelAnimationFrame(moveFrame); moveFrame = 0; }
  });
  if (selector && preview) {
    selector.value = "NEX Gatinho";
    selector.addEventListener("change", () => {
      const name = selector.value;
      preview.innerHTML = '<span class="pet-preview-cat">🐱</span><small>' + name + ' · mascote animado</small>';
      if (name !== "NEX Gatinho") status.textContent = name + " selecionado. O mascote animado disponível nesta versão é o Gatinho.";
    });
  }
  try { if (localStorage.getItem(STORE) === "1") setEnabled(true); } catch {}
  moveTo(targetX);
})();