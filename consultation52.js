/* 5.2: authenticated, read-only consultation import. No credentials are persisted. */
(()=>{
'use strict';
const ADMIN='https://scott-lexus-consultation.vercel.app/api/admin';
const HEAD=['收件時間','姓名','聯絡方式','車款','預算','購車時間','分級','用車需求','重視項目','服務','備註','進度','聯繫紀錄'];
const previous={home,more,clients};
let busy=false, os6ConsultLast='';window.os6ConsultSummary=()=>({last:os6ConsultLast});
function parseCSV(raw){
 const s=String(raw).replace(/^\uFEFF/,'');let rows=[],row=[],v='',quoted=false,closed=false;
 for(let i=0;i<s.length;i++){let c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){v+='"';i++}else{quoted=false;closed=true}}else v+=c;continue}
 if(c==='"'&&!v&&!closed){quoted=true;continue}
 if(c===','){row.push(v);v='';closed=false;continue}
 if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(v);rows.push(row);row=[];v='';closed=false;continue}
 if(closed||c==='"')throw Error('CSV 格式不正確');v+=c}
 if(quoted)throw Error('CSV 格式不完整');if(v||row.length||closed){row.push(v);rows.push(row)}
 if(!rows.length||JSON.stringify(rows[0])!==JSON.stringify(HEAD))throw Error('請使用 SCOTT 私人後台匯出的 13 欄 CSV');
 return rows.slice(1).filter(r=>r.some(Boolean)).map(r=>{if(r.length!==13||!r[1].trim()||!r[2].trim()||!Number.isFinite(Date.parse(r[0])))throw Error('名單格式異常，未匯入資料');return r});
}
const unquote=v=>String(v??'').replace(/^'(?=[\s]*[=+\-@])/,'');
const contactKey=s=>{let v=unquote(s).trim().toLowerCase();if(/^[\d+\s()-]+$/.test(v)){v=v.replace(/[\s()-]/g,'');if(v.startsWith('+886'))v='0'+v.slice(4);else if(v.startsWith('886'))v='0'+v.slice(3)}return v};
async function rowKey(row){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(row.slice(0,3).map(unquote))));return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')}
function makeClient(row,key){
 const [at,name,contact,car,budget,timing,rank,use,priority,service,notes,status,follow]=row.map(unquote);
 const stage=({'待聯繫':'新名單','已聯繫':'需求確認','已安排試乘':'預約試乘','已報價':'已報價','已成交':'已成交','已交車':'已交車','暫緩':'暫緩／流失'})[status]||'新名單';
 const first=car.split('、')[0].trim(),model=models.includes(first)?first:'未定';
 return {id:'consult_'+key,name,phone:/^[\d+\s()-]{7,25}$/.test(contact)?contact:'',model,trim:'',source:'社群／網路',use,budget:'',priority:rank==='A'?priorities[0]:rank==='B'?priorities[1]:priorities[2],stage,prob:['已成交','已交車'].includes(stage)?100:0,created:day(new Date(at)),next:['已成交','已交車','暫緩／流失'].includes(stage)?'':today(),purchase:'',notes:['來源：SCOTT 線上購車諮詢','收件時間：'+at,'原始聯絡方式：'+contact,'意向車款：'+car,'預算區間：'+budget,'預計購車時間：'+timing,'表單分級：'+rank,'重視項目：'+priority,'希望服務：'+service,'客戶備註：'+notes,'後台進度：'+status,'後台聯繫紀錄：'+follow].join('\n'),crmContact:'service',crmConsentNote:'線上表單僅同意本次購車諮詢聯絡，非其他行銷。收件 '+at,crmConsultationKey:key,crmConsultationContact:contact,crmConsultationReceivedAt:at};
}
async function request(url,auth){let r=await fetch(url,{method:'GET',headers:{Authorization:auth},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(r.status===401)throw Error('私人後台密碼不正確');if(!r.ok)throw Error('後台回應 '+r.status);return r.text()}
async function readAll(pw){
 let auth='Basic '+btoa(String.fromCharCode(...new TextEncoder().encode('scott:'+pw))),cursor='',seen=new Set(),rows=[];
 for(let i=0;i<100;i++){let q=cursor?'&cursor='+encodeURIComponent(cursor):'';rows.push(...parseCSV(await request(ADMIN+'?export=csv'+q,auth)));
 let html=await request(ADMIN+(cursor?'?cursor='+encodeURIComponent(cursor):''),auth),m=html.match(/href="\?cursor=([^"\s]+)"/);
 if(!m)return rows;cursor=decodeURIComponent(m[1].replace(/&amp;/g,'&'));if(seen.has(cursor))throw Error('後台分頁重複');seen.add(cursor)}
 throw Error('超過 5000 筆匯入上限，請分批使用 CSV');
}
function status(msg){let n=$('consultStatus52');if(n)n.textContent=msg}
function lock(v){busy=v;for(let id of ['consultSync52','consultFile52']){let n=$(id);if(n)n.disabled=v}}
async function run(mode){
 if(busy)return;let input=$('consultPass52'),file=$('consultCsv52'),pw=input?.value||'';if(input)input.value='';
 if(mode==='online'&&!pw){status('請輸入私人後台目前密碼');return}if(mode==='file'&&!file?.files?.[0]){status('請選擇 CSV 檔案');return}
 lock(true);status('讀取與檢查中…');
 try{
 const snapshot=localStorage.getItem(KEY),initial=JSON.stringify(S);
 if(snapshot!==null&&JSON.stringify(normalize(JSON.parse(snapshot)))!==JSON.stringify(normalize(S)))throw Error('其他視窗的資料可能較新，請重新開啟工作台');
 let rows;if(mode==='online'){rows=await readAll(pw);pw=''}else{if(file.files[0].size>15*1024*1024)throw Error('CSV 檔案過大');rows=parseCSV(await file.files[0].text())}
 let keys=new Set(S.clients.flatMap(c=>[c.id,c.crmConsultationKey]).filter(Boolean)),contacts=new Set(S.clients.flatMap(c=>[c.phone,c.crmConsultationContact]).map(contactKey).filter(Boolean)),names=new Set(S.clients.filter(c=>!c.phone&&!c.crmConsultationContact).map(c=>String(c.name||'').trim().toLowerCase())),added=[],repeat=0,conflicts=0;
 for(let row of rows){let key=await rowKey(row),contact=contactKey(row[2]);if(keys.has(key)||keys.has('consult_'+key)){repeat++;continue}if(contacts.has(contact)||names.has(unquote(row[1]).trim().toLowerCase())){conflicts++;continue}let c=makeClient(row,key);added.push(c);keys.add(key);contacts.add(contact)}
 if(!$('consultStatus52'))return;if(snapshot!==localStorage.getItem(KEY)||initial!==JSON.stringify(S))throw Error('同步期間資料變更，請重新整理再試');
 if(added.length){let before=S;S={...S,clients:[...S.clients,...added]};if(!save()){S=before;throw Error('儲存失敗，未匯入')}render()}
 os6ConsultLast=new Date().toISOString();if(page==='home')render();status('完成：新增 '+added.length+' 筆；已匯入 '+repeat+' 筆；可能重複 '+conflicts+' 筆（略過，不覆蓋）。');if(file)file.value='';
 }catch(err){status('未完成：'+(err instanceof TypeError?'連線或瀏覽器權限失敗，可使用 CSV 備用匯入。':String(err.message||err)))}finally{pw='';lock(false)}
}
window.consult52Open=function(){modal('線上購車諮詢名單','<p class="muted">只新增到此裝置，不覆蓋既有客戶、報價或追蹤紀錄。可能重複的客戶會略過，請至私人後台確認。</p><div class="field"><label for="consultPass52">私人後台密碼（不儲存）</label><input id="consultPass52" type="password" autocomplete="off" placeholder="輸入 scott 目前密碼"></div><button type="button" class="btn" id="consultSync52">同步線上名單</button><p><a href="'+ADMIN+'" target="_blank" rel="noopener noreferrer">開啟私人後台</a> · <a href="'+ADMIN+'?export=csv" target="_blank" rel="noopener noreferrer">下載本頁 CSV</a></p><div class="field"><label for="consultCsv52">備用 CSV 匯入</label><input id="consultCsv52" type="file" accept=".csv,text/csv"></div><button type="button" class="btn outline" id="consultFile52">匯入 CSV（只新增）</button><p id="consultStatus52" role="status" class="muted" style="white-space:pre-wrap"></p><div class="note">名單為單向匯入，本機資料不會回寫雲端；跨裝置請使用原有加密備份。客戶只同意本次購車諮詢，不代表同意行銷。</div>');$('consultSync52').onclick=()=>run('online');$('consultFile52').onclick=()=>run('file');lock(busy)};
const link=()=>panel('<div class="row"><div><h3>線上購車諮詢 · 5.2</h3><p class="muted">私人名單同步／CSV 備援 · 只新增</p></div>'+btn('同步客戶','consult52Open()','')+'</div>');
home=()=>link()+previous.home();more=()=>link()+previous.more();clients=()=>link()+previous.clients();render();
})();

/* 5.3: local-first public lead radar. No personal contact collection or automatic outreach. */
(()=>{
'use strict';
const storage='scott-sales-ai-radar-v1', allowed=['待處理','已查看','已回覆','已同意接洽','已結案'];
const prior={home,more,render};
const str=(v,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
function urlFor(s){
 try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
 const h=u.hostname.toLowerCase(),domains=['threads.net','threads.com','mobile01.com','dcard.tw','ptt.cc','facebook.com','instagram.com','8891.com.tw'];
 if(!domains.some(d=>h===d||h.endsWith('.'+d)))return '';
 u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|igshid|igsh)$/i.test(k))u.searchParams.delete(k);
 return u.href;}catch{return ''}
}
function clean(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return null;
 const url=urlFor(x.url),model=str(x.model,80),summary=str(x.summary,1000),posted=str(x.posted,80),platform=str(x.platform,40);
 if(!url||!model||!summary||!platform||!posted||!Number.isFinite(Date.parse(posted))||Date.parse(posted)>Date.now()+300000)return null;
 const score=Number(x.score);if(!Number.isFinite(score)||score<0||score>100)return null;
 return {url,model,summary,posted,platform,region:str(x.region,80),score:Math.round(score),reply:str(x.reply,1000),status:allowed.includes(x.status)?x.status:allowed[0]};
}
function load(){let raw=localStorage.getItem(storage);if(raw===null)return [];let data=JSON.parse(raw);if(!Array.isArray(data))throw Error('雷達儲存格式異常');return data.map(clean).filter(Boolean);}
function saveRadar(data){localStorage.setItem(storage,JSON.stringify(data))}
function readRadar(){try{return display54()}catch{return []}}

let rendered54=[],cloud54=[],cloudKey54='',cloudUrl54='',cloudBusy54=false,cloudAt54='',cloudError54='';
const endpointKey54='scott-radar54-endpoint';
function endpoint54(v){try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='script.google.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)?u.href:''}catch{return ''}}
function remembered54(){try{return endpoint54(localStorage.getItem(endpointKey54)||'')}catch{return ''}}
function display54(){const m=new Map(load().map(x=>[x.url,x]));for(const x of cloud54)m.set(x.url,x);return [...m.values()]}
window.os6RadarSummary=()=>{try{const items=display54();return {available:true,pending:items.filter(x=>x.status===allowed[0]).length,high:items.filter(x=>x.score>=80&&x.status!=='已結案').length,connected:!!cloudKey54,last:cloudAt54||''}}catch{return {available:false,connected:!!cloudKey54,last:cloudAt54||''}}};
function cloudPanel54(){
 const connected=!!cloudKey54, last=cloudAt54?new Date(cloudAt54).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'尚未成功同步';
 return sec('私人雲端同步 · 5.4')+panel('<p class="muted">'+(connected?'已登入 · 開啟期間每 3 分鐘同步':'尚未連接；本機功能仍可使用')+'</p><p class="muted">最後成功同步：'+e(last)+'</p>'+(cloudError54?'<p role="status">'+e(cloudError54)+'</p>':'')+(connected?btn('立即同步','radarRefresh54(true)','')+btn('登出雲端','radarLogout54()','outline'):'<div class="field"><label for="radarEndpoint54">Apps Script 部署網址（/exec）</label><input id="radarEndpoint54" type="url" autocomplete="off" value="'+e(remembered54())+'"></div><div class="field"><label for="radarKey54">私人同步金鑰（不儲存）</label><input id="radarKey54" type="password" autocomplete="off"></div>'+btn('連接並同步','radarLogin54()','')+'<p class="muted">首次需在私人商機試算表部署接口。金鑰只保留於目前開啟的頁面。</p>'));
}
async function call54(action,extra={},key=cloudKey54,url=cloudUrl54){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
 try{
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,key,...extra}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctl.signal});
  if(!r.ok)throw Error('接口回應 '+r.status);
  const x=await r.json();if(!x.ok)throw Error(({UNAUTHORIZED:'金鑰錯誤或已更換',CONFLICT:'其他裝置已更新，請同步後再試',NOT_UNIQUE:'雲端原文網址不存在或重複',BUSY:'雲端忙碌，請重試',SERVER_ERROR:'雲端接口錯誤',POST_REQUIRED:'接口部署錯誤'})[x.error]||'雲端拒絕操作');
  return x;
 }finally{clearTimeout(timer)}
}
function apply54(x){
 if(!Array.isArray(x.items)||x.items.length>10000)throw Error('雲端資料格式錯誤');
 const items=x.items.map(raw=>{const v=clean(raw);return v?{...v,cloudRawUrl:raw.url,score_reason:str(raw.score_reason,400),detected_at:str(raw.detected_at,80)}:null});
 if(items.some(v=>!v))throw Error('雲端含無效資料；本機紀錄未改動');
 const urls=new Set();for(const v of items){if(urls.has(v.url))throw Error('雲端有重複原文，請先在試算表確認');urls.add(v.url)}
 cloud54=items;cloudAt54=x.synced_at||new Date().toISOString();cloudError54='';
}
function redraw54(force=false){
 if(!['home','more','radar53'].includes(page))return;
 if(!force&&page==='radar53'&&($('radarInput53')?.value||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)))return;
 render();
}
window.radarLogin54=async()=>{
 if(cloudBusy54)return;
 const url=endpoint54($('radarEndpoint54')?.value||''),key=$('radarKey54')?.value.trim()||'';
 if(!url||!/^[a-fA-F0-9]{64}$/.test(key)){toast('請輸入正確的 /exec 網址及 64 字元金鑰');return}
 cloudBusy54=true;try{
  apply54(await call54('list',{},key,url));cloudKey54=key;cloudUrl54=url;
  try{localStorage.setItem(endpointKey54,url)}catch{}
  redraw54(true);toast('雲端同步成功');
 }catch(err){toast('連線失敗：'+err.message)}finally{cloudBusy54=false}
};
window.radarRefresh54=async(manual=false)=>{
 if(!cloudKey54||cloudBusy54)return;
 cloudBusy54=true;try{apply54(await call54('list'));redraw54();if(manual)toast('已同步 '+cloud54.length+' 筆雲端商機')}
 catch(err){cloudError54='同步失敗：'+err.message;redraw54();if(manual)toast(cloudError54)}finally{cloudBusy54=false}
};
window.radarLogout54=()=>{if(cloudBusy54){toast('同步中，請稍後操作');return}cloud54=[];cloudKey54='';cloudUrl54='';cloudAt54='';cloudError54='';redraw54(true)};
async function status54(item,status){
 if(cloudBusy54){toast('同步中，請重試');redraw54(true);return}
 cloudBusy54=true;try{
  await call54('status',{url:item.cloudRawUrl,status,expected:item.status});
  item.status=status;
  try{apply54(await call54('list'));toast('雲端進度已更新')}catch(err){cloudError54='進度已寫入；重新讀取失敗：'+err.message;toast(cloudError54)}
 }catch(err){cloudError54=err.message;toast(err.message)}finally{cloudBusy54=false;redraw54(true)}
}
setInterval(()=>{if(!document.hidden)window.radarRefresh54()},180000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.radarRefresh54()});

function link(){const items=readRadar(),fresh=items.filter(x=>x.status===allowed[0]).length;return panel('<div class="row"><div><h3>智慧商機雷達</h3><p class="muted">公開購車需求 · 待處理 '+fresh+' 筆 · 不併入客戶資料</p></div>'+btn('開啟雷達',"go('radar53')",'')+'</div>')}
function radar(){
 let items;try{items=display54()}catch{return '<h1 class="sectiontitle">智慧商機雷達</h1>'+panel('本機雷達資料無法讀取；原資料未覆寫。')}
 items.sort((a,b)=>b.score-a.score||Date.parse(b.posted)-Date.parse(a.posted));rendered54=items;
 return '<h1 class="sectiontitle">智慧商機雷達</h1><p class="sub">ChatGPT 定期偵測公開商機；登入後同步私人雲端資料庫，本機 JSON 匯入仍保留。</p><div class="grid">'+stat('待處理',items.filter(x=>x.status===allowed[0]).length)+stat('高意願（80 分以上）',items.filter(x=>x.score>=80&&x.status!=='已結案').length)+'</div>'+cloudPanel54()+sec('匯入偵測結果')+panel('<div class="field"><label for="radarInput53">貼上通知的 JSON</label><textarea id="radarInput53" placeholder="貼上完整 JSON 陣列"></textarea></div><button class="btn" onclick="radarImport53()">匯入／去重</button><p id="radarMsg53" class="muted" role="status"></p>')+sec('商機清單')+panel(items.map((x,i)=>'<div class="item"><div class="row"><strong>'+e(x.model)+'</strong><span class="pill '+(x.score>=80?'hot':'')+'">'+x.score+' 分</span></div><p>'+e([x.platform,x.posted,x.region].filter(Boolean).join(' · '))+'</p><p>'+e(x.summary)+'</p>'+(x.cloudRawUrl?'<p class="muted">雲端商機'+(x.score_reason?' · '+e(x.score_reason):'')+'</p>':'<p class="muted">本機商機</p>')+(x.reply?'<div class="draft">'+e(x.reply)+'</div>':'')+'<div class="actions"><a class="btn outline small" href="'+e(x.url)+'" target="_blank" rel="noopener noreferrer">原文</a>'+(x.reply?btn('複製回覆','radarCopy53('+i+')','outline small'):'')+'<select class="search" aria-label="商機進度" onchange="radarStatus53('+i+',this.value)">'+allowed.map(s=>'<option '+(s===x.status?'selected':'')+'>'+e(s)+'</option>').join('')+'</select></div></div>').join('')||empty('尚未匯入真實商機'))+'<div class="note">分數是購車意願評估，不是成交機率。僅限公開來源，請遵守平台規範。確認對方同意接洽後，再使用原有 CRM 新增客戶。本機與雲端商機分開保存；同網址以雲端進度為準，均不併入 CRM。</div>'+btn('匯出雷達備份','radarExport53()','outline');
}
const sorted=()=>rendered54;
window.radarImport53=()=>{
 const msg=$('radarMsg53');try{
 let raw=$('radarInput53').value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 if(raw.length>500000)throw Error('資料超過上限');
 let incoming=JSON.parse(raw);if(!Array.isArray(incoming)||!incoming.length||incoming.length>200)throw Error('請貼上 1–200 筆 JSON 陣列');
 let parsed=incoming.map(clean);if(parsed.some(x=>!x))throw Error('欄位、日期、網址或分數格式錯誤，未匯入任何資料');
 let existing=load(),seen=new Set(existing.map(x=>x.url)),added=0;
 for(const item of parsed){if(seen.has(item.url))continue;seen.add(item.url);existing.push({...item,status:allowed[0]});added++}
 if(existing.length>3000)throw Error('已達本機清單上限，請先匯出備份');
 saveRadar(existing);render();toast('新增 '+added+' 筆；略過重複 '+(parsed.length-added)+' 筆');
 }catch(err){msg.textContent=String(err.message||err)}
};
window.radarStatus53=(i,status)=>{try{if(!allowed.includes(status))return;let items=sorted();if(!items[i])return;const item=items[i];if(item.cloudRawUrl){status54(item,status);return}const local=load(),hit=local.find(x=>x.url===item.url);if(!hit)return;hit.status=status;saveRadar(local);render();toast('已更新商機進度')}catch{toast('更新失敗，請確認儲存空間')}};
window.radarCopy53=i=>{try{let item=sorted()[i];if(item?.reply)copyText(item.reply)}catch{toast('讀取失敗')}};
window.radarExport53=()=>{try{downloadFile(JSON.stringify(display54().map(({cloudRawUrl,...x})=>x),null,2),'SalesAI-radar-'+today()+'.json','application/json')}catch{toast('匯出失敗')}};
home=()=>link()+prior.home();more=()=>link()+prior.more();render=()=>{if(page!=='radar53'){prior.render();return}$('main').innerHTML=radar();$('nav').innerHTML=tabs.map(([p,t])=>'<button class="'+(p==='more'?'active':'')+'" onclick="go(\''+p+'\')">'+icon(p)+e(t)+'</button>').join('')};render();
})();