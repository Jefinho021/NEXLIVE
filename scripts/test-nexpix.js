const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const app=fs.readFileSync(path.join(__dirname,"../app.js"),"utf8");
const html=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
const ctx={};vm.runInNewContext(app.slice(app.indexOf("// NEXPIX: integer cents"),app.indexOf("// Visual scene editor"))+"\nthis.split=nexPixSplit;this.parse=nexPixCents;",ctx);
for(const [amount,cents,fee,net] of [["0.01",1,0,1],["0.25",25,1,24],["1",100,2,98],["5",500,10,490],["5,25",525,11,514],["50",5000,100,4900],["10000",1000000,20000,980000]]){
  assert.equal(JSON.stringify(ctx.split(amount)),JSON.stringify({amount:cents,fee,net}));
}
for(const invalid of ["0","-1","1.001","1e2","Infinity","10000.01","",null])assert.equal(ctx.split(invalid),null);
for(const id of ["pagnovoStatement","pagnovoTransactions","pagnovoApplyFee","pagnovoHistoryNext","pagnovoBlocked","pagnovoReserve","demoWithdrawAmount","withdrawRequest"])assert.ok(html.includes('id="'+id+'"'),id);
const ts=fs.readFileSync(path.join(__dirname,"../supabase/functions/nexpix/index.ts"),"utf8").replace(/^import QRCode.*\n/,"");
const transform=require("node:module").stripTypeScriptTypes;
if(!transform){console.log("PASS: taxa e controles locais. Use Node 24 para testes da API mockada.");process.exit(0);}
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",seller="33333333-3333-4333-8333-333333333333",reference="44444444-4444-4444-8444-444444444444";
const env={SUPABASE_URL:"https://auth.example",SUPABASE_ANON_KEY:"fake-anon",PAGNOVO_TEST_SECRET:"sk_test_mock_only",PAGNOVO_TEST_SELLERS:JSON.stringify({[owner]:seller}),PAGNOVO_TEST_PAYER:JSON.stringify({name:"Comprador Teste",email:"teste@example.com",cpf:"12345678909",phone:"11999999999"})};
let handler,calls=[],state="PENDING",created=false,fee=1,fail=false;
const respond=(value,status=200)=>Response.json(value,{status});
const transaction=()=>({externalId:"nex-test-"+reference,subAccountId:seller,amount:500,currency:"BRL",method:"PIX",status:state,amountSeller:490,pixCode:"FICTITIOUS_TEST_CODE",payerDocument:"PRIVATE_MOCK_DATA",payerFullName:"PRIVATE_MOCK_NAME"});
const sandbox={
 Response,Request,AbortSignal,btoa,console,QRCode:{toDataURL:async()=>"data:image/png;base64,AAAA"},
 Deno:{env:{get:k=>env[k]},serve:fn=>handler=fn},
 fetch:async(url,opts)=>{
   calls.push([url,opts.method||"GET",opts.body]);
   if(url.startsWith(env.SUPABASE_URL))return respond({id:opts.headers.authorization==="Bearer other"?other:owner});
   const sub="/v2/sub-accounts/"+seller;
   assert.ok(url.startsWith("https://api.pagnovo.com"));
   if(url.endsWith(sub+"/fees")){assert.equal(opts.method,"PATCH");assert.deepEqual(JSON.parse(opts.body),{PIX:{percent:2,fixedAmount:0}});fee=2;return respond({id:seller,fees:{PIX:{percent:fee,fixedAmount:0}}});}
   if(url.endsWith(sub))return respond({id:seller,status:"APPROVED",fees:{PIX:{percent:fee,fixedAmount:0}},document:"PRIVATE_MOCK_DATA"});
   if(url.endsWith(sub+"/balance"))return respond({id:seller,currency:"BRL",available:1000,pending:200,blocked:50,reserve:10});
   if(url.includes(sub+"/statement?"))return respond({result:[{amount:-50,fee:0,balanceAfter:1000,operationType:"WITHDRAW",balanceType:"AVAILABLE",createdAt:"2026-12-28T12:00:00Z",description:"PRIVATE_MOCK_DATA"}],totalCount:1,page:0,limit:20});
   if(url.includes(sub+"/transactions?"))return respond({result:[{...transaction(),createdAt:"2026-12-28T12:00:00Z"}],totalCount:1,page:0,limit:20});
   if(url.includes("/transactions/nex-test-"))return created?respond(transaction()):respond({},404);
   if(url.endsWith("/transactions/v2/purchase")){if(fail)return respond({message:"Pix indisponível para esta conta"},400);created=true;return respond(transaction());}
   throw new Error("Unmocked route");
 }
};
vm.runInNewContext(transform(ts,{mode:"transform"}),sandbox);
async function call(body,token="owner",expected=200){
  const r=await handler(new Request("https://function.example",{method:"POST",headers:token?{authorization:"Bearer "+token}:{},body:JSON.stringify(body)}));
  assert.equal(r.status,expected,await r.clone().text());const data=await r.json();assert.ok(!JSON.stringify(data).includes("PRIVATE_MOCK"));return data;
}
(async()=>{
 await call({action:"balance"},null,401);
 await call({action:"balance"},"other",403);
 await call({action:"withdraw",amount:1},"owner",400);
 await call({action:"statement",page:-1},"owner",400);
 env.PAGNOVO_TEST_SECRET="sk_live_mock_only";await call({action:"balance"},"owner",503);env.PAGNOVO_TEST_SECRET="sk_test_mock_only";
 assert.equal((await call({action:"diagnose"})).pixFee.percent,1);
 assert.equal((await call({action:"applyTestFee",percent:99,subAccountId:other})).pixFee.percent,2);
 assert.equal((await call({action:"balance",subAccountId:other})).blocked,50);
 assert.equal((await call({action:"statement"})).entries[0].amount,-50);
 assert.equal((await call({action:"transactions"})).entries[0].requestId,reference);
 fail=true;assert.equal((await call({action:"create",requestId:reference,amount:500},"owner",409)).code,"PIX_UNAVAILABLE");
 fail=false;assert.equal((await call({action:"create",requestId:reference,amount:500})).transaction.pixCode,"FICTITIOUS_TEST_CODE");
 const posts=calls.filter(x=>x[1]==="POST").length;
 await call({action:"create",requestId:reference,amount:500});assert.equal(calls.filter(x=>x[1]==="POST").length,posts);
 state="APPROVED";assert.equal((await call({action:"status",requestId:reference})).transaction.pixCode,"");
 assert.ok(!calls.some(x=>x[0].includes(other)));
 console.log("PASS: 2% centavos, autenticação, isolamento por subconta, recusa de produção/saque, taxa Sandbox fixa, extrato, remoção de dados pessoais, Pix bloqueado e reutilização de referência.");
})().catch(e=>{console.error(e);process.exitCode=1;});
