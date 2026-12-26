// Run from the repository root: node tests/mobile7.browser.cjs
// Local test only. External requests are blocked, and browser storage is ephemeral.
const assert=require('node:assert/strict');
const { chromium }=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((req,res)=>{let p=new URL(req.url,'http://localhost').pathname;if(p==='/')p='/index.html';const file=path.resolve(root,'.'+p);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.setHeader('Content-Type',MIME[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res)});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 try {
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  let remote=null;
  await ctx.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===base)return route.continue();
   if(url.hostname==='scott-lexus-consultation.vercel.app'&&url.pathname==='/api/sync61'){
    const headers={'Access-Control-Allow-Origin':base,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
    const method=route.request().method();
    if(method==='OPTIONS')return route.fulfill({status:204,headers,body:''});
    if(route.request().headers().authorization!=='Basic '+Buffer.from('scott:demo').toString('base64'))return route.fulfill({status:401,headers,json:{error:'test auth'}});
    if(method==='GET')return route.fulfill({status:200,headers,json:{record:remote}});
    if(method==='POST'){const body=route.request().postDataJSON();if(body.base!==(remote?.revision??null))return route.fulfill({status:409,headers,json:{error:'conflict'}});assert.equal(body.encrypted.format,'sales-ai-encrypted-v1');remote={revision:'test-'+Date.now(),encrypted:body.encrypted,updatedAt:new Date().toISOString()};return route.fulfill({status:200,headers,json:{revision:remote.revision,updatedAt:remote.updatedAt}});}
   }
   return route.abort();
  });
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(base);await p.locator('.header-action').waitFor();await p.locator('.header-action').click();
  await p.locator('#quickNewForm').waitFor();await p.locator('#f_name').fill('虛構測試客戶');await p.locator('#f_model').selectOption('NX');await p.locator('#f_sourceChannel').selectOption('官方 LINE');await p.locator('#quickNewForm input[name=authorized]').check();await p.locator('#quickNewForm button[type=submit]').click();
  await p.waitForFunction(()=>S.clients.length===1);const id=await p.evaluate(()=>S.clients[0].id);
  assert.equal(await p.evaluate(()=>S.clients[0].sourceChannel),'官方 LINE');
  await p.evaluate(id=>quickFollow(id),id);await p.locator('#f_outcome').selectOption('已提供報價');await p.locator('#f_follow').selectOption('7');await p.locator('#quickFollowForm button[type=submit]').click();await p.waitForFunction(()=>S.logs.length===1);assert.equal(await p.evaluate(()=>S.clients[0].stage),'新名單');
  await p.evaluate(id=>startQuote(id),id);await p.locator('#quoteForm').waitFor();await p.getByRole('button',{name:'選擇品牌／車系／車型'}).click();await p.locator('#f_quotePickBrand').selectOption('Lexus');await p.locator('#f_quotePickModelValue').selectOption('NX');await p.locator('#f_quotePickTrimValue').selectOption('p51-lexus-NX');await p.getByRole('button',{name:'帶入報價'}).click();assert.equal(await p.locator('#f_price').inputValue(),'1710000');
  await p.locator('#f_down').fill('300000');await p.locator('#f_rate').fill('2.5');await p.locator('#f_months').fill('60');assert.match(await p.locator('#quoteDockTotal').innerText(),/1,710,000/);
  await p.locator('#f_paymentMode').selectOption('cash');assert.equal(await p.locator('#quoteDockPayment').innerText(),'無貸款');assert.equal(await p.locator('#f_down').isVisible(),false);
  await p.locator('#quoteDockSave').click();await p.waitForFunction(()=>S.quotes.length===1);assert.equal(await p.evaluate(()=>S.quotes[0].paymentMode),'cash');
  await p.reload();await p.waitForFunction(()=>S.clients.length===1&&S.quotes.length===1&&S.logs.length===1);
  // Dual LINE queue: use only the synthetic client and fake timestamps.
  await p.evaluate(()=>{go('home');line8Open()});
  await p.locator('#f_line8Client').selectOption(id);
  const past=await p.evaluate(()=>{const t=new Date(Date.now()-121*60000);return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,16)});
  await p.locator('#f_line8At').fill(past);await p.locator('#line8Consent').check();await p.getByRole('button',{name:'登記待回覆'}).click();
  await p.waitForFunction(()=>S.clients[0].lineFollowup8?.official?.firstAt);
  assert.match(await p.locator('[role=dialog]').innerText(),/已滿 120 分鐘/);
  await p.getByRole('button',{name:'已親自回覆'}).click();
  await p.waitForFunction(()=>S.clients[0].lineFollowup8.official.repliedAt);
  await p.reload();await p.waitForFunction(()=>S.clients[0].lineFollowup8?.official?.repliedAt);
  await p.evaluate(()=>line8Open());assert.match(await p.locator('[role=dialog]').innerText(),/今日已完成回覆/);
  await p.evaluate(()=>closeModal());
  const backup=await p.evaluate(async()=>{const pwd='test-backup-only-2026',cipher=await encrypt31(S,pwd),decoded=await decrypt31(cipher,pwd);let rejected=false;try{await decrypt31(cipher,'wrong-password-test')}catch{rejected=true}return {same:JSON.stringify(S)===JSON.stringify(decoded),rejected}});assert.deepEqual(backup,{same:true,rejected:true});
  // Simulated remote, never the live CRM. Verify an initial encrypted snapshot and re-login.
  await p.evaluate(()=>{go('home');sync61Open()});await p.locator('#sync61Admin').fill('demo');await p.locator('#sync61Pass').fill('test-backup-only-2026');await p.getByRole('button',{name:'登入並比對'}).click();
  await p.waitForFunction(()=>document.getElementById('sync61Status')?.textContent.includes('尚無 6.1 雲端資料'));
  await p.getByRole('button',{name:'首次建立雲端'}).click();await p.waitForFunction(()=>document.getElementById('sync61Status')?.textContent.includes('已同步'));assert.ok(remote?.encrypted?.data);
  await p.evaluate(()=>sync61Logout());await p.locator('#sync61Admin').fill('demo');await p.locator('#sync61Pass').fill('test-backup-only-2026');await p.getByRole('button',{name:'登入並比對'}).click();await p.waitForFunction(()=>document.getElementById('sync61Status')?.textContent.includes('已同步'));
  assert.deepEqual(errors,[]);console.log('Mobile Chromium: quick client, follow-up, quote, local reload, encrypted backup, mock cloud synchronization passed.');
 }finally{await browser.close();server.close();}
}
main().catch(err=>{console.error(err);server.close();process.exitCode=1});
