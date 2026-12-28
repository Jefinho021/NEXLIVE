const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const app=fs.readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8");
const generator=fs.readFileSync(require("node:path").join(__dirname,"setup-native-capture.js"),"utf8");
const source=app.slice(app.indexOf("const nexSceneEditor ="),app.indexOf("function setScene(type)"));
const java=name=>{const mark="fs.writeFileSync(path.join(javaDir, '"+name+".java'), ";const start=generator.indexOf(mark)+mark.length;return JSON.parse(generator.slice(start,generator.indexOf(");\n",start)))};
assert.match(java("NexComposition"),/if \(layout.color.visible\) \{ paint.setColor\(layout.colorFill\); canvas.drawRect\(layout.color.rect\(w,h\),paint\)/);
assert.match(java("NexSceneLayout"),/colorBox=new Box\(0,83,100,17,false\)/);
function init(storage){
  const nodes=new Map(),listeners={};
  const elem=()=>({value:"",hidden:false,checked:false,style:{},dataset:{},children:[],classList:{toggle(){}},
    addEventListener(k,fn){this[k]=fn},setAttribute(){},append(...children){this.children.push(...children)},replaceChildren(){this.children=[]},focus(){this.focused=true}});
  const get=id=>{if(!nodes.has(id))nodes.set(id,elem());return nodes.get(id)};
  const color=Object.assign(elem(),{dataset:{sceneSource:"color"}});
  const ctx={document:{getElementById:get,createElement:elem,querySelector:()=>null,querySelectorAll:()=>[color],addEventListener(){}},
    window:{addEventListener(k,fn){listeners[k]=fn},dispatchEvent(){},confirm:()=>true},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},clearTimeout(){},setTimeout:()=>1,Event:class{}};
  vm.runInNewContext(source+"\nthis.editor=nexSceneEditor",ctx);
  return {editor:ctx.editor,get,color,listeners};
}
const storage=new Map(),a=init(storage);
assert.equal(a.editor.layout().color.visible,false);
a.color.click();assert.equal(a.editor.layout().color.visible,true);assert.equal(a.get("editorSource").value,"color");
a.get("sourceColor").value="#abc123";a.get("sourceColor").input();assert.equal(a.editor.layout().colorFill,"#abc123");
a.get("sourceW").value="40";a.get("sourceW").change();assert.equal(a.editor.layout().color.w,40);
a.get("liveOrientation").value="portrait";a.get("liveOrientation").change();assert.equal(a.editor.layout().color.visible,false);
a.listeners.pagehide();const b=init(storage);assert.equal(b.editor.layout().colorFill,"#abc123");assert.equal(b.editor.layout().color.w,40);
b.get("sourceVisible").checked=false;b.get("editorSource").value="color";b.get("editorSource").change();b.get("sourceVisible").checked=false;b.get("sourceVisible").change();assert.equal(b.editor.layout().color.visible,false);
const raw=JSON.parse(storage.get("nexlive.scenes.v1"));raw.scenes[0].layouts.landscape.colorFill="bad";storage.set("nexlive.scenes.v1",JSON.stringify(raw));assert.equal(init(storage).editor.layout().colorFill,"#231a53");
console.log("PASS: catálogo, camada de cor, geometria, visibilidade, orientação, persistência, cor inválida e ligação ao compositor.");
