// Exercises the real live UI with a fake Android bridge: never contacts a platform or uses a real key.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.join(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8"),app=read("app.js"),html=read("index.html"),generator=read("scripts/setup-native-capture.js");
const source=app.slice(app.indexOf("const NEX_YOUTUBE_SERVER"),app.indexOf("// NEXLIVE Multistream:"))+app.slice(app.indexOf("// Native Android live studio:"),app.indexOf("// NEXLIVE Capture:"));
const embedded=name=>{const a=generator.indexOf("), ",generator.indexOf("fs.writeFileSync(path.join(javaDir, '"+name+"'), "))+3;return JSON.parse(generator.slice(a,generator.indexOf(");\n",a)));};
const pluginSource=embedded("NexCapturePlugin.java"),service=embedded("NexCaptureService.java");
assert.ok(pluginSource.includes('final String host="a.rtmps.youtube.com"'));
assert.ok(pluginSource.includes('setEndpointIdentificationAlgorithm("HTTPS")'));
const probe=pluginSource.slice(pluginSource.indexOf("void testYouTubeConnection"),pluginSource.indexOf("void getCaptureStatus"));
assert.ok(!probe.includes('call.getString('),"network probe must never receive a stream key");
assert.ok(service.includes("if(!simpleLive){")&&service.includes("!everConnected")&&service.includes("30000"));
for(const id of ["liveDestination","youtubePrivate","youtubeStudio","youtubeSetup","youtubeTestConnection","youtubeConnectionStatus","youtubeUploadHint"]){assert.ok(html.includes('id="'+id+'"'));assert.ok(app.includes('"'+id+'"'));}
async function main(){
  const nodes=new Map(),storage=new Map();
  let captures=0,startPayloads=[],status={busy:false,live:false,state:"idle"},listener,probeCalls=0,openCalls=0;
  const el=id=>{if(!nodes.has(id))nodes.set(id,{value:"",checked:false,disabled:false,hidden:false,textContent:"",events:{},addEventListener(k,f){(this.events[k]??=[]).push(f);},dispatchEvent(e){for(const f of this.events[e.type]||[])f(e);},removeAttribute(){},blur(){},async click(){for(const f of this.events.click||[])await f();}});return nodes.get(id)};
  Object.entries({liveDestination:"youtubeTest",liveQuality:"720",liveFps:"30",liveBitrate:"3000",liveAudio:"system-mic",liveOrientation:"landscape",micVolume:"75",gameVolume:"65",cameraCorner:"bottom-right",cameraRotation:"0",nexPetSize:"96",nexBongoCorner:"top-right"}).forEach(([id,v])=>el(id).value=v);
  el("liveFacecam").checked=true;el("nexBongoLive").checked=true;el("lanEnabled").checked=true;
  const fake={
    getCaptureStatus:async()=>status,requestPermissions:async()=>({microphone:"granted",camera:"granted",notifications:"granted"}),
    requestCapturePermission:async()=>{captures++;return {granted:true}},
    startLive:async s=>{startPayloads.push(s);status={busy:true,live:true,state:"connected",width:1280,height:720,fps:30,bitrate:3000000};},
    stopLive:async()=>{status={busy:false,live:false,state:"idle"}},
    testYouTubeConnection:async(...args)=>{assert.equal(args.length,0);probeCalls++;return {reachable:true}},
    openYouTubeStudio:async()=>{openCalls++}
  };
  const poll={subscribe(fn){listener=fn;fn(status)},async refresh(){listener(status);return status}};
  const ctx={URL,Event:class{constructor(type){this.type=type}},console,setTimeout,clearTimeout,$:el,document:{getElementById:el},window:{Capacitor:{isNativePlatform:()=>true,Plugins:{NexCapture:fake}},addEventListener(){},dispatchEvent(){},nexExtraEndpoints:()=>["rtmp://other.example/live/dummy"]},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},nexSceneEditor:{payload:()=>({scene:"BRB",overlayText:"Test",overlayImage:"",layout:"{}"})},nexNativeStatus:poll};
  vm.runInNewContext(source+"\nthis.endpoint=nexLiveEndpoint;",ctx);
  assert.equal(el("server").value,"rtmps://a.rtmps.youtube.com:443/live2");
  assert.throws(()=>ctx.endpoint("rtmps://not-youtube.example/live2","test-key",true));
  assert.throws(()=>ctx.endpoint("rtmps://a.rtmps.youtube.com:443/live2","https://fake/key",true));
  assert.match(el("youtubeUploadHint").textContent,/4,7/);
  await el("youtubeStudio").click();assert.equal(openCalls,1);
  await el("youtubeTestConnection").click();assert.equal(probeCalls,1);assert.match(el("youtubeConnectionStatus").textContent,/não valida a chave/);
  el("streamKey").value="dummy-key";
  await el("startLive").click();assert.equal(captures,0);assert.match(el("streamMessage").textContent,/Privada/);
  el("youtubePrivate").checked=true;
  await el("startLive").click();
  assert.equal(captures,1);assert.equal(startPayloads.length,1);
  const p=startPayloads[0];
  assert.equal(p.url,"rtmps://a.rtmps.youtube.com:443/live2/dummy-key");assert.equal(p.simpleLive,true);assert.equal(p.quality,720);assert.equal(p.fps,30);assert.equal(p.bitrate,3000);
  assert.equal(p.extraUrls.length,0);assert.equal(p.localLink,"");assert.equal(p.facecam,false);assert.equal(p.bongo,false);assert.equal(p.recordTogether,false);assert.equal(p.scene,"Gameplay");
  assert.equal(el("streamKey").value,"");assert.equal(el("youtubePrivate").checked,false);assert.equal(el("liveState").textContent,"RTMP CONECTADO");
  await el("youtubeStudio").click();assert.equal(openCalls,1);
  await el("startLive").click();
  el("liveDestination").value="manual";el("liveDestination").dispatchEvent({type:"change"});
  assert.equal(el("server").value,"");assert.equal(el("streamKey").value,"");
  el("server").value="rtmp://test.example/live";el("streamKey").value="mock-key";el("lanEnabled").checked=false;
  await el("startLive").click();assert.equal(startPayloads.length,2);
  assert.equal(startPayloads[1].simpleLive,false);assert.equal(startPayloads[1].extraUrls.length,1);assert.equal(startPayloads[1].facecam,true);assert.equal(startPayloads[1].scene,"BRB");
  assert.ok([...storage.values()].every(v=>!String(v).includes("dummy-key")&&!String(v).includes("mock-key")));
  console.log("PASS: perfil YouTube, TLS sem chave, confirmação privada, um destino, modo leve, chave limpa, status RTMP e modo manual preservado.");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
