const $ = (id) => document.getElementById(id);
const NEX_YOUTUBE_SERVER="rtmps://a.rtmps.youtube.com:443/live2";
function nexLiveEndpoint(server,key,youtubeOnly=false){
  server=String(server||"").trim();key=String(key||"").trim();
  if(!/^rtmps?:\/\/[^\s/]+\/[^\s]+$/i.test(server)||!key||/\s/.test(key))throw new Error("Informe o endereço RTMP/RTMPS e a chave privada.");
  if(youtubeOnly){
    let parsed;try{parsed=new URL(server);}catch{throw new Error("Endereço do YouTube inválido.");}
    if(parsed.protocol!=="rtmps:"||parsed.hostname.toLowerCase()!=="a.rtmps.youtube.com"||(parsed.port!==""&&parsed.port!=="443")||parsed.pathname.replace(/\/+$/,"")!=="/live2"||parsed.username||parsed.password||parsed.search||parsed.hash)throw new Error("Use o servidor principal RTMPS do YouTube ou selecione configuração manual.");
    if(!/^[A-Za-z0-9_-]{6,200}$/.test(key))throw new Error("Cole apenas a chave do YouTube Studio, não a URL completa.");
  }
  return server.replace(/\/+$/,"")+"/"+key.replace(/^\/+/,"");
}
$("checkStream").addEventListener("click",()=>{
  try{
    nexLiveEndpoint($("server").value,$("streamKey").value,$("liveDestination").value==="youtubeTest");
    $("streamMessage").textContent="Formato válido. A chave e a conta só serão confirmadas ao conectar.";
  }catch(e){$("streamMessage").textContent=e.message;}
});

// NEXLIVE Multistream: destinations with private keys held only in memory.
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
    const selected = checks.filter(x => x.checked).map(x => x.value);
    const extraNames=custom.map(x=>x.name);
    try { localStorage.setItem(storageKey, JSON.stringify(checks.filter(x => x.checked).map(x => x.value))); } catch {}
    summary.textContent = (selected.length ? "Planejamento: "+selected.join(", ")+". " : "")+"Destinos adicionais para a próxima live: "+(extraNames.join(", ")||"nenhum")+". Chaves ficam apenas nesta sessão.";
  }
  checks.forEach(x => x.addEventListener("change", updateSummary));
  $("addCustomDestination").addEventListener("click", () => {
    const name = $("customPlatformName").value.trim();
    const url = $("customPlatformUrl").value.trim();
    const key = $("customPlatformKey").value.trim();
    if (custom.length>=2) { summary.textContent="Limite: dois destinos adicionais, além do principal."; return; }
    if (!name || !/^rtmps?:\/\/[^\s/]+\/[^\s]+$/i.test(url) || !key || /\s/.test(key)) {
      summary.textContent = "Informe nome, endereço RTMP/RTMPS válido e chave.";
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
  $("authLogout")?.addEventListener("click",()=>{custom.length=0;$("customDestinationList").replaceChildren();$("customPlatformKey").value="";$("streamKey").value="";updateSummary();});
  window.nexExtraEndpoints=()=>custom.map(x=>x.url.replace(/\/+$/,"")+"/"+x.key.replace(/^\/+/,""));
  updateSummary();
})();
// NEXPIX: integer cents, strict decimal input, 2% on every amount.
function nexPixCents(value, max=1000000) {
  const match=String(value).trim().match(/^(\d{1,7})(?:[.,](\d{1,2}))?$/);
  if(!match) return null;
  const amount=Number(match[1])*100+Number((match[2]||"").padEnd(2,"0"));
  return Number.isSafeInteger(amount)&&amount>0&&amount<=max?amount:null;
}
function nexPixSplit(value) {
  const cents=nexPixCents(value);
  if(cents===null)return null;
  const feeCents=Math.floor((cents*2+50)/100);
  return {amount:cents,fee:feeCents,net:cents-feeCents};
}
const nexPixMoney=cents=>Number.isSafeInteger(cents)?(cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}):"—";
// Visual scene editor: independent portrait/landscape layouts, percent-based geometry.
const nexSceneEditor = (() => {
  const $ = id=>document.getElementById(id), keys=["game","image","text","camera","bongo"], storeKey="nexlive.scenes.v1";
  const canvas=$("sceneCanvas"), list=$("sceneSelect"), picker=$("editorSource");
  const box=(x,y,w,h,visible=true)=>({x,y,w,h,visible});
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));
  const safeBox=(b,d)=>{b=b&&typeof b==="object"?b:d;const w=clamp(b.w,5,100),h=clamp(b.h,5,100);return box(clamp(b.x,0,100-w),clamp(b.y,0,100-h),w,h,b.visible!==false);};
  const defaults=(type,orientation)=>{
    const portrait=orientation==="portrait", idle=type==="Starting Soon"||type==="BRB", chatting=type==="Just Chatting";
    const cameraW=portrait?36:28,cameraH=portrait?15:37;
    return {game:box(0,0,100,100,!idle),image:box(3,17,25,22),text:idle?box(8,38,84,24):box(3,86,62,11),camera:box(97-cameraW,97-cameraH,cameraW,cameraH,!idle),bongo:portrait?box(76,3,21,10):box(84,3,13,20),background:idle?"#24173f":"#101020",brightness:0,contrast:100,saturation:100,mirror:false};
  };
  function make(id,name,type,text=""){return {id,name,type,text,image:"",layouts:{landscape:defaults(type,"landscape"),portrait:defaults(type,"portrait")}};}
  const built=[make("gameplay","Gameplay","Gameplay"),make("starting","Começando","Starting Soon","A live vai começar"),make("chatting","Conversando","Just Chatting","Conversando"),make("brb","Já volto","BRB","Já volto")];
  let scenes=built, activeId=built[0].id, selected="game", drag=null;
  try{
    const data=JSON.parse(localStorage.getItem(storeKey)||"null");
    if(Array.isArray(data?.scenes)){
      const seen=new Set(),valid=[];
      for(const item of data.scenes.slice(0,8)){
        if(!item||typeof item.id!=="string"||!item.id||seen.has(item.id))continue;
        const type=["Gameplay","Starting Soon","Just Chatting","BRB"].includes(item.type)?item.type:"Gameplay";
        const s=make(item.id,String(item.name||"Cena").slice(0,36),type,String(item.text||"").slice(0,70));seen.add(s.id);
        if(typeof item.image==="string"&&item.image.length<=199000&&/^[a-zA-Z0-9+/=]*$/.test(item.image))s.image=item.image;
        for(const o of ["landscape","portrait"]){const incoming=item.layouts?.[o];if(incoming){for(const k of keys)s.layouts[o][k]=safeBox(incoming[k],s.layouts[o][k]);if(/^#[0-9a-f]{6}$/i.test(incoming.background))s.layouts[o].background=incoming.background;s.layouts[o].brightness=clamp(incoming.brightness??0,-40,40);s.layouts[o].contrast=clamp(incoming.contrast??100,50,150);s.layouts[o].saturation=clamp(incoming.saturation??100,0,200);s.layouts[o].mirror=incoming.mirror===true;}}
        valid.push(s);
      }
      if(valid.length){scenes=valid;activeId=valid.some(s=>s.id===data.activeId)?data.activeId:valid[0].id;}
    }
  }catch{}
  const current=()=>scenes.find(s=>s.id===activeId)||scenes[0];
  const orientation=()=>$("liveOrientation").value==="portrait"?"portrait":"landscape";
  const layout=()=>current().layouts[orientation()];
  let saveTimer=null;
  function persist(){clearTimeout(saveTimer);saveTimer=null;try{localStorage.setItem(storeKey,JSON.stringify({scenes,activeId}));return true;}catch{$("sceneStatus").textContent="Sem espaço para salvar todas as cenas; o layout atual ainda funciona nesta sessão.";return false;}}
  function save(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,250);}
  window.addEventListener("pagehide",()=>{if(saveTimer!==null)persist();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&saveTimer!==null)persist();});
  const changed=()=>window.dispatchEvent(new Event("nex-scene-changed"));
  const sourceNodes={};
  for(const key of keys){
    const node=document.createElement("div");node.className="scene-source "+key;node.dataset.source=key;node.tabIndex=0;node.setAttribute("role","button");node.setAttribute("aria-label","Editar "+key);
    const body=document.createElement("span");body.className="scene-label";node.append(body);
    const grip=document.createElement("span");grip.className="scene-resize";grip.setAttribute("aria-hidden","true");node.append(grip);canvas.append(node);sourceNodes[key]={node,body,grip};
    node.addEventListener("pointerdown",e=>{
      if(e.button!==0)return;e.preventDefault();select(key);const r=canvas.getBoundingClientRect(),b=layout()[key];if(r.width<=0||r.height<=0)return;
      drag={id:e.pointerId,key,x:e.clientX,y:e.clientY,box:{...b},width:r.width,height:r.height,resize:e.target===grip,scene:activeId,orientation:orientation()};
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener("pointermove",e=>{
      if(!drag||drag.id!==e.pointerId||drag.scene!==activeId||drag.orientation!==orientation())return;
      const dx=(e.clientX-drag.x)/drag.width*100,dy=(e.clientY-drag.y)/drag.height*100,b=drag.box;
      layout()[key]=drag.resize?box(b.x,b.y,clamp(b.w+dx,5,100-b.x),clamp(b.h+dy,5,100-b.y),b.visible):box(clamp(b.x+dx,0,100-b.w),clamp(b.y+dy,0,100-b.h),b.w,b.h,b.visible);
      place();inspector();
    });
    function release(e){if(drag?.id===e.pointerId){drag=null;save();$("sceneStatus").textContent="Layout editado. Toque em Aplicar cena para enviar à live.";}}
    node.addEventListener("pointerup",release);node.addEventListener("pointercancel",release);node.addEventListener("lostpointercapture",release);node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(key);}});
  }
  function place(){
    const l=layout();sourceNodes.game.node.style.filter="brightness("+(1+l.brightness/100)+") contrast("+l.contrast/100+") saturate("+l.saturation/100+")";sourceNodes.game.body.style.transform=l.mirror?"scaleX(-1)":"";canvas.classList.toggle("portrait",orientation()==="portrait");canvas.style.background=l.background;$("editorOrientation").textContent=orientation()==="portrait"?"9:16":"16:9";
    for(const key of keys){const b=l[key],node=sourceNodes[key].node;node.hidden=!b.visible;node.classList.toggle("selected",key===selected);node.style.left=b.x+"%";node.style.top=b.y+"%";node.style.width=b.w+"%";node.style.height=b.h+"%";}
  }
  function content(){
    const s=current();sourceNodes.game.body.textContent="▣ Tela / jogo";sourceNodes.camera.body.textContent=$("liveFacecam").checked||$("lanEnabled").checked?"Câmera / NEXLINK":"Câmera (desativada)";
    sourceNodes.text.body.textContent=s.text||"Texto (vazio)";sourceNodes.image.body.replaceChildren();
    if(s.image){const img=document.createElement("img");img.alt="Imagem da cena";img.src="data:image/"+(s.image.startsWith("UklGR")?"webp":"png")+";base64,"+s.image;sourceNodes.image.body.append(img);}else sourceNodes.image.body.textContent="Imagem (vazia)";
    const b=sourceNodes.bongo.body;b.replaceChildren();const art=document.querySelector("#nexPetSprite .nex-bongo-art");if(art&&$("nexBongoLive").checked){b.append(art.cloneNode(true));}else b.textContent="NEX Bongo (desativado)";
  }
  function inspector(){const b=layout()[selected];picker.value=selected;$("sourceVisible").checked=b.visible;for(const [id,k] of [["sourceX","x"],["sourceY","y"],["sourceW","w"],["sourceH","h"]])$(id).value=Math.round(b[k]);$("sceneBackground").value=layout().background;$("gameFilters").hidden=selected!=="game";$("sceneBrightness").value=layout().brightness;$("sceneContrast").value=layout().contrast;$("sceneSaturation").value=layout().saturation;$("sceneMirror").checked=layout().mirror;}
  function select(key){if(!keys.includes(key))return;selected=key;place();inspector();}
  function updateList(){list.replaceChildren();for(const s of scenes){const o=document.createElement("option");o.value=s.id;o.textContent=s.name;list.append(o);}list.value=activeId;$("sceneAdd").disabled=scenes.length>=8;$("sceneDuplicate").disabled=scenes.length>=8;$("sceneDelete").disabled=scenes.length<=1;}
  function show(){drag=null;updateList();$("sceneDisplayName").value=current().name;$("overlayText").value=current().text;$("overlayFile").value="";place();content();inspector();}
  function activate(id,apply=true){if(!scenes.some(s=>s.id===id))return;activeId=id;show();save();if(apply)changed();}
  function freshId(){return "scene-"+Date.now()+"-"+Math.random().toString(36).slice(2,8);}
  list.addEventListener("change",()=>activate(list.value));
  $("sceneAdd").addEventListener("click",()=>{if(scenes.length>=8)return;const s=make(freshId(),"Cena "+(scenes.length+1),"Gameplay");scenes.push(s);activate(s.id);});
  $("sceneDuplicate").addEventListener("click",()=>{if(scenes.length>=8)return;const s=JSON.parse(JSON.stringify(current()));s.id=freshId();s.name=(s.name+" cópia").slice(0,36);scenes.push(s);activate(s.id);});
  $("sceneDelete").addEventListener("click",()=>{if(scenes.length<=1||!window.confirm("Excluir a cena selecionada?"))return;scenes=scenes.filter(s=>s.id!==activeId);activate(scenes[0].id);});
  $("sceneDisplayName").addEventListener("change",()=>{current().name=$("sceneDisplayName").value.trim().slice(0,36)||"Cena";show();save();});
  $("overlayText").addEventListener("input",()=>{current().text=$("overlayText").value.slice(0,70);content();save();});
  picker.addEventListener("change",()=>select(picker.value));
  $("sourceVisible").addEventListener("change",()=>{layout()[selected].visible=$("sourceVisible").checked;place();save();});
  for(const [id,k] of [["sourceX","x"],["sourceY","y"],["sourceW","w"],["sourceH","h"]])$(id).addEventListener("change",()=>{
    const b={...layout()[selected]};if(k==="x")b.x=clamp($(id).value,0,100-b.w);if(k==="y")b.y=clamp($(id).value,0,100-b.h);if(k==="w")b.w=clamp($(id).value,5,100-b.x);if(k==="h")b.h=clamp($(id).value,5,100-b.y);layout()[selected]=b;place();inspector();save();
  });
  $("sceneBackground").addEventListener("input",()=>{layout().background=$("sceneBackground").value;place();save();});
  for(const [id,k] of [["sceneBrightness","brightness"],["sceneContrast","contrast"],["sceneSaturation","saturation"]])$(id).addEventListener("input",()=>{layout()[k]=Number($(id).value);place();save();});$("sceneMirror").addEventListener("change",()=>{layout().mirror=$("sceneMirror").checked;place();save();});
  $("sourceReset").addEventListener("click",()=>{const d=defaults(current().type,orientation());layout()[selected]=d[selected];if(selected==="game"){for(const k of ["brightness","contrast","saturation","mirror"])layout()[k]=d[k];}place();inspector();save();});
  $("sceneApply").addEventListener("click",()=>{save();changed();});
  $("liveOrientation").addEventListener("change",()=>{place();inspector();});
  function corner(key,value){const b=layout()[key];b.x=value.endsWith("left")?Math.min(3,100-b.w):Math.max(0,97-b.w);b.y=value.startsWith("top")?Math.min(3,100-b.h):Math.max(0,97-b.h);place();inspector();save();}
  $("cameraCorner").addEventListener("change",()=>corner("camera",$("cameraCorner").value));
  $("nexBongoCorner").addEventListener("change",()=>corner("bongo",$("nexBongoCorner").value));
  for(const id of ["liveFacecam","lanEnabled","nexBongoLive"])$(id).addEventListener("change",content);
  // Original template pack: create a separate scene rather than replace the user's layout.
  function addCreatorTemplate(key){
    if(scenes.length>=8)return false;
    const options={
      focus:["Foco competitivo","Gameplay","VAMOS JOGAR"],
      talk:["Facecam destaque","Just Chatting","CONVERSANDO"],
      start:["Neon inicial","Starting Soon","A LIVE VAI COMEÇAR"],
      break:["Pausa noturna","BRB","JÁ VOLTO"]
    };
    if(!Object.hasOwn(options,key))return false;
    const [name,type,text]=options[key],s=make(freshId(),name,type,text);
    for(const o of ["landscape","portrait"]){
      const l=s.layouts[o],portrait=o==="portrait";
      l.image.visible=false;l.bongo.visible=false;
      if(key==="focus"){l.background="#0d2637";l.game=box(0,0,100,100);l.camera=portrait?box(63,67,34,17):box(76,68,21,28);l.text=portrait?box(3,5,94,9):box(3,4,48,11);}
      if(key==="talk"){l.background="#24143d";l.game=portrait?box(4,4,92,46):box(4,8,58,84);l.camera=portrait?box(21,55,58,31):box(65,8,31,63);l.text=portrait?box(4,88,92,10):box(65,76,31,18);}
      if(key==="start"||key==="break"){l.game.visible=false;l.camera.visible=false;l.text=box(8,35,84,30);l.background=key==="start"?"#29184f":"#102c40";}
    }
    scenes.push(s);activate(s.id,false);return true;
  }
  show();
  return {current,layout,addCreatorTemplate,activateTemplate(type){const item=scenes.find(s=>s.type===type);if(item)activate(item.id);},preview:content,setImage(id,data){const s=scenes.find(x=>x.id===id);if(!s)return false;s.image=data;if(id===activeId)content();save();return true;},payload(){const s=current();return {scene:s.type,overlayText:s.text,overlayImage:s.image,layout:JSON.stringify({...layout(),name:s.name})};}};
})();
function setScene(type){nexSceneEditor.activateTemplate(type);}
window.addEventListener("load",()=>nexSceneEditor.preview());
[["micVolume","micValue"],["gameVolume","gameValue"]].forEach(([input,out])=>document.getElementById(input).addEventListener("input",e=>document.getElementById(out).textContent=e.target.value+"%"));
// Presets are explicit targets, not a guarantee of game FPS.
const nexProfiles = Object.freeze({
  light: {quality:480,fps:30,liveBitrate:1500,recordBitrate:1800},
  balanced: {quality:720,fps:30,liveBitrate:3000,recordBitrate:3500},
  smooth: {quality:720,fps:60,liveBitrate:4500,recordBitrate:5000},
  high: {quality:1080,fps:30,liveBitrate:5500,recordBitrate:6000}
});
for (const kind of ["live","record"]) {
  const profile=$(kind+"Profile"), quality=$(kind+"Quality"), fps=$(kind+"Fps"), bitrate=$(kind+"Bitrate");
  const settingsKey="nexlive.captureSettings."+kind;
  try {const stored=JSON.parse(localStorage.getItem(settingsKey)||"null");if(stored&&[480,720,1080].includes(stored.quality)&&[30,60].includes(stored.fps)&&Number.isInteger(stored.bitrate)&&stored.bitrate>=500&&stored.bitrate<=12000){quality.value=stored.quality;fps.value=stored.fps;bitrate.value=stored.bitrate;}} catch {}
  const update=()=>{const match=Object.entries(nexProfiles).find(([,p])=>p.quality===Number(quality.value)&&p.fps===Number(fps.value)&&p[kind+"Bitrate"]===Number(bitrate.value)); profile.value=match?.[0]||"custom";try{localStorage.setItem(settingsKey,JSON.stringify({quality:Number(quality.value),fps:Number(fps.value),bitrate:Number(bitrate.value)}));}catch{}};
  profile.addEventListener("change",()=>{
    const preset=nexProfiles[profile.value]; if(!preset)return;
    quality.value=preset.quality; fps.value=preset.fps; bitrate.value=preset[kind+"Bitrate"];
    quality.dispatchEvent(new Event("change")); fps.dispatchEvent(new Event("change"));
    bitrate.value=preset[kind+"Bitrate"]; update();
  });
  for(const control of [quality,fps,bitrate])control.addEventListener("change",update);
  update();
}
// A shared, non-overlapping bridge poller. No ongoing polling while the app is in the background.
const nexNativeStatus=(()=>{
  const plugin=window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.Plugins?.NexCapture;
  const subscribers=new Set(); let timer=null, inFlight=null, last=null;
  function schedule(){ clearTimeout(timer); if(plugin&&!document.hidden&&subscribers.size)timer=setTimeout(refresh,last?.busy?750:1800); }
  function refresh(){
    if(!plugin)return Promise.resolve(null);
    if(inFlight)return inFlight;
    clearTimeout(timer);
    inFlight=Promise.resolve().then(()=>plugin.getCaptureStatus()).then(status=>{
      last=status; for(const subscriber of subscribers)try{subscriber(status);}catch(error){console.warn("NEX status",error);}
      return status;
    }).catch(()=>null).finally(()=>{inFlight=null;schedule();});
    return inFlight;
  }
  document.addEventListener("visibilitychange",()=>{clearTimeout(timer); if(!document.hidden)refresh();});
  return {refresh,subscribe(fn){if(!plugin)return;subscribers.add(fn);if(last)fn(last);refresh();}};
})();
// Native Android live studio: composition is encoded by RootEncoder.
(() => {
  const el = id => document.getElementById(id);
  const button = el("startLive");
  const native = () => window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.NexCapture;
  let pending = false, snapshot = null, mixerTimer, imageLoading = false, previewPending = false, youtubeChecking=false;
  const isYoutubeTest=()=>el("liveDestination").value==="youtubeTest";
  function updateUploadHint(){
    const bitrate=Number(el("liveBitrate").value),valid=Number.isFinite(bitrate)&&bitrate>=500&&bitrate<=12000;
    const mbps=valid?Math.ceil((bitrate+128)*1.5/100)/10:0;
    el("youtubeUploadHint").textContent=valid?"Upload estável sugerido: pelo menos "+mbps.toLocaleString("pt-BR",{minimumFractionDigits:1})+" Mbps (estimativa com margem, não é medição).":"Informe um bitrate válido.";
  }
  ["change","input"].forEach(event=>el("liveBitrate").addEventListener(event,updateUploadHint));
  el("liveProfile").addEventListener("change",updateUploadHint);
  function applyYoutubeProfile(){
    el("server").value=NEX_YOUTUBE_SERVER;
    el("liveProfile").value="balanced";el("liveProfile").dispatchEvent(new Event("change"));
    el("liveOrientation").value="landscape";el("liveAudio").value="system-mic";
    el("liveRetry").checked=false;el("liveRecordTogether").checked=false;updateUploadHint();
    el("streamMessage").textContent="Teste 720p · 30 FPS · 3.000 kbps. Cole a chave e confirme a privacidade no Studio.";
  }
  function updateDestination(){
    const youtube=isYoutubeTest();
    el("youtubeSetupPanel").hidden=!youtube;el("youtubePrivateLabel").hidden=!youtube;
    el("streamKey").value="";el("youtubePrivate").checked=false;
    if(youtube)applyYoutubeProfile();else{el("server").value="";el("streamMessage").textContent="Informe o servidor e a chave da plataforma escolhida.";}
    if(snapshot)render(snapshot);else el("liveRecordTogether").disabled=youtube;
  }
  el("liveDestination").addEventListener("change",updateDestination);
  el("youtubeSetup").addEventListener("click",()=>{if(!pending&&!snapshot?.busy)applyYoutubeProfile();});
  el("streamKey").addEventListener("input",()=>{if(isYoutubeTest())el("youtubePrivate").checked=false;});
  el("youtubeStudio").addEventListener("click",async()=>{
    if(pending||snapshot?.busy)return;
    try{if(native())await native().openYouTubeStudio();else window.open("https://studio.youtube.com/","_blank","noopener,noreferrer");}
    catch{el("youtubeConnectionStatus").textContent="Abra studio.youtube.com no navegador do celular.";}
  });
  el("youtubeTestConnection").addEventListener("click",async()=>{
    if(youtubeChecking||pending||snapshot?.busy)return;
    const status=el("youtubeConnectionStatus");
    if(!native()){status.textContent="Teste de rede disponível no APK Android.";return;}
    youtubeChecking=true;el("youtubeTestConnection").disabled=true;status.textContent="Verificando TLS com o servidor do YouTube…";
    try{
      const result=await native().testYouTubeConnection();
      status.textContent=result.reachable?"Servidor RTMPS acessível. Isso não valida a chave, o upload ou o canal.":"Não foi possível conectar com segurança. Confira a rede.";
    }catch(e){status.textContent=e.message||"Falha de conexão. Confira internet e tente novamente.";}
    finally{youtubeChecking=false;el("youtubeTestConnection").disabled=!!(pending||snapshot?.busy);}
  });
  // This version is prepared for the first YouTube test; existing recordings and scenes are not deleted.
  try{if(localStorage.getItem("nexlive.youtubeTestPreset.v1")!=="on"){applyYoutubeProfile();localStorage.setItem("nexlive.youtubeTestPreset.v1","on");}}catch{}
  updateUploadHint();

  function composition(alert = "") {
    if(isYoutubeTest())return {scene:"Gameplay",overlayText:"",overlayImage:"",layout:"",facecam:false,bongo:false,alert:""};
    return {...nexSceneEditor.payload(),facecam:el("liveFacecam").checked,
      cameraCorner:el("cameraCorner").value,cameraRotation:Number(el("cameraRotation").value),bongo:el("nexBongoLive").checked,bongoCorner:el("nexBongoCorner").value,bongoSize:Number(el("nexPetSize").value),alert};
  }
  async function applyLayout(alert = "") {
    if(isYoutubeTest()){el("sourceStatus").textContent="O modo de teste YouTube usa somente jogo e áudio. Use configuração manual para cenas personalizadas.";return;}
    if (imageLoading) {el("sourceStatus").textContent="Aguarde o processamento da imagem.";return;}
    if (!snapshot?.live || !snapshot.busy || !native()) {
      el("sourceStatus").textContent=alert ? "Inicie a live Android para exibir o alerta." : "Layout preparado para a próxima live Android.";if(!alert)el("sceneStatus").textContent="Cena preparada para a próxima live Android.";return;
    }
    try { await native().setComposition(composition(alert)); el("sourceStatus").textContent=alert?"Alerta solicitado por 5 segundos.":"Layout enviado ao compositor Android.";if(!alert)el("sceneStatus").textContent="Cena enviada ao compositor Android."; }
    catch(e) {el("sourceStatus").textContent=e.message||"Não foi possível aplicar o layout.";}
  }
  window.addEventListener("nex-scene-changed",()=>applyLayout());
  window.addEventListener("nex-pet-layout-changed",()=>{nexSceneEditor.preview();applyLayout();});
  el("applyComposition").addEventListener("click",()=>applyLayout());
  el("sceneSnapshot").addEventListener("click",async()=>{if(!native()||previewPending||!snapshot?.live||!snapshot.busy)return;previewPending=true;el("sceneSnapshot").disabled=true;try{const frame=await native().getScenePreview();if(!snapshot?.live||!snapshot.busy)return;el("sceneOutputImage").src="data:image/jpeg;base64,"+frame.jpeg;el("sceneOutput").hidden=false;}catch(e){el("sourceStatus").textContent=e.message||"Não foi possível capturar a prévia.";}finally{previewPending=false;el("sceneSnapshot").disabled=!(snapshot?.live&&snapshot.busy);}});
  el("sceneSnapshotClose").addEventListener("click",()=>{el("sceneOutput").hidden=true;el("sceneOutputImage").removeAttribute("src");});
  el("showOverlayAlert").addEventListener("click",()=>{const msg=el("overlayAlert").value.trim(); if(msg)applyLayout(msg);else el("sourceStatus").textContent="Digite uma mensagem para o alerta.";});
  el("clearOverlay").addEventListener("click",()=>{nexSceneEditor.setImage(nexSceneEditor.current().id,"");el("overlayFile").value="";applyLayout();});
  el("overlayFile").addEventListener("change",async()=>{
    const file=el("overlayFile").files[0]; if(!file||imageLoading)return;const sceneId=nexSceneEditor.current().id;
    if(file.size>10*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type)){el("sourceStatus").textContent="Escolha uma imagem PNG, JPEG ou WebP de até 10 MB.";el("overlayFile").value="";return;}
    imageLoading=true;const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,480/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      let data=canvas.toDataURL("image/png").split(",")[1];
      if(data.length>199000)data=canvas.toDataURL("image/webp",0.72).split(",")[1];
      if(data.length>199000)throw new Error("Imagem muito detalhada. Escolha uma imagem menor.");
      if(nexSceneEditor.setImage(sceneId,data))el("sourceStatus").textContent="Imagem preparada. Toque em Aplicar cena.";
    }catch(e){el("sourceStatus").textContent=e.message||"Imagem inválida.";el("overlayFile").value="";}
    finally{URL.revokeObjectURL(url);imageLoading=false;}
  });
  const configIds = ["liveDestination","youtubePrivate","youtubeSetup","youtubeStudio","youtubeTestConnection","server","streamKey","liveProfile","liveQuality","liveFps","liveOrientation","liveBitrate","liveAudio","liveRetry","liveRecordTogether","liveFacecam"];
  function render(status) {
    snapshot = status;
    const liveBusy = status.busy && status.live;
    el("sceneSnapshot").disabled=!liveBusy||previewPending;if(!liveBusy){el("sceneOutput").hidden=true;el("sceneOutputImage").removeAttribute("src");}
    for(const [id,key,out] of [["micVolume","mic","micValue"],["gameVolume","game","gameValue"]]) {
      const recordId=key==="mic"?"recordMicVolume":"recordGameVolume", recordOut=key==="mic"?"recordMicValue":"recordGameValue";
      if(status.busy&&status.state!=="starting"&&Number.isFinite(status[key])&&![el(id),el(recordId)].includes(document.activeElement)){el(id).value=status[key];el(out).textContent=status[key]+"%";el(recordId).value=status[key];el(recordOut).textContent=status[key]+"%";}
    }
    const display = {idle:"OFFLINE",starting:"PREPARANDO",connecting:"CONECTANDO",connected:"RTMP CONECTADO",reconnecting:"RECONECTANDO",saving:"SALVANDO",recording:"GRAVANDO",error:"ERRO"};
    el("liveState").textContent = status.live ? (display[status.state] || status.state) : (status.busy ? "GRAVAÇÃO ATIVA" : "OFFLINE");
    button.textContent = liveBusy ? "Parar transmissão" : "Iniciar transmissão";
    button.disabled = pending || (status.busy && !status.live);
    configIds.forEach(id => { el(id).disabled = pending || !!status.busy; });
    el("youtubeTestConnection").disabled=pending||!!status.busy||youtubeChecking;
    if(isYoutubeTest())el("liveRecordTogether").disabled=true;
    el("liveActualFps").textContent = status.live && status.busy ? String(status.fps || 0) : "—";
    el("liveActualBitrate").textContent = status.live && status.busy ? Math.round((status.bitrate || 0)/1000)+" kbps" : "—";
    el("liveDropped").textContent = status.live && status.busy ? String(status.droppedFrames || 0) : "—";
    el("liveResolution").textContent = status.live && status.busy && status.width ? status.width+"×"+status.height : "—";
    el("lanPrepare").disabled=!!status.busy;el("lanEnabled").disabled=!!status.busy;
    el("multiStates").textContent=status.live&&status.busy&&Array.isArray(status.destinations)?status.destinations.map((d,i)=>"Destino "+(i+1)+": "+d).join(" · "):"";
    const thermal=["Normal","Leve","Moderado","Elevado","Crítico","Emergência","Desligamento"][status.thermal];
    el("thermalState").textContent=thermal||"—";
    el("performanceHint").textContent=status.live&&status.busy&&status.state==="connected"?(status.thermal>=3?"Aquecimento elevado: reduza resolução/FPS na próxima sessão.":status.elapsedMs>10000&&status.fps===0?"Encoder sem quadros; confira se o Android autorizou a tela.":status.fps>0&&status.fps<status.requestedFps*.8?"FPS do encoder abaixo do alvo. Experimente o perfil Leve.":status.droppedFrames>0?"Há descarte de quadros. Se continuar aumentando, reduza bitrate ou destinos.":""):"";
    el("cameraState").textContent=status.live&&status.busy ? "Facecam: "+(status.cameraState||"aguardando") : "Câmera inativa.";
    if(status.scene && status.live && status.busy) el("sceneStatus").textContent="Cena no compositor: "+status.scene;
    if (status.live || status.busy || status.state === "error") el("liveDetails").textContent = status.message || "";
    else if (!pending) el("liveDetails").textContent = "Aguardando início da transmissão.";
    for(const [target,source] of [["liveQuickState","liveState"],["liveQuickDetails","liveDetails"]]){
      if(el(target).textContent!==el(source).textContent)el(target).textContent=el(source).textContent;
    }
  }
  const refresh = nexNativeStatus.refresh;
  function endpoint(){return nexLiveEndpoint(el("server").value,el("streamKey").value,isYoutubeTest());}
  function volume() { return {mic:Number(el("micVolume").value),game:Number(el("gameVolume").value)}; }
  for (const [id,recordId,recordOut] of [["micVolume","recordMicVolume","recordMicValue"],["gameVolume","recordGameVolume","recordGameValue"]]) {
    el(recordId).addEventListener("input",()=>{el(id).value=el(recordId).value;el(id).dispatchEvent(new Event("input"));});
    el(id).addEventListener("input",()=>{el(recordId).value=el(id).value;el(recordOut).textContent=el(id).value+"%";});
  }
  ["micVolume","gameVolume"].forEach(id => el(id).addEventListener("input", () => {
    clearTimeout(mixerTimer);
    mixerTimer = setTimeout(async () => {
      if (!native()) return;
      try { await native().setMixer(volume()); el("mixerStatus").textContent = "Volumes configurados para a fonte de áudio nativa."; }
      catch { el("mixerStatus").textContent = "Não foi possível aplicar os volumes."; }
    }, 100);
  }));

  button.addEventListener("click", async () => {
    if (pending) return;
    if (!native()) { el("liveDetails").textContent = el("liveQuickDetails").textContent = "Use o APK Android para iniciar a transmissão nativa."; return; }
    pending = true; button.disabled = true;configIds.forEach(id=>el(id).disabled=true);
    try {
      const current = await native().getCaptureStatus();
      if (current.busy && current.live) { await native().stopLive(); return; }
      if (current.busy) throw new Error("Finalize a gravação antes de iniciar a live.");
      const youtube=isYoutubeTest();
      if(youtube&&!el("youtubePrivate").checked)throw new Error("Confirme que a live está Privada no YouTube Studio antes do teste.");
      const url=endpoint(),audioMode=el("liveAudio").value;
      const bitrate = Number(el("liveBitrate").value);
      if (!Number.isInteger(bitrate) || bitrate < 500 || bitrate > 12000) throw new Error("Bitrate deve estar entre 500 e 12.000 kbps.");
      try { await native().requestPermissions({permissions:["notifications"]}); } catch {}
      if (audioMode !== "none") {
        const result = await native().requestPermissions({permissions:["microphone"]});
        if (result?.microphone !== "granted" && result?.microphone?.granted !== true) throw new Error("Permissão de áudio não concedida.");
      }
      if(imageLoading) throw new Error("Aguarde o processamento da imagem.");
      const localLink=!youtube&&el("lanEnabled").checked?el("lanHostCode").value:"";
      if(!youtube&&el("lanEnabled").checked&&!localLink)throw new Error("Gere o código NEXLINK primeiro.");
      if(localLink&&el("liveFacecam").checked)throw new Error("Escolha a câmera do NEXLINK ou a frontal local.");
      const extraUrls=youtube?[]:(window.nexExtraEndpoints?.()||[]);
      if(extraUrls.length&&new Set([url,...extraUrls]).size!==extraUrls.length+1)throw new Error("Não repita destinos RTMP.");
      if(!youtube&&el("liveFacecam").checked) {const p=await native().requestPermissions({permissions:["camera"]});if(p?.camera!=="granted")throw new Error("Permissão de câmera não concedida.");}
      const permission = await native().requestCapturePermission();
      if (!permission.granted) throw new Error("Captura não autorizada.");
      window.dispatchEvent(new Event("nexlive-live-start-requested"));
      await native().startLive({url,simpleLive:youtube,audioMode,bitrate,quality:Number(el("liveQuality").value),fps:Number(el("liveFps").value),portrait:el("liveOrientation").value==="portrait",retry:el("liveRetry").checked,recordTogether:!youtube&&el("liveRecordTogether").checked,localLink,extraUrls,...volume(),...composition()});
      el("streamKey").blur();el("streamKey").value="";
      el("youtubePrivate").checked=false;
      el("streamMessage").textContent="Captura solicitada. Aguarde a conexão; confira o sinal no Studio em outro dispositivo.";
      el("liveDetails").textContent = "Preparando o encoder; aguarde a confirmação do servidor.";
    } catch (e) { el("streamMessage").textContent = e.message || "Falha ao iniciar a live."; }
    finally { pending = false; const latest=await refresh();if(!latest&&snapshot)render(snapshot);else if(!latest)configIds.forEach(id=>el(id).disabled=false);button.disabled = !!(snapshot?.busy && !snapshot?.live); }
  });
  if (native()) nexNativeStatus.subscribe(render);
  else el("liveRecordTogether").disabled=isYoutubeTest();
})();




// NEXLIVE Capture: gravação real no navegador quando a API de captura é suportada.
(() => {
  const $r = id => document.getElementById(id);
  const prepare = $r("prepareRecord"), start = $r("recordBtn"), pause = $r("pauseRecord"), stop = $r("stopRecord");
  if (!prepare || !start) return;
  let capture = null, recorder = null, chunks = [], startedAt = 0, elapsed = 0, ticker = null, paused = false, count = 0;
  const setStatus = (state, message) => { $r("recordState").textContent = state; $r("recordStatusText").textContent = message; };
  const formatTime = ms => { const s = Math.floor(ms/1000); return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0"); };
  const updateTimer = () => $r("recordTimer").textContent = formatTime(elapsed + (paused ? 0 : Date.now()-startedAt));
  const updateRecordQuality = () => { $r("recordQualityLabel").textContent = $r("recordQuality").value+"p · "+$r("recordFps").value+" FPS"; };
  ["recordQuality","recordFps"].forEach(id => $r(id).addEventListener("change", updateRecordQuality));updateRecordQuality();
  let nativePrepared = false, nativeStarted = false, nativePaused = false, nativeLast = "", operation = false;
  let inputStream = null, micStream = null, audioContext = null, captureEnded = false;
  const options = ["recordProfile","recordQuality","recordFps","recordBitrate","recordOrientation","recordAudio"].map($r);
  const nativeOptions=["recordFloating","recordFacecamAllowed","recordFacecamStart","recordBongo","recordTestPanel"].map($r);
  let overlayGranted=null, overlayBusy=false, lastRecordBusy=false, liveBusy=false;
  const panelStatus=$r("recordPanelStatus"), floating=$r("recordFloating");
  function lockOptions(locked){
    options.forEach(x=>x.disabled=locked);
    nativeOptions.forEach(x=>x.disabled=locked||overlayBusy||!nativePlugin);
    $r("recordOverlayPermission").disabled=!nativePlugin||overlayBusy||liveBusy||operation;
    $r("recordFacecamStart").disabled=locked||!nativePlugin||!$r("recordFacecamAllowed").checked;
  }
  function bitrate(){
    const value=Number($r("recordBitrate").value);
    if(!Number.isInteger(value)||value<500||value>12000)throw new Error("Bitrate deve estar entre 500 e 12.000 kbps.");
    return value;
  }
  function nativeControls(s) {
    lastRecordBusy=!!(s.busy&&!s.live);liveBusy=!!(s.busy&&s.live);
    if(typeof s.panelPermission==="boolean"){
      const changed=overlayGranted!==s.panelPermission;overlayGranted=s.panelPermission;
      if(changed&&!s.busy&&!overlayBusy)panelStatus.textContent=overlayGranted?"Sobreposição autorizada. Toque em Testar painel para confirmar.":"Sobreposição não autorizada. Toque em Autorizar sobreposição.";
    }
    if (s.live && s.busy) { $r("recordShowPanel").disabled=true;$r("cancelRecord").disabled=true;$r("recordActual").textContent="—";nativePrepared=false;window.__nexNativeCapture=null;lockOptions(true);prepare.disabled = true; start.disabled = true; pause.disabled = true; stop.disabled = true; setStatus("LIVE ATIVA","Controle a sessão na aba Lives."); return; }
    if (operation) return;
    $r("recordShowPanel").disabled=!(lastRecordBusy&&s.state!=="saving")||overlayBusy;
    if(lastRecordBusy&&!overlayBusy)panelStatus.textContent=(s.panelVisible?"Janela aberta pelo Android.":overlayGranted===false?"Sobreposição não autorizada. Toque em Mostrar painel ativo para autorizar e abrir.":s.panelRequested?(s.panelMessage||"Painel ainda não abriu. Toque em Mostrar painel ativo."):"Painel desativado. Você pode abri-lo agora.")+" Replays: "+(s.replayCount||0)+"/5.";
    else if(!s.busy&&nativeStarted&&!overlayBusy)panelStatus.textContent="Painel encerrado com a gravação.";
    $r("cancelRecord").disabled=!nativePrepared||s.busy;
    $r("recordActual").textContent=s.busy&&s.width ? s.width+"×"+s.height+" · "+(s.fps||0)+" FPS codificados" : "—";
    lockOptions(!!s.busy||nativePrepared);
    if (!s.live && s.busy) {
      nativeStarted = true; nativePrepared = false; prepare.disabled = true; start.disabled = true;
      pause.disabled = !["recording","paused","resumed"].includes(s.recordState); stop.disabled = s.state==="saving"; 
      nativePaused = s.recordState === "paused"; pause.textContent = nativePaused?"Retomar":"Pausar";
      setStatus(s.state==="saving"?"SALVANDO":nativePaused?"PAUSADO":s.recordState==="recording"||s.recordState==="resumed"?"GRAVANDO":"PREPARANDO",s.message);
      $r("recordLiveIndicator").hidden = !["recording","resumed"].includes(s.recordState);
      $r("recordTimer").textContent = formatTime(s.elapsedMs || 0);
    } else if (nativeStarted) {
      nativeStarted = false; nativePrepared = false; window.__nexNativeCapture = null;
      prepare.disabled = false; start.disabled = true; pause.disabled = true; stop.disabled = true; pause.textContent = "Pausar";
      $r("recordLiveIndicator").hidden = true;
      setStatus(s.recordState==="saved"||s.recordState==="private"?"SALVO":s.state==="error"?"ERRO":"FINALIZADO", s.message);
      $r("recordNotice").textContent = s.message || "Captura finalizada.";
    } else {
      prepare.disabled = false; start.disabled = !nativePrepared; pause.disabled=true;stop.disabled=true;pause.textContent="Pausar";
      if($r("recordState").textContent==="LIVE ATIVA")setStatus("PRONTO","Aguardando");
    }
    if (!s.busy && s.filePath && s.filePath !== nativeLast) {
        nativeLast = s.filePath; const item = document.createElement("div"); item.className="record-item";
        const title=document.createElement("b"); title.textContent="Gravação MP4";
        const note=document.createElement("small"); note.textContent=s.galleryUri?"Salva em Filmes/NEXLIVE":"Salva no armazenamento privado do app";
        item.append(title,note);
        if(s.galleryUri){
          const open=document.createElement("button");open.type="button";open.className="button secondary";open.textContent="Abrir vídeo";
          open.addEventListener("click",async()=>{try{await nativePlugin.openGalleryVideo({uri:s.galleryUri});}catch(e){note.textContent=e.message||"Abra o vídeo na galeria.";}});item.append(open);
        }
        $r("recordLibrary").querySelector(".empty-record")?.remove();$r("recordLibrary").prepend(item);
        $r("recordCount").textContent=$r("recordLibrary").querySelectorAll(".record-item").length+" VÍDEO(S)";
      }
  }
  const nativePlugin = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.NexCapture;
  if(nativePlugin){
    try{floating.checked=localStorage.getItem("nex.record.panel.enabled")!=="off";}catch{}
    nexNativeStatus.subscribe(nativeControls);
  }else{
    floating.checked=false;
    for(const id of ["recordMicVolume","recordGameVolume"])$r(id).disabled=true;
    panelStatus.textContent="O painel flutuante está disponível no APK Android, não no navegador.";
  }
  lockOptions(false);
  function saveFloating(){try{localStorage.setItem("nex.record.panel.enabled",floating.checked?"on":"off");}catch{}}
  floating.addEventListener("change",()=>{
    saveFloating();
    if(floating.checked&&nativePlugin&&overlayGranted!==true&&!operation&&!overlayBusy)$r("recordOverlayPermission").click();
    else if(!floating.checked)panelStatus.textContent="Painel desligado para a próxima gravação.";
  });
  $r("recordFacecamAllowed").addEventListener("change",()=>{if(!$r("recordFacecamAllowed").checked)$r("recordFacecamStart").checked=false;lockOptions(false);});
  async function ensureOverlayPermission(){
    const state=await nativePlugin.getOverlayPermission();
    if(state.granted){overlayGranted=true;return true;}
    panelStatus.textContent="Selecione NEXLIVE nas configurações, permita sobreposição e volte.";
    const result=await nativePlugin.requestOverlayPermission();
    overlayGranted=!!result.granted;
    return overlayGranted;
  }
  async function syncOverlay(){
    if(!nativePlugin||document.hidden||overlayBusy||operation)return;
    try{
      const result=await nativePlugin.getOverlayPermission(),changed=overlayGranted!==!!result.granted;
      overlayGranted=!!result.granted;
      if(changed&&!lastRecordBusy&&!nativePrepared)panelStatus.textContent=overlayGranted?"Sobreposição autorizada. Toque em Testar painel.":"Sobreposição não autorizada. Toque em Autorizar sobreposição.";
    }catch{}
  }
  if(nativePlugin){
    window.addEventListener("focus",syncOverlay);
    document.addEventListener("visibilitychange",syncOverlay);
    document.addEventListener("resume",syncOverlay);
  }
  function setOverlayBusy(busy){
    overlayBusy=busy;
    $r("recordOverlayPermission").disabled=busy||!nativePlugin||liveBusy;
    $r("recordTestPanel").disabled=busy||!nativePlugin||lastRecordBusy||liveBusy||nativePrepared;
    $r("recordShowPanel").disabled=busy||!lastRecordBusy;
  }
  $r("recordOverlayPermission").addEventListener("click",async()=>{
    if(!nativePlugin||overlayBusy||operation)return;
    setOverlayBusy(true);
    try{
      const granted=await ensureOverlayPermission();
      if(granted){if(!lastRecordBusy){floating.checked=true;saveFloating();}panelStatus.textContent="Sobreposição autorizada. "+(lastRecordBusy?"Toque em Mostrar painel ativo.":"Toque em Testar painel.");}
      else panelStatus.textContent="Permissão não concedida. Ative NEXLIVE em Sobrepor a outros apps e volte.";
    }catch(e){panelStatus.textContent=e.message||"Permissão de sobreposição indisponível.";}
    finally{setOverlayBusy(false);}
  });
  $r("recordTestPanel").addEventListener("click",async()=>{
    if(!nativePlugin||overlayBusy||operation||lastRecordBusy)return;
    setOverlayBusy(true);
    try{
      if(!await ensureOverlayPermission())throw new Error("Sobreposição não autorizada.");
      const result=await nativePlugin.testRecordingPanel();
      if(!result.visible)throw new Error("O Android não confirmou a abertura da janela.");
      floating.checked=true;saveFloating();
      panelStatus.textContent="Teste aberto por 15 segundos, sem gravar. Se não aparecer, o Android pode estar bloqueando a janela.";
    }catch(e){panelStatus.textContent=e.message||"Falha no teste de sobreposição.";}
    finally{setOverlayBusy(false);}
  });
  $r("recordShowPanel").addEventListener("click",async()=>{
    if(!nativePlugin||overlayBusy||operation)return;
    setOverlayBusy(true);
    try{
      if(!await ensureOverlayPermission())throw new Error("Sobreposição não autorizada.");
      const result=await nativePlugin.showRecordingPanel();
      panelStatus.textContent=result.panelVisible?"Janela aberta pelo Android.":(result.panelMessage||"Tentando abrir o painel novamente...");
      await nexNativeStatus.refresh();
    }catch(e){panelStatus.textContent=e.message||"Painel indisponível.";}
    finally{setOverlayBusy(false);}
  });
  function clearCapture(){
    for(const stream of [capture,inputStream,micStream])stream?.getTracks().forEach(t=>t.stop());
    capture=inputStream=micStream=null;
    if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}
    $r("recordPreview").srcObject=null; $r("recordPreview").hidden=true; $r("recordPlaceholder").hidden=false;
  }
  $r("cancelRecord").addEventListener("click",()=>{
    if(operation||overlayBusy||nativeStarted||recorder)return;
    window.__nexNativeCapture=null;nativePrepared=false;clearCapture();$r("cancelRecord").disabled=true;
    lockOptions(false);start.disabled=true;prepare.disabled=false;setStatus("PRONTO","Aguardando");
    $r("recordNotice").textContent="Preparação cancelada; solicite a captura novamente.";
  });
  prepare.addEventListener("click", async () => {
    if(operation||overlayBusy||nativeStarted||recorder)return;
    operation=true;prepare.disabled=true;start.disabled=true;$r("cancelRecord").disabled=true;lockOptions(true);nativePrepared=false;window.__nexNativeCapture=null;
    try {
      bitrate(); clearCapture(); captureEnded=false;
      const nativeCapture = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.NexCapture;
      if (nativeCapture) {
        // A sobreposição e a câmera exigem autorização explícita ANTES da captura.
        if($r("recordFloating").checked){
          if(!await ensureOverlayPermission())throw new Error("Permita a sobreposição para NEXLIVE ou desmarque o painel e prepare novamente.");
          panelStatus.textContent="Sobreposição autorizada. O painel abrirá ao iniciar a gravação.";
        }
        if($r("recordFacecamAllowed").checked){
          const camera=await nativeCapture.requestPermissions({permissions:["camera"]});
          if(camera?.camera!=="granted")throw new Error("Autorize a câmera ou desmarque a facecam.");
        }
        // Android 13+: a notificação mantém visível o estado da gravação.
        try { await nativeCapture.requestPermissions({ permissions: ["notifications"] }); } catch {}
        const nativeAudioMode = $r("recordAudio").value;
        const useMicrophone = nativeAudioMode !== "none";
        if (useMicrophone) {
          const audioPermission = await nativeCapture.requestPermissions({ permissions: ["microphone"] });
          if (audioPermission?.microphone !== "granted" && audioPermission?.microphone?.granted !== true) {
            throw new Error("Permissão do microfone não concedida.");
          }
        }
        const permission = await nativeCapture.requestCapturePermission();
        if (!permission?.granted) throw new Error("Permissão de captura não concedida.");
        window.__nexNativeCapture = nativeCapture;
        nativePrepared = true;
        start.disabled = false;$r("cancelRecord").disabled=false;
        setStatus("PERMISSÃO LIBERADA","Pronta para gravar a tela do Android");
        $r("recordNotice").textContent = "Captura autorizada. Toque em Gravar; cancele a preparação para alterar as opções." ;
        return;
      }
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Este navegador não oferece captura de tela. Tente pelo Chrome atualizado em uma conexão HTTPS.");
      const selectedQuality = Number($r("recordQuality").value || 720);
      const audioMode = $r("recordAudio").value;
      const videoStream = inputStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: Number($r("recordFps").value), max: Number($r("recordFps").value) }, width: { ideal: $r("recordOrientation").value==="portrait"?selectedQuality:({480:854,720:1280,1080:1920}[selectedQuality]) }, height: { ideal: $r("recordOrientation").value==="portrait"?({480:854,720:1280,1080:1920}[selectedQuality]):selectedQuality } },
        audio: audioMode==="system"||audioMode==="system-mic"
      });
      const videoTracks=videoStream.getVideoTracks();
      for(const track of videoTracks)track.addEventListener("ended",()=>{
        captureEnded=true;
        if(recorder&&recorder.state!=="inactive")finishRecording();
        else{clearCapture();start.disabled=true;prepare.disabled=false;lockOptions(false);setStatus("PRONTO","Compartilhamento encerrado");}
      },{once:true});
      let audioTracks = ["system","system-mic"].includes(audioMode)?videoStream.getAudioTracks():[];
      const missing=[];if(["system","system-mic"].includes(audioMode)&&!audioTracks.length)missing.push("áudio da tela indisponível");
      if (["mic","system-mic"].includes(audioMode)) {
        try { micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); audioTracks.push(...micStream.getAudioTracks()); }
        catch(e) { if(audioMode==="mic")throw e;missing.push("microfone não autorizado"); }
      }
      if(captureEnded||videoTracks.some(t=>t.readyState==="ended"))throw new Error("Compartilhamento encerrado.");
      if(audioTracks.length>1){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw new Error("Este navegador não suporta mixagem de duas fontes.");
        audioContext=new Audio();await audioContext.resume();
        const dest=audioContext.createMediaStreamDestination();
        for(const track of audioTracks)audioContext.createMediaStreamSource(new MediaStream([track])).connect(dest);
        audioTracks=dest.stream.getAudioTracks();
      }
      capture = new MediaStream([...videoTracks,...audioTracks]);
      $r("cancelRecord").disabled=false;
      const preview=$r("recordPreview"); preview.srcObject=capture; preview.hidden=false; $r("recordPlaceholder").hidden=true;
      start.disabled=false; setStatus("CAPTURA PRONTA","Pronta para gravar");
      $r("recordNotice").textContent="Captura preparada."+ (missing.length?" Atenção: "+missing.join(", ")+".":"");
    } catch(e) { clearCapture(); nativePrepared=false;window.__nexNativeCapture=null;lockOptions(false);setStatus("INDISPONÍVEL","Falha ao preparar"); $r("recordNotice").textContent="Não foi possível preparar a captura: "+e.message; }
    finally {operation=false;prepare.disabled=false;if(nativePlugin)lockOptions(nativePrepared||lastRecordBusy||liveBusy);}
  });
  function startTimer(){ startedAt=Date.now(); ticker=setInterval(updateTimer,500); }
  function finishRecording(){
    if(!recorder || recorder.state==="inactive") return;
    stop.disabled=true;pause.disabled=true;recorder.stop();
  }
  start.addEventListener("click", async () => {
    if(operation||overlayBusy||nativeStarted||recorder)return;
    operation=true;start.disabled=true;prepare.disabled=true;$r("cancelRecord").disabled=true;
    if (nativePlugin && window.__nexNativeCapture) {
      try {
        const nativeAudioMode = $r("recordAudio").value;
        if (nativeAudioMode !== "none") {
          const p = await nativePlugin.requestPermissions({permissions:["microphone"]});
          if(p?.microphone!=="granted" && p?.microphone?.granted!==true) throw new Error("Permissão de áudio não concedida.");
        }
        const quality=Number($r("recordQuality").value);
        await nativePlugin.startCapture({audioMode:nativeAudioMode,quality,fps:Number($r("recordFps").value),portrait:$r("recordOrientation").value==="portrait",bitrate:bitrate(),mic:Number($r("micVolume").value),game:Number($r("gameVolume").value),floatingPanel:$r("recordFloating").checked,recordFacecamAllowed:$r("recordFacecamAllowed").checked,recordFacecamStart:$r("recordFacecamStart").checked,recordBongo:$r("recordBongo").checked});
        nativePrepared=false; nativeStarted=true;
        start.disabled=true; prepare.disabled=true; stop.disabled=false;
        setStatus("PREPARANDO","Inicializando encoder MP4.");
      } catch(e){nativePrepared=false;window.__nexNativeCapture=null;start.disabled=true;prepare.disabled=false;lockOptions(false);$r("recordNotice").textContent="Falha ao iniciar: "+e.message;}
      finally {operation=false;nexNativeStatus.refresh();}
      return;
    }
    if(!capture){operation=false;prepare.disabled=false;lockOptions(false);return;}
    try {
      const mime = ["video/webm;codecs=vp8,opus","video/webm;codecs=vp9,opus","video/webm"].find(type=>MediaRecorder.isTypeSupported(type));
      const recorderOptions = { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: bitrate()*1000, audioBitsPerSecond: 128000 };
      recorder = new MediaRecorder(capture, recorderOptions); chunks=[];
      recorder.ondataavailable = e => { if(e.data?.size) chunks.push(e.data); };
      recorder.onstop = () => {
        clearInterval(ticker); if (!paused) elapsed += Date.now()-startedAt;
        const blob=new Blob(chunks,{type:recorder.mimeType||"video/webm"});
        if(blob.size){ count++; const url=URL.createObjectURL(blob); const item=document.createElement("div"); item.className="record-item";
          const title=document.createElement("b"); title.textContent="Gravação "+count+" · "+formatTime(elapsed);
          const size=document.createElement("small"); size.textContent=(blob.size/1048576).toFixed(1)+" MB";
          const link=document.createElement("a"); link.href=url; link.download="nexlive-gravacao-"+Date.now()+(blob.type.includes("mp4")?".mp4":".webm"); link.className="button secondary"; link.textContent="Baixar vídeo";
          item.append(title,size,link); $r("recordLibrary").querySelector(".empty-record")?.remove();$r("recordLibrary").prepend(item); $r("recordCount").textContent=$r("recordLibrary").querySelectorAll(".record-item").length+" VÍDEO(S)";
        }
        start.disabled=true; pause.disabled=true; stop.disabled=true; prepare.disabled=false; $r("recordLiveIndicator").hidden=true;
        setStatus(blob.size?"SALVO":"ERRO",blob.size?"Gravação finalizada":"Nenhum vídeo foi gerado"); $r("recordNotice").textContent=blob.size?"Vídeo criado em "+(blob.type.includes("mp4")?"MP4":"WebM")+" ("+$r("recordQuality").value+"p"+" alvo). A resolução final depende do navegador. Toque em Baixar vídeo para salvar no aparelho.":"Nenhum dado de vídeo foi recebido. Tente preparar a captura novamente.";
        clearCapture(); lockOptions(false);chunks=[];recorder=null;pause.textContent="Pausar";
        $r("recordTimer").textContent=formatTime(elapsed); paused=false;
      };
      recorder.onerror=()=>{ $r("recordNotice").textContent="Falha no gravador do navegador. O navegador tentará salvar os dados recebidos."; if(recorder?.state!=="inactive")finishRecording(); };
      recorder.start(1000); elapsed=0; paused=false; startTimer(); start.disabled=true; pause.disabled=false; stop.disabled=false; prepare.disabled=true; $r("recordLiveIndicator").hidden=false;
      setStatus("GRAVANDO","Em andamento"); $r("recordNotice").textContent="Gravando. A captura termina se você parar o compartilhamento da tela.";
    } catch(e){clearCapture();recorder=null;prepare.disabled=false;lockOptions(false);$r("recordNotice").textContent="Não foi possível iniciar a gravação: "+e.message;}
    finally {operation=false;}
  });
  pause.addEventListener("click",async()=>{if(nativePlugin&&nativeStarted){if(operation)return;operation=true;pause.disabled=true;try{const result=await nativePlugin.pauseCapture({paused:!nativePaused});operation=false;nativeControls(result);}catch(e){$r("recordNotice").textContent=e.message;operation=false;pause.disabled=false;}return;}if(!recorder)return;if(!paused){recorder.pause();elapsed+=Date.now()-startedAt;paused=true;clearInterval(ticker);pause.textContent="Retomar";$r("recordLiveIndicator").hidden=true;updateTimer();setStatus("PAUSADO","Em pausa");}else{recorder.resume();paused=false;startTimer();pause.textContent="Pausar";$r("recordLiveIndicator").hidden=false;setStatus("GRAVANDO","Em andamento");}});
  $("authLogout")?.addEventListener("click",()=>{
    if(nativePlugin){if(nativeStarted)nativePlugin.stopCapture().catch(()=>{});else if(nativePrepared)$r("cancelRecord").click();}
    else if(recorder&&recorder.state!=="inactive")finishRecording();else clearCapture();
  });
  stop.addEventListener("click", async () => {
    if (nativePlugin && nativeStarted) {
      try { stop.disabled = true; await nativePlugin.stopCapture(); }
      catch(e){$r("recordNotice").textContent="Falha ao finalizar: "+e.message;stop.disabled=false;}
      return;
    }
    finishRecording();
  });
})();

// Navegação das áreas: os elementos permanecem no DOM, preservando sessões, cenas e formulários.
const nexAreas = (() => {
  const tabs = [...document.querySelectorAll(".main-tab")];
  const panels = [...document.querySelectorAll(".tab-panel")];
  function activate(id, {focus=false,scroll=false,focusTarget=null}={}) {
    const next=tabs.find(tab=>tab.dataset.tab===id),panel=panels.find(item=>item.id===id);
    if(!next||!panel)return false;
    for (const tab of tabs) {
      const active=tab===next;
      tab.classList.toggle("active",active);
      tab.setAttribute("aria-selected",String(active));
      tab.tabIndex=active?0:-1;
    }
    for(const item of panels){const active=item===panel;item.hidden=!active;item.classList.toggle("active",active);}
    if(focus)next.focus({preventScroll:true});
    if(scroll){
      const target=focusTarget&&panel.querySelector(focusTarget)||panel;
      target.scrollIntoView({behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
    }
    return true;
  }
  tabs.forEach((tab,index)=>{
    tab.addEventListener("click",()=>activate(tab.dataset.tab));
    tab.addEventListener("keydown",event=>{
      let i;
      if(event.key==="ArrowRight"||event.key==="ArrowDown")i=(index+1)%tabs.length;
      else if(event.key==="ArrowLeft"||event.key==="ArrowUp")i=(index+tabs.length-1)%tabs.length;
      else if(event.key==="Home")i=0;else if(event.key==="End")i=tabs.length-1;else return;
      event.preventDefault();activate(tabs[i].dataset.tab,{focus:true});
    });
  });
  return {activate};
})();


// NEXLINK native Wi-Fi guest: video frames only, encrypted in the Android plugin.
(() => {
  const el=id=>document.getElementById(id);
  const native=()=>window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.Plugins?.NexCapture;
  let media=null, running=false, timer=null, wake=null, generation=0;
  const say=msg=>el("lanState").textContent=msg;
  async function stop(message="Câmera desconectada.") {
    generation++;running=false;clearTimeout(timer);timer=null;
    if(media)media.getTracks().forEach(t=>t.stop());media=null;
    el("lanPreview").srcObject=null;el("lanPreview").hidden=true;
    if(wake){try{await wake.release();}catch{}wake=null;}
    try{await native()?.disconnectLocalCamera();}catch{}
    el("lanSend").disabled=false;el("lanStop").disabled=true;say(message);
  }
  el("lanPrepare").addEventListener("click",async()=>{
    if(!native()){say("Use o APK Android.");return;}
    try{const r=await native().prepareLocalLink();el("lanHostCode").value=r.code;el("lanEnabled").checked=true;
      el("liveFacecam").checked=false;say("Código privado criado. Inicie a transmissão neste aparelho e envie o código ao segundo celular.");}
    catch(e){say(e.message||"Não foi possível criar código.");}
  });
  el("lanCopy").addEventListener("click",async()=>{const value=el("lanHostCode").value;if(!value)return;try{await navigator.clipboard.writeText(value);say("Código copiado. Compartilhe somente com o segundo aparelho.");}catch{el("lanHostCode").select();say("Selecione e copie o código manualmente.");}});
  el("lanSend").addEventListener("click",async()=>{
    if(!native()){say("Use o APK Android nos dois aparelhos.");return;}
    if(running)return;
    const code=el("lanGuestCode").value.trim();if(!code){say("Cole o código do aparelho principal.");return;}
    const attempt=++generation;el("lanSend").disabled=true;el("lanStop").disabled=false;
    try{
      const permission=await native().requestPermissions({permissions:["camera"]});if(permission.camera!=="granted")throw new Error("Permissão de câmera negada.");
      const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:el("lanFacing").value,width:{ideal:480},height:{ideal:360},frameRate:{ideal:10,max:15}},audio:false});
      if(attempt!==generation){acquired.getTracks().forEach(t=>t.stop());return;}media=acquired;
      const video=el("lanPreview");video.srcObject=media;video.hidden=false;await video.play();
      if(attempt!==generation)return;
      await native().connectLocalCamera({code});if(attempt!==generation){await native().disconnectLocalCamera();return;}
      running=true;say("Câmera conectada. Mantenha este aparelho com o NEXLIVE aberto.");
      try{wake=await navigator.wakeLock?.request("screen");}catch{}
      const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
      const frame=async()=>{
        if(!running||attempt!==generation)return;
        try{
          if(video.readyState>=2&&video.videoWidth){
            const ratio=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));
            const w=Math.max(1,Math.round(video.videoWidth*ratio)),h=Math.max(1,Math.round(video.videoHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
            ctx.drawImage(video,0,0,canvas.width,canvas.height);
            const jpeg=canvas.toDataURL("image/jpeg",0.62).split(",")[1];
            await native().sendLocalCameraFrame({jpeg});
          }
          if(running&&attempt===generation)timer=setTimeout(frame,125);
        }catch(e){if(attempt===generation)await stop("Câmera remota desconectada. Confira a rede e a live principal.");}
      };frame();
    }catch(e){if(attempt===generation)await stop(e.message||"Não foi possível enviar a câmera.");}
  });
  el("lanStop").addEventListener("click",()=>stop());
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&(running||media))stop("Câmera interrompida: mantenha o NEXLIVE aberto.");});
  el("authLogout")?.addEventListener("click",()=>{stop();el("lanHostCode").value="";el("lanGuestCode").value="";el("lanEnabled").checked=false;});
})();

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
      const current=socket;
      socket.onopen = () => {if(socket===current)resolve();else reject(new Error("Conexão substituída."));};
      socket.onerror = () => reject(new Error("Não foi possível conectar ao servidor NEXLINK."));
      socket.onclose = () => { if(socket===current){status("Sinalização NEXLINK desconectada.");reject(new Error("Servidor desconectado."));} };
      socket.onmessage = async event => {
        if(socket!==current)return;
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
          if (msg.type === "answer" && role === "host") { await pc.setRemoteDescription(msg.description); for (const candidate of pendingCandidates) await pc.addIceCandidate(candidate); pendingCandidates=[]; }
          if (msg.type === "candidate" && msg.candidate && pc) { if (pc.remoteDescription) await pc.addIceCandidate(msg.candidate); else pendingCandidates.push(msg.candidate); }
          if (msg.type === "peer-left") { status("O outro celular saiu da conexão; recrie a sala para reconectar."); el("remoteVideo").srcObject=null; el("remoteVideo").hidden=true; el("remotePlaceholder").hidden=false; }
          if (msg.type === "error") status(msg.message || "Erro na sala.");
        } catch (e) { status("Falha na conexão de vídeo: " + e.message); }
      };
    });
  }
  function preparePeer() {
    pc = new RTCPeerConnection(config);
    pc.onicecandidate = event => { if (event.candidate && socket?.readyState === WebSocket.OPEN) send({ type: "candidate", candidate: event.candidate }); };
    pc.onconnectionstatechange = () => { if(pc) status("Conexão de vídeo: " + pc.connectionState); };
    pc.ontrack = event => {
      const video = el("remoteVideo");
      if(event.streams[0]) video.srcObject = event.streams[0]; else { if(!video.srcObject) video.srcObject = new MediaStream(); video.srcObject.addTrack(event.track); }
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
    if (localStream) localStream.getTracks().forEach(t=>t.stop()); if(pc) pc.close(); if(socket) socket.close();
    localStream=null; pc=null; socket=null; channel=null; pendingOffer=null; pendingCandidates=[];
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
    if(pc.signalingState==="stable"&&!pc.remoteDescription)await pc.setRemoteDescription(pendingOffer);
    for(const transceiver of pc.getTransceivers()){
      const track=stream.getTracks().find(t=>t.kind===transceiver.receiver.track.kind)||null;
      transceiver.direction=track?"sendonly":"inactive";
      await transceiver.sender.replaceTrack(track);
    }
    for (const candidate of pendingCandidates) await pc.addIceCandidate(candidate);
    pendingCandidates = [];
    if(pc.signalingState==="have-remote-offer"){
      const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
      send({ type: "answer", description: pc.localDescription });
    }
    status("Enviando vídeo do segundo celular…");
  }
  el("sendCamera").addEventListener("click", async () => {
    try {
      const nativeCapture = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.NexCapture;
      if (nativeCapture) { const p=await nativeCapture.requestPermissions({permissions:["camera","microphone"]}); if(p?.camera!=="granted"||p?.microphone!=="granted") throw new Error("Autorize câmera e microfone."); }
      await publish(await navigator.mediaDevices.getUserMedia({ video: { facingMode: el("pairCamera").value }, audio: true }));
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
  $("authLogout")?.addEventListener("click",()=>el("stopPair").click());
})();


// Atalhos do início e dos painéis abrem a área sem reiniciar qualquer sessão.
document.querySelectorAll("[data-open-tab]").forEach(button => button.addEventListener("click", () => {
  nexAreas.activate(button.dataset.openTab,{scroll:true,
    focusTarget:button.dataset.focus==="multistream"?".destinations-panel":null});
}));


// NEXLIVE Capture Library: guarda os vídeos localmente no IndexedDB para sobreviver ao recarregamento.
(() => {
  const DB_NAME = "nexlive-capture-library";
  const STORE = "recordings";
  const library = document.getElementById("recordLibrary");
  const counter = document.getElementById("recordCount");
  if (!library || !("indexedDB" in window) || window.Capacitor?.isNativePlatform?.()) return;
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
    const row = document.createElement("div"); row.className = "record-item"; row.dataset.recordId = item.id;row.dataset.persisted="yes";
    const title = document.createElement("b"); title.textContent = item.name;
    const size = document.createElement("small"); size.textContent = (item.blob.size / 1048576).toFixed(1) + " MB · salvo neste aparelho";
    const download = document.createElement("a"); download.className = "button secondary"; download.textContent = "Baixar vídeo";
    let url=null;download.href="#";download.download=item.fileName;
    download.addEventListener("click",()=>{if(!url){url=URL.createObjectURL(item.blob);download.href=url;} });
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "button ghost"; remove.textContent = "Excluir";
    remove.addEventListener("click", async () => {
      try {
        await transaction("readwrite", store => store.delete(item.id));
        if(url)URL.revokeObjectURL(url); row.remove(); updateCount();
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
    if(all?.length)library.querySelector(".empty-record")?.remove();
    (all || []).sort((a,b) => a.createdAt - b.createdAt).forEach(render);
    if (!library.querySelector(".record-item")) showEmpty();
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


// NEXPIX local simulation: integer-cent ledger, no payment credentials.
(() => {
  const amountInput=$("donation"),simulateButton=$("simulate"),available=$("walletAvailable"),list=$("demoLedgerList");
  const withdraw=$("withdrawRequest"),withdrawAmount=$("demoWithdrawAmount"),note=$("demoWithdrawStatus");
  if(!amountInput||!simulateButton||!available||!list)return;
  const KEY="nexlive.demoWallet.v2",OLD="nexlive.demoWallet.v1",MAX=200,money=nexPixMoney;
  const valid=e=>e&&["credit","withdraw"].includes(e.type)&&Number.isSafeInteger(e.net)&&e.net>=0&&e.net<=1000000&&typeof e.when==="string"&&e.when.length<80;
  let entries=[];
  try {
    const raw=localStorage.getItem(KEY);
    if(raw!==null){const saved=JSON.parse(raw);if(Array.isArray(saved)&&saved.length<=MAX&&saved.every(valid))entries=saved;}
    else {
      const old=JSON.parse(localStorage.getItem(OLD)||"[]");
      if(Array.isArray(old))entries=old.slice(0,50).map(e=>({type:"credit",net:Math.round(Number(e.net)*100),rate:e.rate,when:e.when})).filter(valid);
    }
  }catch{}
  const total=()=>entries.reduce((sum,e)=>sum+(e.type==="withdraw"?-e.net:e.net),0);
  function save(next){
    try{localStorage.setItem(KEY,JSON.stringify(next));entries=next;return true;}
    catch{note.textContent="Não foi possível salvar a simulação neste aparelho.";return false;}
  }
  function render(){
    available.textContent=money(total());$("walletPending").textContent=money(0);
    withdraw.disabled=total()<=0||entries.length>=MAX;simulateButton.disabled=entries.length>=MAX;
    list.replaceChildren();
    if(!entries.length){list.textContent="Nenhuma movimentação simulada.";return;}
    for(const e of entries){
      const row=document.createElement("div");row.className="demo-ledger-row";
      const label=document.createElement("span");label.textContent=e.when+" · "+(e.type==="withdraw"?"Saque simulado":e.rate===2?"Apoio simulado · 2%":"Apoio anterior");
      const value=document.createElement("strong");value.textContent=(e.type==="withdraw"?"−":"+")+money(e.net);
      row.append(label,value);list.append(row);
    }
  }
  simulateButton.addEventListener("click",()=>{
    const split=nexPixSplit(amountInput.value),out=$("donationResult");
    if(!split){out.textContent="Informe um valor de R$ 0,01 a R$ 10.000,00 com até dois decimais.";return;}
    if(entries.length>=MAX)return;
    if(!save([{type:"credit",net:split.net,rate:2,when:new Date().toLocaleString("pt-BR")},...entries])){out.textContent="A simulação não foi salva.";return;}
    out.textContent="Simulação: "+money(split.amount)+" · streamer "+money(split.net)+" · taxa "+money(split.fee)+". Nenhum dinheiro movimentado.";
    $("feeBreakdown").textContent="De "+money(split.amount)+": repasse previsto "+money(split.net)+" · taxa bruta "+money(split.fee)+". O custo do provedor pode alterar o resultado. Arredondamento em centavos.";
    render();
  });
  withdraw.addEventListener("click",()=>{
    const amount=nexPixCents(withdrawAmount.value);
    if(amount===null||amount>total()){note.textContent="Informe um valor válido dentro do saldo fictício.";return;}
    if(entries.length>=MAX)return;
    if(save([{type:"withdraw",net:amount,when:new Date().toLocaleString("pt-BR")},...entries])){
      note.textContent="Saque simulado de "+money(amount)+". Nenhuma transferência efetuada.";render();
    }
  });
  $("clearDemoWallet")?.addEventListener("click",()=>{
    if(!window.confirm("Limpar somente os registros fictícios deste aparelho?"))return;
    if(save([])){note.textContent="Simulação limpa. O saldo Pagnovo não foi alterado.";render();}
  });
  render();
})();

// NEX AI: local streamer guidance (rule-based, no model or API required).
function nexLocalAnswer(question, context = {}) {
  const q = String(question || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const resolution = ["480","720","1080"].includes(context.quality) ? context.quality+"p" : "720p";
  const answers = [
    {pattern:/\b(titulo|titulos|nome da live|ideia|ideias|descricao|conteudo|legenda)\b/, reply: () => {
      const game = ["free fire","fortnite","minecraft","roblox","valorant","cod mobile","pubg","gta","fifa","efootball"].find(name => q.includes(name));
      const subject = game ? game.toUpperCase() : "Gameplay";
      return "Aqui vão três títulos para sua live:\n1. "+subject+" AO VIVO | Rumo à vitória!\n2. "+subject+" com a tropa — bora jogar?\n3. Desafio do dia | Até onde conseguimos chegar?\nDica: inclua o objetivo da live e evite prometer algo que não vai acontecer.";
    }},
    {pattern:/\b(rtmp|rtmps|chave|twitch|kick|tiktok|youtube|multistream|plataformas?)\b/, reply: () => "Abra o painel de transmissão da plataforma, copie o endereço RTMP/RTMPS e a chave privada para o NEXLIVE. Não compartilhe a chave no chat. O botão de validação só verifica o formato. Inicie a transmissão no APK Android e confirme tanto o estado conectado quanto o vídeo na plataforma. A versão Android suporta até três destinos RTMP simultâneos; configure os adicionais com chaves próprias."},
    {pattern:/\b(microfone|mic|audio|som|voz|eco|mixer)\b/, reply: () => "1. Confira a permissão de microfone nas configurações do Android.\n2. Feche apps que estejam usando o microfone e faça uma gravação curta.\n3. Se usar o mixer, mantenha a voz mais alta que o jogo; os volumes são aplicados às fontes nativas quando disponíveis.\n4. O áudio interno depende do Android, do jogo e da implementação da captura. Não aumente o volume para compensar uma fonte sem sinal."},
    {pattern:/\b(gravacao|gravacoes|gravar|gravei|mp4|galeria|video salvo|captura)\b/, reply: () => "Na aba Gravação, sua qualidade selecionada é "+resolution+" a 30 FPS. Para testar, escolha 720p, selecione o áudio necessário, toque em Preparar captura e confirme a autorização do Android. Grave alguns segundos, finalize e confira se o vídeo aparece na biblioteca ou galeria. A captura e o áudio dependem do aparelho e do modo disponível."},
    {pattern:/\b(fps|travando|trava|travamento|lag|otimizar|otimizacao|desempenho|pesado|resolucao|qualidade|bitrate|esquentando|aquecendo|lento|delay)\b/, reply: () => "Comece por 720p e 30 FPS para reduzir o esforço do aparelho. Feche sobreposições e apps desnecessários, reduza os gráficos do jogo e teste a temperatura e estabilidade. Para uma transmissão real, um ponto de partida é H.264 a 2.500–4.000 kbps, ajustado ao upload e à plataforma. A configuração é uma recomendação, não uma alteração automática. Confira o estado da conexão e o bitrate medido no monitor."},
    {pattern:/\b(internet|wifi|wi-fi|conexao|rede|upload|desconectando|ping)\b/, reply: () => "Teste a velocidade de upload e a estabilidade da rede antes da live. Use Wi-Fi estável perto do roteador, evite downloads em paralelo e deixe margem entre seu upload disponível e o bitrate escolhido. Se houver travamentos, reduza resolução e bitrate. O NEXLIVE não mede sua rede automaticamente nesta aba."},
    {pattern:/\b(camera|facecam|nexlink|dois celulares|segundo celular|websocket|wss)\b/, reply: () => "Para a câmera, verifique as permissões do Android. No NEXLINK Wi-Fi, gere um código no celular principal, inicie a live e cole o código no segundo celular na mesma rede local. A câmera remota é inserida no encoder; deixe o segundo aparelho com o NEXLIVE aberto. O modo WebRTC avançado ainda exige um servidor WSS. Não compartilhe o código da sala publicamente."},
    {pattern:/\b(cena|cenas|overlay|overlays|alerta|alertas|mascote|pet|layout)\b/, reply: () => "Organize quatro cenas: Começando, Gameplay, Conversando e Já volto. Deixe os elementos importantes do jogo livres, mantenha alertas discretos e use o NEX PET apenas se quiser. No APK Android, as cenas, textos e imagens opcionais são enviados ao compositor nativo. As cenas de intervalo não silenciam automaticamente o áudio. Confirme o resultado em uma live privada de teste."},
    {pattern:/\b(pix|nexpix|doacao|doacoes|saque|taxa|carteira)\b/, reply: () => "A regra planejada do NEXPIX é 2% sobre todas as doações, antes de eventuais custos do provedor. O NEXPIX tem uma área Pagnovo Sandbox, separada das simulações locais; pagamentos e saques reais permanecem desativados. Nunca envie dados bancários ou sua chave Pix neste chat."},
    {pattern:/\b(oi|ola|opa|bom dia|boa tarde|boa noite|ajuda)\b/, reply: () => "Olá! Sou o guia local do NEXLIVE. Posso ajudar com FPS, qualidade, gravação, áudio, conexão, RTMP, câmera, cenas e títulos. Conte qual é o seu objetivo ou problema."}
  ];
  const found = answers.find(entry => entry.pattern.test(q));
  return found ? found.reply() : "Ainda não reconheci essa dúvida no guia local. Posso ajudar com FPS, gravação, áudio, internet, RTMP, câmera, cenas ou títulos. Descreva o que está tentando fazer. Para perguntas abertas, a IA online requer o servidor configurado.";
}

(() => {
  const form = document.getElementById("nexAiForm");
  const chat = document.getElementById("nexAiChat");
  const prompt = document.getElementById("nexAiPrompt");
  const ask = document.getElementById("nexAiAsk");
  const clear = document.getElementById("nexAiClear");
  const mode = document.getElementById("nexAiMode");
  const status = document.getElementById("aiResult");
  if (!form || !chat || !prompt || !ask || !clear || !mode || !status) return;
  const suggestions = Array.from(document.querySelectorAll("[data-ai-question]"));
  const intro = chat.firstElementChild.cloneNode(true);
  let busy = false;
  function append(role, message, source) {
    const item = document.createElement("div");
    item.className = "nex-ai-message " + role;
    const name = document.createElement("b"); name.textContent = source;
    const paragraph = document.createElement("p"); paragraph.textContent = message;
    item.append(name, paragraph); chat.append(item);
    while (chat.children.length > 41) chat.firstElementChild.remove();
    chat.scrollTop = chat.scrollHeight;
  }
  function setBusy(value) {
    busy = value; ask.disabled = value; clear.disabled = value; mode.disabled = value;
    suggestions.forEach(button => { button.disabled = value; });
    ask.textContent = value ? "Aguarde…" : "Enviar mensagem";
    chat.setAttribute("aria-busy", String(value));
  }
  function updateMode() {
    const cloud = mode.value === "cloud";
    document.getElementById("aiModeStatus").textContent = cloud ? "IA ONLINE" : "GUIA LOCAL";
    document.getElementById("aiModeNote").textContent = cloud
      ? "Suas mensagens serão enviadas ao serviço NEX AI no Supabase. Requer internet, login e uma função de IA publicada e configurada."
      : "Respostas por regras, sem enviar suas perguntas a um servidor. Não é um modelo de IA generativa.";
    status.textContent = "";
  }
  mode.addEventListener("change", updateMode);
  clear.addEventListener("click", () => {
    chat.replaceChildren(intro.cloneNode(true)); status.textContent = ""; prompt.value = ""; prompt.focus();
  });
  suggestions.forEach(button => button.addEventListener("click", () => {
    if (busy) return;
    prompt.value = button.dataset.aiQuestion; form.requestSubmit();
  }));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    const question = prompt.value.trim().slice(0, 1200);
    if (!question) { status.textContent = "Escreva uma pergunta."; return; }
    const context = { quality: document.getElementById("recordQuality")?.value };
    append("user", question, "Você"); prompt.value = ""; status.textContent = "";
    if (mode.value !== "cloud") {
      append("assistant", nexLocalAnswer(question, context), "NEX AI · guia local"); return;
    }
    setBusy(true); status.textContent = "Consultando a IA online…";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const config = window.NEXLIVE_AUTH_CONFIG || {};
      if (!config.supabaseUrl || !config.supabaseAnonKey) throw new Error("Serviço não configurado.");
      const accessToken = await window.NEXLIVE_AUTH?.getAccessToken?.();
      if (!accessToken) throw new Error("Entre novamente na sua conta.");
      const response = await fetch(config.supabaseUrl.replace(/\/$/, "") + "/functions/v1/nex-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": config.supabaseAnonKey, "Authorization": "Bearer " + accessToken },
        body: JSON.stringify({message: question}), signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        const reason = {401:"Sessão inválida.",404:"Função online não publicada.",429:"Limite de solicitações atingido.",503:"Serviço de IA não configurado."}[response.status];
        throw new Error(reason || "Serviço online indisponível.");
      }
      append("assistant", data.reply.trim(), "NEX AI · online");
      status.textContent = "";
    } catch (error) {
      status.textContent = "IA online indisponível. Resposta do guia local exibida.";
      append("assistant", nexLocalAnswer(question, context), "NEX AI · guia local");
    } finally {
      clearTimeout(timeout); setBusy(false);
    }
  });
  updateMode();
})();

// Twitch read-only IRC over TLS. The token is never persisted or sent to the NEXLIVE backend.
(() => {
  const el=id=>document.getElementById(id);
  const connect=el("chatConnect"), disconnect=el("chatDisconnect"), log=el("chatMessages");
  if(!connect||!disconnect||!log) return;
  let ws=null, timeout=null;
  function state(label,active){el("chatConnection").textContent=label;connect.disabled=active;disconnect.disabled=!active;}
  function add(name,text){
    if(log.firstElementChild?.classList.contains("muted")) log.replaceChildren();
    const p=document.createElement("p");p.className="nex-chat-message";
    const b=document.createElement("b");b.textContent=name+": ";p.append(b,document.createTextNode(text));
    log.append(p);while(log.children.length>100)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;
  }
  function close(label){clearTimeout(timeout);const old=ws;ws=null;if(old)old.close();state(label,false);}
  disconnect.addEventListener("click",()=>close("OFFLINE"));
  connect.addEventListener("click",()=>{
    const channel=el("chatChannel").value.trim().toLowerCase().replace(/^#/,"");
    const user=el("chatUser").value.trim().toLowerCase();
    let token=el("chatToken").value.trim().replace(/^oauth:/i,"");
    if(!/^[a-z0-9_]{1,25}$/.test(channel)||!/^[a-z0-9_]{1,25}$/.test(user)||!/^[a-zA-Z0-9_-]{10,250}$/.test(token)){state("DADOS INVÁLIDOS",false);add("Sistema","Informe canal, usuário e token autorizado com chat:read.");return;}
    close("OFFLINE");el("chatToken").value="";
    log.replaceChildren();state("CONECTANDO",true);
    try {const socket=new WebSocket("wss://irc-ws.chat.twitch.tv:443");ws=socket;
      timeout=setTimeout(()=>{if(ws===socket){add("Sistema","Conexão expirou. Confira a rede e a autorização.");close("ERRO");}},15000);
      socket.onopen=()=>{if(ws!==socket)return;socket.send("PASS oauth:"+token+"\r\nNICK "+user+"\r\n");token="";};
      socket.onmessage=event=>{
        if(ws!==socket)return;
        for(const line of String(event.data).split(/\r?\n/)){
          if(line.startsWith("PING ")){socket.send("PONG "+line.slice(5)+"\r\n");continue;}
          if(/\s001\s/.test(line)){socket.send("JOIN #"+channel+"\r\n");continue;}
          if(/\s366\s/.test(line)||line.startsWith(":"+user+"!")&&line.includes(" JOIN #"+channel)){clearTimeout(timeout);state("CONECTADO",true);continue;}
          if(/NOTICE .*?(Login authentication failed|Improperly formatted auth|Login unsuccessful)/i.test(line)){add("Sistema","Autorização Twitch recusada.");close("ERRO");return;}
          const m=line.match(/^(?:@[^ ]+ )?:([^! ]+)![^ ]+ PRIVMSG #([^ ]+) :([\s\S]*)$/);
          if(m&&m[2].toLowerCase()===channel){clearTimeout(timeout);state("CONECTADO",true);add(m[1],m[3]);}
          if(/\sRECONNECT\b/.test(line)){add("Sistema","Twitch solicitou reconexão. Conecte novamente.");close("OFFLINE");return;}
        }
      };
      socket.onerror=()=>{if(ws===socket){add("Sistema","Falha na conexão Twitch.");close("ERRO");}};
      socket.onclose=()=>{if(ws===socket){ws=null;clearTimeout(timeout);state("OFFLINE",false);}};
    }catch{token="";state("ERRO",false);add("Sistema","Falha ao abrir conexão Twitch.");}
  });
  document.getElementById("authLogout")?.addEventListener("click",()=>{close("OFFLINE");log.replaceChildren();el("chatToken").value="";});
})();

// NEXPIX provider integration: sandbox only, account-scoped references, no client secrets.
(() => {
  const el=id=>document.getElementById(id),create=el("pagnovoCreate"),check=el("pagnovoCheck"),fresh=el("pagnovoNew"),balance=el("pagnovoBalance"),diagnose=el("pagnovoDiagnose");
  if(!create||!check||!fresh||!balance)return;
  const money=nexPixMoney,status=el("pagnovoStatus");
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const labels={PENDING:"Pendente",APPROVED:"Aprovado",REFUSED:"Recusado",CANCELED:"Cancelado",CANCELLED:"Cancelado",REFUNDED:"Estornado",CHARGEBACK:"Contestação",EXPIRED:"Expirado",BLOCKED:"Bloqueado",IN_REVIEW:"Em análise",REJECTED:"Recusado"};
  const terminal=new Set(["APPROVED","REFUSED","CANCELED","CANCELLED","REFUNDED","EXPIRED","REJECTED"]);
  let userId=null,requestId=null,requestAmount=null,canRestart=false,busy=false,generation=0,historyKind=null,historyPage=0,historyMore=false;
  const key=()=>userId?"nexlive.sandboxReference.v1."+userId:null;
  function saveReference(){
    try{if(!key())return false;if(requestId)localStorage.setItem(key(),JSON.stringify({requestId,amount:requestAmount,canRestart}));else localStorage.removeItem(key());return true;}catch{return false;}
  }
  function setBusy(value){
    busy=value;const disabled=value||!userId;
    create.disabled=disabled||!!requestId;check.disabled=disabled||!requestId;fresh.disabled=disabled||!requestId||!canRestart;
    balance.disabled=disabled;diagnose.disabled=disabled;el("pagnovoApplyFee").disabled=disabled;el("pagnovoAmount").disabled=disabled||!!requestId;
    el("pagnovoTransactions").disabled=disabled;el("pagnovoStatement").disabled=disabled;
    el("pagnovoHistoryPrev").disabled=disabled||!historyKind||historyPage<=0;
    el("pagnovoHistoryNext").disabled=disabled||!historyKind||!historyMore;
    el("pagnovoHistoryList").querySelectorAll("button").forEach(b=>b.disabled=disabled||!!requestId);
  }
  function clearPayment(){
    el("pagnovoPayment").hidden=true;el("pagnovoCode").value="";el("pagnovoQR").removeAttribute("src");el("pagnovoQR").hidden=true;
  }
  function resetUser(id){
    if(id===userId)return;
    generation++;userId=typeof id==="string"&&uuid.test(id)?id:null;requestId=null;requestAmount=null;canRestart=false;historyKind=null;historyPage=0;historyMore=false;clearPayment();
    ["Available","Pending","Blocked","Reserve"].forEach(k=>el("pagnovo"+k).textContent="—");
    el("pagnovoBalanceStatus").textContent="";el("pagnovoSetupStatus").textContent="";el("pagnovoFeeStatus").textContent="Taxa do provedor ainda não consultada.";
    el("pagnovoHistoryStatus").textContent="Selecione uma consulta.";el("pagnovoHistoryList").replaceChildren();
    el("pagnovoSupport").hidden=true;el("pagnovoAmount").value="2.50";
    if(userId){
      try{const saved=JSON.parse(localStorage.getItem(key())||"null");if(saved&&uuid.test(saved.requestId)&&Number.isSafeInteger(saved.amount)&&saved.amount>=100&&saved.amount<=10000){requestId=saved.requestId;requestAmount=saved.amount;canRestart=saved.canRestart===true;el("pagnovoAmount").value=(requestAmount/100).toFixed(2);}}catch{}
      status.textContent=requestId?"Teste anterior recuperado. Consulte a cobrança antes de repetir.":"Conectado. Verifique a integração de teste.";
    }else status.textContent="Entre na sua conta para acessar o Sandbox.";
    setBusy(false);
  }
  async function call(action,data={}){
    const config=window.NEXLIVE_AUTH_CONFIG||{},identity=await window.NEXLIVE_AUTH?.getIdentity?.();
    if(!identity?.token||identity.userId!==userId)throw new Error("Sessão alterada. Entre novamente.");
    if(!config.supabaseUrl||!config.supabaseAnonKey)throw new Error("Servidor ainda não configurado.");
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const response=await fetch(config.supabaseUrl.replace(/\/+$/,"")+"/functions/v1/nexpix",{
        method:"POST",signal:controller.signal,cache:"no-store",
        headers:{"Authorization":"Bearer "+identity.token,"apikey":config.supabaseAnonKey,"Content-Type":"application/json"},
        body:JSON.stringify({action,...data})
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok){const e=new Error(result.error||"Servidor de teste indisponível.");e.code=result.code;e.http=response.status;throw e;}
      if(result.environment!=="SANDBOX")throw new Error("Ambiente recusado: não é Sandbox.");
      return result;
    }finally{clearTimeout(timeout);}
  }
  function renderTransaction(result){
    const t=result.transaction;
    if(!t||t.requestId!==requestId||t.amount!==requestAmount)throw new Error("Cobrança não corresponde ao teste solicitado.");
    status.textContent="Teste "+money(t.amount)+" · "+(labels[t.status]||"Status não reconhecido")+". Nenhum dinheiro real movimentado.";
    if(Number.isSafeInteger(t.amountSeller))status.textContent+=" Repasse informado: "+money(t.amountSeller)+". Taxa total: "+money(t.amount-t.amountSeller)+".";
    canRestart=terminal.has(t.status);saveReference();clearPayment();
    if(t.pixCode&&t.status==="PENDING"){
      el("pagnovoPayment").hidden=false;el("pagnovoCode").value=t.pixCode;
      if(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(t.qrImage||"")){el("pagnovoQR").src=t.qrImage;el("pagnovoQR").hidden=false;}
    }
  }
  async function refreshBalance(){
    const gen=generation;el("pagnovoBalanceStatus").textContent="Consultando saldo de teste...";
    try{
      const result=await call("balance");if(gen!==generation)return;
      for(const k of ["Available","Pending","Blocked","Reserve"])el("pagnovo"+k).textContent=money(result[k.toLowerCase()]);
      el("pagnovoBalanceStatus").textContent="Saldo consultado no Pagnovo Sandbox.";
    }catch(e){if(gen===generation){for(const k of ["Available","Pending","Blocked","Reserve"])el("pagnovo"+k).textContent="—";el("pagnovoBalanceStatus").textContent=e.message;}}
  }
  async function run(fn){
    if(busy||!userId)return;const gen=generation;setBusy(true);
    try{await fn(gen);}finally{if(gen===generation)setBusy(false);}
  }
  create.addEventListener("click",()=>run(async gen=>{
    if(requestId)return;const amount=nexPixCents(el("pagnovoAmount").value,10000);
    if(amount===null||amount<100){status.textContent="Informe um valor entre R$ 1 e R$ 100.";return;}
    if(!crypto.randomUUID){status.textContent="Este aparelho não oferece identificadores seguros.";return;}
    requestId=crypto.randomUUID();requestAmount=amount;canRestart=false;
    if(!saveReference()){requestId=null;requestAmount=null;status.textContent="Não foi possível guardar a referência do teste. Nenhuma cobrança enviada.";return;}
    clearPayment();status.textContent="Criando cobrança no Sandbox...";
    try{const result=await call("create",{requestId,amount});if(gen===generation)renderTransaction(result);}
    catch(e){if(gen===generation){status.textContent=e.message+" Consulte antes de repetir.";if(e.code==="PIX_UNAVAILABLE"){el("pagnovoSupport").hidden=false;canRestart=true;saveReference();}}}
  }));
  check.addEventListener("click",()=>run(async gen=>{
    if(!requestId)return;status.textContent="Consultando Pagnovo...";
    try{const result=await call("status",{requestId});if(gen===generation){renderTransaction(result);await refreshBalance();}}
    catch(e){if(gen===generation){clearPayment();status.textContent=e.message;if(e.http===404){status.textContent+=" Consulte também o histórico. Se o teste não existir, use Novo teste; não há confirmação de cancelamento.";canRestart=true;saveReference();}}}
  }));
  fresh.addEventListener("click",()=>{
    if(busy||!canRestart)return;
    if(!window.confirm("Iniciar outro teste? Isso não cancela cobranças anteriores."))return;
    requestId=null;requestAmount=null;canRestart=false;saveReference();clearPayment();status.textContent="Novo teste preparado.";setBusy(false);
  });
  balance.addEventListener("click",()=>run(()=>refreshBalance()));
  diagnose.addEventListener("click",()=>run(async gen=>{
    el("pagnovoSetupStatus").textContent="Verificando cadastro Sandbox...";
    try{
      const result=await call("diagnose");if(gen!==generation)return;
      el("pagnovoSetupStatus").textContent="Subconta: "+(labels[result.sellerStatus]||"Desconhecida")+". Pix ainda precisa ser confirmado pelo provedor.";
      const f=result.pixFee,feeStatus=el("pagnovoFeeStatus");
      if(f&&typeof f.percent==="number"&&Number.isSafeInteger(f.fixedAmount)){
        const matches=f.percent===2&&f.fixedAmount===0;
        feeStatus.textContent="Taxa Pix configurada na subconta: "+f.percent.toLocaleString("pt-BR")+"% + "+money(f.fixedAmount)+". "+(matches?"Coincide com a regra alvo de 2%.":"Diferente dos 2% desejados: ajuste no painel Pagnovo.")+" A tarifa final e a margem de produção ainda precisam ser validadas.";
      }else feeStatus.textContent="Pagnovo não informou a taxa Pix desta subconta. Regra alvo: 2% sem isenção.";
      await refreshBalance();
    }catch(e){if(gen===generation){el("pagnovoSetupStatus").textContent=e.message;el("pagnovoFeeStatus").textContent="Taxa ainda não confirmada.";}}
  }));
  el("pagnovoApplyFee").addEventListener("click",()=>run(async gen=>{
    if(!window.confirm("Configurar a taxa Pix de 2% sem valor fixo somente na sua subconta Sandbox?"))return;
    const fee=el("pagnovoFeeStatus");fee.textContent="Aplicando taxa de teste...";
    try{const result=await call("applyTestFee");if(gen===generation){if(result.pixFee?.percent!==2||result.pixFee?.fixedAmount!==0)throw new Error("Taxa não confirmada.");fee.textContent="Pagnovo confirmou 2% no Sandbox. Nenhuma configuração de produção alterada.";}}
    catch(e){if(gen===generation)fee.textContent=e.message+" Verifique a integração e as permissões de teste.";}
  }));
  function renderHistory(items,kind){
    const list=el("pagnovoHistoryList");list.replaceChildren();
    if(!items.length){list.textContent="Nenhum lançamento no período consultado.";return;}
    for(const item of items){
      const row=document.createElement("div");row.className="demo-ledger-row";
      const text=document.createElement("span"),amount=document.createElement("strong");
      const date=item.createdAt?new Date(item.createdAt).toLocaleString("pt-BR"):"Data não informada";
      if(kind==="transactions"){
        text.textContent=date+" · "+(labels[item.status]||"Outro status")+" · "+(item.method==="PIX"?"Pix":"Outro método");
        if(Number.isSafeInteger(item.amountSeller))text.textContent+=" · repasse "+money(item.amountSeller);
      }else{
        const ops={TRANSACTION:"Recebimento",WITHDRAW:"Saque",REFUND:"Estorno",TRANSFER:"Transferência"};
        text.textContent=date+" · "+(ops[item.operationType]||"Movimentação")+" · "+(item.balanceType==="AVAILABLE"?"Disponível":item.balanceType==="PENDING"?"Pendente":"Outro saldo");
        if(Number.isSafeInteger(item.balanceAfter))text.textContent+=" · saldo após "+money(item.balanceAfter);
      }
      amount.textContent=money(item.amount);row.append(text,amount);
      if(kind==="transactions"&&item.method==="PIX"&&uuid.test(item.requestId||"")&&Number.isSafeInteger(item.amount)&&item.amount>=100&&item.amount<=10000&&item.status==="PENDING"){
        const restore=document.createElement("button");restore.type="button";restore.className="button ghost";restore.textContent="Retomar teste";
        restore.addEventListener("click",()=>{if(busy||requestId)return;requestId=item.requestId;requestAmount=item.amount;canRestart=false;if(!saveReference()){requestId=null;requestAmount=null;status.textContent="Não foi possível guardar a referência.";return;}el("pagnovoAmount").value=(requestAmount/100).toFixed(2);status.textContent="Referência recuperada. Consulte a cobrança.";setBusy(false);});row.append(restore);
      }
      list.append(row);
    }
  }
  async function showHistory(kind,page){
    await run(async gen=>{
      el("pagnovoHistoryStatus").textContent="Consultando "+(kind==="statement"?"extrato":"cobranças")+"...";
      el("pagnovoHistoryList").replaceChildren();historyKind=null;historyMore=false;
      try{
        const result=await call(kind,{page});if(gen!==generation)return;
        if(!Array.isArray(result.entries)||result.page!==page||!Number.isSafeInteger(result.totalCount))throw new Error("Histórico inválido.");
        historyKind=kind;historyPage=page;historyMore=result.hasMore===true;
        renderHistory(result.entries,kind);
        el("pagnovoHistoryStatus").textContent=(kind==="statement"?"Extrato":"Cobranças")+" · página "+(page+1)+" · "+result.totalCount+" registros no Sandbox (31 dias).";
      }catch(e){if(gen===generation)el("pagnovoHistoryStatus").textContent=e.message;}
    });
  }
  el("pagnovoTransactions").addEventListener("click",()=>showHistory("transactions",0));
  el("pagnovoStatement").addEventListener("click",()=>showHistory("statement",0));
  el("pagnovoHistoryPrev").addEventListener("click",()=>{if(historyKind&&historyPage>0)showHistory(historyKind,historyPage-1);});
  el("pagnovoHistoryNext").addEventListener("click",()=>{if(historyKind&&historyMore)showHistory(historyKind,historyPage+1);});
  el("pagnovoCopy").addEventListener("click",async()=>{
    const field=el("pagnovoCode"),gen=generation;if(!field.value)return;
    try{await navigator.clipboard.writeText(field.value);if(gen===generation)status.textContent="Código Sandbox copiado. Não use para pagamento real.";}
    catch{if(gen===generation){field.focus();field.select();status.textContent="Selecione e copie o código de teste manualmente.";}}
  });
  window.addEventListener("nexlive-auth-user",event=>resetUser(event.detail));
  el("authLogout")?.addEventListener("click",()=>resetUser(null));
  setBusy(false);
  const initGen=generation;
  window.NEXLIVE_AUTH?.getIdentity?.().then(identity=>{if(initGen===generation)resetUser(identity?.userId||null);}).catch(()=>{});
})();

// NEXLIVE community: authenticated persistent rooms and server-managed membership badges.
(() => {
  const community=$("tab-community"),plans=$("tab-plans");
  if(!community||!plans)return;
  const list=$("communityMessages"),input=$("communityInput"),send=$("communitySend"),status=$("communityStatus"),connection=$("communityConnection");
  const rooms={general:"# Geral",help:"# Dicas e ajuda",squad:"# Procurar squad"};
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const limit=60,refreshMs=30000;
  let userId=null,room="general",generation=0,channel=null,interval=null,timer=null,reading=false,dirty=false,realtime=false,sending=false,reportTarget=null,reporting=false,muted=new Set(),rows=[],members=new Map(),pending=null,planGen=0,planBusy=false;
  const client=()=>window.NEXLIVE_AUTH?.getCommunityClient?.();
  const active=()=>!!userId&&!community.hidden&&!document.hidden;
  const planActive=()=>!!userId&&!plans.hidden&&!document.hidden;
  const mutedKey=()=>userId?"nexlive.community.muted.v1."+userId:null;
  const isCurrent=(gen)=>gen===generation&&active();
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
  const errorLabel=e=>e?.code==="P0001"?"Aguarde alguns segundos antes de enviar outra mensagem.":e?.code==="23505"?"Este registro já existe.":e?.code==="42501"?"Ação não permitida para esta conta.":"Não foi possível concluir. Confira a conexão e tente novamente.";
  const membership=row=>({plan:["pro","ultra"].includes(row?.plan)?row.plan:"free",verified:row?.verified===true});
  const setStatus=t=>status.textContent=t;
  function controls(){
    const allowed=active()&&!!client();input.disabled=!allowed||sending;send.disabled=!allowed||sending||!input.value.trim();
    $("communityRefresh").disabled=!allowed;
    $("communityUnmute").hidden=!muted.size;
    $("communityReportConfirm").disabled=reporting||!allowed||!reportTarget;
    $("plansRefresh").disabled=!planActive()||planBusy;
  }
  function count(){ $("communityCount").textContent=input.value.length+"/500";controls(); }
  function saveMuted(){try{if(mutedKey())localStorage.setItem(mutedKey(),JSON.stringify([...muted]));}catch{}}
  function stop(){
    generation++;reading=false;dirty=false;realtime=false;sending=false;reporting=false;reportTarget=null;pending=null;
    if(timer!==null)clearTimeout(timer);timer=null;
    if(interval!==null)clearInterval(interval);interval=null;
    const old=channel;channel=null;
    if(old){try{Promise.resolve(client()?.removeChannel(old)).catch(()=>{});}catch{}}
    $("communityReportBox").hidden=true;
    connection.textContent="OFFLINE";controls();
  }
  function resetUser(id){
    const next=typeof id==="string"&&uuid.test(id)?id:null;
    if(next===userId)return;
    stop();planGen++;planBusy=false;userId=next;muted=new Set();rows=[];members=new Map();input.value="";
    try{const saved=JSON.parse(localStorage.getItem(mutedKey())||"[]");if(Array.isArray(saved))muted=new Set(saved.filter(v=>typeof v==="string"&&uuid.test(v)).slice(0,200));}catch{}
    list.replaceChildren(el("p","muted",next?"Abra a comunidade para conversar.":"Entre na sua conta para conversar."));
    $("currentPlan").textContent="—";$("currentVerification").textContent="Verificação não consultada";
    setStatus(next?"Aguardando conexão.":"Entre na sua conta para conversar.");
    count();sync();
  }
  function badge(parent,member){
    if(member?.plan==="pro")parent.append(el("span","member-badge pro-badge","PRO"));
    if(member?.plan==="ultra")parent.append(el("span","member-badge ultra-badge","ULTRA"));
    if(member?.verified){const n=el("span","member-badge verified-badge","✓");n.title="Perfil verificado pela administração";n.setAttribute("aria-label","Perfil verificado");parent.append(n);}
  }
  function validRow(row){return row&&uuid.test(row.id||"")&&uuid.test(row.sender_id||"")&&row.room===room&&typeof row.nickname==="string"&&typeof row.body==="string"&&typeof row.created_at==="string"&&Number.isFinite(Date.parse(row.created_at));}
  function action(text,fn){const b=el("button","",text);b.type="button";b.addEventListener("click",fn);return b;}
  function render(){
    const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<100,wasEmpty=!list.querySelector(".community-message");
    const visible=rows.filter(r=>!r.removed&&!muted.has(r.sender_id));
    const fragment=document.createDocumentFragment();
    if(!visible.length)fragment.append(el("p","muted","Nenhuma mensagem visível ainda. Puxe um papo!"));
    for(const row of visible){
      const mine=row.sender_id===userId,article=el("article","community-message"+(mine?" mine":""));
      const initial=Array.from(row.nickname.trim())[0]||"N";
      const avatar=el("span","community-avatar",initial.toUpperCase());avatar.setAttribute("aria-hidden","true");
      const content=el("div","community-message-content"),head=el("div","community-message-head");
      const name=el("span","community-message-name",row.nickname+(mine?" (você)":" · "+row.sender_id.slice(0,6)));
      head.append(name);badge(head,members.get(row.sender_id));
      head.append(el("time","community-message-time",new Date(row.created_at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})));
      const body=el("p","",row.body),actions=el("div","community-message-actions");
      if(mine)actions.append(action("Apagar",()=>removeMessage(row)));
      else{
        actions.append(action("Silenciar",()=>{if(muted.size>=200){setStatus("Limite de 200 silenciados. Limpe a lista antes de adicionar novos.");return;}muted.add(row.sender_id);saveMuted();render();controls();setStatus("Membro silenciado neste aparelho.");}));
        actions.append(action("Denunciar",()=>{reportTarget=row.id;$("communityReportBox").hidden=false;$("communityReportReason").value="spam";$("communityReportReason").focus();controls();}));
      }
      content.append(head,body,actions);article.append(avatar,content);fragment.append(article);
    }
    list.replaceChildren(fragment);if(nearBottom||wasEmpty)list.scrollTop=list.scrollHeight;
    controls();
  }
  async function loadMembership(ids,db){
    const unique=[...new Set(ids.filter(id=>uuid.test(id)))].slice(0,limit+1);
    if(!unique.length)return new Map();
    const {data,error}=await db.from("community_memberships").select("user_id,plan,verified").in("user_id",unique);
    if(error)throw error;
    return new Map((data||[]).map(row=>[row.user_id,membership(row)]));
  }
  async function refresh(){
    if(!active()||!client())return;
    if(reading){dirty=true;return;}
    reading=true;const gen=generation,db=client(),selectedRoom=room;
    try{
      const {data,error}=await db.from("community_messages").select("id,room,sender_id,nickname,body,removed,created_at").eq("room",selectedRoom).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(limit);
      if(error)throw error;if(!isCurrent(gen))return;
      const next=(data||[]).filter(validRow).reverse();
      let badges=new Map();
      try{badges=await loadMembership(next.map(row=>row.sender_id),db);}catch{/* do not show stale or unverified badges */}
      if(!isCurrent(gen))return;
      rows=next;members=badges;render();
      if(!realtime)connection.textContent="SINCRONIZANDO";
      if(!sending)setStatus("Últimas "+limit+" mensagens da sala. "+(realtime?"Conectado em tempo real.":"Atualização automática."));
    }catch(e){if(isCurrent(gen)){connection.textContent="SEM CONEXÃO";setStatus(errorLabel(e));}}
    finally{if(gen===generation){reading=false;if(dirty){dirty=false;schedule();}}}
  }
  function schedule(){if(!active()||timer!==null)return;timer=setTimeout(()=>{timer=null;refresh();},350);}
  function start(){
    if(!active()||!client()||channel||interval!==null)return;
    const gen=generation,db=client(),selectedRoom=room;
    connection.textContent="CONECTANDO";setStatus("Carregando conversa…");
    try{
      channel=db.channel("community-"+selectedRoom+"-"+gen)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"community_messages",filter:"room=eq."+selectedRoom},()=>{if(isCurrent(gen))schedule();})
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"community_messages",filter:"room=eq."+selectedRoom},()=>{if(isCurrent(gen))schedule();})
      .subscribe(state=>{if(!isCurrent(gen))return;realtime=state==="SUBSCRIBED";connection.textContent=realtime?"ONLINE":"SINCRONIZANDO";if(realtime)schedule();});
    }catch{channel=null;}
    interval=setInterval(()=>{if(active())refresh();},refreshMs);
    refresh();controls();
  }
  async function refreshPlan(){
    if(!planActive()||!client()||planBusy)return;
    const gen=++planGen,id=userId;planBusy=true;controls();
    $("plansStatus").textContent="Consultando seu plano…";
    try{
      const badges=await loadMembership([id],client());
      if(gen!==planGen||id!==userId||!planActive())return;
      const value=badges.get(id)||membership(null);
      $("currentPlan").textContent=value.plan==="free"?"Grátis":value.plan==="pro"?"Pro":"Ultra";
      $("currentVerification").textContent=value.verified?"✓ Perfil verificado":"Perfil não verificado";
      $("plansStatus").textContent="As novas ferramentas estão em teste gratuito. Preços, backup em nuvem e demais vantagens serão definidos antes de habilitar compras.";
    }catch{if(gen===planGen){$("currentPlan").textContent="—";$("currentVerification").textContent="Verificação indisponível";$("plansStatus").textContent="Não foi possível consultar o plano. Tente atualizar."}}
    finally{if(gen===planGen){planBusy=false;controls();}}
  }
  function sync(){
    if(active())start();else if(channel||interval!==null)stop();
    if(planActive())refreshPlan();else if(planBusy){planGen++;planBusy=false;}
    controls();
  }
  document.querySelectorAll("[data-community-room]").forEach(button=>button.addEventListener("click",()=>{
    const next=button.dataset.communityRoom;if(!Object.hasOwn(rooms,next)||next===room)return;
    stop();room=next;rows=[];members=new Map();input.value="";count();$("communityRoomTitle").textContent=rooms[room];
    document.querySelectorAll("[data-community-room]").forEach(b=>{b.classList.toggle("active",b===button);b.setAttribute("aria-pressed",String(b===button));});
    list.replaceChildren(el("p","muted","Carregando sala…"));sync();
  }));
  input.addEventListener("input",count);
  $("communityForm").addEventListener("submit",async event=>{
    event.preventDefault();if(!active()||sending||!client())return;
    const body=input.value.trim();if(!body||Array.from(body).length>500)return;
    if(!crypto.randomUUID){setStatus("Este aparelho não oferece identificadores seguros.");return;}
    const gen=generation,db=client(),id=userId,selectedRoom=room;
    if(!pending||pending.body!==body||pending.room!==room)pending={id:crypto.randomUUID(),body,room};
    const reference=pending.id;sending=true;controls();setStatus("Enviando…");
    try{
      const {error}=await db.from("community_messages").insert({id:reference,room:selectedRoom,body});
      if(error){
        if(error.code!=="23505")throw error;
        const {data,error:lookupError}=await db.from("community_messages").select("id,sender_id,room,body,removed").eq("id",reference).maybeSingle();
        if(lookupError||data?.sender_id!==id||data?.room!==selectedRoom||data?.body!==body||data?.removed)throw error;
      }
      if(!isCurrent(gen))return;pending=null;input.value="";count();setStatus("Mensagem enviada.");schedule();
    }catch(e){if(isCurrent(gen)){setStatus(errorLabel(e));if(e?.code==="P0001")pending=null;}}
    finally{if(gen===generation){sending=false;controls();}}
  });
  async function removeMessage(row){
    if(!active()||row.sender_id!==userId||!window.confirm("Apagar esta mensagem para todos?"))return;
    const gen=generation;
    try{
      const {data,error}=await client().from("community_messages").update({removed:true}).eq("id",row.id).select("id").maybeSingle();
      if(error||!data)throw error||new Error();
      if(!isCurrent(gen))return;rows=rows.filter(r=>r.id!==row.id);render();schedule();setStatus("Mensagem apagada.");
    }catch(e){if(isCurrent(gen))setStatus(errorLabel(e));}
  }
  $("communityReportCancel").addEventListener("click",()=>{if(reporting)return;reportTarget=null;$("communityReportBox").hidden=true;controls();});
  $("communityReportConfirm").addEventListener("click",async()=>{
    if(!active()||reporting||!reportTarget)return;
    const gen=generation,target=reportTarget,reason=$("communityReportReason").value;
    if(!["spam","harassment","privacy","other"].includes(reason))return;
    reporting=true;controls();
    try{
      const {error}=await client().from("community_reports").insert({message_id:target,reason});
      if(error&&error.code!=="23505")throw error;
      if(isCurrent(gen)){setStatus(error?"Você já denunciou esta mensagem.":"Denúncia registrada para análise da equipe.");reportTarget=null;$("communityReportBox").hidden=true;}
    }catch(e){if(isCurrent(gen))setStatus(errorLabel(e));}
    finally{if(gen===generation){reporting=false;controls();}}
  });
  $("communityUnmute").addEventListener("click",()=>{if(!window.confirm("Voltar a mostrar mensagens de todos os membros silenciados?"))return;muted.clear();saveMuted();render();setStatus("Membros desbloqueados neste aparelho.");});
  $("communityRefresh").addEventListener("click",()=>refresh());$("plansRefresh").addEventListener("click",()=>refreshPlan());
  const observer=new MutationObserver(sync);observer.observe(community,{attributes:true,attributeFilter:["hidden"]});observer.observe(plans,{attributes:true,attributeFilter:["hidden"]});
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("nexlive-auth-user",event=>resetUser(event.detail));
  $("authLogout")?.addEventListener("click",()=>resetUser(null));
  controls();
  const initGen=generation;window.NEXLIVE_AUTH?.getIdentity?.().then(identity=>{if(initGen===generation)resetUser(identity?.userId||null);}).catch(()=>{});
})();

// Creator toolkit: explicit allowlists; never serialize stream keys, tokens or financial data.
const nexCreatorFields=Object.freeze(["Quality","Fps","Bitrate","Orientation","Audio"]);
function nexCreatorSettings(value){
  if(!value||typeof value!=="object")return null;
  const quality=Number(value.quality),fps=Number(value.fps),bitrate=Number(value.bitrate);
  if(![480,720,1080].includes(quality)||![30,60].includes(fps)||!Number.isInteger(bitrate)||bitrate<500||bitrate>12000||
     !["landscape","portrait"].includes(value.orientation)||!["system-mic","system","mic","none"].includes(value.audio))return null;
  return {quality,fps,bitrate,orientation:value.orientation,audio:value.audio};
}
function nexCreatorProfile(value){
  const name=typeof value?.name==="string"?value.name.trim().replace(/[\u0000-\u001f\u007f]/g,""):"";
  if(!name||name.length>32)return null;
  const live=nexCreatorSettings(value.live),record=nexCreatorSettings(value.record);
  return live&&record?{name,live,record}:null;
}
function nexCreatorUpload(bitrate,destinations=1){
  const n=Number(bitrate);
  return Number.isInteger(n)&&n>=500&&n<=12000&&Number.isInteger(destinations)&&destinations>=1&&destinations<=3
    ?Math.ceil((n+128)*destinations*1.5/100)/10:null;
}
function nexCreatorReport(status){
  if(!status||!status.live||status.busy||typeof status.reportSessionId!=="string"||
    !/^[0-9a-f-]{36}$/i.test(status.reportSessionId)||!Number.isSafeInteger(status.reportStartedAt)||status.reportStartedAt<=0)return null;
  const integer=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:null;
  const samples=integer(status.reportSamples,100000000),bitrateSamples=integer(status.reportBitrateSamples,100000000);
  const fpsSum=integer(status.reportFpsSum,100000000000),bitrateSum=integer(status.reportBitrateSum,Number.MAX_SAFE_INTEGER);
  const fps=samples&&fpsSum!==null?Math.round(fpsSum/samples*10)/10:null;
  const bitrate=bitrateSamples&&bitrateSum!==null?Math.round(bitrateSum/bitrateSamples/1000):null;
  return {id:status.reportSessionId,date:status.reportStartedAt,duration:integer(status.elapsedMs,31536000000)??0,
    samples:samples??0,fps,bitrate,requestedFps:integer(status.requestedFps,120),targetBitrate:integer(status.targetBitrate,12000000),
    dropped:integer(status.reportMaxDropped,Number.MAX_SAFE_INTEGER),thermal:integer(status.reportPeakThermal,6),outcome:status.state==="error"?"error":"ended"};
}
(() => {
  const panel=$("tab-creator");if(!panel)return;
  const name=$("creatorProfileName"),select=$("creatorProfileList"),notice=$("creatorProfileStatus"),backup=$("creatorBackupCode"),reportStatus=$("creatorReportStatus");
  const keyPrefix="nexlive.creator.",uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const native=!!(window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.Plugins?.NexCapture);
  let user=null,authVersion=0,profiles=[],reports=[],lastNative=null,armed=null,owner=null,lastReportId=null;
  const localKey=kind=>keyPrefix+kind+".v1."+user;
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback;}catch{return fallback;}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
  const fieldKey=s=>s[0].toLowerCase()+s.slice(1);
  const controlsLocked=()=>["live","record"].some(kind=>nexCreatorFields.some(field=>$(kind+field)?.disabled))||!!lastNative?.busy;
  const getSettings=kind=>nexCreatorSettings(Object.fromEntries(nexCreatorFields.map(field=>[fieldKey(field),$(kind+field).value])));
  const textSettings=s=>s.quality+"p · "+s.fps+" FPS · "+s.bitrate.toLocaleString("pt-BR")+" kbps · "+(s.orientation==="portrait"?"vertical":"horizontal");
  const make=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
  function profileControls(){
    const selected=select.value!==""&&profiles[Number(select.value)];
    $("creatorSaveProfile").disabled=!user||controlsLocked();select.disabled=!user||!profiles.length;
    $("creatorApplyProfile").disabled=!user||!selected||controlsLocked();$("creatorDeleteProfile").disabled=!user||!selected;
    $("creatorExportProfiles").disabled=!user||!profiles.length;$("creatorImportProfiles").disabled=!user;
    $("creatorProfileDetails").textContent=selected?"Live: "+textSettings(selected.live)+" | Gravação: "+textSettings(selected.record):"Escolha um perfil salvo.";
    document.querySelectorAll("[data-creator-template]").forEach(b=>b.disabled=controlsLocked());
    $("creatorClearReports").disabled=!user||!reports.length;
  }
  function renderProfiles(index=-1){
    select.replaceChildren();
    if(!profiles.length){const o=make("option","","Nenhum perfil salvo");o.value="";select.append(o);}
    else profiles.forEach((p,i)=>{const o=make("option","",p.name);o.value=String(i);select.append(o);});
    if(profiles.length)select.value=String(index>=0&&index<profiles.length?index:0);
    profileControls();
  }
  function commitProfiles(next,index){
    if(!user||!write(localKey("profiles"),next)){notice.textContent="Não foi possível salvar. Verifique o espaço do aparelho.";return false;}
    profiles=next;renderProfiles(index);return true;
  }
  function reportRows(){
    const list=$("creatorReportList");list.replaceChildren();
    const thermal=["Normal","Leve","Moderado","Elevado","Crítico","Emergência","Desligamento"];
    for(const r of reports){
      const row=make("article","creator-report"),title=make("h4","",new Date(r.date).toLocaleString("pt-BR")+" · "+(r.outcome==="error"?"Encerrada com erro":"Encerrada"));
      const minutes=Math.floor(r.duration/60000),seconds=Math.floor(r.duration/1000)%60;
      row.append(title,make("p","", "Duração da sessão: "+minutes+" min "+seconds+" s · "+r.samples+" amostras conectadas"),
        make("p","", "FPS médio codificado: "+(r.fps===null?"—":r.fps)+(r.requestedFps?" / alvo "+r.requestedFps:"")),
        make("p","", "Bitrate médio enviado: "+(r.bitrate===null?"—":r.bitrate.toLocaleString("pt-BR")+" kbps (total dos destinos)")),
        make("p","", "Máximo de quadros descartados observado: "+(r.dropped===null?"—":r.dropped)+" · Pico térmico: "+(thermal[r.thermal]||"—")));
      list.append(row);
    }
    profileControls();
  }
  function reset(id){
    const next=typeof id==="string"&&uuid.test(id)?id:null;if(next===user)return;
    authVersion++;user=next;armed=null;name.value="";backup.value="";
    const p=user?read(localKey("profiles"),[]):[],r=user?read(localKey("reports"),[]):[];
    profiles=Array.isArray(p)?p.slice(0,12).map(nexCreatorProfile).filter(Boolean):[];
    reports=Array.isArray(r)?r.slice(0,20).filter(x=>x&&uuid.test(x.id||"")&&Number.isFinite(x.date)&&x.date>0&&x.date<8640000000000000&&Number.isFinite(x.duration)&&x.duration>=0&&Number.isFinite(x.samples)&&x.samples>=0).map(x=>({...x,fps:Number.isFinite(x.fps)?x.fps:null,bitrate:Number.isFinite(x.bitrate)?x.bitrate:null,requestedFps:Number.isFinite(x.requestedFps)?x.requestedFps:null,dropped:Number.isFinite(x.dropped)?x.dropped:null,thermal:Number.isInteger(x.thermal)?x.thermal:null})):[];
    notice.textContent=user?"Perfis salvos apenas nesta conta e aparelho.":"Entre para salvar seus perfis neste aparelho.";
    reportStatus.textContent=!user?"Entre na conta para consultar relatórios.":!native?"Relatórios nativos disponíveis no APK Android.":reports.length?"Últimas "+reports.length+" lives registradas neste aparelho.":"Nenhuma live registrada neste aparelho.";
    renderProfiles();reportRows();
  }
  $("creatorSaveProfile").addEventListener("click",()=>{
    if(!user||controlsLocked())return;
    const profile=nexCreatorProfile({name:name.value,live:getSettings("live"),record:getSettings("record")});
    if(!profile){notice.textContent="Informe um nome e confira as configurações de qualidade e bitrate.";return;}
    const i=profiles.findIndex(p=>p.name.toLowerCase()===profile.name.toLowerCase()),next=profiles.slice();
    if(i>=0){if(!window.confirm("Substituir o perfil "+profiles[i].name+"?"))return;next[i]=profile;}else if(next.length>=12){notice.textContent="Limite de 12 perfis. Exclua um antes de salvar outro.";return;}else next.push(profile);
    if(commitProfiles(next,i>=0?i:next.length-1))notice.textContent="Perfil "+profile.name+" salvo.";
  });
  select.addEventListener("change",profileControls);
  $("creatorApplyProfile").addEventListener("click",()=>{
    if(!user||controlsLocked()||select.value==="")return;const p=profiles[Number(select.value)];if(!p)return;
    for(const kind of ["live","record"])for(const field of nexCreatorFields)$(kind+field).value=String(p[kind][fieldKey(field)]);
    for(const kind of ["live","record"])for(const field of nexCreatorFields)$(kind+field).dispatchEvent(new Event("change"));
    notice.textContent="Perfil aplicado. Destino, chave e permissões continuam separados.";
  });
  $("creatorDeleteProfile").addEventListener("click",()=>{
    const idx=Number(select.value);if(!user||select.value===""||!profiles[idx]||!window.confirm("Excluir este perfil salvo?"))return;
    if(commitProfiles(profiles.filter((_,i)=>i!==idx),Math.max(0,idx-1)))notice.textContent="Perfil excluído.";
  });
  $("creatorExportProfiles").addEventListener("click",()=>{
    if(!user||!profiles.length)return;backup.value=JSON.stringify({format:"nexlive-profile-backup",version:1,profiles},null,2);
    backup.focus();backup.select();notice.textContent="Backup pronto. Copie o código selecionado; nenhuma chave está incluída.";
  });
  $("creatorImportProfiles").addEventListener("click",()=>{
    if(!user)return;try{
      if(backup.value.length>32000)throw Error();
      const incoming=JSON.parse(backup.value);
      if(incoming?.format!=="nexlive-profile-backup"||incoming.version!==1||!Array.isArray(incoming.profiles)||incoming.profiles.length>12)throw Error();
      const decoded=incoming.profiles.map(nexCreatorProfile);if(decoded.some(p=>!p))throw Error();
      const next=profiles.slice(),seen=new Set(next.map(p=>p.name.toLowerCase()));
      for(const p of decoded){const k=p.name.toLowerCase();if(!seen.has(k)){next.push(p);seen.add(k);}}
      if(next.length>12){notice.textContent="Importação ultrapassa 12 perfis. Exclua alguns antes de importar.";return;}
      const count=next.length-profiles.length;
      if(commitProfiles(next,next.length-1))notice.textContent=count+" perfil(is) importado(s). Os nomes existentes foram preservados.";
    }catch{notice.textContent="Código de backup inválido. Nenhum perfil foi alterado.";}
  });
  document.querySelectorAll("[data-creator-template]").forEach(b=>b.addEventListener("click",()=>{
    if(controlsLocked()){$("creatorSceneStatus").textContent="Finalize a captura antes de adicionar modelos.";return;}
    if(!nexSceneEditor.addCreatorTemplate(b.dataset.creatorTemplate)){$("creatorSceneStatus").textContent="Limite de oito cenas. Exclua uma cena que não usa antes de adicionar.";return;}
    $("creatorSceneStatus").textContent="Modelo adicionado ao editor. Ajuste e aplique quando quiser.";
    nexAreas.activate("tab-scenes",{scroll:true});
  }));
  $("creatorCheckLive").addEventListener("click",()=>{
    const rows=$("creatorChecklist"),youtube=$("liveDestination").value==="youtubeTest",live=getSettings("live");
    rows.replaceChildren();
    function row(ok,title,detail){const node=make("div","creator-check-row");node.append(make("span",ok?"ok":"warn",ok?"✓":"!"),make("span","",title+" — "+detail));rows.append(node);}
    row(native,"Ambiente",native?"APK Android detectado; permissões ainda serão pedidas.":"Abra o APK para transmitir.");
    let endpointOk=false;try{nexLiveEndpoint($("server").value,$("streamKey").value,youtube);endpointOk=true;}catch{}
    row(endpointOk,"Destino",endpointOk?"Formato válido, sem verificar a autenticação do servidor.":"Confira endereço e chave privada em Lives.");
    row(!!live,"Qualidade",live?textSettings(live):"Confira FPS, resolução e bitrate.");
    const destinations=youtube?1:Math.min(3,1+(window.nexExtraEndpoints?.().length||0));
    const expected=live?nexCreatorUpload(live.bitrate,destinations):null,measured=Number($("creatorUploadMbps").value);
    row(expected!==null&&measured>=expected,"Upload",expected===null?"Bitrate inválido.":"Sugestão: "+expected.toLocaleString("pt-BR")+" Mbps para "+destinations+" destino(s) com margem. "+(measured>0?(measured>=expected?"Valor informado suficiente para a estimativa.":"Valor informado abaixo da estimativa."):"Informe seu upload medido para comparar."));
    if(youtube)row($("youtubePrivate").checked,"Privacidade do teste",$("youtubePrivate").checked?"Confirmação marcada pelo usuário.":"Confirme a live privada no Studio antes de iniciar.");
    else{const valid=!$("lanEnabled").checked||(!$("liveFacecam").checked&&!!$("lanHostCode").value);row(valid,"Facecam/NEXLINK",valid?"Configuração sem conflito aparente; teste a câmera antes.":"Escolha uma câmera e gere o código NEXLINK.");}
    row(false,"Áudio","Confira o som do jogo e do microfone com uma gravação curta, antes de iniciar.");
    if(controlsLocked())row(false,"Sessão atual","Finalize a captura ativa antes de alterar configurações.");
  });
  // Capture ownership before the native start; never attach a previous account's session to a new one.
  const ownerKey=keyPrefix+"activeReport.v1";
  window.addEventListener("nexlive-live-start-requested",()=>{if(user){armed={user,at:Date.now()};write(ownerKey,{pending:armed});}});
  owner=read(ownerKey,null);
  function nativeReport(s){
    lastNative=s;
    const id=s?.reportSessionId;
    if(!id||!uuid.test(id)){if(!panel.hidden)profileControls();return;}
    if(owner?.id!==id){
      const candidate=armed||owner?.pending;
      if(candidate&&uuid.test(candidate.user||"")&&Number.isFinite(s.reportStartedAt)&&s.reportStartedAt>=candidate.at&&s.reportStartedAt<=candidate.at+120000){
        owner={id,user:candidate.user};write(ownerKey,owner);armed=null;
      }
    }
    if(!panel.hidden)profileControls();
    if(!user||owner?.id!==id||owner.user!==user)return;
    if(s.busy){if(!panel.hidden)reportStatus.textContent=s.reportSamples+" amostra(s) conectada(s) acumulada(s). Relatório disponível ao finalizar.";return;}
    const r=nexCreatorReport(s);if(!r||reports.some(x=>x.id===id)||lastReportId===id)return;
    const next=[r,...reports].slice(0,20);
    if(write(localKey("reports"),next)){reports=next;lastReportId=id;reportRows();reportStatus.textContent="Relatório da última sessão salvo neste aparelho.";}
    else if(!panel.hidden)reportStatus.textContent="Sem espaço para salvar o relatório.";
  }
  $("creatorClearReports").addEventListener("click",()=>{if(!user||!window.confirm("Limpar apenas os relatórios locais desta conta?"))return;if(write(localKey("reports"),[])){reports=[];if(owner?.user===user&&owner?.id){lastReportId=owner.id;owner={};write(ownerKey,owner);}reportRows();reportStatus.textContent="Relatórios locais removidos.";}}); 
  // No new poller: subscribe to the shared native status bridge.
  if(native)nexNativeStatus.subscribe(nativeReport);
  const observer=new MutationObserver(()=>{if(!panel.hidden){profileControls();reportRows();if(lastNative)nativeReport(lastNative);}});observer.observe(panel,{attributes:true,attributeFilter:["hidden"]});
  window.addEventListener("nexlive-auth-user",ev=>reset(ev.detail));
  $("authLogout")?.addEventListener("click",()=>reset(null));
  profileControls();
  const initial=authVersion;window.NEXLIVE_AUTH?.getIdentity?.().then(i=>{if(initial===authVersion){reset(i?.userId||null);if(lastNative)nativeReport(lastNative);}}).catch(()=>{});
})();
