const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../app.js"),"utf8");
const generator=fs.readFileSync(path.join(__dirname,"../scripts/setup-native-capture.js"),"utf8");
const serviceStart=generator.indexOf("), ",generator.indexOf("fs.writeFileSync(path.join(javaDir, 'NexCaptureService.java'), "))+3;
const java=JSON.parse(generator.slice(serviceStart,generator.indexOf(");\n",serviceStart)));
assert.match(java,/reportSessionId = live \? java.util.UUID.randomUUID/);
assert.match(java,/reportSamples\+\+; reportFpsSum \+= Math.max\(0,encodedFps\)/);
assert.match(java,/reportMaxDropped = Math.max\(reportMaxDropped,droppedFrames\)/);
assert.match(java,/reportBitrateSamples\+\+; reportBitrateSum \+= currentBitrate/);
assert.match(java,/o.put\("reportSessionId",reportSessionId\)/);
assert.match(source,/scenes.push\(s\);activate\(s.id,false\);return true/);
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222";
const first="33333333-3333-4333-8333-333333333333",second="44444444-4444-4444-8444-444444444444";
const nodes=new Map(),storage=new Map(),events={},observer=[],templateCalls=[],activations=[];
let identity=A,onStatus;
function elem(tag="div"){return {tag,children:[],value:"",disabled:false,hidden:false,textContent:"",events:{},dataset:{},
 addEventListener(k,f){this.events[k]=f;},dispatchEvent(e){this.events[e.type]?.(e)},replaceChildren(...c){this.children=[];this.append(...c);},append(...c){this.children.push(...c);if(this.tag==="select"&&this.value===""&&c.length)this.value=c[0].value;},focus(){},select(){},checked:false};}
const $=id=>{if(!nodes.has(id))nodes.set(id,elem(id==="creatorProfileList"?"select":"div"));return nodes.get(id)};
for(const k of ["live","record"]){for(const [field,v] of Object.entries({Quality:"720",Fps:"30",Bitrate:"3000",Orientation:"landscape",Audio:"system-mic"}))$(k+field).value=v;}
$("liveDestination").value="manual";$("server").value="rtmp://example.test/live";$("streamKey").value="SECRET_NOT_SAVED";
const buttons=["focus","talk","start","break"].map(key=>Object.assign(elem("button"),{dataset:{creatorTemplate:key}}));
const ctx={$,console,Date,Event:class{constructor(type){this.type=type}},MutationObserver:class{constructor(f){observer.push(f)}observe(){}},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
 document:{createElement:elem,querySelectorAll:()=>buttons},
 window:{Capacitor:{isNativePlatform:()=>true,Plugins:{NexCapture:{}}},NEXLIVE_AUTH:{getIdentity:async()=>({userId:identity})},addEventListener:(k,f)=>events[k]=f,confirm:()=>true,nexExtraEndpoints:()=>["rtmp://another.test/live/DO_NOT_STORE"]},
 nexSceneEditor:{addCreatorTemplate:k=>{templateCalls.push(k);return true;}},nexAreas:{activate:id=>activations.push(id)},
 nexNativeStatus:{subscribe:fn=>onStatus=fn},nexLiveEndpoint:(server,key)=>{if(!server||!key)throw Error("invalid");return server+"/"+key;}};
vm.runInNewContext(source.slice(source.indexOf("// Creator toolkit:"))+"\nthis.normalize=nexCreatorProfile;this.upload=nexCreatorUpload;this.report=nexCreatorReport;",ctx);
const tick=()=>new Promise(r=>setImmediate(r));
const click=id=>$(id).events.click();
const json=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 await tick();assert.equal(ctx.upload(3000,2),9.4);assert.equal(ctx.upload(12001,1),null);
 $("creatorProfileName").value="Meu jogo";click("creatorSaveProfile");assert.match($("creatorProfileStatus").textContent,/salvo/);
 $("liveBitrate").value="8000";$("recordOrientation").value="portrait";click("creatorApplyProfile");
 assert.equal($("liveBitrate").value,"3000");assert.equal($("recordOrientation").value,"landscape");
 click("creatorExportProfiles");const backup=$("creatorBackupCode").value;assert.ok(!backup.includes("SECRET_NOT_SAVED")&&!backup.includes("rtmp"));
 const b=JSON.parse(backup);assert.equal(b.profiles.length,1);b.profiles[0].name="Segundo jogo";b.profiles[0].live.streamKey="SHOULD_BE_IGNORED";$("creatorBackupCode").value=JSON.stringify(b);click("creatorImportProfiles");
 assert.match($("creatorProfileStatus").textContent,/1 perfil/);click("creatorExportProfiles");assert.ok(!$("creatorBackupCode").value.includes("SHOULD_BE_IGNORED"));
 b.profiles[0].live.bitrate=-1;$("creatorBackupCode").value=JSON.stringify(b);click("creatorImportProfiles");assert.match($("creatorProfileStatus").textContent,/inválido/);
 $("recordQuality").disabled=true;$("liveBitrate").value="7777";click("creatorApplyProfile");assert.equal($("liveBitrate").value,"7777");$("recordQuality").disabled=false;
 buttons[0].events.click();assert.deepEqual(templateCalls,["focus"]);assert.deepEqual(activations,["tab-scenes"]);
 $("creatorUploadMbps").value="20";click("creatorCheckLive");assert.ok($("creatorChecklist").children.length>=5);
 events["nexlive-live-start-requested"]();const time=Date.now();
 onStatus({busy:true,live:true,reportSessionId:first,reportStartedAt:time,reportSamples:1});
 const finish={busy:false,live:true,state:"idle",reportSessionId:first,reportStartedAt:time,elapsedMs:120000,reportSamples:30,reportFpsSum:870,reportBitrateSamples:20,reportBitrateSum:60000000,reportMaxDropped:11,reportPeakThermal:2,requestedFps:30,targetBitrate:3000000};
 const report=json(ctx.report(finish));assert.equal(report.fps,29);assert.equal(report.bitrate,3000);assert.equal(report.dropped,11);
 onStatus(finish);onStatus(finish);const reports=JSON.parse(storage.get("nexlive.creator.reports.v1."+A));assert.equal(reports.length,1);
 identity=B;events["nexlive-auth-user"]({detail:B});assert.equal($("creatorProfileList").children.length,1);assert.match($("creatorProfileList").children[0].textContent,/Nenhum/);onStatus(finish);assert.equal(storage.has("nexlive.creator.reports.v1."+B),false);
 events["nexlive-live-start-requested"]();const time2=Date.now();onStatus({...finish,busy:true,reportSessionId:second,reportStartedAt:time2});onStatus({...finish,reportSessionId:second,reportStartedAt:time2});assert.equal(JSON.parse(storage.get("nexlive.creator.reports.v1."+B)).length,1);
 click("creatorClearReports");onStatus({...finish,reportSessionId:second,reportStartedAt:time2});assert.equal(JSON.parse(storage.get("nexlive.creator.reports.v1."+B)).length,0);
 assert.equal([...storage.values()].some(v=>v.includes("SECRET_NOT_SAVED")||v.includes("DO_NOT_STORE")),false);
 console.log("PASS: perfis, importação com allowlist, proteção de captura ativa, modelos, checklist, métricas de encoder, isolamento de contas e relatórios sem duplicação.");
})().catch(e=>{console.error(e);process.exitCode=1});
