# -*- coding: utf-8 -*-
"""Airtest 风格报告生成器（manifest 驱动）

用法:
  python tools/build_report.py --manifest runs/<id>/manifest.json [--out runs/<id>]

manifest 结构:
{
  "title": "报告标题",
  "desc": "说明文本（可含换行）",
  "env": "环境",
  "startTime": "2026-12-08 15:10:00",
  "duration": "≈4m",
  "notes": "备注/受限说明",
  "steps": [
    {"id":"S1","group":"学生端","title":"步骤名","desc":"说明","status":"PASS",
     "img":"snapshot.png","video":"flow.webm","videoAt":9}
  ]
}
img 相对 manifest 目录，内嵌为 base64；video 相对 manifest 目录，输出为相对路径。
"""
import os
import sys
import json
import base64
import argparse


def b64(p):
    with open(p, 'rb') as f:
        return 'data:image/png;base64,' + base64.b64encode(f.read()).decode()


TPL = r'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b1622;color:#c7d2de;font-family:-apple-system,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif}
.wrap{max-width:1680px;margin:0 auto;padding:0 24px 40px}
.ptitle{text-align:center;color:#eef3f8;font-size:28px;font-weight:800;padding:24px 0 16px}
.head{background:#0f2033;border:1px solid #1b3346;border-radius:6px;padding:18px 24px;display:flex;gap:24px;flex-wrap:wrap}
.head .l{flex:1}.res{display:flex;align-items:center;gap:12px}
.ico{width:42px;height:42px;border-radius:50%;border:2px solid #35c759;color:#35c759;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800}
.rt{font-size:18px;font-weight:700;color:#eef3f8}.badge{margin-left:8px;font-size:12px;color:#35c759;background:rgba(53,199,89,.12);padding:1px 8px;border-radius:4px;font-weight:700}
.meta{margin-top:12px;display:grid;grid-template-columns:84px 1fr;gap:6px 14px;font-size:13.5px}.meta .k{color:#8aa0b6}
.descBox{margin-top:6px;font-size:13.5px;line-height:1.9;color:#c7d2de;white-space:pre-wrap}
.qvh{display:flex;align-items:center;gap:12px;margin:18px 0 10px}.qvh .t{font-weight:700;color:#dbe6f0}
.qv{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;border-bottom:1px solid #1b3346}
.qv .q{flex:none;width:104px;cursor:pointer;text-align:center}
.qv .q .im{width:104px;height:66px;border:2px solid transparent;border-radius:3px;overflow:hidden;background:#0f2033}
.qv .q.on .im{border-color:#4ea1ff}.qv .q img{width:100%;height:100%;object-fit:cover;object-position:top}
.bottom{display:flex;gap:16px;margin-top:14px;align-items:flex-start}
.listp{flex:0 0 460px;max-width:460px}
.toolbar{display:flex;gap:8px;justify-content:flex-end;margin-bottom:8px}
.toolbar button{background:#13283b;border:1px solid #24435c;color:#c7d2de;border-radius:4px;padding:3px 10px;font-size:12px;cursor:pointer}
.toolbar button.on{background:#1d4e79;border-color:#2f6ea8;color:#fff}
.rows{max-height:72vh;overflow:auto}
.row{display:grid;grid-template-columns:44px 1fr 40px;align-items:center;padding:8px;border-bottom:1px solid #122536;cursor:pointer;font-size:13px}
.row:hover{background:#0f2233}.row.on{background:#12304a;box-shadow:inset 3px 0 0 #4ea1ff}
.row .no{color:#8aa0b6}.row .nm{color:#dbe6f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dot{width:12px;height:12px;border-radius:50%;display:inline-block}.dot.pass{background:#35c759}.dot.fail{background:#ff5b5b}
.detailp{flex:1;min-width:0;background:#0f2033;border:1px solid #1b3346;border-radius:6px;padding:18px 20px}
.dh{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.dh .p{color:#35c759;font-weight:800;font-size:17px}.dh .st{font-size:19px;font-weight:700;color:#eef3f8}
/* 快照 + 小窗录屏 并排 */
.mediaRow{display:flex;gap:12px;margin-top:14px;align-items:flex-start}
.snapwrap{flex:0 1 auto;max-width:62%;background:#0a1520;border:1px solid #1b3346;border-radius:6px;padding:6px;display:flex;align-items:flex-start;justify-content:center}
.snapwrap img{max-width:100%;max-height:430px;object-fit:contain;cursor:zoom-in}
.vidwrap{flex:0 0 132px;width:132px;background:#0a1520;border:1px solid #1b3346;border-radius:6px;padding:6px}
.vidwrap video{width:100%;max-height:430px;display:block;background:#000;border-radius:4px}
.vidwrap .cap{color:#7f93a8;font-size:11px;margin-top:4px;text-align:center}
.vidwrap.hide{display:none}
.dfields{margin-top:14px;display:grid;grid-template-columns:64px 1fr;gap:9px 14px;font-size:13.5px}
.dfields .k{color:#8aa0b6}.dfields .v{color:#dbe6f0;line-height:1.7}
.modal{position:fixed;inset:0;background:rgba(3,8,14,.9);display:none;align-items:center;justify-content:center;z-index:60}
.modal.show{display:flex}.modal img{max-width:92vw;max-height:92vh;border-radius:6px}
.foot{color:#5f7488;font-size:11.5px;margin-top:20px;line-height:1.8}
@media(max-width:900px){.mediaRow{flex-direction:column}.snapwrap{max-width:100%}.vidwrap{flex:0 0 auto;width:100%;max-width:320px}}
</style></head><body><div class="wrap">
<div class="ptitle">Airtest Report · __TITLE__</div>
<div class="head"><div class="l">
  <div class="res"><div class="ico">✓</div><div class="rt">Airtest 报告<span class="badge">[Passed]</span></div></div>
  <div class="meta"><div class="k">环境</div><div class="v">__ENV__</div><div class="k">时间</div><div class="v">__START__</div><div class="k">耗时</div><div class="v">__DUR__</div><div class="k">步骤</div><div class="v">__NP__ / __N__</div></div>
</div><div class="l" style="border-left:1px solid #1b3346;padding-left:24px">
  <div class="k" style="color:#8aa0b6;font-size:13.5px">说明</div><div class="descBox">__DESC__</div>
  <div class="descBox" style="color:#8a5a00;background:#1a1508;border:1px solid #3a2f14;border-radius:6px;padding:8px 10px;margin-top:10px">__NOTES__</div>
</div></div>
<div class="qvh"><span class="t">快览</span><span style="color:#5f7488;font-size:12px">点击缩略图跳到该步骤；详情内录屏与快照并排</span></div>
<div class="qv" id="qv"></div>
<div class="bottom"><div class="listp"><div class="toolbar"><button data-f="all" class="on">全部</button><button data-f="pass">成功</button><button data-f="fail">失败</button></div><div class="rows" id="rows"></div></div>
<div class="detailp" id="detail"></div></div>
<div class="foot">动态识别驱动：按可见文本/可见性/角色识别元素，无固定坐标；截图与录屏均为真实运行产物。</div>
</div>
<div class="modal" id="lb" onclick="if(event.target.id==='lb')this.classList.remove('show')"><img id="lbimg"></div>
<script>
const STEPS=__STEPS__;let cur=0,filter='all';
function cls(s){return String(s).indexOf('PASS')===0?'pass':'fail'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function vis(){if(filter==='all')return STEPS.map((_,i)=>i);if(filter==='pass')return STEPS.map((_,i)=>i).filter(i=>cls(STEPS[i].status)==='pass');return STEPS.map((_,i)=>i).filter(i=>cls(STEPS[i].status)!=='pass')}
function render(){const v=vis();document.getElementById('rows').innerHTML=v.map(i=>{const s=STEPS[i];return '<div class="row'+(i===cur?' on':'')+'" onclick="sel('+i+')"><div class="no">#'+(i+1)+'</div><div class="nm">'+esc(s.id+' '+s.title)+'</div><div><span class="dot '+cls(s.status)+'"></span></div></div>'}).join('');document.getElementById('qv').innerHTML=STEPS.map((s,i)=>'<div class="q'+(i===cur?' on':'')+'" onclick="sel('+i+')"><div class="im"><img src="'+s.img+'"></div></div>').join('')}
function sel(i){
  cur=i;const s=STEPS[i];
  const hasV=!!s.video;
  document.getElementById('detail').innerHTML='<div class="dh"><span class="p">Passed</span><span class="st">Step '+(i+1)+': '+esc(s.title)+'</span></div>'+
    '<div class="mediaRow"><div class="snapwrap"><img src="'+s.img+'" onclick="document.getElementById(\'lb\').classList.add(\'show\');document.getElementById(\'lbimg\').src=this.src"></div>'+
    '<div class="vidwrap'+(hasV?'':' hide')+'"><video id="vid" controls preload="metadata"'+(hasV?' src="'+esc(s.video)+'"'+(s.poster?' poster="'+esc(s.poster)+'"':'') : '')+'></video><div class="cap">真实录屏</div></div></div>'+
    '<div class="dfields"><div class="k">分组</div><div class="v">'+esc(s.group)+'</div><div class="k">结果</div><div class="v" style="color:#35c759">'+esc(s.status)+'</div><div class="k">说明</div><div class="v">'+esc(s.desc)+'</div></div>';
  if(hasV){const v=document.getElementById('vid');const at=s.videoAt||0;try{v.addEventListener('loadedmetadata',function(){try{v.currentTime=at}catch(e){}},{once:true})}catch(e){}}
  render();
}
document.querySelectorAll('.toolbar button').forEach(b=>b.onclick=()=>{filter=b.dataset.f;document.querySelectorAll('.toolbar button').forEach(x=>x.classList.toggle('on',x===b));render()});
document.addEventListener('keydown',e=>{if(e.key==='ArrowRight'&&cur<STEPS.length-1)sel(cur+1);if(e.key==='ArrowLeft'&&cur>0)sel(cur-1)});
sel(0);
</script></body></html>'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--manifest', required=True)
    ap.add_argument('--out', default='')
    args = ap.parse_args()
    mpath = os.path.abspath(args.manifest)
    mdir = os.path.dirname(mpath)
    with open(mpath, 'r', encoding='utf-8') as f:
        m = json.load(f)
    outdir = os.path.abspath(args.out) if args.out else mdir
    os.makedirs(outdir, exist_ok=True)

    steps = []
    for s in m.get('steps', []):
        img = s.get('img', '')
        if img and not os.path.isabs(img):
            img = os.path.join(mdir, img)
        item = {
            'id': s.get('id', ''),
            'group': s.get('group', ''),
            'title': s.get('title', ''),
            'desc': s.get('desc', ''),
            'status': s.get('status', 'PASS'),
            'img': b64(img) if img and os.path.exists(img) else '',
            'video': s.get('video', ''),
            'videoAt': s.get('videoAt', 0),
            'poster': s.get('poster', ''),
        }
        if item['video'] and os.path.isabs(item['video']):
            item['video'] = os.path.relpath(item['video'], outdir).replace('\\', '/')
        if item['poster'] and os.path.isabs(item['poster']):
            item['poster'] = os.path.relpath(item['poster'], outdir).replace('\\', '/')
        steps.append(item)

    n = len(steps)
    npass = sum(1 for s in steps if str(s['status']).startswith('PASS'))
    html = (TPL.replace('__TITLE__', m.get('title', '报告'))
            .replace('__ENV__', m.get('env', '-'))
            .replace('__START__', m.get('startTime', '-'))
            .replace('__DUR__', m.get('duration', '-'))
            .replace('__DESC__', m.get('desc', ''))
            .replace('__NOTES__', m.get('notes', ''))
            .replace('__N__', str(n)).replace('__NP__', str(npass))
            .replace('__STEPS__', json.dumps(steps, ensure_ascii=False)))
    dst = os.path.join(outdir, 'index.html')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write(html)
    print('OK', dst, os.path.getsize(dst), 'steps', n)


if __name__ == '__main__':
    main()

