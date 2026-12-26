/* LINE follow-up 7.2; manual, no message access or delivery. */
(function installFollowup8(core){
'use strict';
const labels={official:'官方 LINE',personal:'個人 LINE'}, badges={waiting:'30 分鐘內',due:'已滿 30 分鐘',urgent:'已滿 120 分鐘'};
const oldHome=home,oldMore=more;
const taipeiKey=(t=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const taipeiHour=()=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',hourCycle:'h23'}).format(Date.now()));
function summary(){const q=core.queue(S.clients,Date.now()),d=taipeiKey();return {q,answered:S.clients.reduce((n,c)=>n+core.channels.reduce((m,ch)=>m+(Number(c.lineFollowup8?.[ch]?.resolvedDays?.[d])||0),0),0),high:q.filter(x=>x.priority).length};}
let seen=new Set(),dailySeen='';
function foregroundCheck(){
 if(document.hidden)return;
 const {q}=summary(), current=new Set();let overdue=0;
 for(const x of q){if(x.status==='waiting')continue;const key=[x.client.id,x.channel,x.record.firstAt,x.status].join(':');current.add(key);if(!seen.has(key))overdue++;}
 seen=current;
 if(taipeiHour()>=21&&dailySeen!==taipeiKey()){dailySeen=taipeiKey();toast('今日 LINE 待回覆總結：'+q.length+' 筆待回，請開啟管理中心。');}
 else if(overdue)toast('LINE 待回覆：'+overdue+' 筆已達 30／120 分鐘，請確認。');
 const homeText=$('line8HomeCount');if(homeText)homeText.textContent='手動登記｜'+q.length+' 筆待回覆 · '+q.filter(x=>x.status==='urgent').length+' 筆超過 120 分鐘';
}

const card=()=>{const q=core.queue(S.clients,Date.now());return panel('<div class="row"><div><h3>LINE 待回覆管理</h3><p class="muted" id="line8HomeCount">手動登記｜'+q.length+' 筆待回覆 · '+q.filter(x=>x.status==='urgent').length+' 筆超過 120 分鐘</p></div>'+btn('開啟','line8Open()','outline small')+'</div>')};
home=()=>card()+oldHome();more=()=>card()+oldMore();
function localValue(t){const d=new Date(t);return new Date(t-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function unchanged(){try{const raw=localStorage.getItem(KEY);return raw===null?JSON.stringify(S)===JSON.stringify(blank()):JSON.stringify(normalize(JSON.parse(raw)))===JSON.stringify(S)}catch{return false}}
function commit(id,action){if(!unchanged())throw Error('資料已在其他分頁或同步更新，請重新載入再操作');const current=S.clients.find(c=>c.id===id);if(!current)throw Error('找不到客戶');const next=action(current);const previous=S;S={...S,clients:S.clients.map(c=>c.id===id?next:c)};if(!save()){S=previous;throw Error('寫入失敗，原資料保留')}render();window.line8Open()}
function withError(fn){try{fn()}catch(err){const el=$('line8Error');if(el)el.textContent=err.message;else toast(err.message)}}
window.line8Open=()=>{const {q,answered,high}=summary();const opts=[['','請選擇已授權的既有客戶'],...S.clients.filter(c=>c.crmContact!=='stop').map(c=>[c.id,c.name||'未命名'])];const count=s=>q.filter(x=>x.status===s).length;modal('LINE 待回覆管理','<p class="muted">此功能不讀取 LINE 訊息；提醒僅在工作台開啟時顯示。請手動登記客戶來訊時間，回覆後再標記完成；只記錄時間與既有 CRM 客戶關聯。</p><div class="grid">'+stat('未滿 30 分鐘',count('waiting'))+stat('30–119 分鐘',count('due'))+stat('120 分鐘以上',count('urgent'))+stat('今日已完成回覆',answered)+stat('待回覆優先商機',high)+'</div><div class="actions">'+btn('重新整理','line8Open()','outline small')+'</div>'+sel('客戶','line8Client',opts,'')+sel('來訊管道','line8Channel',[['official','官方 LINE'],['personal','個人 LINE']],'official')+field('來訊時間（裝置當地時間）','line8At',localValue(Date.now()),'datetime-local','required')+'<label><input type="checkbox" id="line8Consent"> 已確認可在 CRM 記錄此客戶的聯繫時間</label><div class="actions">'+btn('登記待回覆','line8Add()','')+'</div><p id="line8Error" role="status"></p><h3>待回覆清單</h3><div>'+ (q.length?q.map(x=>{const age=Math.max(0,Math.floor((Date.now()-x.record.firstAt)/60000));return '<div class="item"><div class="row"><strong>'+e(x.client.name||'未命名')+'</strong><span class="pill '+(x.status==='waiting'?'':'late')+'">'+e(badges[x.status])+'</span></div><p>'+e(labels[x.channel])+' · '+age+' 分鐘'+(x.priority?' · 優先商機':'')+'</p><div class="actions">'+btn('已親自回覆',"line8Done('"+e(x.client.id)+"','"+x.channel+"')",'outline small')+'</div></div>'}).join(''):'<p class="muted">目前沒有手動登記的待回覆紀錄。</p>')+'</div><div class="note">每晚台灣時間 21:00 後，工作台在前景時顯示摘要提醒；關閉 App 不會推播。今日完成數為已手動結案的待回覆筆數，而非訊息總數。此頁為人工待辦清單，非完整 LINE 聊天紀錄。已停止聯絡的客戶不會列入；普通 LINE 不支援透過官方 Messaging API 取得聊天內容。</div>')};
window.line8Add=()=>withError(()=>{if(!$('line8Consent').checked)throw Error('請先確認記錄權限');const id=$('f_line8Client').value,ch=$('f_line8Channel').value,at=Date.parse($('f_line8At').value);if(!id)throw Error('請選擇客戶');commit(id,c=>core.open(c,ch,at,Date.now()))});
window.line8Done=(id,ch)=>withError(()=>{if(!confirm('確認已親自回覆這筆訊息？此動作只更新 CRM，不會送出 LINE 訊息。'))return;commit(id,c=>core.resolve(c,ch,Date.now()))});
render();
setInterval(foregroundCheck,30000);document.addEventListener('visibilitychange',foregroundCheck);
})((function followupCore(){
  const channels=['official','personal'];
  const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
  const state=(client,channel)=>client?.lineFollowup8?.[channel]??null;
  const priority=c=>c.priority==='A 高意願'||['已報價','洽談中','預約試乘'].includes(c.stage);
  const eligible=c=>c&&c.crmContact!=='stop';
  function status(record,now){
    if(!record||!valid(record.firstAt)||valid(record.repliedAt))return 'closed';
    const age=Math.max(0,(now-record.firstAt)/60000);
    return age>=120?'urgent':age>=30?'due':'waiting';
  }
  function open(client,channel,at,now){
    if(!eligible(client)||!channels.includes(channel)||!valid(at)||at>now||now-at>31*86400000)throw Error('請確認客戶、聯絡權限及最近 31 天內的來訊時間');
    const old=state(client,channel);
    const firstAt=status(old,now)==='closed'?at:Math.min(at,old.firstAt);
    return {...client,lineFollowup8:{...client.lineFollowup8,[channel]:{firstAt,repliedAt:null,resolvedDays:old?.resolvedDays||{}}}};
  }
  function resolve(client,channel,now){
    const original=state(client,channel);
    if(!channels.includes(channel)||status(original,now)==='closed')throw Error('沒有待回覆紀錄');
    if(now<original.firstAt)throw Error('回覆時間不可早於來訊');
    const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
    const days={...(original.resolvedDays||{})};days[day]=(Number(days[day])||0)+1;
    const recent=Object.fromEntries(Object.entries(days).sort(([a],[b])=>b.localeCompare(a)).slice(0,31));
    return {...client,lineFollowup8:{...client.lineFollowup8,[channel]:{...original,repliedAt:now,resolvedDays:recent}}};
  }
  function queue(clients,now){
    const rank={urgent:0,due:1,waiting:2};
    return clients.filter(eligible).flatMap(c=>channels.map(ch=>({client:c,channel:ch,record:state(c,ch),status:status(state(c,ch),now),priority:priority(c)}))).filter(x=>x.status!=='closed').sort((a,b)=>rank[a.status]-rank[b.status]||Number(b.priority)-Number(a.priority)||a.record.firstAt-b.record.firstAt);
  }
  return {channels,state,status,open,resolve,queue};
})());

