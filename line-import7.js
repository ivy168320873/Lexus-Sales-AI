/* Sales OS 7 integration candidate: no extra network calls, reviewed manual LINE import. */
(()=>{'use strict';
const HEADER="【購車需求｜同意提供】",CONSENT="我同意將上述需求透過本 LINE 聊天室提供給洪聖家，供購車諮詢及後續聯繫使用。",MODEL=["LBX","UX","NX","RX","ES","IS","LS","LM","RZ","尚未決定"],BUDGET=["150 萬以內","180 萬以內","200 萬以內","250 萬以內","300 萬以內","450 萬以內","600 萬以內","尚未決定"],USE=["家庭出遊","日常通勤","商務使用","多元用途","尚未決定"],TRADE=["有舊車需換購","沒有舊車換購","尚未決定"],TIME=["一個月內","一至三個月","三個月以上","先了解","尚未決定"];
function parseLine(raw){
 if(typeof raw!=='string'||raw.length>1000)throw Error('請貼上完整的 LINE 購車需求摘要');
 const lines=raw.replace(/\r\n?/g,'\n').trim().split('\n').map(x=>x.trim());
 if(lines.length!==7||lines[0]!==HEADER||lines[6]!==CONSENT)throw Error('不是完整的 4.0 同意摘要；請勿匯入一般聊天內容');
 const keys=['意向車系','預算','用途','換購','購車時間'],allowed=[MODEL,BUDGET,USE,TRADE,TIME];
 const values=keys.map((k,i)=>{const prefix=k+'：';if(!lines[i+1].startsWith(prefix))throw Error('缺少'+k);const v=lines[i+1].slice(prefix.length);if(!allowed[i].includes(v))throw Error(k+'不符合支援格式');return v;});
 return {model:values[0],budget:values[1],use:values[2],trade:values[3],time:values[4],canonical:lines.join('\n')};
}
function planLine(state,parsed,opts,clock){
 if(!opts.authorized)throw Error('請先確認公司允許，且客戶已同意將需求記錄於私人 CRM');
 if(!state||!Array.isArray(state.clients)||!Array.isArray(state.logs)||!Array.isArray(state.tasks))throw Error('CRM 資料格式不符');
 const s=JSON.parse(JSON.stringify(state)),name=String(opts.name??'').trim(),id=opts.existing||'';
 const normalized=n=>String(n??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 let c=id?s.clients.find(x=>x.id===id):null;
 if(id&&!c)throw Error('找不到選定客戶，請重新確認');
 if(c&&(c.crmContact==='stop'||['已成交','已交車','暫緩／流失'].includes(c.stage)))throw Error('此客戶已停止聯絡或非有效潛客，請人工處理');
 if(!c&&(!name||name.length>80))throw Error('請填寫客戶稱呼（最多80字）');
 if(!c&&s.clients.some(x=>normalized(x.name)===normalized(name)))throw Error('已有相同稱呼的客戶，請人工核對並選擇原客戶，或以可區分的稱呼新增');
 if(c&&s.logs.some(l=>l.clientId===c.id&&l.lineLeadSummary===parsed.canonical))return {state:s,duplicate:true,clientId:c.id};
 const next=clock.addDays(parsed.time==='一個月內'?1:parsed.time==='一至三個月'?3:7);
 const priority=parsed.time==='一個月內'?'A 高意願':parsed.time==='一至三個月'?'B 培養中':'C 長期追蹤';
 const notes='LINE 需求匯入｜'+parsed.time+'｜'+parsed.trade;
 if(!c){c={id:clock.uid(),name,model:parsed.model==='尚未決定'?'未定':parsed.model,budget:parsed.budget==='尚未決定'?'':Number.parseInt(parsed.budget)*10000,use:parsed.use,source:'社群／網路',stage:'需求確認',priority,prob:20,created:clock.today(),next,notes,crmContact:'',lineLeadSource:true};s.clients.push(c);}
 // Existing records retain all fields. Store the new request as a separate note.
 s.logs.push({id:clock.uid(),clientId:c.id,date:clock.today(),channel:'LINE',text:parsed.canonical,lineLeadSummary:parsed.canonical,crmAuthorizationVerifiedAt:clock.now(),crmAuthorizationBasis:'operator_confirmed',next:'人工確認需求與試乘安排',nextDate:next});
 if(!s.tasks.some(x=>x.clientId===c.id&&!x.done&&x.kind==='客戶追蹤'))s.tasks.push({id:clock.uid(),clientId:c.id,title:'確認 LINE 購車需求',kind:'客戶追蹤',date:next,done:false,notes:'已核對同意；人工確認需求後安排下一步。'});
 return {state:s,duplicate:false,clientId:c.id};
}

function storageMatches(){try{const stored=localStorage.getItem(KEY);return stored===null?JSON.stringify(S)===JSON.stringify(blank()):JSON.stringify(normalize(JSON.parse(stored)))===JSON.stringify(S)}catch{return false}}
const oldHome=home,oldMore=more;
const entry=()=>panel('<h3>LINE 購車需求匯入</h3><p class="muted">由 LINE 複製已同意的需求摘要，核對身分後建檔。沿用既有 CRM 及登入後加密同步。</p>'+btn('匯入 LINE 需求','line7Open()',''));
home=()=>entry()+oldHome();more=()=>entry()+oldMore();
let pending=null;
window.line7Open=function(){pending=null;modal('LINE 購車需求匯入 · 7.0','<p>僅限客戶明確授權及公司允許的資料。不要貼證件、金融資料或完整聊天紀錄。</p><div class="field"><label for="line7Raw">完整需求摘要</label><textarea id="line7Raw" maxlength="1000" rows="8" placeholder="【購車需求｜同意提供】..."></textarea></div>'+btn('檢查摘要','line7Preview()','')+'<p id="line7Error" role="status"></p>')};
window.line7Preview=function(){try{pending=parseLine($('line7Raw').value);const options=[['','新增客戶'],...S.clients.map(c=>[c.id,(c.name||'未命名')+'｜'+(c.model||'未定')+'｜'+(c.stage||'')])];modal('核對客戶與授權','<div style="white-space:pre-wrap">'+e(pending.canonical)+'</div>'+sel('選擇既有客戶或新增','line7Existing',options,'')+field('新客戶稱呼（既有客戶可留空）','line7Name','','text','maxlength="80"')+'<label style="display:flex;gap:8px;align-items:flex-start;margin:16px 0"><input type="checkbox" id="line7Authorized">已確認客戶允許記錄至 CRM、後續聯絡及公司允許此資料處理；此摘要本身不等同外部 CRM 授權。</label><p class="muted">已有客戶只附加需求紀錄，不覆寫既有資料；停止聯絡／已成交者不自動建檔。</p>'+btn('確認匯入','line7Commit()','')+btn('取消','line7Open()','outline')+'<p id="line7Error" role="status"></p>')}catch(err){$('line7Error').textContent=err.message}};
window.line7Commit=function(){try{if(!pending)throw Error('請重新檢查摘要');if(!storageMatches())throw Error('其他分頁或裝置同步可能已更新本機資料；請先備份並重新載入，再匯入。');const opts={existing:$('f_line7Existing').value,name:$('f_line7Name').value,authorized:$('line7Authorized').checked};const result=planLine(S,pending,opts,{uid,today,addDays,now:()=>new Date().toISOString()});if(result.duplicate){$('line7Error').textContent='這位客戶已有相同需求摘要，未重複新增。';return;}const old=S;S=result.state;if(!save()){S=old;throw Error('本機儲存失敗，未完成匯入');}pending=null;closeModal();render();toast('LINE 需求已匯入；如已登入雲端，依既有同步規則處理。');detail(result.clientId)}catch(err){const el=$('line7Error');if(el)el.textContent=err.message}};
render();
})();
