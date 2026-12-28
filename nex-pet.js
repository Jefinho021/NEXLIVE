(() => {
  const $ = id => document.getElementById(id);
  const overlay = $("nexPetOverlay"), sprite = $("nexPetSprite"), toggle = $("toggleNexPet"), size = $("nexPetSize"), status = $("nexPetStatus"), selector = $("pet"), preview = $("petPreview"), live = $("nexBongoLive"), corner = $("nexBongoCorner");
  if (!overlay || !sprite || !toggle || !size || !selector || !preview || !live || !corner) return;
  const cat = sprite.querySelector(".nex-pet-art"), bongo = sprite.querySelector(".nex-bongo-wrap");
  const STORE = "nexlive.pet.enabled.v1", CONFIG = "nexlive.pet.config.v2";
  let enabled = false, targetX = window.innerWidth * .5, hideTimer, moveFrame = 0, pendingX = targetX, nextRight = false, leftTimer, rightTimer;
  const isBongo = () => selector.value === "NEX Bongo";
  const clamp = (v,min,max) => Math.max(min,Math.min(Math.max(min,max),v));
  function save() { try { localStorage.setItem(STORE, enabled ? "1" : "0"); localStorage.setItem(CONFIG,JSON.stringify({pet:selector.value,size:size.value,live:live.checked,corner:corner.value})); } catch {} }
  function notifyLayout(){save();window.dispatchEvent(new Event("nex-pet-layout-changed"));}
  function moveTo(x) {const margin=Number(size.value)/2;targetX=clamp(x,margin,window.innerWidth-margin);sprite.style.setProperty("--pet-x",targetX+"px");}
  function resize(){const px=Number(size.value);sprite.style.width=px+"px";sprite.style.height=(px*1.16)+"px";moveTo(targetX);}
  function updateStatus(){status.textContent=enabled?(isBongo()?"NEX Bongo ativo: toque, clique ou digite para tocar os tambores.":"NEX Gatinho ativo: acompanha o mouse e reage às teclas."):"Mascote desativado na interface.";}
  function setEnabled(value){enabled=value;overlay.hidden=!value;overlay.setAttribute("aria-hidden",String(!value));toggle.textContent=value?"Desativar NEX PET":"Ativar NEX PET";toggle.setAttribute("aria-pressed",String(value));updateStatus();save();}
  function selectPet(){
    const b=isBongo();cat.toggleAttribute("hidden",b);bongo.hidden=!b;sprite.classList.toggle("is-bongo",b);
    preview.replaceChildren();
    if(b){const graphic=bongo.firstElementChild.cloneNode(true);preview.append(graphic);}
    else {const face=document.createElement("span");face.className="pet-preview-cat";face.textContent="🐱";preview.append(face);}
    const label=document.createElement("small");label.textContent=b?"NEX Bongo · percussionista":"NEX Gatinho · mascote animado";preview.append(label);
    updateStatus();save();
  }
  function strike(right){
    if(!enabled||!isBongo()||document.hidden||!$("authGate")?.hidden)return;
    const cls=right?"hit-right":"hit-left";
    sprite.classList.remove(cls);void sprite.offsetWidth;sprite.classList.add(cls);
    if(right){clearTimeout(rightTimer);rightTimer=setTimeout(()=>sprite.classList.remove(cls),130);}
    else{clearTimeout(leftTimer);leftTimer=setTimeout(()=>sprite.classList.remove(cls),130);}
  }
  function react(message){if(!enabled||isBongo()||!$("authGate")?.hidden)return;sprite.classList.remove("typing","talking");void sprite.offsetWidth;sprite.classList.add("typing","talking");$("nexPetBubble").textContent=message;clearTimeout(hideTimer);hideTimer=setTimeout(()=>sprite.classList.remove("talking","typing"),650);}
  toggle.addEventListener("click",()=>setEnabled(!enabled));
  selector.addEventListener("change",()=>{if(!["NEX Bongo","NEX Gatinho"].includes(selector.value))selector.value="NEX Gatinho";selectPet();});
  size.addEventListener("input",()=>{resize();save();});size.addEventListener("change",notifyLayout);
  live.addEventListener("change",notifyLayout);corner.addEventListener("change",notifyLayout);
  document.addEventListener("pointermove",event=>{if(!enabled||isBongo()||document.hidden)return;pendingX=event.clientX;if(moveFrame)return;moveFrame=requestAnimationFrame(()=>{moveFrame=0;moveTo(pendingX);});},{passive:true});
  document.addEventListener("pointerdown",event=>{if(isBongo()){strike(event.button===2?true:nextRight);nextRight=!nextRight;}},{passive:true});
  document.addEventListener("keydown",event=>{if(!enabled||event.repeat||/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName||"")||event.target?.isContentEditable)return;if(isBongo()){strike(nextRight);nextRight=!nextRight;}else react("miau! ⌨️");});
  document.addEventListener("click",event=>{if(event.target.closest("button,a"))react("vamos lá! 📸");});
  window.addEventListener("resize",()=>moveTo(targetX));
  document.addEventListener("visibilitychange",()=>{overlay.classList.toggle("is-paused",document.hidden);if(document.hidden&&moveFrame){cancelAnimationFrame(moveFrame);moveFrame=0;}});
  try{const config=JSON.parse(localStorage.getItem(CONFIG)||"{}");selector.value=config.pet==="NEX Bongo"?"NEX Bongo":"NEX Gatinho";if(config.size)size.value=config.size;live.checked=config.live===true;if(["top-right","top-left","bottom-right","bottom-left"].includes(config.corner))corner.value=config.corner;enabled=localStorage.getItem(STORE)==="1";}catch{selector.value="NEX Gatinho";}
  selectPet();resize();setEnabled(enabled);
})();