// Run: node --test tests/line-import7.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','line-import7.js'),'utf8');
test('LINE import UI and persistence flow, synthetic data only',()=>{
 const sample=['【購車需求｜同意提供】','意向車系：NX','預算：200 萬以內','用途：家庭出遊','換購：有舊車需換購','購車時間：一個月內','我同意將上述需求透過本 LINE 聊天室提供給洪聖家，供購車諮詢及後續聯繫使用。'].join('\n');
 const clone=x=>JSON.parse(JSON.stringify(x));
 const baseline={clients:[],logs:[],tasks:[],quotes:[{id:'preserve'}],settings:{goal:6}};
 let saved=JSON.stringify(baseline),fail=false,seq=0,renders=0,detailId='',toastText='',nodes={};
 const window={},$=id=>nodes[id]??null,e=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'),panel=x=>x,btn=(a,b)=>a+' '+b,sel=(a,b)=>{nodes['f_'+b]={value:''};return a},field=(a,b)=>{nodes['f_'+b]={value:''};return a},uid=()=>String(++seq),today=()=> '2026-12-16',addDays=n=>'2026-12-'+(16+n),render=()=>{renders++},modal=(title,body)=>{if(body.includes('line7Raw'))nodes={line7Raw:{value:''},line7Error:{textContent:''}};if(body.includes('line7Authorized')){nodes.line7Authorized={checked:false};nodes.line7Error={textContent:''}}},closeModal=()=>{nodes={}},toast=s=>{toastText=s},detail=id=>{detailId=id};
 const env={home:()=> 'home',more:()=> 'more',S:clone(baseline),window,$,e,panel,btn,sel,field,uid,today,addDays,render,modal,KEY:'test-only',blank:()=>clone(baseline),normalize:x=>x,localStorage:{getItem:()=>saved},save:()=>{if(fail)return false;saved=JSON.stringify(env.S);return true},closeModal,toast,detail};
 vm.runInNewContext(source,env,{timeout:1000});
 function open(raw=sample){window.line7Open();nodes.line7Raw.value=raw;window.line7Preview()}
 function submit({id='',name='',consent=true}={}){nodes.f_line7Existing.value=id;nodes.f_line7Name.value=name;nodes.line7Authorized.checked=consent;window.line7Commit()}
 assert.ok(env.home().includes('home')&&env.more().includes('more')&&!env.home().includes('LINE')&&env.more().includes('LINE'));
 open('一般聊天');assert.ok(nodes.line7Error.textContent);
 open();submit({name:'測試客戶',consent:false});assert.equal(env.S.clients.length,0);assert.ok(nodes.line7Error.textContent);
 submit({name:'測試客戶'});assert.equal(env.S.clients.length,1);assert.equal(env.S.tasks.length,1);assert.equal(env.S.logs.length,1);
 assert.equal(env.S.quotes[0].id,'preserve');assert.equal(env.S.settings.goal,6);
 const id=env.S.clients[0].id;assert.equal(env.S.clients[0].priority,'A 高意願');assert.equal(env.S.tasks[0].date,'2026-12-17');assert.equal(detailId,id);
 assert.equal(env.S.logs[0].crmAuthorizationBasis,'operator_confirmed');assert.ok(Date.parse(env.S.logs[0].crmAuthorizationVerifiedAt));
 open();submit({id});assert.equal(env.S.logs.length,1);assert.ok(nodes.line7Error.textContent.includes('未重複'));
 open();submit({name:'測試客戶'});assert.equal(env.S.clients.length,1);assert.ok(nodes.line7Error.textContent.includes('相同稱呼'));
 open(sample.replace('200 萬','250 萬'));submit({id});assert.equal(env.S.clients[0].budget,2000000);assert.equal(env.S.logs.length,2);assert.equal(env.S.tasks.length,1);
 env.S.clients[0].crmContact='stop';saved=JSON.stringify(env.S);open(sample.replace('200 萬','300 萬'));submit({id});assert.equal(env.S.logs.length,2);assert.ok(nodes.line7Error.textContent.includes('停止聯絡'));
 open();fail=true;submit({name:'另一位測試客戶'});assert.equal(env.S.clients.length,1);assert.ok(nodes.line7Error.textContent.includes('儲存失敗'));fail=false;
 open();const old=saved;saved=JSON.stringify({...env.S,settings:{goal:7}});submit({name:'另一位測試客戶'});assert.equal(env.S.clients.length,1);assert.ok(nodes.line7Error.textContent.includes('重新載入'));saved=old;
 assert.ok(renders>=3&&toastText.includes('已匯入'));
});
