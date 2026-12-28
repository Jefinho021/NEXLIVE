// Offline integration contract checks; on-device Android capture still needs a manual test.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const html=read("index.html"),app=read("app.js"),generator=read("scripts/setup-native-capture.js"),panel=read("scripts/native/NexRecordingPanel.java"),replay=read("scripts/native/NexReplay.java");
for(const id of ["recordFloating","recordOverlayPermission","recordShowPanel","recordFacecamAllowed","recordFacecamStart","recordBongo","recordPanelStatus"]){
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
assert.ok(generator.includes("android.permission.SYSTEM_ALERT_WINDOW"));
assert.ok(plugin.includes("Settings.canDrawOverlays"));
assert.ok(service.includes("NexReplay.save(saved,clip"));
assert.ok(replay.includes("SEEK_TO_PREVIOUS_SYNC")&&replay.includes("writeSampleData"));
assert.ok(panel.includes("Desbloquear")&&panel.includes("Ocultar")&&panel.includes("Fechar desenho"));
assert.ok(html.includes("Arte oficial ainda não integrada"));
console.log("PASS: opções de gravação, autorização, painel conectado ao serviço, remux de replay e identificação do mascote.");

assert.ok(app.includes('document.addEventListener("visibilitychange",syncOverlay)'));
assert.ok(app.includes('floating.checked=localStorage.getItem(panelChoice)!=="off"'));
assert.ok(!app.includes('s.busy&&!s.live&&s.panelAvailable&&'));
assert.ok(service.includes("!s.panelReady()||!android.provider.Settings.canDrawOverlays(s)"));
assert.ok(service.includes("s.overlayRequested=true;"));
