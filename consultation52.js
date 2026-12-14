/* 5.2: authenticated, read-only consultation import. No credentials are persisted. */
(()=>{
'use strict';
const ADMIN='https://scott-lexus-consultation.vercel.app/api/admin';
const HEAD=['收件時間','姓名','聯絡方式','車款','預算','購車時間','分級','用車需求','重視項目','服務','備註','進度','聯繫紀錄'];
const previous={home,more,clients};
let busy=false;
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
 status('完成：新增 '+added.length+' 筆；已匯入 '+repeat+' 筆；可能重複 '+conflicts+' 筆（略過，不覆蓋）。');if(file)file.value='';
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
function readRadar(){try{return load()}catch{return []}}
function link(){const items=readRadar(),fresh=items.filter(x=>x.status===allowed[0]).length;return panel('<div class="row"><div><h3>智慧商機雷達</h3><p class="muted">公開購車需求 · 待處理 '+fresh+' 筆 · 不併入客戶資料</p></div>'+btn('開啟雷達',"go('radar53')",'')+'</div>')}
function radar(){
 let items;try{items=load()}catch{return '<h1 class="sectiontitle">智慧商機雷達</h1>'+panel('本機雷達資料無法讀取；原資料未覆寫。')}
 items.sort((a,b)=>b.score-a.score||Date.parse(b.posted)-Date.parse(a.posted));
 return '<h1 class="sectiontitle">智慧商機雷達</h1><p class="sub">ChatGPT 每小時偵測公開商機；貼上通知附帶的 JSON 即可更新。此頁不是即時自動同步。</p><div class="grid">'+stat('待處理',items.filter(x=>x.status===allowed[0]).length)+stat('高意願（80 分以上）',items.filter(x=>x.score>=80&&x.status!=='已結案').length)+'</div>'+sec('匯入偵測結果')+panel('<div class="field"><label for="radarInput53">貼上通知的 JSON</label><textarea id="radarInput53" placeholder="貼上完整 JSON 陣列"></textarea></div><button class="btn" onclick="radarImport53()">匯入／去重</button><p id="radarMsg53" class="muted" role="status"></p>')+sec('商機清單')+panel(items.map((x,i)=>'<div class="item"><div class="row"><strong>'+e(x.model)+'</strong><span class="pill '+(x.score>=80?'hot':'')+'">'+x.score+' 分</span></div><p>'+e([x.platform,x.posted,x.region].filter(Boolean).join(' · '))+'</p><p>'+e(x.summary)+'</p>'+(x.reply?'<div class="draft">'+e(x.reply)+'</div>':'')+'<div class="actions"><a class="btn outline small" href="'+e(x.url)+'" target="_blank" rel="noopener noreferrer">原文</a>'+(x.reply?btn('複製回覆','radarCopy53('+i+')','outline small'):'')+'<select class="search" aria-label="商機進度" onchange="radarStatus53('+i+',this.value)">'+allowed.map(s=>'<option '+(s===x.status?'selected':'')+'>'+e(s)+'</option>').join('')+'</select></div></div>').join('')||empty('尚未匯入真實商機'))+'<div class="note">分數是購車意願評估，不是成交機率。僅限公開來源，請遵守平台規範。確認對方同意接洽後，再使用原有 CRM 新增客戶。雷達資料僅存於此裝置、與 CRM 備份分開。</div>'+btn('匯出雷達備份','radarExport53()','outline');
}
const sorted=()=>load().sort((a,b)=>b.score-a.score||Date.parse(b.posted)-Date.parse(a.posted));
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
window.radarStatus53=(i,status)=>{try{if(!allowed.includes(status))return;let items=sorted();if(!items[i])return;items[i].status=status;saveRadar(items);render();toast('已更新商機進度')}catch{toast('更新失敗，請確認儲存空間')}};
window.radarCopy53=i=>{try{let item=sorted()[i];if(item?.reply)copyText(item.reply)}catch{toast('讀取失敗')}};
window.radarExport53=()=>{try{downloadFile(JSON.stringify(load(),null,2),'SalesAI-radar-'+today()+'.json','application/json')}catch{toast('匯出失敗')}};
home=()=>link()+prior.home();more=()=>link()+prior.more();render=()=>{if(page!=='radar53'){prior.render();return}$('main').innerHTML=radar();$('nav').innerHTML=tabs.map(([p,t])=>'<button class="'+(p==='more'?'active':'')+'" onclick="go(\''+p+'\')">'+icon(p)+e(t)+'</button>').join('')};render();
})();