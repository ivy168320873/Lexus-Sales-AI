#!/usr/bin/env python3
"""Low-frequency official public price checks. No customer data. Stop on ambiguous values."""
import argparse, datetime as dt, json, re, sys, urllib.request, urllib.robotparser
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.parse import urlparse

UA = 'SalesAI-PriceCheck/1.0'
ROOT = Path(__file__).resolve().parent
TODAY = dt.datetime.now(ZoneInfo('Asia/Taipei')).date().isoformat()
class Visible(HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=True); self.skip=0; self.parts=[]
    def handle_starttag(self, tag, attrs):
        if tag in ('script','style','noscript','template'): self.skip+=1
    def handle_endtag(self, tag):
        if tag in ('script','style','noscript','template') and self.skip: self.skip-=1
    def handle_data(self, data):
        if not self.skip and data.strip(): self.parts.append(data.strip())

def clean(html):
    p=Visible(); p.feed(html); return re.sub(r'\s+',' ',' '.join(p.parts)).replace('～','~').replace('–','~').replace('−','-')
def download(url):
    # Fail closed on robots rules or unavailable robots except explicit 404/410.
    from urllib.error import HTTPError
    u=urlparse(url); robots=f'{u.scheme}://{u.netloc}/robots.txt'
    try:
        with urllib.request.urlopen(urllib.request.Request(robots,headers={'User-Agent':UA}),timeout=15) as r: rules=r.read(256000).decode('utf-8','replace')
    except HTTPError as e:
        if e.code not in (404,410): raise
        rules='User-agent: *\nDisallow:'
    rp=urllib.robotparser.RobotFileParser();rp.parse(rules.splitlines())
    if not rp.can_fetch(UA,url): raise ValueError('robots.txt 不允許自動讀取')
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA,'Accept':'text/html'}),timeout=25) as r:
        if urlparse(r.geturl()).hostname!=u.hostname: raise ValueError('來源轉址至其他網域')
        data=r.read(5_000_001)
        if len(data)>5_000_000: raise ValueError('頁面超出大小限制')
        return clean(data.decode(r.headers.get_content_charset() or 'utf-8','replace'))

N=r'([0-9]+(?:\.[0-9]+)?)'
def unique(pairs):
    values=set(pairs)
    if len(values)!=1: raise ValueError('未找到唯一可信價格')
    lo,hi=values.pop()
    if not 200_000<=lo<=hi<=100_000_000: raise ValueError('售價超出合理範圍')
    return lo,hi

def wan(x): return round(float(x)*10000)
def parse_range(text,model):
    # Model name directly preceding an explicitly priced range in TWD 萬.
    pat=r'(?<![A-Za-z0-9])'+re.escape(model)+r'\s*(?:NT\s*)?\$\s*'+N+r'\s*[~\-]\s*'+N+r'\s*萬'
    return unique((wan(a),wan(b)) for a,b in re.findall(pat,text,re.I))
def parse_volvo(text,model,power):
    pat=re.escape(power)+r'\s*'+re.escape(model)+r'\s*建議售價\s*\$\s*([0-9][0-9,]+)'
    return unique((int(x.replace(',','')),int(x.replace(',',''))) for x in re.findall(pat,text,re.I))
def parse_audi(text):
    pat=r'從\s*NTD\s*([0-9][0-9,]+)(?:\.00)?\s*起'
    return unique((int(x.replace(',','')),int(x.replace(',',''))) for x in re.findall(pat,text,re.I))

SOURCES=[
 ('Lexus 台灣','https://www.lexus.com.tw/index.aspx?cs=dealers','lexus'),
 ('Toyota 台灣','https://www.toyota.com.tw/','toyota'),
 ('Volvo 台灣','https://www.volvocars.com/tw/build','volvo'),
 ('Audi Q7 台灣','https://www.audi.com.tw/zh/models/q7/q7/','audi'),
]

def update(feed,get_text=download,date=TODAY):
    checks=[];changes=feed.get('changes',[])
    for name,url,key in SOURCES:
        rows=[p for p in feed['rows'] if p['id'].startswith('p51-'+key+'-')]
        ok=0;errors=[]
        try: text=get_text(url)
        except Exception as e:
            checks.append(dict(source=name,date=date,status='更新失敗・保留舊值',detail=type(e).__name__+' '+str(e)[:150]));continue
        for p in rows:
            try:
                if key in ('lexus','toyota'): lo,hi=parse_range(text,p['model'])
                elif key=='volvo': lo,hi=parse_volvo(text,p['model'],p['trim'].split('・')[0])
                else: lo,hi=parse_audi(text)
                # Guard against bad units or accidental monthly payments. Flag abrupt change for review.
                if max(abs(lo/p['lo']-1),abs(hi/p['hi']-1))>.30: raise ValueError('價格變動逾 30%，需人工核實')
                if (lo,hi)!=(p['lo'],p['hi']):
                    changes.append(dict(id=p['id'],brand=p['brand'],model=p['model'],trim=p['trim'],date=date,oldLo=p['lo'],oldHi=p['hi'],lo=lo,hi=hi,source=url))
                p.update(lo=lo,hi=hi,date=date,source=url);ok+=1
            except Exception as e: errors.append(p['model']+' '+str(e))
        checks.append(dict(source=name,date=date,status='完成' if ok==len(rows) else '部分成功' if ok else '更新失敗・保留舊值',detail=f'{ok}/{len(rows)} 筆成功'+('；'+'；'.join(errors)[:500] if errors else '')))
    feed.update(generated=date,changes=changes[-200:],checks=checks)
    return feed

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--file',type=Path,default=ROOT/'prices51.json');a=ap.parse_args()
    f=json.loads(a.file.read_text()); assert f['schema']==1 and len(f['rows'])>=9
    result=update(f); temp=a.file.with_suffix('.tmp');temp.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');temp.replace(a.file)
    for check in result['checks']: print(check['source'],check['status'],check['detail'])
if __name__=='__main__': main()
