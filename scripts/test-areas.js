const assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs"),vm=require("node:vm");
const html=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
const app=fs.readFileSync(path.join(__dirname,"../app.js"),"utf8");
assert.doesNotMatch(html+app,/nexpix|pagnovo|tab-pix|demoWallet|\bpix\b/i);
const expected={
 "tab-record":["prepareRecord","recordBtn","pauseRecord","stopRecord","recordLibrary"],
 "tab-lives":["server","streamKey","startLive","liveQuickState","customDestinationList"],
 "tab-scenes":["sceneStudio","sceneApply","liveFacecam","overlayFile","overlayAlert"],
 "tab-link":["lanHostCode","lanGuestCode","createRoom","joinRoom"],
 "tab-monitor":["micVolume","gameVolume","liveActualFps","thermalState","liveState"],
 "tab-chat":["chatConnect","chatMessages"],
 "tab-community":["communityMessages","communityForm","communitySend"],
 "tab-creator":["creatorProfileList","creatorCheckLive","creatorReportList"],
 "tab-pet":["toggleNexPet","nexPetSize","nexBongoLive"],
 "tab-ai":["nexAiForm","nexAiChat"]
};
const tabs=[...html.matchAll(/<button[^>]*class="main-tab[^"]*"[^>]*data-tab="([^"]+)"/g)].map(x=>x[1]);
const panels=[...html.matchAll(/<section[^>]*class="tab-panel[^"]*"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
assert.ok(!html.includes("tab-plans"),"Planos removidos");
assert.equal(tabs.length,10);assert.equal(panels.length,10);
assert.ok(!/class="quick-(?:actions|card|icon)\b/.test(html),"Os atalhos duplicados não devem aparecer na tela inicial");
assert.ok(html.includes('href="#studioMenu"')&&html.includes('id="studioMenu"'),"Menu Áreas deve continuar acessível");
assert.ok(panels.find(x=>x[1]==="tab-lives")[2].includes("Multistream · Destinos"),"Multistream deve continuar em Lives");
assert.deepEqual(new Set(tabs),new Set(Object.keys(expected)));
for(const [id,ids] of Object.entries(expected)){
 const panel=panels.find(x=>x[1]===id);assert.ok(panel,id);
 for(const control of ids)assert.ok(panel[2].includes('id="'+control+'"'),id+" missing "+control);
}
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length,"Duplicate IDs");
for(const [,id] of html.matchAll(/\bdata-open-tab="([^"]+)"/g))assert.ok(tabs.includes(id),id+" invalid shortcut");
for(const [,id] of html.matchAll(/\baria-controls="([^"]+)"/g))assert.ok(ids.includes(id),id+" invalid reference");
function item(id,tab){
 return {id,dataset:tab?{tab:id}:{},hidden:false,attrs:{},events:{},classList:{toggle(_,on){this.active=on}},
 addEventListener(k,fn){this.events[k]=fn},setAttribute(k,v){this.attrs[k]=v},focus(){this.focused=true},querySelector(){return null},scrollIntoView(){this.scrolled=true}};
}
const tabNodes=tabs.map(id=>item(id,true)),panelNodes=panels.map(x=>item(x[1],false)),doc={
 querySelectorAll:s=>s===".main-tab"?tabNodes:panelNodes
};
const source=app.slice(app.indexOf("const nexAreas ="),app.indexOf("// NEXLINK native Wi-Fi guest:"));
const ctx={document:doc,window:{matchMedia:()=>({matches:false})}};
vm.runInNewContext(source+"\nthis.nav=nexAreas;",ctx);
for(const id of tabs){assert.ok(ctx.nav.activate(id,{scroll:true}));assert.equal(panelNodes.filter(x=>!x.hidden).length,1);assert.equal(panelNodes.find(x=>!x.hidden).id,id);assert.equal(tabNodes.filter(x=>x.tabIndex===0).length,1);}
assert.equal(ctx.nav.activate("missing"),false);
tabNodes[0].events.keydown({key:"End",preventDefault(){}});
assert.equal(panelNodes.find(x=>!x.hidden).id,tabs.at(-1));
assert.ok(tabNodes.at(-1).focused);
console.log("PASS: dez áreas, IDs sem duplicação, atalhos válidos, controles no painel correto e navegação/teclado.");
