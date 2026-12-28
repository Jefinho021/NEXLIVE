// Dependency-free regression checks of the actual functions in app.js.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const app=fs.readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8");
const html=fs.readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
const profilePart=app.slice(app.indexOf("const nexProfiles"),app.indexOf("// A shared, non-overlapping"));
function element(value){return {value,events:{},addEventListener(name,fn){(this.events[name]??=[]).push(fn);},dispatchEvent(e){for(const fn of this.events[e.type]||[])fn(e);}};}
const elements={};for(const kind of ["live","record"])for(const [key,value] of [["Profile","balanced"],["Quality","720"],["Fps","30"],["Bitrate",kind==="live"?"3000":"3500"]]){
 const id=kind+key;assert.ok(html.includes('id="'+id+'"'));elements[id]=element(value);
}
const store=new Map();
vm.runInNewContext(profilePart,{$:id=>elements[id],localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},Event:class{constructor(type){this.type=type}}});
elements.recordProfile.value="smooth";elements.recordProfile.dispatchEvent({type:"change"});
assert.equal(Number(elements.recordFps.value),60);assert.equal(Number(elements.recordBitrate.value),5000);
elements.liveProfile.value="light";elements.liveProfile.dispatchEvent({type:"change"});
assert.equal(Number(elements.liveQuality.value),480);assert.equal(Number(elements.liveBitrate.value),1500);
elements.liveBitrate.value=2310;elements.liveBitrate.dispatchEvent({type:"change"});assert.equal(elements.liveProfile.value,"custom");
assert.equal(JSON.parse(store.get("nexlive.captureSettings.live")).bitrate,2310);
const pollPart=app.slice(app.indexOf("const nexNativeStatus"),app.indexOf("// Native Android live studio:"));
(async()=>{
 let calls=0, resolve, scheduled=0, delivered=0, onVisibility;
 const doc={hidden:false,addEventListener(_,fn){onVisibility=fn}};
 const ctx={window:{Capacitor:{isNativePlatform:()=>true,Plugins:{NexCapture:{getCaptureStatus:()=>{calls++;return new Promise(r=>{resolve=r})}}}}},document:doc,console,setTimeout:()=>++scheduled,clearTimeout:()=>{}};
 vm.createContext(ctx);vm.runInContext(pollPart+"\nthis.statusAPI=nexNativeStatus;",ctx);
 ctx.statusAPI.subscribe(()=>delivered++);ctx.statusAPI.subscribe(()=>delivered++);
 const a=ctx.statusAPI.refresh(),b=ctx.statusAPI.refresh();assert.equal(a,b);
 await Promise.resolve();assert.equal(calls,1);
 doc.hidden=true;onVisibility();resolve({busy:true});await a;
 assert.equal(delivered,2);assert.equal(scheduled,0);
 doc.hidden=false;onVisibility();await Promise.resolve();assert.equal(calls,2);resolve({busy:false});await ctx.statusAPI.refresh();assert.equal(scheduled,1);
 for(const id of ["cancelRecord","recordActual","recordMicVolume","recordGameVolume","thermalState","performanceHint"])assert.ok(html.includes('id="'+id+'"'));
 console.log("PASS: perfis, bitrate, persistência, polling compartilhado, pausa de polling em background e IDs do painel.");
})().catch(e=>{console.error(e);process.exitCode=1;});
