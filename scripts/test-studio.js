// Run with Node and Playwright installed: node scripts/test-studio.js
// Uses synthetic video and a mock Android bridge; does not require real media or credentials.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const http=require("node:http"),path=require("node:path"),fs=require("node:fs");
const root=path.join(__dirname,"..");
const server=http.createServer((req,res)=>{
  const name=req.url.split("?")[0]==="/"?"/index.html":req.url.split("?")[0];
  const file=path.join(root,name);
  const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader("content-type",mime[path.extname(file)]||"application/octet-stream");fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
 const origin="http://127.0.0.1:"+server.address().port;
 async function pageFor(native){
   const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(8000);
   const errors=[];page.on("pageerror",e=>{console.error(e.message);errors.push(e.message)});
   await page.route("https://cdn.jsdelivr.net/**",route=>route.fulfill({status:200,contentType:"application/javascript",body:""}));
   await page.addInitScript(isNative=>{
    if(isNative){
     let state={busy:false,live:false,state:"idle",recordState:"idle",mic:75,game:65};
     window.mockCalls=0;window.mockSet=(s)=>Object.assign(state,s);
     window.Capacitor={isNativePlatform:()=>true,Plugins:{NexCapture:{
       listGalleryVideos:async()=>({videos:window.testGallery||[]}),getCaptureStatus:async()=>{window.mockCalls++;return {...state}},
       requestPermissions:async()=>({microphone:"granted",notifications:"granted"}),
       requestCapturePermission:async()=>({granted:true}),
       getOverlayPermission:async()=>({granted:true}),testRecordingPanel:async()=>({visible:true}),
       startCapture:async s=>{window.mockSettings=s;Object.assign(state,{busy:true,state:"recording",recordState:"recording",width:1280,height:720,fps:30,elapsedMs:0});return {...state}},
       pauseCapture:async({paused})=>{state.recordState=paused?"paused":"resumed";return {...state}},
       setMixer:async s=>{Object.assign(state,s);return {...state}},
       stopCapture:async()=>{window.testGallery=[{uri:"content://media/test",name:"Partida.mp4",size:5000}];Object.assign(state,{busy:false,state:"idle",recordState:"saved",filePath:"/test.mp4",galleryUri:"content://media/test"});return {...state}}}}};
    }else{
      navigator.mediaDevices.getDisplayMedia=async()=>{
       const canvas=document.createElement("canvas");canvas.width=320;canvas.height=180;
       const ctx=canvas.getContext("2d");let n=0;
       const tick=setInterval(()=>{ctx.fillStyle=n++%2?"red":"blue";ctx.fillRect(0,0,320,180);},100);
       const stream=canvas.captureStream(10);window.testTrack=stream.getVideoTracks()[0];const stop=window.testTrack.stop.bind(window.testTrack);window.testTrack.stop=()=>{clearInterval(tick);stop();};return stream;
      };
    }
   },native);
   await page.goto(origin);
   // Bypass auth visually only inside this isolated test page; application auth is never changed.
   await page.evaluate(()=>{document.getElementById("authGate").hidden=true;});
   await page.locator("#btn-scenes").click();
   await page.locator("#sourceCatalog summary").click();
   await page.locator('[data-scene-source="color"]').click();
   assert.equal(await page.inputValue("#editorSource"),"color");
   await page.locator("#btn-record").click();
   return {page,errors};
 }
 try{
  const {page,errors}=await pageFor(false);
  await page.selectOption("#recordProfile","light");
  assert.equal(await page.inputValue("#recordQuality"),"480");
  assert.equal(await page.inputValue("#recordBitrate"),"1800");
  await page.selectOption("#recordAudio","none");
  await page.click("#prepareRecord");await page.waitForFunction(()=>!document.querySelector("#recordBtn").disabled);
  await page.click("#cancelRecord");assert.equal(await page.evaluate(()=>window.testTrack.readyState),"ended");
  await page.click("#prepareRecord");await page.waitForFunction(()=>!document.querySelector("#recordBtn").disabled);
  await page.click("#recordBtn");await page.waitForTimeout(600);
  await page.click("#pauseRecord");assert.equal(await page.locator("#recordState").textContent(),"PAUSADO");
  await page.evaluate(()=>{const t=window.testTrack;t.stop();t.dispatchEvent(new Event("ended"));});
  await page.waitForFunction(()=>document.querySelector("#recordState").textContent==="SALVO");
  await page.waitForFunction(()=>document.querySelector(".record-item[data-persisted=yes]"));
  await page.reload();await page.waitForFunction(()=>document.querySelectorAll(".record-item").length===1);
  await page.waitForTimeout(500);assert.equal(await page.locator(".record-item").count(),1);
  assert.deepEqual(errors,[]);await page.close();
  const result=await pageFor(true),p=result.page;
  await p.selectOption("#recordProfile","smooth");
  await p.click("#prepareRecord");await p.waitForFunction(()=>!document.querySelector("#recordBtn").disabled);
  await p.click("#recordBtn");await p.waitForFunction(()=>document.querySelector("#recordState").textContent==="GRAVANDO");
  assert.equal(await p.evaluate(()=>window.mockSettings.fps),60);
  assert.equal(await p.evaluate(()=>window.mockSettings.bitrate),5000);
  await p.click("#pauseRecord");await p.waitForFunction(()=>document.querySelector("#recordState").textContent==="PAUSADO");
  await p.click("#pauseRecord");await p.waitForFunction(()=>document.querySelector("#recordState").textContent==="GRAVANDO");
  const before=await p.evaluate(()=>window.mockCalls);await p.waitForTimeout(1700);const after=await p.evaluate(()=>window.mockCalls);
  assert.ok(after-before<=3,"duplicate native polling");
  await p.click("#stopRecord");await p.waitForFunction(()=>document.querySelector("#recordState").textContent==="SALVO");
  assert.equal(await p.locator(".record-item").count(),1);await p.evaluate(()=>{window.testGallery=[{uri:"content://media/test",name:"Partida.mp4",size:5000},{uri:"content://media/test",name:"Repetido.mp4",size:5000},{uri:"content://media/2",name:"Replay.mp4",size:1200}]});
  await p.click("#refreshGallery");await p.waitForFunction(()=>document.querySelectorAll(".record-item").length===2);
  await p.click("#refreshGallery");assert.equal(await p.locator(".record-item").count(),2);assert.deepEqual(result.errors,[]);
  console.log("PASS: perfis, cancelamento, captura sintética, pausa/finalização, IndexedDB sem duplicação, bridge Android simulada e polling único.");
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
