/* Sales OS 6.1: encrypted, revision-checked, foreground CRM synchronization. */
(()=>{
'use strict';
const endpoint='https://scott-lexus-consultation.vercel.app/api/sync61', metaKey='scott-sales-os-sync61-meta';
let auth='',pass='',busy=false,conflict=null,timer=null,last='',message='尚未登入雲端',epoch=0,paused=false,verified=false;
const previous={home,more,save};
const raw=()=>JSON.stringify(S), snapshot=()=>JSON.parse(raw());
const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data))))).map(x=>x.toString(16).padStart(2,'0')).join('');
const meta=()=>{try{return JSON.parse(localStorage.getItem(metaKey)||'null')}catch{return null}};
function recordMeta(revision,digest){try{localStorage.setItem(metaKey,JSON.stringify({revision,digest}))}catch{throw Error('無法儲存同步版本；請先釋放本機空間')}}
function stateText(text){message=text;const el=$('sync61Status');if(el)el.textContent=text;const status=$('sync61HomeStatus');if(status)status.textContent=text;const detail=$('sync61Conflict');if(detail)detail.hidden=!conflict}
function localMatches(){const stored=localStorage.getItem(KEY);if(stored===null)return raw()===JSON.stringify(blank());try{return JSON.stringify(normalize(JSON.parse(stored)))===raw()}catch{return false}}
function editing(){const modal=$('modal');return (!!modal?.innerHTML&&!$('sync61Status'))||page==='quotes'||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)&&!$('sync61Status')}
async function api(method,body){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);try{const response=await fetch(endpoint,{method,headers:{Authorization:auth,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(response.status===401){verified=false;auth='';pass='';forgetTrusted();if($('sync61Login'))$('sync61Login').hidden=false;if($('sync61Controls'))$('sync61Controls').hidden=true;throw Error('私人後台密碼錯誤，已取消裝置記憶，請重新登入');}if(response.status===409){const err=Error('雲端版本已變更，下次同步會重新比對');err.conflict=true;throw err}if(!response.ok)throw Error('雲端服務暫時無法使用（'+response.status+'）');return await response.json()}finally{clearTimeout(timeout)}}
function checkSession(token,expected){if(token!==epoch||!auth||!pass)throw Error('登入狀態已變更');if(raw()!==expected||!localMatches())throw Error('本機資料在同步期間改變；下次重新比對')}
async function putSnapshot(data,base,digest,token,expected){const encrypted=await encrypt31(data,pass);if(encrypted.data.length>2800000)throw Error('資料超過雲端單次容量，請先匯出加密備份');checkSession(token,expected);const out=await api('POST',{base,encrypted});if(token!==epoch)throw Error('登入狀態已變更');if(typeof out.revision!=='string')throw Error('雲端回傳版本異常');recordMeta(out.revision,digest);last=out.updatedAt||new Date().toISOString();if(raw()!==expected)stateText('雲端已儲存先前版本，新的本機修改待同步');else stateText('已同步 · '+new Date(last).toLocaleString('zh-TW'))}
function restore(data,revision,digest,updatedAt,expected){if(raw()!==expected||!localMatches())throw Error('本機資料已改變，未還原');const before=S;S=data;if(!previous.save()){S=before;throw Error('本機儲存失敗，原資料保留')}recordMeta(revision,digest);quoteDraft=null;compareIds=[];coachId='';last=updatedAt||new Date().toISOString();render();stateText('已從雲端更新 · '+new Date(last).toLocaleString('zh-TW'))}
async function cycle(mode='auto'){if(!auth||!pass||busy||paused&&mode==='auto'||document.hidden&&mode==='auto')return;if(!navigator.onLine){stateText('離線：資料仍保存在此裝置，連線後再同步');return}busy=true;const token=epoch,expected=raw();stateText('正在比對雲端版本…');try{
 if(!localMatches())throw Error('其他分頁有較新資料，請關閉其他分頁並重新開啟');
 const local=snapshot(),digest=await hash(local),base=meta();const reply=await api('GET');checkSession(token,expected);const remote=reply.record;
 if(remote===null){if(mode==='init'&&!base){await putSnapshot(local,null,digest,token,expected);conflict=null;paused=false;return}conflict={kind:'empty'};paused=true;stateText(base?'雲端資料不存在但此裝置有同步紀錄；請先確認舊資料，未自動建立。':'尚無 6.1 雲端資料。請在原有資料最多的裝置建立第一次備份。');return}
 if(!remote||typeof remote.revision!=='string'||!remote.encrypted)throw Error('雲端格式不正確');
 const data=normalize(await decrypt31(remote.encrypted,pass)),remoteDigest=await hash(data);checkSession(token,expected);verified=true;
 if(digest===remoteDigest){recordMeta(remote.revision,digest);last=remote.updatedAt;conflict=null;paused=false;stateText('已同步 · '+new Date(last).toLocaleString('zh-TW'));return}
 if(base&&base.digest===digest){if(editing()){stateText('雲端有新資料，完成目前編輯後再同步');return}restore(data,remote.revision,remoteDigest,remote.updatedAt,expected);conflict=null;paused=false;return}
 if(base&&base.revision===remote.revision&&base.digest===remoteDigest){await putSnapshot(local,remote.revision,digest,token,expected);conflict=null;paused=false;return}
 if(!base&&raw()===JSON.stringify(blank())){if(editing()){stateText('請完成目前編輯後再還原');return}restore(data,remote.revision,remoteDigest,remote.updatedAt,expected);conflict=null;paused=false;return}
 if(mode==='cloud'||mode==='local'){if(!conflict||conflict.revision!==remote.revision||conflict.digest!==digest){conflict={kind:'different',revision:remote.revision,digest};paused=true;stateText('資料在確認前已變更，請重新檢查兩邊版本');return}if(mode==='cloud'){restore(data,remote.revision,remoteDigest,remote.updatedAt,expected)}else await putSnapshot(local,remote.revision,digest,token,expected);conflict=null;paused=false;stateText('已依選擇完成同步 · '+new Date(last).toLocaleString('zh-TW'));return}
 conflict={kind:'different',revision:remote.revision,digest};paused=true;stateText('版本衝突：本機 '+local.clients.length+' 位客戶；雲端 '+data.clients.length+' 位。兩邊資料均保留，請備份後選擇版本。');
 }catch(err){if(token!==epoch)return;if(err.conflict){conflict=null;paused=false}stateText('未同步：'+(err.name==='AbortError'?'連線逾時':err.message||'未知錯誤')+'。本機資料保留。')}finally{busy=false;const el=$('sync61Conflict');if(el)el.hidden=!conflict}}
function schedule(){clearTimeout(timer);if(auth&&!paused)timer=setTimeout(()=>cycle(),1800)}
save=function(){const ok=previous.save();if(ok)schedule();return ok};

/* Optional local credential wrapping via WebAuthn PRF, not server passkey authentication. */
const trustKey='scott-sync61-local-passkey-v1',trustDuration=30*24*60*60*1000;
const trustEncode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const trustDecode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n));
const trustAAD=new TextEncoder().encode('SCOTT sync61 local credential wrapping v1');
function validTrust(record,now=Date.now()){
 return !!record&&record.v===1&&Number.isFinite(record.expires)&&record.expires>now&&record.expires<=now+trustDuration&&
 ['id','salt','iv','data'].every(k=>typeof record[k]==='string'&&record[k].length>0&&record[k].length<16000);
}
function forgetTrusted(){try{localStorage.removeItem(trustKey)}catch{}}
function trustedRecord(){try{const v=JSON.parse(localStorage.getItem(trustKey)||'null');if(validTrust(v))return v;if(v)forgetTrusted()}catch{forgetTrusted()}return null}
function canTrust(){return !!(window.isSecureContext&&window.PublicKeyCredential&&navigator.credentials&&crypto.subtle)}
async function wrapKey(cred){
 const prf=cred?.getClientExtensionResults()?.prf?.results?.first;
 if(!prf||new Uint8Array(prf).byteLength!==32)throw Error('此裝置未提供 Passkey PRF 加密支援，請使用原本密碼登入');
 return crypto.subtle.importKey('raw',prf,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
async function getTrustCredential(id,salt){
 return navigator.credentials.get({publicKey:{challenge:randomBytes(32),allowCredentials:[{type:'public-key',id}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:salt}}}}});
}
async function establishTrust(authorization,secret){
 if(!canTrust())throw Error('此裝置不支援安全快速解鎖');
 const salt=randomBytes(32),iv=randomBytes(12);
 let credential=await navigator.credentials.create({publicKey:{challenge:randomBytes(32),rp:{name:'SCOTT Sales OS'},user:{id:randomBytes(32),name:'scott-local-sync',displayName:'SCOTT CRM 本機解鎖'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},attestation:'none',timeout:60000,extensions:{prf:{eval:{first:salt}}}}});
 if(!credential)throw Error('已取消快速解鎖設定');
 const id=trustEncode(credential.rawId);
 if(!credential.getClientExtensionResults()?.prf?.results?.first&&credential.getClientExtensionResults()?.prf?.enabled)credential=await getTrustCredential(trustDecode(id),salt);
 if(!credential||trustEncode(credential.rawId)!==id)throw Error('憑證不相符');
 const key=await wrapKey(credential),expires=Date.now()+trustDuration;
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:trustAAD},key,new TextEncoder().encode(JSON.stringify({auth:authorization,pass:secret,expires})));
 const record={v:1,id,salt:trustEncode(salt),iv:trustEncode(iv),data:trustEncode(data),expires};
 localStorage.setItem(trustKey,JSON.stringify(record));
}
async function unlockTrust(record){
 if(!validTrust(record)||!canTrust())throw Error('快速解鎖已到期或不支援，請使用密碼登入');
 const id=trustDecode(record.id),salt=trustDecode(record.salt),iv=trustDecode(record.iv);
 if(!id.length||salt.length!==32||iv.length!==12)throw Error('快速解鎖資料異常');
 const credential=await getTrustCredential(id,salt);
 if(!credential||trustEncode(credential.rawId)!==record.id)throw Error('已取消快速解鎖或憑證不相符');
 const key=await wrapKey(credential);
 const decoded=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:trustAAD},key,trustDecode(record.data))));
 if(!validTrust(record)||decoded.expires!==record.expires||typeof decoded.auth!=='string'||!decoded.auth.startsWith('Basic ')||typeof decoded.pass!=='string'||decoded.pass.length<12)throw Error('快速解鎖資料異常或已到期');
 return decoded;
}
window.sync61Remember=async()=>{if(busy)return;if(!verified||!auth||!pass)return stateText('請先完成一次既有雲端資料解密驗證，再啟用快速解鎖');if(!confirm('僅限私人裝置。將兩組登入資料以 Passkey 衍生金鑰加密保存在此瀏覽器 30 天；每次仍需裝置驗證。共用裝置請取消。'))return;busy=true;try{await establishTrust(auth,pass);stateText('已啟用 30 天快速解鎖。下次開啟可使用裝置驗證。')}catch(err){stateText('未啟用快速解鎖：'+(err.message||'驗證失敗')+'；原登入方式保留。')}finally{busy=false;sync61Open()}};
window.sync61Unlock=async()=>{if(busy)return;const record=trustedRecord();if(!record)return stateText('尚無有效快速解鎖設定，請使用密碼登入');busy=true;try{const data=await unlockTrust(record);auth=data.auth;pass=data.pass;verified=false;epoch++;paused=false;conflict=null;}catch(err){stateText('快速解鎖未完成：'+(err.message||'驗證失敗')+'；可改用原密碼。');return}finally{busy=false;}sync61Open();await cycle('manual')};
window.sync61Forget=()=>{if(busy)return;forgetTrusted();stateText('已清除本機快速解鎖設定');sync61Open()};
window.sync61Lock=()=>{if(busy)return;epoch++;auth='';pass='';verified=false;paused=false;conflict=null;clearTimeout(timer);stateText('已鎖定同步；可再次使用快速解鎖或密碼');sync61Open()};
function trustControls(){const remembered=!!trustedRecord();return '<div class="note"><strong>私人裝置快速解鎖（測試功能）</strong><p>支援的裝置可加密記憶 30 天；每次重新開啟仍需 Face ID、裝置 PIN 或其他 Passkey 驗證。這只解鎖同步，不會鎖定已存在本機的 CRM 資料。</p><div class="actions">'+(!auth&&remembered?btn('裝置驗證解鎖','sync61Unlock()',''):'')+(auth&&!remembered&&canTrust()?btn('啟用快速解鎖','sync61Remember()','outline'):'')+(auth?btn('鎖定同步','sync61Lock()','outline'):'')+(remembered?btn('取消裝置記憶','sync61Forget()','outline'):'')+'</div></div>';}

window.sync61Open=function(){modal('私人雲端同步 · 6.1','<p class="muted">客戶、任務、報價、聯繫、車款、訓練與設定以 AES-GCM 加密後同步。商機雷達仍使用既有雲端通道。</p><div id="sync61Login" '+(auth?'hidden':'')+'><div class="field"><label for="sync61Admin">私人後台密碼（scott）</label><input id="sync61Admin" type="password" autocomplete="off"></div><div class="field"><label for="sync61Pass">獨立同步加密密碼（至少 12 字元）</label><input id="sync61Pass" type="password" autocomplete="off"></div><button type="button" class="btn" onclick="sync61Login()">登入並比對</button><p class="muted">每台裝置使用相同的兩組密碼。加密密碼遺失無法解密；不傳送至伺服器。預設不保存密碼，可另行選擇本機加密快速解鎖。</p></div><div id="sync61Controls" '+(auth?'':'hidden')+'><div class="actions"><button class="btn" onclick="sync61Now()">立即同步</button><button class="btn outline" onclick="sync61Logout()">登出同步</button></div></div>'+trustControls()+'<p id="sync61Status" role="status" style="white-space:pre-wrap"></p><div id="sync61Conflict" hidden><div class="note">首次建立只能在原本資料最完整的裝置執行；衝突時先匯出加密備份，再選擇版本。</div><div class="actions"><button class="btn outline" onclick="sync61Backup()">匯出本機加密備份</button><button class="btn outline" onclick="sync61Choose(\'init\')">首次建立雲端</button><button class="btn outline" onclick="sync61Choose(\'cloud\')">採用雲端版本</button><button class="btn outline" onclick="sync61Choose(\'local\')">採用本機版本</button></div></div><p class="muted">登入期間自動同步；離線時保存在本機。關閉頁面後不保證背景同步。不同裝置同時修改時暫停，不自動合併或覆蓋。舊版 5.3 雲端備份與雷達資料不會被修改。</p>');stateText(message)};
window.sync61Login=async()=>{if(busy)return;const admin=$('sync61Admin'),pw=$('sync61Pass');if(!window.isSecureContext||!crypto.subtle)return stateText('需要 HTTPS 安全環境');if(!admin?.value||!pw?.value||pw.value.length<12)return stateText('請輸入後台密碼與至少 12 字元的加密密碼');auth='Basic '+to64(new TextEncoder().encode('scott:'+admin.value));pass=pw.value;verified=false;admin.value='';pw.value='';epoch++;paused=false;conflict=null;$('sync61Login').hidden=true;$('sync61Controls').hidden=false;await cycle('manual')};
window.sync61Now=()=>{paused=false;cycle('manual')};
window.sync61Logout=()=>{if(busy)return stateText('同步中，請等本次操作結束再登出');epoch++;auth='';pass='';verified=false;forgetTrusted();paused=false;conflict=null;clearTimeout(timer);stateText('已登出並清除裝置記憶，資料保留在此裝置');sync61Open()};
window.sync61Backup=async()=>{if(!pass||busy)return;busy=true;try{let encrypted=await encrypt31(snapshot(),pass);downloadFile(JSON.stringify(encrypted),'SalesOS61-'+today()+'.salesai','application/json');stateText('已提出加密備份下載；請確認檔案保存成功，再選擇版本。')}catch(err){stateText('備份失敗：'+err.message)}finally{busy=false}};
window.sync61Choose=mode=>{if(busy||!auth||!conflict)return;if(mode==='init'&&conflict.kind==='empty'&&!meta()){if(confirm('確定這是資料最完整的裝置，並以目前資料建立新雲端版本？'))cycle('init');return}if(!['local','cloud'].includes(mode)||conflict.kind!=='different')return;if(confirm(mode==='cloud'?'確定已保存本機加密備份，並採用雲端版本？':'確定已備份，並以本機版本更新雲端？舊雲端會保留歷史快照。'))cycle(mode)};
const link=()=>'<div class="os7-syncstrip"><div><strong>私人雲端同步</strong><p id="sync61HomeStatus" role="status">'+e(message)+'</p></div>'+btn('同步／登入','sync61Open()','outline small')+'</div>';
home=()=>link()+previous.home();more=()=>link()+previous.more();
setInterval(()=>cycle(),30000);window.addEventListener('online',()=>cycle());document.addEventListener('visibilitychange',()=>{if(!document.hidden)cycle()});
render();
})();