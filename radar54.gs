// SCOTT Sales AI 5.4 — bound to the PRIVATE Google Sheet.
// Run setupRadar54 once from Extensions > Apps Script. Keep the generated key private.
const RADAR_HEADERS=['url','model','summary','posted','platform','region','score','reply','status','score_reason','detected_at'];
const RADAR_STATES=['待處理','已查看','已回覆','已同意接洽','已結案'];
function setupRadar54(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  if(!ss)throw new Error('請從商機試算表的擴充功能開啟 Apps Script');
  const sh=ss.getSheetByName('公開商機');
  if(!sh || JSON.stringify(sh.getRange(1,1,1,11).getValues()[0])!==JSON.stringify(RADAR_HEADERS))throw new Error('商機欄位不符，未修改資料');
  const p=PropertiesService.getScriptProperties();
  const key=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
  p.setProperties({RADAR_SHEET_ID:ss.getId(),RADAR_KEY:key});
  SpreadsheetApp.getUi().alert('Sales AI 5.4 同步金鑰（只需私人保存；重新執行會使舊金鑰失效）',key,SpreadsheetApp.getUi().ButtonSet.OK);
}
function radarJSON_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)}
function radarEqual_(a,b){
  if(typeof a!=='string'||typeof b!=='string'||a.length!==64||b.length!==64)return false;
  let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;
}
function radarSheet_(){
  const id=PropertiesService.getScriptProperties().getProperty('RADAR_SHEET_ID');
  if(!id)throw Error('NOT_CONFIGURED');
  const sh=SpreadsheetApp.openById(id).getSheetByName('公開商機');
  if(!sh||JSON.stringify(sh.getRange(1,1,1,11).getValues()[0])!==JSON.stringify(RADAR_HEADERS))throw Error('SCHEMA_CHANGED');
  return sh;
}
function radarRows_(sh){
  const n=sh.getLastRow();
  if(n>10001)throw Error('ROW_LIMIT');
  if(n<2)return [];
  return sh.getRange(2,1,n-1,11).getValues().map((r,i)=>({row:i+2,values:r})).filter(x=>String(x.values[0]).trim());
}
function radarText_(v){return v instanceof Date?v.toISOString():String(v==null?'':v)}
function radarItems_(rows){return rows.map(x=>{const r=x.values,o={};RADAR_HEADERS.forEach((k,i)=>o[k]=k==='score'?Number(r[i]):radarText_(r[i]));return o})}
function doGet(){return radarJSON_({ok:false,error:'POST_REQUIRED'})}
function doPost(e){
  try{
    const raw=e&&e.postData&&e.postData.contents;
    if(typeof raw!=='string'||raw.length>12000)return radarJSON_({ok:false,error:'INVALID_REQUEST'});
    const q=JSON.parse(raw),p=PropertiesService.getScriptProperties();
    if(!q||!radarEqual_(q.key,p.getProperty('RADAR_KEY')))return radarJSON_({ok:false,error:'UNAUTHORIZED'});
    if(q.action==='list'){
      return radarJSON_({ok:true,items:radarItems_(radarRows_(radarSheet_())),synced_at:new Date().toISOString()});
    }
    if(q.action!=='status'||typeof q.url!=='string'||q.url.length>2000||!RADAR_STATES.includes(q.status)||!RADAR_STATES.includes(q.expected))return radarJSON_({ok:false,error:'INVALID_REQUEST'});
    const lock=LockService.getScriptLock();
    if(!lock.tryLock(8000))return radarJSON_({ok:false,error:'BUSY'});
    try{
      const sh=radarSheet_(), rows=radarRows_(sh), hits=rows.filter(x=>radarText_(x.values[0])===q.url);
      if(hits.length!==1)return radarJSON_({ok:false,error:'NOT_UNIQUE'});
      const hit=hits[0],current=radarText_(hit.values[8])||'待處理';
      if(current!==q.expected)return radarJSON_({ok:false,error:'CONFLICT'});
      sh.getRange(hit.row,9).setValue(q.status);
      SpreadsheetApp.flush();
      return radarJSON_({ok:true});
    }finally{lock.releaseLock()}
  }catch(err){return radarJSON_({ok:false,error:'SERVER_ERROR'})}
}
