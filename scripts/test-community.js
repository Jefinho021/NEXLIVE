const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../app.js"),"utf8");
const code=source.slice(source.indexOf("// NEXLIVE community: authenticated"),source.indexOf("// Creator toolkit:"));
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222";
const R="33333333-3333-4333-8333-333333333333",S="44444444-4444-4444-8444-444444444444";
const now="2026-12-28T17:00:00.000Z";
const nodes=new Map(),events={},domEvents={},storage=new Map(),intervals=new Map(),timers=new Map(),observers=[],writes=[];
let serial=0,removedChannels=0,currentUser=A,messageRows=[{id:R,room:"general",sender_id:B,nickname:"Outro streamer",body:"<script>não executar</script>",removed:false,created_at:now}];
function make(tag="div"){return {tag,className:"",textContent:"",value:"",hidden:false,disabled:false,children:[],attrs:{},events:{},dataset:{},scrollHeight:100,scrollTop:0,clientHeight:100,
 classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this.events[k]=v},focus(){},
 append(...children){for(const child of children){this.children.push(...(child.tag==="fragment"?child.children:[child]));}},
 replaceChildren(...children){this.children=[];this.append(...children);},
 querySelector(sel){return this.children.find(c=>c.className.split(" ").includes(sel.slice(1)))||null;}};}
const $=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
$("tab-community").hidden=true;$("tab-plans").hidden=true;
const roomButtons=["general","help","squad"].map(room=>{const b=make("button");b.dataset.communityRoom=room;return b;});
const doc={hidden:false,createElement:make,createDocumentFragment:()=>make("fragment"),querySelectorAll:()=>roomButtons,addEventListener:(k,fn)=>domEvents[k]=fn};
function getText(n){return [n.textContent,...n.children.map(getText)].join(" ");}
const db={
 from(table){const data={table,filter:{},op:"read",body:null};
 const q={select(){return q},eq(k,v){data.filter[k]=v;return q},order(){return q},limit(){return q},in(k,v){data.filter[k]=v;return q},insert(body){data.op="insert";data.body=body;return q},update(body){data.op="update";data.body=body;return q},maybeSingle(){data.single=true;return q},
  then(resolve,reject){try{
    if(data.op==="insert"){writes.push(data);if(table==="community_messages")messageRows.push({...data.body,sender_id:currentUser,nickname:"Eu",removed:false,created_at:now});return Promise.resolve({data:null,error:null}).then(resolve,reject);}
    if(data.op==="update"){writes.push(data);messageRows=messageRows.map(r=>r.id===data.filter.id?{...r,body:"",removed:true}:r);return Promise.resolve({data:{id:data.filter.id},error:null}).then(resolve,reject);}
    if(table==="community_memberships")return Promise.resolve({data:[{user_id:B,plan:"ultra",verified:true},{user_id:A,plan:"pro",verified:false}].filter(v=>data.filter.user_id.includes(v.user_id)),error:null}).then(resolve,reject);
    let rows=messageRows.filter(v=>!data.filter.room||v.room===data.filter.room);if(data.filter.id)rows=rows.filter(v=>v.id===data.filter.id);
    return Promise.resolve({data:data.single?rows[0]:rows,error:null}).then(resolve,reject);
  }catch(e){return Promise.reject(e).then(resolve,reject);}}
 };return q;},
 channel(){const ch={on(){return ch},subscribe(fn){fn("SUBSCRIBED");return ch}};return ch;},
 removeChannel(){removedChannels++;return Promise.resolve();}
};
const ctx={$,document:doc,window:{NEXLIVE_AUTH:{getCommunityClient:()=>db,getIdentity:async()=>({userId:currentUser})},addEventListener:(k,fn)=>events[k]=fn,confirm:()=>true},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},crypto:{randomUUID:()=>S},
 MutationObserver:class{constructor(fn){observers.push(fn)}observe(){}},
 setTimeout:fn=>{const id=++serial;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),
 setInterval:fn=>{const id=++serial;intervals.set(id,fn);return id;},clearInterval:id=>intervals.delete(id),console};
vm.runInNewContext(code,ctx);
const tick=()=>new Promise(r=>setImmediate(r));
function show(id){$("tab-community").hidden=id!=="community";$("tab-plans").hidden=id!=="plans";observers.forEach(f=>f());}
function buttonByText(root,text){if(root.tag==="button"&&root.textContent===text)return root;for(const n of root.children){const found=buttonByText(n,text);if(found)return found;}}
(async()=>{
 await tick();assert.equal(intervals.size,0);
 show("community");await tick();assert.equal(intervals.size,1);assert.equal($("communityConnection").textContent,"ONLINE");
 assert.match(getText($("communityMessages")),/ULTRA/);assert.match(getText($("communityMessages")),/✓/);
 assert.match(getText($("communityMessages")),/<script>não executar<\/script>/);
 const report=buttonByText($("communityMessages"),"Denunciar");assert.ok(report);report.events.click();assert.equal($("communityReportBox").hidden,false);
 $("communityReportReason").value="spam";await $("communityReportConfirm").events.click();
 assert.equal(writes.at(-1).table,"community_reports");assert.equal(JSON.stringify(writes.at(-1).body),JSON.stringify({message_id:R,reason:"spam"}));
 $("communityInput").value="Olá";$("communityInput").events.input();await $("communityForm").events.submit({preventDefault(){}});
 assert.equal(writes.at(-1).table,"community_messages");assert.equal(JSON.stringify(writes.at(-1).body),JSON.stringify({id:S,room:"general",body:"Olá"}));
 assert.equal($("communityInput").value,"");
 await $("communityRefresh").events.click();await tick();const remove=buttonByText($("communityMessages"),"Apagar");assert.ok(remove);await remove.events.click();assert.equal(writes.at(-1).body.removed,true);
 const mute=buttonByText($("communityMessages"),"Silenciar");assert.ok(mute);mute.events.click();assert.doesNotMatch(getText($("communityMessages")),/Outro streamer/);
 $("communityUnmute").events.click();assert.match(getText($("communityMessages")),/Outro streamer/);
 roomButtons[1].events.click();await tick();assert.equal($("communityRoomTitle").textContent,"# Dicas e ajuda");assert.doesNotMatch(getText($("communityMessages")),/Outro streamer/);
 show("plans");await tick();assert.equal(intervals.size,0);assert.ok(removedChannels>=2);assert.equal($("currentPlan").textContent,"Pro");assert.equal($("currentVerification").textContent,"Perfil não verificado");
 show("community");await tick();doc.hidden=true;domEvents.visibilitychange();assert.equal(intervals.size,0);
 doc.hidden=false;domEvents.visibilitychange();await tick();assert.equal(intervals.size,1);currentUser=null;events["nexlive-auth-user"]({detail:null});
 assert.equal(intervals.size,0);assert.equal($("communitySend").disabled,true);
 console.log("PASS: chat autenticado, salas, selos do servidor, texto sem HTML executável, denúncia, envio, exclusão, silêncio e pausa fora da área.");
})().catch(e=>{console.error(e);process.exitCode=1;});
