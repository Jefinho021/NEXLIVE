// Offline integration contract checks; on-device Android capture still needs a manual test.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const html=read("index.html"),app=read("app.js"),generator=read("scripts/setup-native-capture.js"),panel=read("scripts/native/NexRecordingPanel.java"),replay=read("scripts/native/NexReplay.java");
for(const id of ["recordFloating","recordOverlayPermission","recordTestPanel","recordShowPanel","recordFacecamAllowed","recordFacecamStart","recordBongo","recordPanelStatus"]){
 assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 assert.ok(app.includes('"'+id+'"'),id+" missing JS binding");
}
const embedded=name=>{
 const start=generator.indexOf("), ",generator.indexOf("fs.writeFileSync(path.join(javaDir, '"+name+"'), "))+3;
 return JSON.parse(generator.slice(start,generator.indexOf(");\n",start)));
};
const service=embedded("NexCaptureService.java"),plugin=embedded("NexCapturePlugin.java");
for(const fn of ["panelPause","panelStop","panelMuteMic","panelMuteGame","panelSetGame","panelCamera","panelScreenshot","panelReplay","panelBongo","panelPerformance","panelOpenApp"]){
 assert.ok(panel.includes("service."+fn+"("),fn+" UI wiring");
 assert.ok(service.includes("void "+fn+"("),fn+" service implementation");
}
assert.ok(service.includes("recordingPanel.recover()")&&panel.includes("anchorX=dp(12)"));
assert.ok(service.includes("s.recordingPanel.refresh()"));
assert.ok(generator.includes("android.permission.SYSTEM_ALERT_WINDOW"));
assert.ok(plugin.includes("Settings.canDrawOverlays"));
assert.ok(plugin.includes('startActivityForResult(call,i,"handleOverlayPermission")')&&plugin.includes('if(call!=null)getOverlayPermission(call)'));
assert.ok(plugin.includes("testRecordingPanel")&&panel.includes("createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY"));
assert.ok(panel.includes("main.postDelayed(this::close,15000)"));
assert.ok(service.includes("panelAttempts<5")&&service.includes("panelSuppressed")&&service.includes("requestPanel()"));
assert.ok(service.includes("recordSessionStarted=true")&&service.includes("stream!=null&&recordSessionStarted"));
assert.ok(html.includes('id="recordFloating" type="checkbox" checked'));
assert.ok(service.includes("NexReplay.save(saved,clip"));
assert.ok(replay.includes("SEEK_TO_PREVIOUS_SYNC")&&replay.includes("writeSampleData"));
assert.ok(panel.includes("Desbloquear")&&panel.includes("Ocultar")&&panel.includes("Fechar desenho"));
assert.ok(html.includes("Arte oficial ainda não integrada"));
console.log("PASS: opções de gravação, autorização, painel conectado ao serviço, remux de replay e identificação do mascote.");

// Exercise the real recording UI's permission, test and reopen flow with a mocked Android bridge.
const vm=require("node:vm");
const source=app.slice(app.indexOf("// NEXLIVE Capture:"),app.indexOf("// Navegação das áreas:"));
async function flow(){
 const elements=new Map(),storage=new Map();let status={busy:false,live:false,panelPermission:false},listener,permission=false,approve=false,requests=0,prepares=0,tests=0,starts=0,shows=0;
 const el=id=>{if(!elements.has(id))elements.set(id,{value:"",checked:false,disabled:false,textContent:"",hidden:false,events:{},addEventListener(k,f){this.events[k]=f;}});return elements.get(id)};
 Object.entries({recordQuality:"720",recordFps:"30",recordBitrate:"3500",recordOrientation:"landscape",recordAudio:"none",micVolume:"75",gameVolume:"65"}).forEach(([id,v])=>el(id).value=v);
 const plugin={
  getOverlayPermission:async()=>({granted:permission}),
  requestOverlayPermission:async()=>{requests++;permission=approve;status.panelPermission=permission;return {granted:permission}},
  testRecordingPanel:async()=>{tests++;return {visible:true}},
  requestPermissions:async()=>({notifications:"granted"}),
  requestCapturePermission:async()=>{prepares++;return {granted:true}},
  startCapture:async s=>{starts++;assert.equal(s.floatingPanel,true);status={busy:true,live:false,state:"recording",recordState:"recording",panelPermission:true,panelRequested:true,panelVisible:false}},
  showRecordingPanel:async()=>{shows++;status.panelVisible=true;return status}
 };
 const poll={subscribe(fn){listener=fn;fn(status)},async refresh(){listener(status);return status}};
 const ctx={window:{addEventListener(){},Capacitor:{isNativePlatform:()=>true,Plugins:{NexCapture:plugin}}},document:{getElementById:el,addEventListener(){}},$:el,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},nexNativeStatus:poll,console};
 vm.runInNewContext(source,ctx);
 assert.equal(el("recordFloating").checked,true);
 await el("prepareRecord").events.click();assert.equal(requests,1);assert.equal(prepares,0);assert.ok(el("recordNotice").textContent.includes("sobreposição"));
 approve=true;await el("recordTestPanel").events.click();assert.equal(tests,1);assert.equal(requests,2);assert.match(el("recordPanelStatus").textContent,/15 segundos/);
 await el("prepareRecord").events.click();assert.equal(prepares,1);assert.equal(el("recordBtn").disabled,false);
 await el("recordBtn").events.click();assert.equal(starts,1);assert.equal(el("recordShowPanel").disabled,false);
 await el("recordShowPanel").events.click();assert.equal(shows,1);assert.match(el("recordPanelStatus").textContent,/Janela aberta/);
 status.panelRequested=false;status.panelVisible=false;listener(status);assert.equal(el("recordShowPanel").disabled,false,"must allow opening when initially disabled");
 console.log("PASS: fluxo simulado da autorização recusada/concedida, teste prévio, início e reabertura independente da opção inicial.");
}
flow().catch(e=>{console.error(e);process.exitCode=1;});

for(const token of ['bubble.setOnClickListener','if(!moved)v.performClick()', 'dp(52)','Salvar e parar','main.postDelayed(cancelStop,6000)','if(shown&&!closed&&expanded)','restoreAnchor()', 'sheet.setVisibility(expanded?View.VISIBLE:View.GONE)', 'service.panelHiddenByUser()'])assert.ok(panel.includes(token),token);
assert.equal(panel.match(/service.panelStop\(\)/g).length,1);
assert.ok(html.includes('Toque no N'));
