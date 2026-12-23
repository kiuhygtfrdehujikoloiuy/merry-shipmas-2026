import { classify, keywords, rankCandidates, parseExtraction, maskMechanical, confirmationReply, askReply, whatNowReply, matchPage, memoryReply, memoryFullReply, verifiedSourceLine, locateSourceSpan, selectSources, pageSourceLines, isUntimed, boldBestSpan, parseDeadline, listMessages, groundDateText } from "./core.mjs";
import { SAMPLES, DUMMY_PLACEHOLDER } from "./samples.mjs";
import { identityFromSeed, buildChatEnvelope, verifyEnvelope, decodePayload, signData, signDigestHex, sha256Bytes, ACK_SCHEMA_DIGEST, CHAT_SCHEMA_DIGEST, CHAT_PROTOCOL_DIGEST } from "./acp.mjs";

const LINQ_NUMBER = "+14152945550";
const SUBMIT_URL = "https://agentverse.ai/v1/hosting/submit";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Tossbox</title>
<style>
*{box-sizing:border-box}
html,body{height:100%}
body{font-family:-apple-system,system-ui,sans-serif;max-width:640px;margin:0 auto;line-height:1.5;background:#fff;color:#111;display:flex;flex-direction:column;height:100dvh;padding:calc(.5rem + env(safe-area-inset-top)) calc(1rem + env(safe-area-inset-right)) calc(.5rem + env(safe-area-inset-bottom)) calc(1rem + env(safe-area-inset-left))}
header.top{display:flex;align-items:center;gap:.8rem;flex:none}
header.top h1{font-size:1.6rem;margin:.2rem 0;flex:none}
.top-links{flex:1;text-align:center;font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row2{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex:none;margin:.4rem 0 .6rem}
.start-wrap{display:flex;align-items:center;gap:.6rem;flex:none}
a.start{display:inline-block;background:#34c759;color:#fff;padding:.8rem 1.4rem;border-radius:999px;text-decoration:none;font-weight:600}
a.judges{display:inline-block;background:#111;color:#fff;padding:.65rem 1.1rem;border-radius:999px;text-decoration:none;font-weight:600;flex:none}
.thread{display:flex;flex-direction:column;gap:.45rem;flex:1;min-height:0;overflow-y:auto;padding:.6rem;border:1px solid #e5e5ea;border-radius:16px}
#pane-demo{display:flex;flex-direction:column;flex:1;min-height:0}
.typing{opacity:.75}
.typing .dots span{animation:tblink 1.2s infinite}
.typing .dots span:nth-child(2){animation-delay:.2s}
.typing .dots span:nth-child(3){animation-delay:.4s}
@keyframes tblink{0%,60%,100%{opacity:.15}30%{opacity:1}}
button:disabled{opacity:.45}
.bubble{max-width:78%;padding:.55rem .85rem;border-radius:20px;white-space:pre-wrap;word-break:break-word}
.bubble.done{opacity:.55;text-decoration:line-through}
.task-wrap{position:relative;align-self:flex-start;max-width:78%;margin-top:.55rem;margin-bottom:.9rem}
.task-wrap .bubble{max-width:100%}
.react-slot{position:absolute;bottom:-.85em;right:-.55em;width:1.7em;height:1.7em;border-radius:999px;background:#fff;border:1.5px dashed #b9b9c0;color:#8e8e93;font-size:.95em;line-height:1;padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.12);z-index:3}
.react-slot:hover{border-color:#0b84ff;color:#0b84ff}
.react-slot.filled{border:1px solid #ddd;border-style:solid;cursor:default;background:#fff}
.react-slot:disabled{opacity:1}
.me{align-self:flex-end;background:#0b84ff;color:#fff;border-bottom-right-radius:6px;position:relative;margin-bottom:.6rem}
.react{position:absolute;bottom:-.8em;right:-.2em;background:#fff;border:1px solid #ddd;border-radius:999px;padding:0 .3em;font-size:.85em;line-height:1.4}
.bubble.me{cursor:pointer;-webkit-tap-highlight-color:transparent}
.bubble.me:focus-visible{outline:2px solid #ffcc00;outline-offset:2px}
.copy-toast{position:fixed;left:50%;bottom:calc(5.2rem + env(safe-area-inset-bottom));transform:translate(-50%,.6rem);background:rgba(17,17,17,.92);color:#fff;padding:.55rem 1rem;border-radius:999px;font-size:.9rem;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.28);opacity:0;pointer-events:none;transition:opacity .18s ease,transform .18s ease;z-index:90;white-space:nowrap}
.copy-toast.show{opacity:1;transform:translate(-50%,0)}
.them{align-self:flex-start;background:#e9e9eb;color:#111;border-bottom-left-radius:6px}
.composer{display:flex;gap:.5rem;align-items:flex-end;background:transparent;padding:.5rem 0;flex:none}
.sendkey-row{font-size:.85rem;color:#555;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;flex:none}
textarea{flex:1;border:1px solid #d1d1d6;border-radius:20px;padding:.6rem .9rem;font:inherit;resize:none;min-height:2.6rem}
button{background:#0b84ff;color:#fff;border:0;border-radius:999px;padding:.65rem 1.1rem;font:inherit;font-weight:600}
.turn{margin:.3rem 0}
#about-btn{background:#111;color:#fff;border:0;flex:none}
#about-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:50;display:flex;align-items:flex-start;justify-content:center;padding:calc(1rem + env(safe-area-inset-top)) calc(1rem + env(safe-area-inset-right)) calc(1rem + env(safe-area-inset-bottom)) calc(1rem + env(safe-area-inset-left));box-sizing:border-box}
#about-overlay[hidden]{display:none}
#about-card{background:#fff;color:#111;border-radius:16px;max-width:520px;width:100%;max-height:calc(100vh - 2rem);overflow-y:auto;padding:1.1rem 1.2rem;box-sizing:border-box;box-shadow:0 12px 40px rgba(0,0,0,.3);transition:transform .35s ease,opacity .35s ease}
#about-card.shrunk{transform:scale(.08);opacity:0}
#about-close{float:right;background:#e9e9eb;color:#111;padding:.35rem .9rem}
#sample-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:60;display:flex;align-items:flex-start;justify-content:center;padding:calc(1rem + env(safe-area-inset-top)) calc(1rem + env(safe-area-inset-right)) calc(1rem + env(safe-area-inset-bottom)) calc(1rem + env(safe-area-inset-left));box-sizing:border-box}
#sample-overlay[hidden]{display:none}
#sample-card{background:#fff;color:#111;border-radius:16px;max-width:560px;width:100%;max-height:calc(100vh - 2rem);overflow-y:auto;padding:1.1rem 1.2rem;box-sizing:border-box;box-shadow:0 12px 40px rgba(0,0,0,.3)}
#sample-close{float:right;background:#e9e9eb;color:#111;padding:.35rem .9rem}
.sample-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:.7rem;margin-top:.8rem}
.sample-item{background:#f2f2f7;color:#111;border:1px solid #e5e5ea;border-radius:12px;padding:.45rem;font-weight:500;font-size:.82rem;text-align:center;cursor:pointer}
.sample-item:hover{border-color:#0b84ff}
.sample-item img{width:100%;height:110px;object-fit:cover;border-radius:8px;display:block;margin-bottom:.35rem}
.bubble img.tossed{max-width:180px;width:100%;border-radius:12px;display:block;margin-bottom:.3rem}
.src-img{position:relative;max-width:260px;margin-top:.45rem;border-radius:12px;overflow:hidden;line-height:0}
.src-img img{width:100%;display:block}
.src-cap{font-size:.78rem;color:#555;margin-top:.3rem;line-height:1.35}

.thread-wrap{position:relative;flex:1;min-height:0;display:flex;border:1px solid #e5e5ea;border-radius:16px;overflow:hidden;background:#fff}
.thread-wrap .thread{flex:1;border:0;border-radius:0;position:relative;z-index:2;background:transparent}
.demo-watermark{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:clamp(3.5rem,14vw,6rem);font-weight:700;letter-spacing:.08em;color:rgba(60,60,67,.10);pointer-events:none;z-index:1;user-select:none}
#go.pulse,.sample-item.pulse,#attach.pulse{animation:sendpulse 1s ease-in-out infinite}
.fly-box{position:fixed;z-index:80;pointer-events:none;background:#fff;color:#111;border:1.5px solid #ffcc00;border-radius:20px;padding:.6rem .9rem;font:inherit;line-height:1.5;white-space:pre-wrap;word-break:break-word;box-shadow:0 14px 34px rgba(0,0,0,.28)}
.bubble.send-error{background:#ffe9e9;color:#8a1f1f;border:1px solid #f2b8b8}
.sample-item.pulse{border-color:#ffcc00;position:relative;z-index:1}
@keyframes sendpulse{0%,100%{box-shadow:0 0 0 3px rgba(255,204,0,.95),0 0 18px 4px rgba(255,214,64,.85);transform:scale(1)}50%{box-shadow:0 0 0 10px rgba(255,204,0,.25),0 0 4px 0 rgba(255,214,64,.15);transform:scale(1.09)}}
@media (min-width:768px){
body{background:transparent}
body::before,body::after{content:"";position:fixed;border-radius:50%;filter:blur(60px);z-index:-1;pointer-events:none}
body::before{width:560px;height:560px;left:-140px;top:-180px;background:radial-gradient(circle at 35% 35%,rgba(255,150,200,.85),rgba(140,180,255,.65) 55%,rgba(140,180,255,0) 72%);animation:drift1 7s ease-in-out infinite alternate}
body::after{width:620px;height:620px;right:-180px;bottom:-220px;background:radial-gradient(circle at 60% 40%,rgba(140,240,200,.8),rgba(255,205,140,.6) 55%,rgba(255,205,140,0) 72%);animation:drift2 8.5s ease-in-out infinite alternate}
@keyframes drift1{from{transform:translate(0,0) scale(1)}to{transform:translate(320px,220px) scale(1.25)}}
@keyframes drift2{from{transform:translate(0,0) scale(1.15)}to{transform:translate(-300px,-200px) scale(.9)}}
}
</style></head><body>
<header class="top"><h1>Tossbox</h1><nav class="top-links"><a href="/api/health">/api/health</a> · <a href="/api/turns">/api/turns</a> · <a href="/changelog">Version history</a></nav><button type="button" id="about-btn" aria-haspopup="dialog">About</button></header>
<div id="about-overlay"><div id="about-card" role="dialog" aria-modal="true" aria-label="About Tossbox">
<button type="button" id="about-close">閉じる ✕</button>
<p><b>Don't think, Toss.<br>Don't think, Ask.</b></p>
<p>Toss text into the thread — notes, tasks, deadlines. Get light.
Ask later in plain words — for example "show me everything" or "what is due soon?" — and Tossbox answers from what you tossed, with the source shown.</p>
<ol style="font-size:.9rem;color:#333;margin:.4rem 0">
<li>Toss anything: a task, a note, an idea — keep tossing. Each toss gets only a very short text reply ("Recorded."). The task list does not pop up by itself: 20 seconds after your last toss, Tossbox asks "Want to see your recent tasks?" — react 👍 to that message and just the tasks from your latest tosses come back, one task per message (for the full list, just ask in plain words, e.g. 'show me everything').</li>
<li>Ask in plain words — no special commands needed. Timed tasks rank first; untimed info sits in its own frame.</li>
<li>Every answer shows its source from your own toss — check what the AI presents against that source, and if it is wrong, point it out: send a correction message and it gets fixed. The source is shown so you can verify, not just trust. Reactions: 👀 seen, 🤔 thinking, ✅ recorded. When a task is done, react 👍 to its message — deleting works the same way: 👍 strikes it through. To edit, just send another message with the correction.</li>
</ol>
<p style="font-size:.85rem;color:#555">Posts are deleted after 30 days. This page is a public demo: a masked mirror of recent turns is visible to anyone with this link on the <a href="/judge">For Judges Page</a>. A masked version of tossed text can appear there, so do not toss secrets.</p>
</div></div>
<div id="sample-overlay" hidden><div id="sample-card" role="dialog" aria-modal="true" aria-label="Choose a sample photo">
<button type="button" id="sample-close">閉じる ✕</button>
<p><b>Toss a sample photo</b></p>
<p style="font-size:.88rem;color:#555">Pick one of the prepared samples — Tossbox reads it and files the tasks, with the source shown. (In the real iMessage / RCS thread you can send your own photos.)</p>
<div class="sample-grid" id="sample-grid"></div>
</div></div>
<div class="row2"><span class="start-wrap"><a class="start" id="start-btn" href="sms:${LINQ_NUMBER}?&body=START">START</a> <span>on iMessage / RCS</span></span><a class="judges" href="/judge">For Judges Page</a></div>
<div id="pane-demo">
<div class="thread-wrap"><div class="demo-watermark" aria-hidden="true">Demo</div><div class="thread" id="thread"><div class="bubble them">Toss notes, tasks, deadlines — keep tossing. Each toss gets only a very short text reply ("Recorded."). The list does not pop up by itself: 20 seconds after your last toss I ask "Want to see your recent tasks?" — react 👍 to that message (here: tap its empty reaction circle) and just the tasks from your latest tosses come back, one task per message. For everything open, just ask in plain words, e.g. "show me everything".
👀 seen · 🤔 thinking (a \u201cWorking on it\u2026\u201d bubble appears if it takes over 2 seconds) · ✅ recorded
Done with a task? React 👍 to its message (here: tap the empty reaction circle at its bottom corner) — that is also how you delete: it gets struck through. To edit, just send another message with the correction. And check what the AI shows against its source — the source is there so you can verify it. If it is wrong, point it out with a correction message.</div></div></div>
<div class="composer"><button type="button" id="attach" title="Toss a sample photo (note, flyer, receipt…)" aria-label="Choose a sample photo" style="background:#e9e9eb;color:#111;padding:.65rem .8rem">📷</button><textarea id="q" placeholder="iMessage"></textarea><button id="go">Send</button></div>
<div class="sendkey-row">
<label>Send key:
<select id="sendkey">
<option value="enter">Enter</option>
<option value="ctrl">Ctrl+Enter</option>
</select></label>
<span id="sendkey-hint"></span>
</div>
</div>
<script>
// About modal: starts open; expands from / shrinks into the About button.
(function(){
var overlay=document.getElementById('about-overlay'),card=document.getElementById('about-card'),btn=document.getElementById('about-btn');
function originFromButton(){var b=btn.getBoundingClientRect(),c=card.getBoundingClientRect();card.style.transformOrigin=(b.left+b.width/2-c.left)+'px '+(b.top+b.height/2-c.top)+'px';}
function openAbout(){overlay.hidden=false;card.classList.add('shrunk');originFromButton();requestAnimationFrame(function(){requestAnimationFrame(function(){card.classList.remove('shrunk');});});}
function closeAbout(){originFromButton();card.classList.add('shrunk');setTimeout(function(){overlay.hidden=true;},360);}
btn.onclick=openAbout;
document.getElementById('about-close').onclick=closeAbout;
overlay.addEventListener('click',function(e){if(e.target===overlay)closeAbout();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!overlay.hidden)closeAbout();});
// Initial state: open, expanding from the About button.
card.classList.add('shrunk');originFromButton();
requestAnimationFrame(function(){requestAnimationFrame(function(){card.classList.remove('shrunk');});});
})();
// Tap-to-copy (v2.50, image path hardened v2.51): tapping your own
// sent bubble copies it -- text as text, a tossed photo as the image
// itself (never its link) -- with a toast.
var toastEl=null,toastTimer=null;
function showToast(msg){
  if(!toastEl){toastEl=document.createElement('div');toastEl.className='copy-toast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');document.body.appendChild(toastEl);}
  toastEl.textContent=msg;
  requestAnimationFrame(function(){toastEl.classList.add('show');});
  if(toastTimer)clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){toastEl.classList.remove('show');},1600);
}
function toastText(kind){
  var ja=/^ja/i.test(navigator.language||'');
  if(kind==='image')return ja?'\u753b\u50cf\u3092\u30b3\u30d4\u30fc\u3057\u307e\u3057\u305f':'Image copied';
  if(kind==='fail')return ja?'\u30b3\u30d4\u30fc\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f':'Could not copy';
  return ja?'\u30b3\u30d4\u30fc\u3057\u307e\u3057\u305f':'Copied';
}
async function copyTextToClipboard(text){
  if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(text);return;}
  var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
  document.body.appendChild(ta);ta.focus();ta.select();
  var ok=false;try{ok=document.execCommand('copy');}catch(e){}
  ta.remove();if(!ok)throw new Error('copy failed');
}
// Image copy must put the image itself on the clipboard, never its
// link. Two things make that fail in real browsers if done naively:
// (1) clipboard.write has to start inside the tap's user-activation
// window -- fetching and PNG-encoding first (the v2.50 order) can
// spend it, especially on Safari; (2) ClipboardItem reliably takes
// image/png, not the JPEG the samples are served as. So: the PNG is
// prepared ahead of time (when the photo is tossed) and cached, and
// the write itself is issued synchronously in the tap handler with a
// Promise<Blob> value, which keeps the gesture valid while the blob
// resolves. If that form is rejected, retry once with the resolved
// blob, then with a selection copy of the loaded image. Any final
// failure is an error toast -- there is no link fallback.
var copyImageCache={};
async function decodeForCopy(blob){
  if(window.createImageBitmap){try{return await createImageBitmap(blob);}catch(e){}}
  return await new Promise(function(resolve,reject){
    var objUrl=URL.createObjectURL(blob);var img=new Image();
    img.onload=function(){resolve(img);};
    img.onerror=function(){URL.revokeObjectURL(objUrl);reject(new Error('image decode failed'));};
    img.src=objUrl;
  });
}
function imagePngBlob(url){
  if(!copyImageCache[url]){
    copyImageCache[url]=(async function(){
      var res=await fetch(url);if(!res.ok)throw new Error('fetch '+res.status);
      var blob=await res.blob();
      var bmp=await decodeForCopy(blob);
      var cv=document.createElement('canvas');
      cv.width=bmp.width||bmp.naturalWidth;cv.height=bmp.height||bmp.naturalHeight;
      cv.getContext('2d').drawImage(bmp,0,0);
      var png=await new Promise(function(resolve){cv.toBlob(resolve,'image/png');});
      if(!png)throw new Error('png encode failed');
      return png;
    })().catch(function(e){delete copyImageCache[url];throw e;});
  }
  return copyImageCache[url];
}
function prepareCopyImage(src){
  var url=new URL(src,location.href).href;
  imagePngBlob(url).catch(function(){});
  var pre=new Image();pre.src=url; // warm the cache for selection copy
}
function selectionCopyImage(url){
  var div=document.createElement('div');div.contentEditable='true';
  div.style.position='fixed';div.style.left='-9999px';div.style.top='0';
  var img=document.createElement('img');img.src=url;div.appendChild(img);
  document.body.appendChild(div);
  var range=document.createRange();range.selectNode(img);
  var sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
  var ok=false;try{ok=document.execCommand('copy');}catch(e){}
  sel.removeAllRanges();div.remove();
  return ok;
}
async function copyImageToClipboard(src){
  var url=new URL(src,location.href).href;
  var pngPromise=imagePngBlob(url);
  if(navigator.clipboard&&navigator.clipboard.write&&typeof ClipboardItem!=='undefined'){
    try{
      // Issued synchronously in the tap handler; the promise value
      // keeps user activation valid while the PNG resolves.
      await navigator.clipboard.write([new ClipboardItem({'image/png':pngPromise})]);
      showToast(toastText('image'));return;
    }catch(e1){
      var png=await pngPromise; // a fetch/decode failure surfaces here
      try{
        await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
        showToast(toastText('image'));return;
      }catch(e2){
        if(selectionCopyImage(url)){showToast(toastText('image'));return;}
        throw e2;
      }
    }
  }
  if(selectionCopyImage(url)){showToast(toastText('image'));return;}
  throw new Error('no image clipboard');
}
async function copyOwnBubble(el){
  try{
    if(el.dataset.copyImage)await copyImageToClipboard(el.dataset.copyImage);
    else if(el.dataset.copyText!=null){await copyTextToClipboard(el.dataset.copyText);showToast(toastText('text'));}
  }catch(e){showToast(toastText('fail'));}
}
document.getElementById('thread').addEventListener('click',function(e){
  var el=e.target.closest?e.target.closest('.bubble.me'):null;
  if(!el)return;
  var sel=window.getSelection&&window.getSelection();
  if(sel&&!sel.isCollapsed&&String(sel).trim())return; // keep manual selection
  copyOwnBubble(el);
});
document.getElementById('thread').addEventListener('keydown',function(e){
  if(e.key!=='Enter'&&e.key!==' ')return;
  var el=e.target.closest?e.target.closest('.bubble.me'):null;
  if(!el)return;
  e.preventDefault();copyOwnBubble(el);
});
function bubble(text,cls){var d=document.createElement('div');d.className='bubble '+cls;d.textContent=text;if(cls.split(' ').indexOf('me')>=0&&text){d.dataset.copyText=text;d.title='Tap to copy';d.tabIndex=0;d.setAttribute('role','button');d.setAttribute('aria-label','Your message. Tap to copy.');}var th=document.getElementById('thread');th.appendChild(d);th.scrollTop=th.scrollHeight;return d;}
function demoId(){return window.tossboxDemoId||(window.tossboxDemoId=crypto.randomUUID());}
function taskBubble(m){var th=document.getElementById('thread');var wrap=document.createElement('div');wrap.className='task-wrap';var d=document.createElement('div');d.className='bubble them';d.textContent=m.text;
var sids=m.sample_ids||(m.sample_id?[m.sample_id]:(m.marker&&m.marker.sample_id?[m.marker.sample_id]:[]));sids.forEach(function(sid){var box=document.createElement('div');box.className='src-img';var im=document.createElement('img');im.src='/sample/'+sid;im.alt='Your tossed photo';box.appendChild(im);d.appendChild(box);});
wrap.appendChild(d);th.appendChild(wrap);th.scrollTop=th.scrollHeight;if(m.page_id!=null){var b=document.createElement('button');b.type='button';b.className='react-slot';b.textContent='+';b.title='React \uD83D\uDC4D to mark done';b.setAttribute('aria-label','React thumbs up to mark done');b.onclick=function(){b.disabled=true;fetch('/api/done',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({demo_id:demoId(),page_id:m.page_id})}).then(r=>r.json()).then(function(res){if(res.ok){d.classList.add('done');b.textContent='\uD83D\uDC4D';b.classList.add('filled');b.title='Done';}else b.disabled=false;}).catch(function(){b.disabled=false;});};wrap.appendChild(b);}return d;}
// List prompt (v2.57): the list never pops up by itself. 20s after
// the last toss the server offers a prompt ("Want to see your recent
// tasks?"); only tapping its 👍 reaction circle shows the list, one
// bubble per task. Server enforces the 20s quiet period too.
var listTimer=null,renderedGen=-1,pollToken=0,promptGenRendered=-1;
// Working indicator (v2.10): extraction takes ~9s, so 2s after a send
// with no list/reply yet, show an animated "Working on it…" bubble
// (and flip pending 👀 reactions to 🤔). Removed when the list/reply
// arrives. Dumps stay pending until their list renders; one list
// render clears all pending dumps.
var pendingWork=0,pendingDumps=0,workingTimer=null,workingEl=null,pendingReacts=[];
function showWorking(){if(workingEl||!pendingWork)return;
  workingEl=bubble('','them typing');
  workingEl.innerHTML='\uD83E\uDD14 Working on it<span class="dots"><span>.</span><span>.</span><span>.</span></span>';
  pendingReacts.forEach(function(r){if(!r.textContent||r.textContent==='\uD83D\uDC40')r.textContent='\uD83E\uDD14';});
  var th=document.getElementById('thread');th.scrollTop=th.scrollHeight;}
function hideWorking(){if(workingTimer){clearTimeout(workingTimer);workingTimer=null;}
  if(workingEl){workingEl.remove();workingEl=null;}pendingReacts=[];}
function workStart(react){pendingWork++;if(react)pendingReacts.push(react);
  if(workingEl)showWorking();
  else if(!workingTimer)workingTimer=setTimeout(function(){workingTimer=null;showWorking();},2000);}
function workDone(n){pendingWork=Math.max(0,pendingWork-(n||1));if(!pendingWork)hideWorking();}
function scheduleList(){var tok=++pollToken;if(listTimer)clearTimeout(listTimer);listTimer=setTimeout(function(){pollList(tok);},20000);}
function renderListPayload(d){
  if(d.generation!=null&&d.generation<=renderedGen)return;if(d.generation!=null)renderedGen=d.generation;
  if(d.note)bubble(d.note,'them');
  (d.messages||[]).forEach(taskBubble);
  (d.checks||[]).forEach(function(c){bubble('\u2753 '+c,'them');});
  if(!(d.messages||[]).length&&!d.note&&!(d.checks||[]).length)bubble('No tasks added or updated by your latest tosses. For the full list, just ask in plain words, e.g. "show me everything".','them');
}
function promptBubble(d){
  var th=document.getElementById('thread');var wrap=document.createElement('div');wrap.className='task-wrap';
  var b=document.createElement('div');b.className='bubble them';b.textContent=d.prompt_text||'Want to see your recent tasks? React \uD83D\uDC4D and I\u2019ll show them.';
  wrap.appendChild(b);th.appendChild(wrap);
  var slot=document.createElement('button');slot.type='button';slot.className='react-slot';slot.textContent='+';
  slot.title='React \uD83D\uDC4D to show the list';slot.setAttribute('aria-label','React thumbs up to show recent tasks');
  slot.onclick=function(){slot.disabled=true;
    fetch('/api/list',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({demo_id:demoId(),show:true,generation:d.generation})})
    .then(function(r){if(!r.ok)throw new Error('list '+r.status);return r.json();})
    .then(function(res){slot.textContent='\uD83D\uDC4D';slot.classList.add('filled');slot.title='Shown';renderListPayload(res);})
    .catch(function(){slot.disabled=false;});};
  wrap.appendChild(slot);th.scrollTop=th.scrollHeight;
}
function pollList(tok){if(tok!==pollToken)return;
  fetch('/api/list',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({demo_id:demoId()})})
  .then(function(r){if(!r.ok)throw new Error('list '+r.status);return r.json();}).then(function(d){if(tok!==pollToken)return;
    if(d.held){var hd=pendingDumps;pendingDumps=0;workDone(hd);return;}
    if(d.prompt){if(d.generation>promptGenRendered){promptGenRendered=d.generation;promptBubble(d);}var pd=pendingDumps;pendingDumps=0;workDone(pd);return;}
    if(!d.ready){setTimeout(function(){pollList(tok);},1000);return;}
    var dumpsDone=pendingDumps;pendingDumps=0;workDone(dumpsDone);
  }).catch(function(){if(tok===pollToken)setTimeout(function(){pollList(tok);},1500);});}
var examples=[
'Email the report to Alex by tomorrow 10:00 AM. Also book the dentist by Friday 3:00 PM. Buy milk and eggs on the way home.',
'Alex report: add the appendix, and the deadline moved to tomorrow noon',
'ship the final version today, it takes about 2 hours',
'I already booked the dentist',
'get rid of the milk and eggs note',
'what should I do now?'];
var sampleIds=['notebook','sticky','flyer','meeting','receipt','whiteboard'];
// Scenario (v2.45, fixed order, shortened from 12 turns): 4 text
// tosses and 4 sample photos interleaved in one fixed sequence,
// ending with asking what to do now. Story links kept: notebook
// shopping -> flyer sale, meeting memo -> sticky-note change,
// report appendix update, dentist booked. First turn stays text
// so the About modal is not covered. On a photo turn the picker
// opens by itself and the sample to press pulses pale-yellow,
// like the Send button.
var scenTurns=[
{kind:'text',text:examples[0]},
{kind:'photo',id:'notebook'},
{kind:'photo',id:'meeting'},
{kind:'text',text:examples[1]},
{kind:'photo',id:'sticky'},
{kind:'photo',id:'flyer'},
{kind:'text',text:examples[3]},
{kind:'text',text:examples[5]}];
var scenIdx=0;
var exampleText='';
var flyToken=0;
function fillExample(text){
  // v2.48 (paula feedback): the next scenario line used to load
  // into the input instantly on Send, so it looked as if the sent
  // text had stayed in the box. Now a text box flies in from above
  // the thread and the wording is transplanted into the input when
  // it lands, so it is visibly a NEW line arriving.
  var q=document.getElementById('q');
  var tok=++flyToken;
  exampleText=text;
  document.getElementById('go').classList.remove('pulse');
  var rect=q.getBoundingClientRect();
  var fly=document.createElement('div');
  fly.className='fly-box';fly.textContent=text;
  fly.style.left=rect.left+'px';fly.style.top=rect.top+'px';fly.style.width=rect.width+'px';
  document.body.appendChild(fly);
  var landed=false;
  var land=function(){
    if(landed)return;landed=true;
    fly.remove();
    if(tok!==flyToken)return;
    // Do not overwrite anything the user typed while it flew.
    if(q.value&&q.value!==text){exampleText='';return;}
    q.value=text;
    document.getElementById('go').classList.add('pulse');
  };
  if(fly.animate){
    var anim=fly.animate([
      {transform:'translate(70px,-190px) scale(.82) rotate(-3deg)',opacity:0},
      {transform:'translate(24px,-70px) scale(.94) rotate(-1deg)',opacity:1,offset:.55},
      {transform:'translate(0,0) scale(1) rotate(0deg)',opacity:1}
    ],{duration:680,easing:'cubic-bezier(.22,.9,.3,1)'});
    anim.onfinish=land;
    setTimeout(land,900);
  }else land();
}
function clearExamplePulse(){exampleText='';document.getElementById('go').classList.remove('pulse');}
document.getElementById('q').addEventListener('input',function(){if(exampleText&&this.value!==exampleText)clearExamplePulse();});
function scenAdvance(){
  scenIdx++;
  if(scenIdx>=scenTurns.length)return;
  var turn=scenTurns[scenIdx];
  if(turn.kind==='text'){fillExample(turn.text);return;}
  // Photo turn: no text is attached. Clear the input and open the
  // picker (defined below) with the target sample pulsing.
  document.getElementById('q').value='';flyToken++;clearExamplePulse();
  if(window.tossboxOpenPicker)window.tossboxOpenPicker(turn.id);
  else window.tossboxPendingPhotoTurn=turn.id;
}
window.tossboxScenPhotoDone=function(id){
  var turn=scenTurns[scenIdx];
  if(turn&&turn.kind==='photo'&&turn.id===id)scenAdvance();
};
fillExample(examples[0]);
// Send key: user-selectable. Default by client locale: IME locales
// (ja/zh/ko) default to Ctrl+Enter so Enter can confirm conversion;
// other locales default to Enter. Choice persists in localStorage.
var sendKeySel=document.getElementById('sendkey');
function sendKeyHint(){document.getElementById('sendkey-hint').textContent=sendKeySel.value==='ctrl'?'(Enter = new line)':'(Shift+Enter = new line)';}
try{
  var savedKey=localStorage.getItem('tossbox-sendkey');
  if(savedKey==='enter'||savedKey==='ctrl')sendKeySel.value=savedKey;
  else sendKeySel.value=/^(ja|zh|ko)/i.test(navigator.language||'')?'ctrl':'enter';
}catch(e){sendKeySel.value=/^(ja|zh|ko)/i.test(navigator.language||'')?'ctrl':'enter';}
sendKeyHint();
sendKeySel.onchange=function(){try{localStorage.setItem('tossbox-sendkey',sendKeySel.value);}catch(e){}sendKeyHint();};
document.getElementById('q').addEventListener('keydown',function(e){
  if(e.key!=='Enter'||e.isComposing)return;
  var send=sendKeySel.value==='ctrl'?(e.ctrlKey||e.metaKey):!e.shiftKey;
  if(send){e.preventDefault();document.getElementById('go').click();}
});
document.getElementById('go').onclick=function(){var q=document.getElementById('q');var text=q.value.trim();if(!text)return;var wasExample=exampleText&&q.value===exampleText;clearExamplePulse();q.value='';if(wasExample)scenAdvance();var mine=bubble(text,'me');var react=document.createElement('span');react.className='react';react.textContent='';mine.appendChild(react);doSend(text,mine,react);};
async function doSend(text,mine,react){
  var go=document.getElementById('go');
  
  
  setTimeout(function(){if(!react.textContent)react.textContent='👀';},700);var askLike=/[?？]\s*$|\b(what|when|where|who|which|find|search|memory|done)\b|何をしたら|何すれば|教えて|探して|完了|未完了一覧/i.test(text);
  if(askLike)react.textContent='🤔';else scheduleList(); // v2.57: prompt timer runs from this send; a newer send resets it
  workStart(react);
  // v2.35: no MEMORY-first fallback on asks -- the answer only;
  // the working indicator covers the wait.
  var memTimer=null;
  try{
  var d=null;
  for(var attempt=0;attempt<2&&!d;attempt++){
    try{
      const r=await fetch('/api/brain',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({text:text,sent_at:Date.now(),demo_id:(window.tossboxDemoId||(window.tossboxDemoId=crypto.randomUUID()))})});
      d=await r.json().catch(function(){return null;});
      // v2.48: a server error used to end silently (no kind, no
      // reply, reaction back to eyes). Treat non-OK / error JSON
      // as a failed send so the catch below shows an error.
      if(!r.ok||!d||d.error)throw new Error((d&&d.error)||('send failed ('+r.status+')'));
    }catch(e){ d=null; if(attempt===1) throw e; await new Promise(function(res){setTimeout(res,1000);}); }
  }
  clearTimeout(memTimer);
  if(window.tossboxPendingExample&&!document.getElementById('q').value){var pe=window.tossboxPendingExample;window.tossboxPendingExample=null;fillExample(pe);}
  react.textContent=d.kind==='dump'?'✅':'👀';
  if(d.kind==='dump'){bubble(d.recorded_text||d.reply||'Recorded.','them');workDone(1);} // v2.57: short text only; list waits for the 20s prompt + 👍
  else{if(d.messages&&d.messages.length){if(d.generation!=null&&d.generation>renderedGen)renderedGen=d.generation;d.messages.forEach(taskBubble);}
  else if(d.reply)bubble(d.reply,'them');
  workDone(1);}
  }catch(e){clearTimeout(memTimer);workDone(1);react.textContent='⚠️';
    // v2.48: show the failure plainly and put the text back in the
    // box (unless a scenario line / new typing already occupies
    // it) so Send retries the same message.
    var q=document.getElementById('q');
    var restored=false;
    if(!q.value){if(exampleText)window.tossboxPendingExample=exampleText;flyToken++;exampleText='';q.value=text;restored=true;}
    bubble('⚠️ Could not send: '+((e&&e.message)||'network error')+(restored?'. Your text is back in the box — press Send to retry.':'. Please try again.'),'them send-error');}
  
  
};

// Sample photo toss (v2.17): the web demo no longer takes free
// uploads; pick one of the 6 prepared samples and it goes through
// the same OCR -> task pipeline. (Linq thread photos are unchanged.)
(function(){
var btn=document.getElementById('attach'),overlay=document.getElementById('sample-overlay'),grid=document.getElementById('sample-grid');
if(!btn||!overlay||!grid)return;
var samples=[
['notebook','Notebook \u2014 dinner & shopping'],
['sticky','Sticky note \u2014 meeting change'],
['flyer','Store flyer \u2014 sale prices'],
['meeting','Meeting memo \u2014 prep list'],
['receipt','Receipt \u2014 groceries'],
['whiteboard','Whiteboard \u2014 this week']];
var targetId=null;
function closePicker(){overlay.hidden=true;
  // If a photo turn is still pending, pulse 📷 so it can be reopened.
  if(targetId)btn.classList.add('pulse');}
function openPicker(id){
  targetId=id||null;
  grid.querySelectorAll('.sample-item').forEach(function(el){
    el.classList.toggle('pulse',!!targetId&&el.getAttribute('data-sample')===targetId);});
  overlay.hidden=false;
}
window.tossboxOpenPicker=openPicker;
if(window.tossboxPendingPhotoTurn){openPicker(window.tossboxPendingPhotoTurn);window.tossboxPendingPhotoTurn=null;}
samples.forEach(function(sm){
  var b=document.createElement('button');b.type='button';b.className='sample-item';b.setAttribute('data-sample',sm[0]);
  var img=document.createElement('img');img.src='/sample/'+sm[0]+'/thumb';img.alt=sm[1];img.loading='lazy';
  b.appendChild(img);b.appendChild(document.createTextNode(sm[1]));
  b.onclick=function(){var wasTarget=targetId===sm[0];if(wasTarget){targetId=null;btn.classList.remove('pulse');}closePicker();tossSample(sm[0],sm[1]);if(wasTarget&&window.tossboxScenPhotoDone)window.tossboxScenPhotoDone(sm[0]);};
  grid.appendChild(b);
});
btn.onclick=function(){btn.classList.remove('pulse');openPicker(targetId);};
document.getElementById('sample-close').onclick=closePicker;
overlay.addEventListener('click',function(e){if(e.target===overlay)closePicker();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!overlay.hidden)closePicker();});
function tossSample(id,label){
  var me=bubble('','me');
  me.dataset.copyImage='/sample/'+id;me.title='Tap to copy image';me.tabIndex=0;me.setAttribute('role','button');me.setAttribute('aria-label','Your tossed photo. Tap to copy image.');
  if(window.prepareCopyImage)prepareCopyImage('/sample/'+id);
  var img=document.createElement('img');img.className='tossed';img.src='/sample/'+id+'/thumb';img.alt=label;me.appendChild(img);
    var react=document.createElement('span');react.className='react';react.textContent='\uD83D\uDC40';me.appendChild(react);workStart(react);
  var th=document.getElementById('thread');th.scrollTop=th.scrollHeight;
  scheduleList();
  fetch('/api/photo',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({demo_id:demoId(),sample_id:id,japanese:/^ja/i.test(navigator.language||'')})})
  .then(function(r){return r.json().catch(function(){return {ok:false,error:'send failed ('+r.status+')'};});}).then(function(res){
    if(res.ok){react.textContent='\u2705';bubble(res.recorded_text||'Recorded.','them');workDone(1);} // v2.57 short text only
    else{workDone(1);react.textContent='\u26A0\uFE0F';bubble('\u26A0\uFE0F \uD83D\uDCF7 Could not send the photo: '+(res.error||res.reply||'the server returned no reason')+(res.detail?' ('+String(res.detail).slice(0,160)+')':'')+'. Please try again.','them send-error');}
  }).catch(function(){workDone(1);react.textContent='\u26A0\uFE0F';bubble('\u26A0\uFE0F \uD83D\uDCF7 Could not send the photo: network error. Please try again.','them send-error');});
}
})();
</script><script src="https://app.merryshipmas.com/u.js" data-project="app2-linq-1cba64" defer></script></body></html>`;

const JUDGE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Tossbox — For judges</title>
<style>
body{font-family:-apple-system,system-ui,sans-serif;max-width:760px;margin:0 auto;padding:1rem;line-height:1.55;background:#fff;color:#111}
h1{font-size:1.5rem}h2{font-size:1.15rem;margin-top:1.6rem}
.thread{display:flex;flex-direction:column;gap:.45rem;margin:1rem 0;padding:.6rem;border:1px solid #e5e5ea;border-radius:16px}
.bubble{max-width:78%;padding:.55rem .85rem;border-radius:20px;white-space:pre-wrap;word-break:break-word}
.bubble.done{opacity:.55;text-decoration:line-through}
.bubble.done button{text-decoration:none}
.me{align-self:flex-end;background:#0b84ff;color:#fff;border-bottom-right-radius:6px}
.them{align-self:flex-start;background:#e9e9eb;color:#111;border-bottom-left-radius:6px}
code{background:#f2f2f7;padding:.1rem .35rem;border-radius:6px}
li{margin:.35rem 0}
</style></head><body>
<h1>Tossbox — 審査員向け / For judges</h1>
<p><a href="/">← Back to Tossbox</a> · <a href="/changelog">Version history</a></p>
<p>Tossbox is a real operator on a Linq iMessage/RCS thread, not an echo bot: toss notes/tasks/deadlines messily, ask later in plain words (e.g. "show me everything"), and it answers from your own tosses with the source shown. One-tap start: <a href="sms:${LINQ_NUMBER}?&body=START">START</a> on iMessage / RCS.</p>

<h2>recent 5 turns from everyone</h2>
<p style="font-size:.85rem;color:#555">Public mirror: anyone with this link can read these turns. Proper nouns are masked with emoji, and a masked version of tossed text can appear here. Photo tosses are never shown: a dummy placeholder image stands in for the real photo and its contents. Source: <a href="/api/turns">GET /api/turns</a> (redacted, latest 5).</p>
<div class="thread" id="turns">loading...</div>

<h2>API</h2>
<ul>
<li><code>GET /</code> — open public companion page (HTTP 200): one-tap <code>sms:${LINQ_NUMBER}?&amp;body=START</code> above the fold, plus a web demo.</li>
<li><code>GET /api/health</code> — liveness: <code>{"ok":true,"service":"tossbox","brain_configured":true}</code>. Status only, no diagnostics or identifiers.</li>
<li><code>GET /api/turns</code> — redacted recent 5 turns from everyone, chronological: <code>{"turns":[{"kind":"dump"|"ask","public_text":"..."}]}</code>. Only <code>kind</code> and masked <code>public_text</code>; never raw phone numbers or raw text. Photo turns carry no content at all: <code>{"kind":"dump","public_text":"📷","image":"/dummy-placeholder.jpg"}</code> — the dummy placeholder, never the real photo or its OCR text (v2.29).</li>
<li><code>POST /api/photo</code> — web demo sample photo toss (v2.17): body <code>{\"demo_id\":\"&lt;id&gt;\",\"sample_id\":\"notebook|sticky|flyer|meeting|receipt|whiteboard\"}</code>; the demo takes no free uploads. or <code>{\"demo_id\":\"&lt;id&gt;\",\"sample_ids\":[\"flyer\",\"meeting\"]}</code> to toss several at once (parallel OCR + parallel EXTRACT, v2.23). OCR via Workers AI vision, then the same dump pipeline; returns <code>{ok,ocr_model,ocr_text,generation}</code> or an honest error. <code>GET /sample/&lt;id&gt;</code> and <code>GET /sample/&lt;id&gt;/thumb</code> serve the prepared sample images.</li>
<li><code>POST /api/brain</code> — web tester for the same operator: body <code>{"text":"...","sent_at":&lt;ms&gt;,"demo_id":"&lt;id&gt;"}</code>, returns <code>{"reply":"...","kind":"dump"|"ask","intent":"..."}</code>. Dumps get only a very short text reply (<code>reply:"Recorded."</code>, also <code>recorded_text</code>); the list itself is never pushed — see <code>/api/list</code>. Demo state is scoped per <code>demo_id</code> (a fresh demo starts empty by design).</li>
<li><code>POST /api/list</code> — latest-batch list prompt/show for a <code>demo_id</code> (only tasks added/updated since the last shown list, not every open task; full list by asking in plain words). The list never pops up by itself: polling returns <code>{"prompt":true,"generation":n,"prompt_text":"Want to see your recent tasks? React 👍 and I'll show them."}</code> only after 20 quiet seconds since the last toss and aggregation finished. Reacting 👍 (web: tapping the prompt's empty reaction circle; API: re-POST with <code>{"show":true,"generation":n}</code>) returns <code>{"ready":true,"generation":n,"messages":[{"page_id":n,"text":"..."}]}</code>, one message per task. Idempotent re-fetch (v2.24): the claimed generation's payload is retained server-side, so re-requesting after a dropped response replays the same list (<code>already_sent:true</code> with messages) instead of an empty reply; the client renders each generation once.</li>
<li><code>POST /api/done</code> — mark a task done (web 👍 button): body <code>{"demo_id":"&lt;id&gt;","page_id":n}</code>. On Linq, reacting 👍 (<code>like</code> tapback / custom 👍 on RCS) to a list message does the same via the <code>reaction.added</code> webhook.</li>
<li><code>POST /api/memory</code> — demo-only full MEMORY for a <code>demo_id</code>: body <code>{"demo_id":"&lt;id&gt;"}</code>, returns <code>{"reply":"...","kind":"memory"}</code>. Shown in the demo when a reply takes over ~12s, instead of silence.</li>
<li><code>POST /webhook/linq</code> — Linq inbound webhook. Standard Webhooks verification (<code>whsec_</code> secret, HMAC-SHA256 of <code>id.timestamp.body</code>, 300s replay guard, fails closed without the secret, duplicate event IDs ignored). Sender handles are hashed server-side with HMAC-SHA256 to <code>u_&lt;24 hex&gt;</code>; raw phone numbers are never stored, and retrieval is scoped per hashed person. The web form never asks for a phone number.</li>
<li><code>GET /judge</code> — this page. <code>GET /changelog</code> — version history.</li>
</ul>

<h2>How it is built / 使用技術</h2>
<ul>
<li><b>Cloudflare Workers + D1</b> — companion page, API, Linq webhook, storage (posts, aggregated task pages, turns). Posts are purged after 30 days.</li>
<li><b>Linq iMessage/RCS sandbox</b> — real thread on ${LINQ_NUMBER}: reactions (👀 seen → 🤔 thinking → ✅ recorded). Each toss gets only a very short text reply ("Recorded."). The list does not pop up by itself, especially not mid-burst: 20 seconds after the last toss Tossbox asks "Want to see your recent tasks? React 👍 and I'll show them." and only when that prompt message gets a 👍 are just the tasks added/updated since the last shown list sent, one task per message (full list by asking in plain words). Reacting 👍 to a task message marks it done and strikes it through (iMessage: message edited via PATCH within 15 min; RCS/SMS or expired window: one struck-through copy sent). If processing takes over 2 seconds, a working indicator is shown (web demo: animated \u201cWorking on it\u2026\u201d bubble; Linq iMessage: typing indicator via POST /chats/{id}/typing \u2014 iMessage-only per Linq docs, so on RCS/SMS one \u201cWorking on it\u2026\u201d message is sent instead, at most once per in-flight batch). Asks still get a direct answer; if an ask takes over ~15s the full MEMORY is sent first and the real reply follows.</li>
<li><b>Agentverse Hosted Agent ("Tossbox Brain")</b> — extraction and intent judgement only (EXTRACT / INTENT / CHAT slots). The Worker validates the brain's proposed operations against a whitelist and applies them itself; confirmations are built from applied results.</li>
<li><b>Sources are code-located, never AI-quoted</b> — candidate selection → code locates the span in your original toss → verbatim verification → display. If the span is not found verbatim, no source line is shown. The source is presented for verification: users are told to check what the AI shows against the source and, if it is wrong, point it out by sending a correction message, which edits the record.</li>
<li><b>Photo reading (v2.14)</b> — toss a photo (web demo: 📷 picks one of 6 prepared samples since v2.17 (ticket sample removed in v2.27); in the Linq thread, send your own image): Cloudflare Workers AI vision transcribes the text, then the same extraction/aggregation pipeline files it as tasks. The stored original is the OCR transcript headed [from photo]; source lines quote OCR lines located and verbatim-verified in code. Source evidence for sample photos: the original sample image is shown plain (no marker — a fluorescent band was tried in v2.30 and removed in v2.31 because a wide band does not show where in a dense note to look) together with the quoted OCR source line, so the task can be checked against both. Linq thread photos: the image bytes are not stored; only Linq's own CDN URL for the photo is kept (person-scoped, never shown in this mirror or any API, purged after 48 hours / with the post at 30 days / on delete) so the list reply in your own thread can attach your original photo next to the task and its quoted OCR source line (v2.34). The transcript is stored under the same 30-day purge and masking.</li>
<li><b>Masking</b> — proper nouns in the public mirror are masked with emoji (brain names candidates, Worker validates and rebuilds the masked text from the original; mechanical masking for emails/phones/URLs). Timed tasks rank first when you ask what to do; untimed info/Ideas sit in a separate frame, linked to a related existing task when applicable.</li>
<li><b>Real-user counter</b> — official Merry Shipmas <code>/u.js</code> web counter embedded on the companion page (v2.1). Server-side hashed telemetry for thread users is not wired (no ingest key is shown in the app).</li>
<li><b>Not implemented (honestly)</b> — voice transcription: voice tosses get a 👀 and a placeholder record, not a reading of the content. Photo reading IS implemented (v2.14, see above); precise bbox overlay is not — evidence is the plain original image plus the quoted OCR line (web demo sample image; Linq thread: your photo attached to the list message via its Linq CDN URL, v2.34). Proactive reminder sending is also not implemented.</li>
</ul>
<script>
function loadTurns(){
  fetch('/api/turns').then(r=>r.json()).then(d=>{
    var el=document.getElementById('turns');el.innerHTML='';
    (d.turns||[]).slice().reverse().forEach(function(t){var d2=document.createElement('div');d2.className='bubble '+(t.kind==='ask'?'me':'them');if(t.image){var box=document.createElement('div');box.style.position='relative';box.style.maxWidth='240px';box.style.borderRadius='12px';box.style.overflow='hidden';box.style.lineHeight='0';var img=document.createElement('img');img.src=t.image;img.alt='Dummy placeholder image (real photo not shown)';img.style.width='100%';img.style.display='block';box.appendChild(img);d2.appendChild(box);var cap=document.createElement('div');cap.textContent='📷 photo toss — dummy placeholder; the real photo and its contents are not shown here.';cap.style.fontSize='.8rem';cap.style.marginTop='.35rem';d2.appendChild(cap);}else{d2.textContent=t.public_text;}el.appendChild(d2);});
    if(!el.children.length)el.textContent='(none yet)';
  }).catch(()=>{document.getElementById('turns').textContent='(unavailable)';});
}
loadTurns(); setInterval(loadTurns,60000); // v2.52: judge mirror poll 15s->60s (D1 reads)
</script><script src="https://app.merryshipmas.com/u.js" data-project="app2-linq-1cba64" defer></script></body></html>`;

let schemaPromise = null;
async function schema(env) {
  if (!schemaPromise)
    schemaPromise = schemaOnce(env).catch((e) => { schemaPromise = null; throw e; });
  return schemaPromise;
}
// v2.54: degraded-mode detection must probe an actual row READ.
// schema() is DDL (CREATE IF NOT EXISTS batch): it still succeeds
// while D1 is over its daily row-READ limit, so gating degraded
// mode on schema() throwing sent /api/photo, /api/list and
// /api/turns down the normal path, where the first SELECT threw
// and the outer catch returned a shape with no ok/error -- the
// web client showed "Could not send the photo: unknown error".
// Probe one indexed meta row, cached 20s per isolate.
let dbProbeCache = { at: 0, alive: true };
async function dbAlive(env) {
  const now = Date.now();
  if (now - dbProbeCache.at < 20000) return dbProbeCache.alive;
  try {
    await schema(env);
    // NB: a tiny meta lookup still succeeds over the limit (live
    // measured v2.54 first cut); probe the tables the product
    // actually reads, returning real rows.
    await env.DB.prepare("SELECT id FROM posts ORDER BY id DESC LIMIT 1").first();
    await env.DB.prepare("SELECT person FROM debounce LIMIT 1").first();
    await env.DB.prepare("SELECT id FROM turns ORDER BY id DESC LIMIT 1").first();
    dbProbeCache = { at: now, alive: true };
  } catch { dbProbeCache = { at: now, alive: false }; }
  return dbProbeCache.alive;
}
async function schemaOnce(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS items(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'text', title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '', keywords TEXT NOT NULL DEFAULT '[]',
      when_text TEXT NOT NULL DEFAULT '', where_text TEXT NOT NULL DEFAULT '',
      deadline TEXT NOT NULL DEFAULT '', effort_minutes INTEGER NOT NULL DEFAULT 0,
      public_text TEXT NOT NULL DEFAULT '', research_memo TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '', kv_key TEXT,
      bytes INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS acp_jobs(
      session TEXT PRIMARY KEY, person TEXT NOT NULL, chat_id TEXT NOT NULL,
      job_kind TEXT NOT NULL, item_id INTEGER, query TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'sent', reply TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS turns(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      kind TEXT NOT NULL, public_text TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS posts(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '', public_text TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pages(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open',
      deadline TEXT NOT NULL DEFAULT '', effort_minutes INTEGER NOT NULL DEFAULT 0,
      cycle TEXT NOT NULL DEFAULT '', keywords TEXT NOT NULL DEFAULT '[]',
      proper_nouns TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS page_posts(
      page_id INTEGER NOT NULL, post_id INTEGER NOT NULL, span TEXT NOT NULL DEFAULT '',
      PRIMARY KEY(page_id, post_id))`),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS processed_events(event_key TEXT PRIMARY KEY, at TEXT NOT NULL)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS debounce(
      person TEXT PRIMARY KEY, gen INTEGER NOT NULL DEFAULT 0,
      sent_gen INTEGER NOT NULL DEFAULT 0, last_at INTEGER NOT NULL DEFAULT 0,
      chat_id TEXT NOT NULL DEFAULT '', japanese INTEGER NOT NULL DEFAULT 0)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sent_messages(
      message_id TEXT PRIMARY KEY, person TEXT NOT NULL,
      page_id INTEGER, chat_id TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`),
    // v2.34: Linq CDN URL of a tossed photo, per post section, so the
    // list reply can attach the original photo as a media part.
    // Image bytes are still never stored; only Linq's own CDN URL,
    // person-scoped, never exposed by any API/judge mirror, purged
    // with the post (30 days) or after 48h (CDN ephemeral backstop).
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS photo_sources(
      post_id INTEGER NOT NULL, section_idx INTEGER NOT NULL,
      person TEXT NOT NULL, url TEXT NOT NULL, created_at INTEGER NOT NULL,
      PRIMARY KEY(post_id, section_idx))`),
    // v2.46: per-person message order tickets. Consecutive sends are
    // processed concurrently (web fetch / Linq webhook tasks), so a
    // what-now asked right after "I already booked the dentist" was
    // answered BEFORE the done op landed and still listed the task,
    // with the done note arriving after the list. Every message
    // takes a ticket; asks/mutations wait for earlier tickets to
    // finish, plain dumps register but never wait (parallel tosses
    // keep their speed).
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS person_queue(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      created_at INTEGER NOT NULL, done_at INTEGER)`),
    // v2.52: indexes. Without them every person-scoped query scanned
    // the whole table; waitPending alone re-scanned posts every
    // 200ms for up to 12s per ask. That burned the D1 free-tier
    // daily row-read limit on 2026-12-21 and took the whole
    // DB-backed product down (RCS photo toss got no reply at all).
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_posts_person_id ON posts(person,id)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_posts_person_agg ON posts(person,aggregated_at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_pages_person_status ON pages(person,status,updated_at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_items_person_created ON items(person,created_at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_items_post ON items(post_id)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_turns_post ON turns(post_id)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_queue_person ON person_queue(person,id)"),
  ]);
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN item_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN post_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE items ADD COLUMN post_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN sent_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN aggregated_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN deleted_at INTEGER").run(); } catch {}
  // v2.43: a correction is its own post pointing at the post it
  // corrects. The original body is never rewritten, so the source
  // display can cite before and after verbatim, in order.
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN corrects_post_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE person_queue ADD COLUMN sent_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE items ADD COLUMN deleted_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN deleted_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE pages ADD COLUMN remind_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE pages ADD COLUMN prev_status TEXT").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN note TEXT NOT NULL DEFAULT ''").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN inflight INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN inflight_at INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN working_at INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE sent_messages ADD COLUMN text TEXT NOT NULL DEFAULT ''").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE sent_messages ADD COLUMN struck INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN checks_sent TEXT NOT NULL DEFAULT ''").run(); } catch {}
  // v2.35: ask hold. When a question arrives while a debounced list
  // is still pending, that list generation is held (hold_gen) so the
  // thread gets the answer only; the held tasks ride the next toss
  // batch's list instead (list_at watermark is not advanced).
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN hold_gen INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  // v2.24: retained payload of the last claimed list generation, so a
  // re-request after a dropped /api/list response replays the same
  // list instead of already_sent + empty (display lost).
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN list_gen INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN list_payload TEXT NOT NULL DEFAULT ''").run(); } catch {}
  // v2.57: list prompt. The list no longer pops up by itself: 20s
  // after the last toss a "Want to see your recent tasks?" prompt is
  // offered (prompt_gen = generation the prompt was sent for), and
  // only a 👍 on that prompt shows the list.
  try { await env.DB.prepare("ALTER TABLE debounce ADD COLUMN prompt_gen INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  // v2.33: watermark of the last emitted list. The debounced list
  // shows only pages added/updated after it (latest toss batch), not
  // every open task again. On first add, rows whose last list was
  // already claimed start from now, so the next list is batch-only.
  try {
    await env.DB.prepare("ALTER TABLE debounce ADD COLUMN list_at INTEGER NOT NULL DEFAULT 0").run();
    await env.DB.prepare("UPDATE debounce SET list_at=? WHERE gen>0 AND sent_gen>=gen").bind(Date.now()).run();
  } catch {}
  // Backfill (2026-12-18): posts written before aggregated_at existed (or
  // already linked into items/pages) stayed NULL forever and inflated the
  // "still being aggregated" count. They are long since aggregated.
  try {
    // v2.52: this backfill UPDATE scanned posts+items+page_posts on
    // every cold isolate. It is a one-time 2026-12-18 cleanup; gate
    // it behind a meta flag so it never scans again.
    const bf = await env.DB.prepare("SELECT value FROM meta WHERE key='backfill_agg_1218'").first();
    if (!bf) {
      await env.DB.prepare(
        `UPDATE posts SET aggregated_at=created_at WHERE aggregated_at IS NULL AND (
           created_at < ?
           OR EXISTS (SELECT 1 FROM items WHERE items.post_id=posts.id)
           OR EXISTS (SELECT 1 FROM page_posts WHERE page_posts.post_id=posts.id))`
      ).bind(Date.now() - 3600e3).run();
      await env.DB.prepare("INSERT OR IGNORE INTO meta(key,value) VALUES('backfill_agg_1218','1')").run();
    }
  } catch {}
  // One-time cleanup (2026-12-17): turns written before this fix could carry
  // raw text in the public mirror. Replace every pre-fix public_text with a
  // placeholder; from now on only brain-emoji public_text is ever stored.
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO meta(key,value) VALUES('public_mirror_v2','1')").run();
  if (claim?.meta?.changes) {
    await env.DB.batch([
      env.DB.prepare("UPDATE turns SET public_text=CASE kind WHEN 'ask' THEN '❓' ELSE '📥' END"),
      env.DB.prepare("UPDATE items SET public_text='📥'"),
    ]);
  }
  // One-time cleanup (2026-12-17): last_send held the raw Linq send
  // response and was exposed via /api/health. Drop the stored row.
  const claim2 = await env.DB.prepare(
    "INSERT OR IGNORE INTO meta(key,value) VALUES('health_v2','1')").run();
  if (claim2?.meta?.changes) {
    await env.DB.prepare("DELETE FROM meta WHERE key='last_send'").run();
  }
}

const RETENTION_MS = 30 * 86400e3;
// 30-day retention: opportunistic, batch-limited purge on each request.
let lastPurgeAt = 0;
async function purgeOld(env, now = Date.now()) {
  if (now - lastPurgeAt < 60 * 60e3) return; // v2.52: hourly, purge subqueries scan
  lastPurgeAt = now;
  const cutoff = now - RETENTION_MS;
  try {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM page_posts WHERE post_id IN (SELECT id FROM posts WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM page_posts WHERE page_id IN (SELECT id FROM pages WHERE updated_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM turns WHERE id IN (SELECT id FROM turns WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM items WHERE id IN (SELECT id FROM items WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM photo_sources WHERE created_at<? OR post_id IN (SELECT id FROM posts WHERE created_at<? LIMIT 100)").bind(now - 48 * 3600e3, cutoff),
      env.DB.prepare("DELETE FROM posts WHERE id IN (SELECT id FROM posts WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM pages WHERE id IN (SELECT id FROM pages WHERE updated_at<? LIMIT 100)").bind(cutoff),
    ]);
  } catch {}
}

async function hashPerson(env, handle) {
  const key = await crypto.subtle.importKey("raw",
    new TextEncoder().encode(env.LINQ_WEBHOOK_SECRET || "tossbox"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(handle));
  return "u_" + [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

// v2.34: mediaUrls attach the tossed photo itself to the list
// message ({type:"media",url} per Linq docs; text+media may mix).
// Before this, sendLinq only ever sent a text part, so a photo task
// arrived as text with a "[from photo]" source and no image. If the
// media send fails (expired CDN URL etc.), retry text-only so the
// task message itself is never lost.
async function sendLinq(env, chatId, text, mediaUrls = []) {
  if (!env.LINQ_API_KEY) return null;
  const urls = [...new Set((mediaUrls || []).filter((u) => /^https:\/\//.test(String(u || ""))))].slice(0, 4);
  const attempt = async (withMedia) => {
    const parts = [{ type: "text", value: text }];
    if (withMedia) for (const u of urls) parts.push({ type: "media", url: u });
    const res = await fetch(`https://api.linqapp.com/api/partner/v3/chats/${chatId}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.LINQ_API_KEY}` },
      body: JSON.stringify({ message: { parts } }),
    });
    const raw = await res.text(); // drain; response body itself is never stored/exposed
    return { res, raw };
  };
  let { res, raw } = await attempt(urls.length > 0);
  if (!res.ok && urls.length) ({ res, raw } = await attempt(false));
  await schema(env);
  await env.DB.prepare("INSERT INTO meta(key,value) VALUES('last_send_status',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .bind(String(res.status)).run();
  // Message ID is kept only in sent_messages (list message -> task),
  // so a 👍 reaction can complete that task. Never returned by any API.
  try { const j = JSON.parse(raw); return j.id || j.message?.id || j.message_id || j.data?.id || null; }
  catch { return null; }
}


async function reactLinq(env, messageId, emoji, operation = "add") {
  if (!env.LINQ_API_KEY || !messageId) return false;
  try {
    const res = await fetch(`https://api.linqapp.com/api/partner/v3/messages/${messageId}/reactions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.LINQ_API_KEY}` },
      body: JSON.stringify({ operation, type: "custom", custom_emoji: emoji }),
    });
    await res.text();
    return res.ok;
  } catch { return false; }
}

// Strikethrough on 👍 (v2.11): iMessage messages can be edited via
// PATCH /v3/messages/{id} (within 15 min, max 5 edits). Unicode
// combining long stroke U+0336 renders as strikethrough in iMessage.
function strikeText(t) {
  return [...String(t || "")].map((c) => (c === "\n" ? c : c + "\u0336")).join("");
}
async function editLinqMessage(env, messageId, text) {
  if (!env.LINQ_API_KEY || !messageId) return false;
  try {
    const res = await fetch(`https://api.linqapp.com/api/partner/v3/messages/${messageId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.LINQ_API_KEY}` },
      body: JSON.stringify({ text }),
    });
    await res.text();
    return res.ok;
  } catch { return false; }
}

// Typing indicator (v2.10): POST/DELETE /chats/{chatId}/typing.
// Per Linq docs this is iMessage-only: on RCS/SMS the request is
// accepted (204) but no indicator is delivered, so RCS/SMS chats get
// one "Working on it…" message instead (claimWorking dedupes it to
// at most one per in-flight batch, so it does not become an
// individual reply to every toss).
async function typingLinq(env, chatId, operation = "start") {
  if (!env.LINQ_API_KEY || !chatId) return false;
  try {
    const res = await fetch(`https://api.linqapp.com/api/partner/v3/chats/${chatId}/typing`, {
      method: operation === "stop" ? "DELETE" : "POST",
      headers: { authorization: `Bearer ${env.LINQ_API_KEY}` },
    });
    await res.text();
    return res.ok;
  } catch { return false; }
}
async function claimWorking(env, person) {
  try {
    await env.DB.prepare("INSERT OR IGNORE INTO debounce(person) VALUES(?)").bind(person).run();
    const now = Date.now();
    const claim = await env.DB.prepare(
      "UPDATE debounce SET working_at=? WHERE person=? AND (working_at=0 OR working_at<?)"
    ).bind(now, person, now - 120000).run();
    return !!claim?.meta?.changes;
  } catch { return false; }
}
async function clearWorking(env, person) {
  try { await env.DB.prepare("UPDATE debounce SET working_at=0 WHERE person=?").bind(person).run(); } catch {}
}

async function acpSend(env, text, session = crypto.randomUUID()) {
  const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
  const envelope = await buildChatEnvelope({ identity, target: env.BRAIN_ADDRESS, session, text });
  const res = await fetch(SUBMIT_URL, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(envelope), signal: AbortSignal.timeout(5000),
  });
  await res.text().catch(() => "");
  if (!res.ok) throw new Error(`submit HTTP ${res.status}`);
  return session;
}


const OPS_LIKE = /\b(sorted|done|finished|complete[d]?|delete|remove|forget|clear|wipe|empty|archive|undo|restore|get rid|no longer|already|bought|booked|sent|paid|drop|bring .* back|push .* (to|back)|postpone|reschedule|actually|instead|not .*,|due soon|coming up|on my plate|did i|have i)\b|完了|終わっ|済ん|買った|予約した|送った|消し|削除|いらない|アーカイブ|元に戻|戻して|取り消|回して|延期|後回し|じゃなくて|ではなく|あったっけ|抱えて|期限.*近い/i;
// Update/mutation intents: no individual reply (v2.9). The debounced
// current list is the reply; only a failure note rides along with it.
const MUTATION_KINDS = new Set(["done","delete","delete_all","archive","edit","merge","split","remind","undo","postpone"]);
const FAIL_NOTE = /could not apply|no matching|nothing deleted|only one post|見つからなかった|できない|該当.*ない|復元できる.*ない/i;
// Plain dump = stored without a Brain CHAT round-trip. Ops-like short
// texts go to the Brain first and must NOT bump the list generation at
// receipt: doing so re-rendered the identical list (v2.8 duplication).
// Control/greeting messages are not tosses (v2.33): "START" (the
// one-tap sms body), greetings and acknowledgements used to fall
// into the dump path, where extraction invented unrelated tasks
// from them ("toss me a note"). They get a short reply and are
// never stored or extracted.
const CONTROL_MESSAGE = /^(start|hi|hello|hey|yo|test|testing|ok|okay|thanks|thank you|thx|yes|no|こんにちは|こんばんは|おはよう(ございます)?|ありがとう(ございます)?|はい|うん|テスト)[!.。！\s]*$/i;
function isControlMessage(text) {
  return CONTROL_MESSAGE.test(String(text || "").trim());
}
function isPlainDump(text) {
  const t = String(text || "").trim();
  return classify(t).kind === "dump" && !CLEAR_COMMAND.test(t)
    && !isControlMessage(t)
    && !(t.length <= 80 && OPS_LIKE.test(t));
}
const CLEAR_COMMAND = /^(memory|メモリ|未完了一覧|undo|restore|元に戻して|取り消して|復元して)$|show (me )?(everything|all|my list)|list (everything|all)|what have i got|on my plate|anything due soon|what('s| is) (due|coming up)|全部(見せて|教えて|出し)|抱えて|残ってるもの|一覧|何が残って|期限.*近い|近い.*期限|何をしたら|何すれば|what should i do|^(?:done|delete|remove|archive|merge|split|remind|edit|correct|change|完了|終わった)[:：\s]/i;
async function recordAsk(env, ctx, person, text) {
  const clear = CLEAR_COMMAND.test(String(text || "").trim());
  const ins = await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at) VALUES(?,?,?,?)")
    .bind(person, "ask", clear ? maskMechanical(text).slice(0, 280) : "❓", Date.now()).run();
  if (clear) return;
  const turnId = ins.meta.last_row_id;
  if (env.BRAIN_ADDRESS && env.ACP_CLIENT_SEED) {
    ctx.waitUntil((async () => {
      for (let attempt = 0; attempt < 1; attempt++) {
        try {
          const session = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
          ).bind(session, person, "", "mask", turnId, Date.now(), Date.now()).run();
          await acpSend(env, `EXTRACT\n${text}`, session);
          for (let i = 0; i < 8; i++) {
            await new Promise((r) => setTimeout(r, 200));
            const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
            if (job?.status === "done" && job.reply) {
              const ex = parseExtraction(job.reply, text);
              if (ex.publicText && ex.publicText !== "📥")
                await env.DB.prepare("UPDATE turns SET public_text=? WHERE id=?").bind(ex.publicText.replace(/^❓\s*/,""), turnId).run();
              return;
            }
          }
        } catch {}
      }
    })());
  }
}


async function openPages(env, person) {
  const rows = (await env.DB.prepare(
    "SELECT * FROM pages WHERE person=? AND status='open' ORDER BY updated_at DESC LIMIT 200"
  ).bind(person).all()).results || [];
  return rows.map(r => ({ ...r, keywords: JSON.parse(r.keywords || "[]"), proper_nouns: JSON.parse(r.proper_nouns || "[]") }));
}

// Source stage 1+2: attach ALL originals linked to each page (newest
// first), splitting multi-photo batch posts into their per-photo
// sections. Core selectSources then picks the original(s) whose span
// actually matches the task title (v2.32) -- "latest linked post"
// attached the wrong photo/quote to aggregated pages.
async function attachSources(env, pages) {
  for (const pg of pages) {
    const rows = (await env.DB.prepare(
      "SELECT posts.id AS post_id, posts.body AS body, posts.corrects_post_id AS corrects_post_id FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.person=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC LIMIT 20"
    ).bind(pg.id, pg.person).all()).results || [];
    // v2.34: photo CDN URLs for these posts (person-scoped, internal
    // only -- never serialised into any API response or the mirror).
    let photoUrls = new Map();
    try {
      const ids = rows.map((r) => r.post_id);
      if (ids.length) {
        const prs = (await env.DB.prepare(
          `SELECT post_id,section_idx,url FROM photo_sources WHERE person=? AND post_id IN (${ids.map(() => "?").join(",")})`
        ).bind(pg.person, ...ids).all()).results || [];
        photoUrls = new Map(prs.map((r) => [`${r.post_id}:${r.section_idx}`, r.url]));
      }
    } catch {}
    pg.sourcePosts = [];
    for (const r of rows) {
      let sectionIdx = 0;
      for (const section of String(r.body || "").split(/\n---\n/)) {
        if (section.trim()) {
          pg.sourcePosts.push({ body: section, postId: r.post_id, correctsPostId: r.corrects_post_id ?? null, photoUrl: photoUrls.get(`${r.post_id}:${sectionIdx}`) || null });
          sectionIdx++;
        }
      }
    }
    if (pg.sourcePosts.length) pg.sourceBody = pg.sourcePosts[0].body;
  }
  return pages;
}
async function memoryFullFor(env, person, japanese) {
  const pages = await attachSources(env, await openPages(env, person));
  return memoryFullReply(pages, japanese);
}
// Source stage for free-form CHAT replies: the brain no longer quotes;
// code selects the relevant pages and appends verified source lines.
async function appendVerifiedSources(env, person, message, reply, japanese) {
  try {
    const pages = await openPages(env, person);
    const ranked = rankCandidates(message, pages.map(pg => ({ ...pg, body: pg.title, createdAt: pg.updated_at }))).slice(0, 2);
    if (!ranked.length) return reply;
    const chosen = await attachSources(env, ranked.map(r => r.item));
    const lines = [];
    for (const pg of chosen) {
      // pageSourceLines: correction chains cite before/after/all,
      // verbatim, oldest first (v2.43).
      for (const line of pageSourceLines(pg, japanese).lines) {
        if (!reply.includes(line.replace(/^(出典|Source): /, "")) && !lines.includes(line))
          lines.push(line);
      }
    }
    return lines.length ? reply + "\n" + lines.join("\n") : reply;
  } catch { return reply; }
}

async function upsertPages(env, person, postId, extraction, now) {
  const pages = await openPages(env, person);
  // v2.23: match only against pages that existed before this post
  // (plus exact-title duplicates created in this batch). Matching
  // against pages created moments earlier in the same multi-photo
  // batch merged distinct photos into one page: section keywords
  // share dates/numbers, easily clearing the match threshold.
  const preExisting = pages.slice();
  const createdHere = [];
  const touched = [];
  for (const it of extraction.items) {
    it.deadline = it.deadline || it.when || "";
    // v2.46: a deadline may only move onto a page if it is grounded
    // in this item's own span (parseExtraction already strips
    // borrowed dates; this is the aggregation-side belt to that
    // brace, so a date from another item/section can never
    // overwrite an existing task's deadline).
    it.deadline = groundDateText(it.deadline, it.body || "", it.title,
      extraction.items.filter((o) => o !== it).map((o) => o.title));
    const sameTitle = [...createdHere, ...preExisting].find((pg) =>
      pg.title.trim().toLowerCase() === String(it.title || "").trim().toLowerCase());
    const match = sameTitle || matchPage(it, preExisting);
    if (match) {
      const kw = [...new Set([...match.keywords, ...it.keywords])].slice(0, 32);
      const pn = [...match.proper_nouns];
      for (const x of extraction.properNouns || []) if (!pn.some(y => y.text === x.text)) pn.push(x);
      await env.DB.prepare(
        "UPDATE pages SET deadline=CASE WHEN ?<>'' THEN ? ELSE deadline END, effort_minutes=CASE WHEN ?>0 THEN ? ELSE effort_minutes END, cycle=CASE WHEN ?<>'' THEN ? ELSE cycle END, keywords=?, proper_nouns=?, updated_at=? WHERE id=?"
      ).bind(it.deadline || "", it.deadline || "", it.effortMinutes || 0, it.effortMinutes || 0,
        it.cycle || "", it.cycle || "", JSON.stringify(kw), JSON.stringify(pn), now, match.id).run();
      Object.assign(match, { keywords: kw, deadline: it.deadline || match.deadline });
      // Related info links into the existing task page, even when the
      // new info itself has no time set.
      touched.push({ ...match, linked: true, untimed: isUntimed(match) && isUntimed(it) });
    } else {
      const ins = await env.DB.prepare(
        "INSERT INTO pages(person,title,status,deadline,effort_minutes,cycle,keywords,proper_nouns,created_at,updated_at) VALUES(?,?,'open',?,?,?,?,?,?,?)"
      ).bind(person, it.title, it.deadline || "", it.effortMinutes || 0, it.cycle || "",
        JSON.stringify(it.keywords), JSON.stringify(extraction.properNouns || []), now, now).run();
      const pg = { id: ins.meta.last_row_id, title: it.title, keywords: it.keywords, deadline: it.deadline || "", effort_minutes: it.effortMinutes || 0, cycle: it.cycle || "", proper_nouns: extraction.properNouns || [] };
      pages.unshift(pg); createdHere.push(pg);
      // No time and no related existing task: separate untimed frame.
      touched.push({ ...pg, linked: false, untimed: isUntimed(pg) });
    }
    await env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)")
      .bind(touched[touched.length - 1].id, postId, it.body || "").run();
  }
  return touched;
}

async function waitPending(env, person, sentAt) {
  const deadline = Date.now() + 12000;
  while (true) {
    const row = await env.DB.prepare(
      // Only recent posts can still be aggregating; anything older is a
      // leftover NULL (pre-column or failed job), not live work.
      "SELECT COUNT(*) AS c FROM posts WHERE person=? AND aggregated_at IS NULL AND deleted_at IS NULL AND COALESCE(sent_at,created_at)<=? AND COALESCE(sent_at,created_at)>=?"
    ).bind(person, sentAt, Date.now() - 10 * 60e3).first();
    const c = row?.c || 0;
    if (!c || Date.now() >= deadline) return c;
    await new Promise((r) => setTimeout(r, 600)); // v2.52: was 200ms full scans
  }
}


// Free-form intent via Brain INTENT job. Returns {intent,target} or
// null (old brain without INTENT, timeout, bad JSON) -> caller falls
// back to regex classify. Long notes skip this (clearly dump).
async function brainIntent(env, person, text) {
  if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return null;
  try {
    const session = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(session, person, "", "intent", null, now, now).run();
    await acpSend(env, `INTENT\n${text}`, session);
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 200));
      const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
      if (job?.status === "done" && job.reply) {
        const parsed = JSON.parse(String(job.reply).replace(/^```(?:json)?\s*|\s*```$/g, ""));
        if (["dump","ask","what_now","memory","done","delete","edit","merge","split","archive","undo","remind"].includes(parsed.intent))
          return { intent: parsed.intent, target: String(parsed.target || "").slice(0, 120),
                   target2: String(parsed.target2 || "").slice(0, 120),
                   value: String(parsed.value || "").slice(0, 500) };
        return null;
      }
    }
  } catch {}
  return null;
}

async function findPost(env, person, targetText, includeDeleted = false) {
  const posts = (await env.DB.prepare(
    `SELECT * FROM posts WHERE person=? AND deleted_at IS ${includeDeleted ? "NOT NULL" : "NULL"} ORDER BY id DESC LIMIT 200`
  ).bind(person).all()).results || [];
  if (!targetText) return posts[0] || null;
  const ranked = rankCandidates(targetText,
    posts.map(po => ({ ...po, title: po.body, keywords: keywords(po.body), createdAt: po.created_at })));
  return ranked[0]?.item || posts.find(po => po.body.toLowerCase().includes(targetText.toLowerCase())) || null;
}
async function findPage(env, person, targetText) {
  const pages = await openPages(env, person);
  // Exact title first (Brain is told to copy the open page title
  // verbatim for ops): a fuzzy match must never complete/delete a
  // different page that merely shares keywords.
  const exact = pages.find(pg => pg.title.trim().toLowerCase() === String(targetText || "").trim().toLowerCase());
  if (exact) return exact;
  return matchPage({ title: targetText, keywords: keywords(targetText) }, pages)
    || pages.find(pg => pg.title.toLowerCase().includes(String(targetText).toLowerCase()))
    || pages.find(pg => keywords(targetText).some(k => k.length >= 3 && pg.title.toLowerCase().includes(k)))
    || null;
}

// --- Text delete instruction (v2.36) ---
// Cause of "delete instruction not accepted": deletion only soft-
// deleted ONE original post. A task page aggregates several posts,
// so the page stayed open (source just switched to another linked
// post) and the task remained in MEMORY/what-now. Also explicit
// phrasings ("get rid of the milk and eggs note", "○○を消して")
// went to Brain CHAT first, which may reply without emitting an op.
// Now: explicit delete phrasing is handled deterministically in
// code, the matched PAGE (task) is soft-deleted together with its
// exclusive originals (shared originals stay), ambiguous matches
// ask for confirmation instead of deleting, and undo restores the
// page + the originals deleted in the same batch.
const DELETE_FILLER = new Set("the a an that this my please note task memo reminder entry notes tasks memos reminders entries tomorrow today yesterday next week month morning evening night monday tuesday wednesday thursday friday saturday sunday".split(" "));
function cleanDeleteTarget(t) {
  return String(t || "")
    .replace(/[。.!！?？]+$/g, "")
    .replace(/(の)?(メモ|タスク|ノート|記録|やつ|もの)$/g, "")
    .split(/\s+/).filter((w) => w && !DELETE_FILLER.has(w.toLowerCase())).join(" ")
    .trim();
}
function explicitDeleteTarget(text) {
  const t = String(text || "").trim();
  // Delete-all (v2.37): "全部削除" used to fall through to Brain
  // CHAT, which replied/stored without an op, so the user only got
  // the empty-batch list message and nothing was deleted. The
  // meaning judgement (INTENT/CHAT) must not be the only path for
  // an unambiguous instruction.
  if (/^(全部|全て|すべて|全件|みんな)(の)?(タスク|メモ|ノート|記録)?(を|は)?(削除|消去|消して|忘れて)(して|ください)?[。.!！\s]*$/.test(t)
      || /^(タスク|メモ|ノート|記録)(を|は)?(全部|全て|すべて|全件)(削除|消去|消して)(して|ください)?[。.!！\s]*$/.test(t)
      || /^(please\s+)?(delete|remove|clear|forget|erase|wipe|empty)\s+(all|everything)(\s+(the\s+)?(items?|tasks?|notes?|memos?|reminders?|entries))?(\s+(in|from)\s+(your|my|the)\s+(memory|list))?[.!\s]*$/i.test(t)
      || /^(please\s+)?(clear|wipe|empty|erase|delete)\s+(your|my|the)\s+(memory|list)[.!\s]*$/i.test(t)
      || /^(メモリ|記憶|一覧|リスト)(を|は)?(全部|全て|すべて|全件)?(削除|消去|消して|空にして)(して|ください)?[。.!！\s]*$/.test(t)
      || /^(please\s+)?(get rid of)\s+(all|everything)\b/i.test(t))
    return { target: "", strong: true, all: true };
  let m = t.match(/^(?:please\s+)?(?:get rid of|delete|remove|forget|erase|drop)\s+(.+)$/i);
  if (m) {
    const raw = m[1].trim();
    // "delete old files tomorrow" is a tossed task, not an instruction
    // about a saved note: only treat as delete instruction when it
    // names a note/task/etc., uses get-rid-of/forget, or the target
    // will be matched against existing pages by the caller.
    const namesSaved = /\b(note|task|memo|reminder|entry|notes|tasks)\b/i.test(raw)
      || /^(?:please\s+)?(?:get rid of|forget)\b/i.test(t);
    return { target: cleanDeleteTarget(raw), strong: namesSaved };
  }
  m = t.match(/^(.+?)(?:を|は)?(?:削除|消去|消して|忘れて)(?:して|ください)?[。.!！\s]*$/);
  if (m && m[1].trim().length >= 2) return { target: cleanDeleteTarget(m[1]), strong: true };
  // Natural delete (v2.42): "歯医者のメモいらない" worked via Brain
  // CHAT once and was stored as a toss the next time -- judgement
  // variance on an unambiguous phrasing. Deterministic in code;
  // no code-level match still falls through to Brain CHAT.
  m = t.match(/^(.+?)の(?:メモ|タスク|ノート|記録)(?:は)?(?:いらない|要らない|もういい|もういらない)[。.!！\s]*$/)
    || t.match(/^(.+?)(?:は|が)?(?:もう)?(?:いらない|要らない)[。.!！\s]*$/);
  if (m && m[1].trim().length >= 2) return { target: cleanDeleteTarget(m[1]), strong: true };
  m = t.match(/^(?:please\s+)?(?:drop|ditch|toss out)\s+(.+)$/i);
  if (m) return { target: cleanDeleteTarget(m[1]), strong: /\b(note|task|memo|reminder|entry)\b/i.test(m[1]) };
  return null;
}
function deleteScore(target, text, extraKw = []) {
  const tk = keywords(target, 24).filter((k) => !DELETE_FILLER.has(k));
  if (!tk.length) return 0;
  const hay = new Set([...keywords(text, 64), ...extraKw.map((k) => String(k).toLowerCase())]);
  let score = 0;
  for (const k of tk) if (hay.has(k)) score += 1;
  // Whole-target substring is a strong signal.
  if (target.length >= 3 && String(text).toLowerCase().includes(target.toLowerCase())) score += 2;
  return score;
}
async function softDeletePage(env, person, pg, now) {
  const linked = (await env.DB.prepare(
    "SELECT post_id FROM page_posts WHERE page_id=?").bind(pg.id).all()).results || [];
  const stmts = [
    env.DB.prepare("UPDATE pages SET prev_status=status,status='deleted',updated_at=? WHERE id=? AND person=? AND status<>'deleted'")
      .bind(now, pg.id, person),
  ];
  for (const { post_id } of linked) {
    // Only exclusive originals go with the page; an original shared
    // with another live page must survive for that page.
    const shared = await env.DB.prepare(
      `SELECT COUNT(*) AS c FROM page_posts pp JOIN pages pg2 ON pg2.id=pp.page_id
        WHERE pp.post_id=? AND pp.page_id<>? AND pg2.status<>'deleted'`
    ).bind(post_id, pg.id).first();
    if (shared?.c) continue;
    stmts.push(
      env.DB.prepare("UPDATE posts SET deleted_at=? WHERE id=? AND person=? AND deleted_at IS NULL").bind(now, post_id, person),
      env.DB.prepare("UPDATE items SET deleted_at=? WHERE post_id=? AND deleted_at IS NULL").bind(now, post_id),
      env.DB.prepare("UPDATE turns SET deleted_at=? WHERE post_id=? AND deleted_at IS NULL").bind(now, post_id),
      env.DB.prepare("DELETE FROM photo_sources WHERE post_id=?").bind(post_id),
    );
  }
  await env.DB.batch(stmts);
}


async function deleteAllPages(env, person, japanese) {
  const pages = await openPages(env, person);
  if (!pages.length)
    return { status: "none", reply: japanese ? "削除できるタスクがありません。" : "No open tasks to delete." };
  const now = Date.now();
  // Same stamp for the whole batch so one undo restores all of it.
  for (const pg of pages) await softDeletePage(env, person, pg, now);
  const names = pages.slice(0, 5).map((pg) => pg.title).join(japanese ? "、" : ", ");
  return { status: "deleted", reply: japanese
    ? `全部削除した（${pages.length}件、「元に戻して」で一括復元可）: ${names}${pages.length > 5 ? "…" : ""}`
    : `Deleted all ${pages.length} task(s) (say "undo" to restore them all): ${names}${pages.length > 5 ? "…" : ""}` };
}
async function deleteByTargetProbe(env, person, target) {
  const pages = await openPages(env, person);
  if (pages.some((pg) => deleteScore(target, pg.title, pg.keywords || []) > 0)) return true;
  const post = await findPost(env, person, target);
  return !!(post && deleteScore(target, post.body) > 0);
}
async function deleteByTarget(env, person, rawTarget, japanese) {
  const target = cleanDeleteTarget(rawTarget);
  if (!target) return { status: "none", reply: japanese ? "削除対象が分からなかった。" : "No matching task to delete." };
  const pages = await openPages(env, person);
  const scored = pages
    .map((pg) => ({ pg, score: deleteScore(target, pg.title, pg.keywords || []) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || (b.pg.updated_at || 0) - (a.pg.updated_at || 0));
  const now = Date.now();
  if (scored.length && scored[0].score >= 1) {
    const top = scored[0];
    const tied = scored.filter((r) => r.score === top.score);
    if (tied.length > 1) {
      const names = tied.slice(0, 4).map((r) => `「${r.pg.title}」`).join(japanese ? "、" : ", ");
      return { status: "ambiguous", reply: japanese
        ? `❓ 削除対象が複数あります: ${names}。どれを消しますか？名前をもう少し詳しく言ってください。`
        : `❓ More than one task matches: ${names}. Which one should I delete? Say it with a bit more detail.` };
    }
    await softDeletePage(env, person, top.pg, now);
    return { status: "deleted", reply: japanese
      ? `削除した（「元に戻して」で復元可）: ${top.pg.title}`
      : `Deleted (say "undo" to restore): ${top.pg.title}` };
  }
  // No page matched: fall back to an original post; if it feeds
  // exactly one open page, that page is the task the user means.
  const post = await findPost(env, person, target);
  if (post && deleteScore(target, post.body) > 0) {
    const linkedPages = (await env.DB.prepare(
      `SELECT pg.* FROM page_posts pp JOIN pages pg ON pg.id=pp.page_id
        WHERE pp.post_id=? AND pg.person=? AND pg.status='open'`
    ).bind(post.id, person).all()).results || [];
    if (linkedPages.length === 1) {
      const pg = { ...linkedPages[0], keywords: JSON.parse(linkedPages[0].keywords || "[]") };
      await softDeletePage(env, person, pg, now);
      return { status: "deleted", reply: japanese
        ? `削除した（「元に戻して」で復元可）: ${pg.title}`
        : `Deleted (say "undo" to restore): ${pg.title}` };
    }
    if (linkedPages.length > 1) {
      const names = linkedPages.slice(0, 4).map((r) => `「${r.title}」`).join(japanese ? "、" : ", ");
      return { status: "ambiguous", reply: japanese
        ? `❓ その原本は複数のタスクに紐付いています: ${names}。どれを消しますか？`
        : `❓ That note feeds more than one task: ${names}. Which one should I delete?` };
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE posts SET deleted_at=? WHERE id=? AND person=?").bind(now, post.id, person),
      env.DB.prepare("UPDATE items SET deleted_at=? WHERE post_id=?").bind(now, post.id),
      env.DB.prepare("UPDATE turns SET deleted_at=? WHERE post_id=?").bind(now, post.id),
      env.DB.prepare("DELETE FROM photo_sources WHERE post_id=?").bind(post.id),
    ]);
    const excerpt = post.body.length > 80 ? post.body.slice(0, 80) + "…" : post.body;
    return { status: "deleted", reply: japanese
      ? `削除した（「元に戻して」で復元可）: ${excerpt}`
      : `Deleted (say "undo" to restore): ${excerpt}` };
  }
  return { status: "none", reply: japanese
    ? `削除対象が見つからなかった: ${target}`
    : `No matching task to delete: ${target}` };
}
async function restoreLastDeleted(env, person, japanese) {
  // Page-level delete (v2.36) first: restore the most recently
  // deleted page and the originals soft-deleted in the same batch
  // (same deleted_at stamp as the page's updated_at).
  const pg = await env.DB.prepare(
    "SELECT * FROM pages WHERE person=? AND status='deleted' ORDER BY updated_at DESC LIMIT 1"
  ).bind(person).first();
  const post = await findPost(env, person, "", true);
  if (pg && (!post || (pg.updated_at || 0) >= (post.deleted_at || 0))) {
    // Restore the whole batch sharing the latest stamp (delete-all
    // stamps every page identically; a single delete is a batch of 1).
    const batch = (await env.DB.prepare(
      "SELECT * FROM pages WHERE person=? AND status='deleted' AND updated_at=? ORDER BY id"
    ).bind(person, pg.updated_at).all()).results || [pg];
    const ids = batch.map((b) => b.id);
    const marks = ids.map(() => "?").join(",");
    await env.DB.batch([
      env.DB.prepare(`UPDATE pages SET status=COALESCE(prev_status,'open'),prev_status=NULL,updated_at=? WHERE id IN (${marks})`)
        .bind(Date.now(), ...ids),
      env.DB.prepare(
        `UPDATE posts SET deleted_at=NULL WHERE person=? AND deleted_at=?
          AND id IN (SELECT post_id FROM page_posts WHERE page_id IN (${marks}))`
      ).bind(person, pg.updated_at, ...ids),
      env.DB.prepare(
        `UPDATE items SET deleted_at=NULL WHERE deleted_at=?
          AND post_id IN (SELECT post_id FROM page_posts WHERE page_id IN (${marks}))`
      ).bind(pg.updated_at, ...ids),
      env.DB.prepare(
        `UPDATE turns SET deleted_at=NULL WHERE deleted_at=?
          AND post_id IN (SELECT post_id FROM page_posts WHERE page_id IN (${marks}))`
      ).bind(pg.updated_at, ...ids),
    ]);
    if (batch.length > 1) {
      const names = batch.slice(0, 5).map((b) => b.title).join(japanese ? "、" : ", ");
      return { status: "restored", reply: japanese
        ? `復元した（${batch.length}件）: ${names}${batch.length > 5 ? "…" : ""}`
        : `Restored ${batch.length} task(s): ${names}${batch.length > 5 ? "…" : ""}` };
    }
    return { status: "restored", reply: japanese ? `復元した: ${pg.title}` : `Restored: ${pg.title}` };
  }
  if (!post) return { status: "none", reply: japanese ? "復元できる削除済みタスクがない。" : "Nothing deleted to restore." };
  await env.DB.batch([
    env.DB.prepare("UPDATE posts SET deleted_at=NULL WHERE id=?").bind(post.id),
    env.DB.prepare("UPDATE items SET deleted_at=NULL WHERE post_id=?").bind(post.id),
    env.DB.prepare("UPDATE turns SET deleted_at=NULL WHERE post_id=?").bind(post.id),
    env.DB.prepare("UPDATE pages SET status=COALESCE(prev_status,'open'),prev_status=NULL,updated_at=? WHERE status='deleted' AND id IN (SELECT page_id FROM page_posts WHERE post_id=?)").bind(Date.now(), post.id),
  ]);
  const excerpt = post.body.length > 80 ? post.body.slice(0, 80) + "…" : post.body;
  return { status: "restored", reply: japanese ? `復元した: ${excerpt}` : `Restored: ${excerpt}` };
}
async function fetchUrlNote(text) {
  const m = String(text).match(/https:\/\/[^\s)]+/);
  if (!m) return "";
  try {
    const res = await fetch(m[0], { headers: { "user-agent": "Tossbox/0.1" },
      signal: AbortSignal.timeout(5000) });
    if (!res.ok) return "";
    const html = (await res.text()).slice(0, 200000);
    const title = (html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || "";
    const excerpt = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
    return `\n[URL] ${title.trim()}${excerpt ? " — " + excerpt : ""}`;
  } catch { return ""; }
}


// Hybrid CHAT: DB stays truth. Worker selects relevant context (open
// pages + recent originals, capped), Brain converses and proposes ops;
// Worker validates and applies ops mechanically. Returns null on any
// failure (old brain without CHAT, timeout, bad JSON) -> caller falls
// back to INTENT/regex routing. Masking/retention/order unchanged.
const CHAT_OPS = ["done","delete","delete_all","archive","undo","edit","merge","split","remind","postpone"];
async function brainChat(env, person, text) {
  if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return null;
  try {
    const m = await env.DB.prepare("SELECT value FROM meta WHERE key='old_brain_until'").first();
    if (m && Number(m.value) > Date.now()) return { oldBrain: true };
  } catch {}
  try {
    // Demo decision: pass ALL open pages + recent posts, no relevance
    // filtering. Only a transport-size guard trims oldest post bodies
    // (keeping valid JSON) if the payload would exceed Brain limits.
    const pages = (await openPages(env, person)).map(pg => ({
      title: pg.title, deadline: pg.deadline, effort_minutes: pg.effort_minutes,
      cycle: pg.cycle, frame: isUntimed(pg) ? "untimed" : "timed",
      keywords: pg.keywords.slice(0, 8) }));
    let posts = ((await env.DB.prepare(
      "SELECT body,created_at FROM posts WHERE person=? AND deleted_at IS NULL ORDER BY id DESC LIMIT 50"
    ).bind(person).all()).results || []).reverse()
      .map(po => ({ body: po.body.slice(0, 300), at: new Date(po.created_at).toISOString() }));
    const build = () => JSON.stringify({
      message: text, now: new Date(Date.now() + 9 * 3600e3).toISOString().replace("Z", "+09:00"),
      pages, posts });
    let payload = build();
    while (payload.length > 8500 && posts.length > 1) { posts.shift(); payload = build(); }
    if (payload.length > 8500) { posts = posts.map(po => ({ ...po, body: po.body.slice(0, 80) })); payload = build(); }
    const session = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(session, person, "", "chat", null, now, now).run();
    await acpSend(env, `CHAT\n${payload}`, session);
    for (let i = 0; i < 45; i++) { // 200ms x 45 = 9s Brain window (v2.46)
      await new Promise((r) => setTimeout(r, 200));
      const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
      if (job?.status === "done" && job.reply) {
        const parsed = JSON.parse(String(job.reply).replace(/^```(?:json)?\s*|\s*```$/g, ""));
        if (!parsed || typeof parsed.reply !== "string") {
          if (/unknown job/.test(String(parsed?.error||""))) {
            try { await env.DB.prepare("INSERT INTO meta(key,value) VALUES('old_brain_until',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(Date.now()+120000)).run(); } catch {}
            return { oldBrain: true };
          }
          return null;
        }
        const ops = (Array.isArray(parsed.ops) ? parsed.ops : []).slice(0, 5)
          .filter(o => o && CHAT_OPS.includes(o.op))
          .map(o => ({ op: o.op, target: String(o.target || "").slice(0, 120),
                       value: String(o.value || "").slice(0, 500) }));
        const category = ["question","command","idea","schedule","ambiguous"].includes(parsed.category)
          ? parsed.category : "";
        return { reply: parsed.reply.slice(0, 1500), ops, store: !!parsed.store,
                 category, clarify: !!parsed.clarify || category === "ambiguous" };
      }
    }
  } catch {}
  return null;
}

// Consistency check (v2.18): Brain judges ONLY from its own context
// (this user's open pages + original posts + now) and returns short
// confirmation questions for things that look off inside it (booking
// deadline after the appointment, already-bought item still listed,
// unresolved change, expired deadline, duplicates). Questions ride
// along with the debounced list -- no extra individual replies.
// Identical questions already sent are suppressed.
async function brainCheck(env, person) {
  if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return [];
  try {
    const pages = (await openPages(env, person)).map(pg => ({
      title: pg.title, deadline: pg.deadline, effort_minutes: pg.effort_minutes,
      cycle: pg.cycle, frame: isUntimed(pg) ? "untimed" : "timed",
      keywords: pg.keywords.slice(0, 8) }));
    if (!pages.length) return [];
    let posts = ((await env.DB.prepare(
      "SELECT body,created_at FROM posts WHERE person=? AND deleted_at IS NULL ORDER BY id DESC LIMIT 50"
    ).bind(person).all()).results || []).reverse()
      .map(po => ({ body: po.body.slice(0, 300), at: new Date(po.created_at).toISOString() }));
    const build = () => JSON.stringify({
      now: new Date(Date.now() + 9 * 3600e3).toISOString().replace("Z", "+09:00"),
      pages, posts });
    let payload = build();
    while (payload.length > 8500 && posts.length > 1) { posts.shift(); payload = build(); }
    const session = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(session, person, "", "check", null, now, now).run();
    await acpSend(env, `CHECK\n${payload}`, session);
    for (let i = 0; i < 45; i++) { // 200ms x 45 = 9s Brain window (v2.46)
      await new Promise((r) => setTimeout(r, 200));
      const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
      if (job?.status === "done" && job.reply) {
        const parsed = JSON.parse(String(job.reply).replace(/^```(?:json)?\s*|\s*```$/g, ""));
        const checks = (Array.isArray(parsed?.checks) ? parsed.checks : [])
          .map(c => String(c).slice(0, 300)).filter(Boolean)
          // Mechanical false-alarm filter (v2.46): a question whose
          // own wording says a later post changes/moves/updates the
          // earlier value describes a resolved supersession, not a
          // conflict the user must choose between. Brain prompt says
          // the same; code disposes when judgement variance lets one
          // through (observed live twice in the fixed scenario).
          .filter(c => !/\b(later|newer|subsequent)\b[^?]*\b(changes?|changed|moves?|moved|updates?|updated|reschedules?|rescheduled|supersedes?)\b/i.test(c)
            && !/\b(changed|moved|updated|rescheduled)\s+(it\s+)?to\b[^?]*\bwhich\b/i.test(c))
          .slice(0, 3);
        if (!checks.length) return [];
        const row = await env.DB.prepare("SELECT checks_sent FROM debounce WHERE person=?").bind(person).first();
        const sent = new Set(String(row?.checks_sent || "").split("\n").filter(Boolean));
        const fresh = checks.filter(c => !sent.has(c));
        if (fresh.length) {
          const merged = [...sent, ...fresh].slice(-20).join("\n");
          await env.DB.prepare(
            "INSERT INTO debounce(person,gen,last_at,checks_sent) VALUES(?,0,0,?) ON CONFLICT(person) DO UPDATE SET checks_sent=excluded.checks_sent"
          ).bind(person, merged).run();
        }
        return fresh;
      }
    }
  } catch {}
  return [];
}

// Correction (edit) without rewriting the original (v2.43).
// The source display is a mechanical verbatim quote of the stored
// original; editing that body in place (replace target with value)
// produced garbled source sentences and destroyed the before
// wording. Now the correction is stored as its OWN post, verbatim
// as the user wrote it, pointing at the post it corrects
// (corrects_post_id) and linked to the same page(s). Source display
// then cites before and after (and any later correction) each on
// its own line, all verbatim. Items keep their original body; only
// their keyword index gains the correction's words, for search.
async function applyEditCorrection(env, person, targetText, correctionBody, japanese) {
  const body = String(correctionBody || "").trim();
  if (!body) return null;
  const post = await findPost(env, person, String(targetText || "").trim());
  if (!post) return null;
  const now = Date.now();
  const ins = await env.DB.prepare(
    "INSERT INTO posts(person,body,public_text,created_at,sent_at,aggregated_at,corrects_post_id) VALUES(?,?,?,?,?,?,?)"
  ).bind(person, body, "📥", now, now, now, post.id).run();
  const newPostId = ins.meta.last_row_id;
  let pageIds = ((await env.DB.prepare(
    "SELECT page_id FROM page_posts WHERE post_id=?").bind(post.id).all()).results || [])
    .map((r) => r.page_id);
  if (!pageIds.length) {
    const pg = await findPage(env, person, String(targetText || body));
    if (pg) pageIds = [pg.id];
  }
  const stmts = pageIds.map((pageId) =>
    env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)")
      .bind(pageId, newPostId, ""));
  if (pageIds.length)
    stmts.push(env.DB.prepare(
      `UPDATE pages SET updated_at=? WHERE id IN (${pageIds.map(() => "?").join(",")})`
    ).bind(now, ...pageIds));
  // A correction that moves the deadline ("deadline moved to
  // tomorrow noon") must move the page deadline too; leaving the
  // old value made the list show the superseded time and invited a
  // false consistency question. The new label is copied from the
  // user's own correction wording (grounded by construction).
  const dlM = body.match(/(?:deadline|due|moved to|changed to|rescheduled to|now)\b[^,.。]*?\b((?:tomorrow|today|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:\s+(?:at\s+)?(?:noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?|\d{1,2}\/\d{1,2}(?:\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?)/i);
  if (dlM && pageIds.length) {
    const label = dlM[1].trim();
    if (label && parseDeadline(label, now))
      stmts.push(env.DB.prepare(
        `UPDATE pages SET deadline=? WHERE id IN (${pageIds.map(() => "?").join(",")})`
      ).bind(label, ...pageIds));
  }
  if (stmts.length) await env.DB.batch(stmts);
  // Keyword index only (never the body): the corrected wording must
  // be findable, the original wording stays as the source.
  try {
    const items = (await env.DB.prepare(
      "SELECT id,keywords FROM items WHERE post_id=? AND deleted_at IS NULL").bind(post.id).all()).results || [];
    for (const it of items) {
      const kw = [...new Set([...JSON.parse(it.keywords || "[]"), ...keywords(body)])].slice(0, 32);
      await env.DB.prepare("UPDATE items SET keywords=? WHERE id=?")
        .bind(JSON.stringify(kw), it.id).run();
    }
  } catch {}
  const before = locateSourceSpan(body, post.body) || "";
  const label = japanese ? "出典" : "Source";
  const lines = [japanese ? "訂正した:" : "Edited:"];
  if (before) lines.push(`${label}: ${before}`);
  lines.push(`${label}: ${body}`);
  return { post, newPostId, reply: lines.join("\n") };
}

// Mechanically validate + apply Brain-proposed ops. Returns
// {applied:[confirmations], failed:[notes]}; never trusts Brain text.
async function applyOps(env, person, ops, japanese, userMessage = "") {
  const applied = [], failed = [];
  const now = Date.now();
  const seenOps = new Set();
  for (const o of ops) {
    // Brain sometimes emits the same op twice with differently
    // worded targets; the second then fails against the already
    // closed page and pollutes the confirmation note.
    const opKey = `${o.op}|${String(o.target || "").toLowerCase().replace(/[^a-z0-9぀-ヿ㐀-鿿]+/g, " ").trim()}`;
    if (seenOps.has(opKey)) continue;
    seenOps.add(opKey);
    try {
      if (o.op === "delete_all") {
        const r = await deleteAllPages(env, person, japanese);
        if (r.status === "deleted") applied.push(r.reply); else failed.push(r.reply);
      } else if (o.op === "undo") {
        const r = await restoreLastDeleted(env, person, japanese);
        if (r.status === "restored") applied.push(r.reply); else failed.push(r.reply);
      } else if (o.op === "delete") {
        const r = await deleteByTarget(env, person, o.target, japanese);
        if (r.status === "deleted") applied.push(r.reply); else failed.push(r.reply);
      } else if (o.op === "edit") {
        // v2.43: never rewrite the original post. The user's own
        // correction message is stored verbatim as a new post
        // pointing at the original; source display cites both.
        // (Brain's value is AI wording, never a source.)
        const r = await applyEditCorrection(env, person, o.target,
          String(userMessage || "").trim() || o.value, japanese);
        if (!r) { failed.push(japanese ? `訂正対象なし: ${o.target}` : `no post matching: ${o.target}`); continue; }
        applied.push(r.reply);
      } else if (o.op === "merge") {
        const a = await findPage(env, person, o.target);
        const b = await findPage(env, person, o.value);
        if (!a || !b || a.id === b.id) { failed.push(japanese ? "統合できる2ページなし" : "could not find two pages to merge"); continue; }
        const kw = [...new Set([...a.keywords, ...b.keywords])].slice(0, 32);
        await env.DB.batch([
          env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) SELECT ?,post_id,span FROM page_posts WHERE page_id=?").bind(a.id, b.id),
          env.DB.prepare("DELETE FROM page_posts WHERE page_id=?").bind(b.id),
          env.DB.prepare("UPDATE pages SET keywords=?,deadline=CASE WHEN deadline='' THEN ? ELSE deadline END,updated_at=? WHERE id=?").bind(JSON.stringify(kw), b.deadline || "", now, a.id),
          env.DB.prepare("DELETE FROM pages WHERE id=?").bind(b.id),
        ]);
        applied.push(japanese ? `統合した: ${b.title} → ${a.title}` : `Merged: ${b.title} into ${a.title}`);
      } else if (o.op === "split") {
        const pg = await findPage(env, person, o.target);
        const links = pg ? ((await env.DB.prepare(
          "SELECT posts.* FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC"
        ).bind(pg.id).all()).results || []) : [];
        if (!pg || links.length < 2) { failed.push(japanese ? `分割できない: ${o.target}` : `cannot split: ${o.target}`); continue; }
        const post = links[0];
        const ins = await env.DB.prepare(
          "INSERT INTO pages(person,title,status,deadline,effort_minutes,cycle,keywords,proper_nouns,created_at,updated_at) VALUES(?,?,'open','',0,'',?,'[]',?,?)"
        ).bind(person, post.body.slice(0, 80), JSON.stringify(keywords(post.body)), now, now).run();
        await env.DB.batch([
          env.DB.prepare("DELETE FROM page_posts WHERE page_id=? AND post_id=?").bind(pg.id, post.id),
          env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)").bind(ins.meta.last_row_id, post.id, ""),
        ]);
        applied.push(japanese ? `分割した: ${pg.title}` : `Split: ${pg.title}`);
      } else if (o.op === "postpone") {
        const pg = await findPage(env, person, o.target);
        if (!pg) { failed.push(japanese ? `該当ページなし: ${o.target}` : `no open page matching: ${o.target}`); continue; }
        const val = String(o.value || "").trim();
        let at = parseDeadline(val, now);
        if (!at) {
          const base = parseDeadline(pg.deadline || "", now) || now;
          if (/再来週|week after next/i.test(val)) at = base + 14 * 86400e3;
          else if (/来週|next week/i.test(val)) at = base + 7 * 86400e3;
          else if (/数日|few days/i.test(val)) at = base + 3 * 86400e3;
          else if (/明日|tomorrow/i.test(val)) at = now + 86400e3;
          else at = base + 86400e3; // bare "later / 後で": +1 day
        }
        const jst = new Date(at + 9 * 3600e3);
        const label = val && parseDeadline(val, now) ? val
          : `${jst.getUTCFullYear()}-${String(jst.getUTCMonth() + 1).padStart(2, "0")}-${String(jst.getUTCDate()).padStart(2, "0")}`;
        await env.DB.prepare("UPDATE pages SET deadline=?,updated_at=? WHERE id=?").bind(label, now, pg.id).run();
        applied.push(japanese ? `延期した: ${pg.title} → ${label}` : `Postponed: ${pg.title} → ${label}`);
      } else { // done | archive | remind: page ops
        const pg = await findPage(env, person, o.target);
        if (!pg) {
          // Duplicate op with different wording after the page
          // already closed in this batch: not a failure to report.
          if ((o.op === "done" || o.op === "archive") && seenOps.has(`${o.op}:applied`)) continue;
          failed.push(japanese ? `該当ページなし: ${o.target}` : `no open page matching: ${o.target}`); continue;
        }
        if (o.op === "remind") {
          const at = parseDeadline(o.value || "", now) || parseDeadline(pg.deadline || "", now) || now + 86400e3;
          await env.DB.prepare("UPDATE pages SET remind_at=?,updated_at=? WHERE id=?").bind(at, now, pg.id).run();
          applied.push(japanese ? `リマインダーを保存した: ${pg.title}（能動送信は未実装）`
                                 : `Reminder saved: ${pg.title} (proactive sending not implemented yet)`);
        } else {
          const upd = await env.DB.prepare("UPDATE pages SET status=?,updated_at=? WHERE id=? AND person=? AND status='open'")
            .bind(o.op === "done" ? "done" : "archived", now, pg.id, person).run();
          if (!upd?.meta?.changes) {
            failed.push(japanese ? `適用できなかった: ${pg.title}` : `could not apply to: ${pg.title}`);
            continue;
          }
          seenOps.add(`${o.op}:applied`);
          applied.push(o.op === "done"
            ? (japanese ? `完了にした: ${pg.title}` : `Marked done: ${pg.title}`)
            : (japanese ? `アーカイブした: ${pg.title}` : `Archived: ${pg.title}`));
        }
      }
    } catch { failed.push(`${o.op}: ${o.target}`); }
  }
  return { applied, failed };
}

// --- List prompt (v2.8 debounce, v2.57 prompt+👍) ---
// Each toss gets only a very short text reply ("Recorded."). The
// list does not pop up by itself -- especially not mid-burst: each
// dump bumps a per-person generation and stamps last_at (send time),
// and 20 quiet seconds after the last toss a prompt asks "Want to
// see your recent tasks?"; only a 👍 on that prompt emits the list,
// one message per task.
const PROMPT_DELAY_MS = 20000;
const DEBOUNCE_MS = PROMPT_DELAY_MS;
function recordedText(japanese) { return japanese ? "記録しました" : "Recorded."; }
function promptText(japanese) {
  return japanese
    ? "直近のタスクを見ますか？👍で表示します"
    : "Want to see your recent tasks? React 👍 and I'll show them.";
}
async function touchDebounce(env, person, chatId, japanese, note = "", at = 0) {
  await schema(env);
  const now = at || Date.now();
  await env.DB.prepare(
    `INSERT INTO debounce(person,gen,last_at,chat_id,japanese,note) VALUES(?,1,?,?,?,?)
     ON CONFLICT(person) DO UPDATE SET gen=gen+1,last_at=excluded.last_at,
       chat_id=CASE WHEN excluded.chat_id<>'' THEN excluded.chat_id ELSE chat_id END,
       japanese=excluded.japanese,
       note=CASE WHEN excluded.note<>'' THEN excluded.note ELSE note END`
  ).bind(person, now, chatId || "", japanese ? 1 : 0, note || "").run();
  const row = await env.DB.prepare("SELECT gen FROM debounce WHERE person=?").bind(person).first();
  return row?.gen || 1;
}
// v2.35: a question was just asked -- answer that only. Hold any
// pending debounced list generation so it does not flood in right
// after the answer; the next dump bumps gen past hold_gen and its
// batch list (since the list_at watermark) includes the held tasks.
async function holdListForAsk(env, person) {
  await schema(env);
  await env.DB.prepare(
    "INSERT INTO debounce(person,gen,last_at,hold_gen) VALUES(?,0,0,0) ON CONFLICT(person) DO UPDATE SET hold_gen=MAX(hold_gen,gen)"
  ).bind(person).run();
}
async function setDebounceNote(env, person, note) {
  if (!note) return;
  await schema(env);
  await env.DB.prepare(
    "INSERT INTO debounce(person,gen,last_at,note) VALUES(?,0,?,?) ON CONFLICT(person) DO UPDATE SET note=excluded.note"
  ).bind(person, Date.now(), note).run();
}
// In-flight processing (Brain CHAT / extraction) per person. The list
// is not ready while an update is still being applied, otherwise it
// renders the pre-update list and then again after the update.
async function inflightDelta(env, person, delta) {
  await schema(env);
  await env.DB.prepare(
    `INSERT INTO debounce(person,gen,last_at,inflight,inflight_at) VALUES(?,0,0,?,?)
     ON CONFLICT(person) DO UPDATE SET
       inflight=MAX(0,inflight+excluded.inflight), inflight_at=excluded.inflight_at`
  ).bind(person, delta, Date.now()).run();
}
function inflightActive(row) {
  return !!(row && row.inflight > 0 && Date.now() - (row.inflight_at || 0) < 90000);
}
// Suppress the individual reply for a mutation; the debounced list
// (with a failure note, if any) is the reply. Returns list generation.
async function mutationToList(env, person, chatId, japanese, out, reply) {
  // Delete/undo confirmations and ambiguous-target questions are the
  // point of the reply -- without the note the user sees an empty
  // list and cannot tell whether anything happened (v2.36).
  // v2.40: every mutation confirmation rides the list as a note --
  // a natural-language done/postpone/edit otherwise vanished into an
  // empty latest-batch list and looked like nothing happened.
  const note = String(reply || "").slice(0, 500);
  if (out.debounceGen) { await setDebounceNote(env, person, note); return out.debounceGen; }
  return touchDebounce(env, person, chatId, japanese, note, out.sentAt || 0);
}
// Debounced list = latest batch only (v2.33): pages added/updated
// after the previous list was emitted (debounce.list_at watermark).
// Re-listing every open task each time flooded the thread with the
// same tasks after every toss. Full list: what-now / MEMORY.
async function batchPages(env, person, sinceOverride = null) {
  const row = sinceOverride == null
    ? await env.DB.prepare("SELECT list_at FROM debounce WHERE person=?").bind(person).first() : null;
  const since = sinceOverride != null ? sinceOverride : (row?.list_at || 0);
  const pages = await openPages(env, person);
  return since ? pages.filter((pg) => (pg.updated_at || 0) > since) : pages;
}
// Linq list messages (flush + what-now): each task carries the
// photo(s) of the source section(s) core actually picked (score>=1,
// same correspondence rule as the web demo v2.32), as media_urls for
// sendLinq. Internal only; the web /api/list payload never gets them.
async function currentListMessages(env, person, japanese, full = false, sinceOverride = null) {
  const pages = await attachSources(env, full ? await openPages(env, person) : await batchPages(env, person, sinceOverride));
  const msgs = listMessages(pages, Date.now(), japanese);
  const byId = new Map(pages.map((pg) => [pg.id, pg]));
  for (const msg of msgs) {
    const pg = byId.get(msg.page_id);
    const picks = msg.source_picks || [];
    delete msg.source_picks;
    if (!pg) continue;
    const urls = [];
    for (const pick of picks) {
      if (pick.score < 1) continue;
      const section = pg.sourcePosts?.[pick.idx];
      const sampleId = sampleIdOfSection(section?.body);
      const u = section?.photoUrl
        || (sampleId ? `https://tossbox-merryshipmas2026.c8ev9.workers.dev/sample/${sampleId}` : null);
      if (u && !urls.includes(u)) urls.push(u);
    }
    if (urls.length) msg.media_urls = urls;
  }
  return msgs;
}
// Sample photo(s) for the original(s) actually quoted as source
// (v2.32): the image comes from the section whose span core
// selectSources picked for this task, and only when the title/span
// correspondence scored >= 1. No established correspondence -> no
// image (a wrong photo is worse than none). Shown plain, no marker
// (v2.31: a fluorescent band did not show where in a note to look).
function sampleIdOfSection(body) {
  const m = String(body || "").match(/^\[from photo sample:([a-z]+)\]/);
  return m && SAMPLES.some((x) => x.id === m[1]) ? m[1] : null;
}
async function currentListMessagesWeb(env, person, japanese, full = false, sinceOverride = null) {
  const pages = await attachSources(env, full ? await openPages(env, person) : await batchPages(env, person, sinceOverride));
  const msgs = listMessages(pages, Date.now(), japanese);
  const byId = new Map(pages.map((pg) => [pg.id, pg]));
  for (const msg of msgs) {
    const pg = byId.get(msg.page_id);
    const picks = msg.source_picks || [];
    delete msg.source_picks;
    if (!pg) continue;
    const ids = [];
    for (const pick of picks) {
      if (pick.score < 1) continue;
      const id = sampleIdOfSection(pg.sourcePosts?.[pick.idx]?.body);
      if (id && !ids.includes(id)) ids.push(id);
    }
    if (ids.length) { msg.sample_ids = ids; msg.sample_id = ids[0]; }
  }
  return msgs;
}
async function unaggregatedCount(env, person) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS c FROM posts WHERE person=? AND aggregated_at IS NULL AND deleted_at IS NULL AND COALESCE(sent_at,created_at)>=?"
  ).bind(person, Date.now() - 10 * 60e3).first();
  return row?.c || 0;
}
// Linq prompt flush: wait 20 quiet seconds after the last toss,
// claim the prompt for this generation exactly once, and ask. The
// list itself is sent only when that prompt gets a 👍
// (sendListLinq, from the reaction webhook).
async function flushListLinq(env, person, gen, chatId, japanese) {
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    const row = await env.DB.prepare("SELECT gen,sent_gen,last_at,note,inflight,inflight_at,list_at,hold_gen,prompt_gen FROM debounce WHERE person=?").bind(person).first();
    if (!row || row.gen !== gen) return; // a newer toss owns the prompt (timer reset)
    if (gen <= (row.hold_gen || 0)) return; // v2.35: a question intervened; answer only
    if (row.sent_gen >= gen || (row.prompt_gen || 0) >= gen) return; // already shown / prompted
    const quietFor = Date.now() - row.last_at;
    if (quietFor >= PROMPT_DELAY_MS && !inflightActive(row) && !(await unaggregatedCount(env, person))) {
      const claim = await env.DB.prepare(
        "UPDATE debounce SET prompt_gen=? WHERE person=? AND gen=? AND prompt_gen<? AND sent_gen<? AND gen>hold_gen"
      ).bind(gen, person, gen, gen, gen).run();
      if (!claim?.meta?.changes) return;
      const text = promptText(japanese);
      const mid = await sendLinq(env, chatId, text);
      if (mid) {
        try { // page_id 0 marks the list prompt (👍 -> send list)
          await env.DB.prepare(
            "INSERT OR REPLACE INTO sent_messages(message_id,person,page_id,chat_id,created_at,text) VALUES(?,?,?,?,?,?)"
          ).bind(String(mid), person, 0, chatId, Date.now(), text).run();
        } catch {}
      }
      return;
    }
    await new Promise((r) => setTimeout(r, Math.min(1000, Math.max(150, PROMPT_DELAY_MS - quietFor))));
  }
}
// Send the latest-batch list on Linq (👍 on the prompt). Claims the
// current generation so the same batch is not listed twice; a toss
// that arrived after the prompt is included (it is recent too) and
// its pending prompt is suppressed via sent_gen/prompt_gen.
async function sendListLinq(env, person, chatId, japanese) {
  const row = await env.DB.prepare("SELECT gen,sent_gen,note,list_at FROM debounce WHERE person=?").bind(person).first();
  if (!row?.gen || row.sent_gen >= row.gen) return;
  const buildStart = Date.now();
  const claim = await env.DB.prepare(
    "UPDATE debounce SET sent_gen=?,prompt_gen=?,list_at=? WHERE person=? AND gen=? AND sent_gen<?"
  ).bind(row.gen, row.gen, buildStart, person, row.gen, row.gen).run();
  if (!claim?.meta?.changes) return;
  if (row.note) {
    await sendLinq(env, chatId, row.note);
    await env.DB.prepare("UPDATE debounce SET note='' WHERE person=? AND gen=?").bind(person, row.gen).run();
  }
  const msgs = await currentListMessages(env, person, japanese, false, row.list_at || 0);
  if (!msgs.length) {
    await sendLinq(env, chatId, japanese
      ? "直近の投稿で追加・更新されたタスクはありません。全件は「全部見せて」と聞いてください。"
      : "No tasks added or updated by your latest tosses. For the full list, just ask in plain words, e.g. \"show me everything\".");
    return;
  }
  const checks = await brainCheck(env, person);
  for (const m of msgs) {
    const mid = await sendLinq(env, chatId, m.text, m.media_urls || []);
    if (mid && m.page_id != null) {
      try {
        await env.DB.prepare(
          "INSERT OR REPLACE INTO sent_messages(message_id,person,page_id,chat_id,created_at,text) VALUES(?,?,?,?,?,?)"
        ).bind(String(mid), person, m.page_id, chatId, Date.now(), m.text).run();
      } catch {}
    }
  }
  for (const c of checks) await sendLinq(env, chatId, "❓ " + c);
}

// Photo intake (v2.14): image -> text via Cloudflare Workers AI vision
// (env.AI binding). The vision model only transcribes; task extraction,
// span location and verbatim source verification stay in the existing
// code pipeline (AI names nothing, code locates the span in the OCR
// text). No bbox: OCR tokens with coordinates are not available from
// this route, so evidence is the quoted OCR line marked "[from photo]",
// never a fabricated box.
const OCR_PROMPT = "Transcribe ALL text visible in this image exactly as written, preserving line breaks. Include handwriting. Output ONLY the transcribed text lines. Do not describe the image, summarize, translate, explain or add anything. If there is no readable text, reply with exactly: NO_TEXT";
// v2.20: vision models sometimes append a prose description of the
// image after the transcript (observed on the flyer sample); that
// prose polluted extraction and source selection. Mechanically drop
// description paragraphs: long prose lines and known openers.
function cleanOcrText(text) {
  return String(text || "").split(/\n+/).map((l) => l.trim()).filter((l) =>
    l && !/^(the image|this image|the photo|in the image|the picture)\b/i.test(l)
    && !(l.length > 140 && /[.!?]$/.test(l) && l.split(/\s+/).length > 22)
  ).join("\n");
}
let ocrInFlight = 0;
async function ocrImage(env, bytes, mime) {
  ocrInFlight++;
  try { return await ocrImageInner(env, bytes, mime); }
  finally { ocrInFlight--; }
}
async function ocrImageInner(env, bytes, mime) {
  if (!env.AI) return { text: "", model: "", error: "no AI binding" };
  const t0 = Date.now();
  let bin = "";
  const chunk = 32768;
  for (let i = 0; i < bytes.length; i += chunk)
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  const dataUrl = `data:${mime || "image/jpeg"};base64,${btoa(bin)}`;
  // v2.21 parallelization. Measured serial path: photo toss 24s =
  // OCR ~16s (including a per-call license "agree" AI run before
  // every OCR) + Brain EXTRACT ~7.5s; a failed first model fell
  // through the whole serial fallback chain (65s observed).
  // Now: (1) no agree call unless the error asks for it (license
  // agreement is account-level, already given); (2) hedged race --
  // Gemma starts 5s after Llama if Llama has not answered, first
  // usable transcript wins, loser is ignored; LLaVA only if both
  // fail. Hedging bounds tail latency without doubling every call.
  const runLlama = async () => {
    try {
      return await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
        messages: [{ role: "user", content: OCR_PROMPT }], image: dataUrl, max_tokens: 640 });
    } catch (e) {
      if (!/agree|licen[cs]e/i.test(String(e?.message || e))) throw e;
      await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" });
      return env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
        messages: [{ role: "user", content: OCR_PROMPT }], image: dataUrl, max_tokens: 640 });
    }
  };
  const attempts = [
    ["@cf/meta/llama-3.2-11b-vision-instruct", runLlama],
    ["@cf/google/gemma-3-12b-it", () => env.AI.run("@cf/google/gemma-3-12b-it", {
      messages: [{ role: "user", content: [
        { type: "text", text: OCR_PROMPT },
        { type: "image_url", image_url: { url: dataUrl } }] }], max_tokens: 640 })],
    ["@cf/llava-hf/llava-1.5-7b-hf", () => env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
      prompt: OCR_PROMPT, image: [...bytes], max_tokens: 640 })],
  ];
  const settle = ([model, run]) => run().catch(async (e) => {
    // 429: one backed-off retry of the same model instead of piling
    // onto the next model immediately (rate-limit fallback).
    if (!/429|rate.?limit|too many/i.test(String(e?.message || e))) throw e;
    await new Promise((r) => setTimeout(r, 1200 + Math.random() * 800));
    return run();
  }).then((r) => {
    const text = cleanOcrText(String(r?.response || r?.result?.response || "").trim());
    if (text && text !== "NO_TEXT") return { text: text.slice(0, 3000), model, error: "" };
    throw new Error(model + ": " + (text === "NO_TEXT" ? "no_text" : "empty"));
  }, (e) => { throw new Error(model + ": " + String(e?.message || e).slice(0, 200)); });
  const hedged = new Promise((resolve, reject) => {
    let pending = 0, started = 0, errors = [];
    const launch = (i) => {
      if (i >= 2 || started > i) return;
      started = i + 1; pending++;
      settle(attempts[i]).then(resolve, (e) => {
        errors.push(e.message); pending--;
        if (started < 2) launch(1);
        else if (!pending) reject(new Error(errors.join(" | ")));
      });
    };
    launch(0);
    // v2.23: when many photos OCR at once, hedging every one would
    // double Workers AI calls and invite 429s; delay the hedge under
    // concurrency (failure still launches the second model at once).
    setTimeout(() => launch(1), ocrInFlight <= 2 ? 5000 : 15000);
  });
  try {
    const r = await hedged;
    return { ...r, ms: Date.now() - t0 };
  } catch (e) {
    try {
      const r = await settle(attempts[2]);
      return { ...r, ms: Date.now() - t0 };
    } catch (e2) {
      return { text: "", model: "", error: e.message + " | " + e2.message, ms: Date.now() - t0 };
    }
  }
}
// Photo toss -> same dump pipeline as text. The stored original is the
// OCR transcript headed "[from photo]"; sources quote OCR lines.
async function handlePhoto(env, ctx, person, chatId, bytes, mime, caption, out = {}) {
  const ocr = await ocrImage(env, bytes, mime);
  out.ocrModel = ocr.model; out.ocrError = ocr.error; out.ocrText = ocr.text; out.ocrMs = ocr.ms;
  if (!ocr.text) return null;
  const body = "save: [from photo]\n" + ocr.text + (caption ? "\n" + caption : "");
  return handleText(env, ctx, person, chatId, body, Date.now(), out);
}

// v2.23 multi-photo batch: OCR all photos in parallel, then ONE
// Brain EXTRACT over the combined transcripts (previously each photo
// paid its own OCR + EXTRACT serially -- Linq loop was fully serial,
// 3 photos measured 53.2s wall). Sections stay separated by --- and
// each keeps its [from photo] head, so source lines still quote the
// right OCR line verbatim.
async function handlePhotosBatch(env, ctx, person, chatId, photos, caption, out = {}, sampleIds = []) {
  const t0 = Date.now();
  const results = await Promise.all(photos.map((p) => ocrImage(env, p.bytes, p.mime)));
  out.photos = results.map((r) => ({ ok: !!r.text, model: r.model, error: r.error, ms: r.ms, text: r.text }));
  out.ocrMs = Date.now() - t0;
  const okIdx = results.map((r, i) => (r.text ? i : -1)).filter((i) => i >= 0);
  const ok = okIdx.map((i) => results[i]);
  // v2.30: sample photo sections carry their sample id so the source
  // band can be located later; Linq photos keep the plain head.
  const head = (r, k) => sampleIds[okIdx[k]] ? `[from photo sample:${sampleIds[okIdx[k]]}]` : "[from photo]";
  out.ocrText = ok.map((r) => r.text).join("\n---\n");
  out.ocrModel = ok[0]?.model || "";
  out.ocrError = results.filter((r) => !r.text).map((r) => r.error).join(" | ");
  if (!ok.length) return null;
  const body = "save: " + ok.map((r, k) => head(r, k) + "\n" + r.text).join("\n---\n")
    + (caption ? "\n" + caption : "");
  // EXTRACT runs per photo section in parallel (see dump branch).
  // One combined EXTRACT was tried twice: it merged distinct photos
  // into one item, then timed out into line-split fallback (31
  // junk items for 3 photos). Per-photo calls keep quality; the
  // Brain queue serializing them is the remaining bottleneck.
  out.sections = ok.map((r, k) => head(r, k) + "\n" + r.text);
  // v2.34: Linq CDN URL per section (null for web samples), stored
  // against the post in handleText so the list can attach the photo.
  out.photoUrls = okIdx.map((i) => photos[i]?.url || null);
  if (caption) out.sections.push(caption);
  return handleText(env, ctx, person, chatId, body, Date.now(), out);
}

// Per-person order (v2.46): every message takes a ticket in arrival
// order. Asks and mutations (anything that is not a plain dump)
// wait until every earlier ticket has finished, so an answer/list
// can never be computed from state that a just-sent update has not
// landed in yet ("I already booked the dentist" -> "what should I
// do now?" still listed the dentist, done note after the list).
// Plain dumps register their ticket but never wait: parallel tosses
// and multi-photo batches keep extracting concurrently, and the
// debounced list already waits for in-flight work. Stale tickets
// (crashed handler) stop blocking after 2 minutes; the wait itself
// is capped so a stuck predecessor cannot hang the thread.
async function acquireTicket(env, person, sentAt = Date.now()) {
  await schema(env);
  try {
    const ins = await env.DB.prepare(
      "INSERT INTO person_queue(person,created_at,sent_at) VALUES(?,?,?)"
    ).bind(person, Date.now(), sentAt).run();
    return ins.meta.last_row_id;
  } catch { return null; }
}
async function handleText(env, ctx, person, chatId, rawText, sentAt = Date.now(), out = {}) {
  const trimmed = String(rawText || "").trim();
  const needsOrder = trimmed && !isPlainDump(trimmed) && !isControlMessage(trimmed);
  // Ticket taken at route entry when the caller could (out.ticketId):
  // measured live, taking it here was too late -- the completion
  // report's request spent >0.5s in pre-handler awaits and its
  // ticket landed AFTER the following question's, so the question
  // saw no predecessor and answered from pre-update state.
  let ticketId = out.ticketId ?? await acquireTicket(env, person, sentAt);
  try {
    if (needsOrder && ticketId != null) {
      // Settle grace + send-time order: a predecessor sent just
      // before this message may register its ticket slightly after
      // ours (network/isolate scheduling); ordering by the client's
      // sent_at, after a short grace for it to register, keeps
      // "booked" ahead of the question that followed it.
      await new Promise((r) => setTimeout(r, 1500));
      const waitUntil = Date.now() + 45000;
      while (Date.now() < waitUntil) {
        const row = await env.DB.prepare(
          "SELECT COUNT(*) AS c FROM person_queue WHERE person=? AND id<>? AND done_at IS NULL AND created_at>=? AND COALESCE(sent_at,created_at)<?"
        ).bind(person, ticketId, Date.now() - 120000, sentAt).first();
        if (!row?.c) break;
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    return await handleTextInner(env, ctx, person, chatId, rawText, sentAt, out);
  } finally {
    if (ticketId != null) {
      try {
        await env.DB.prepare("UPDATE person_queue SET done_at=? WHERE id=?")
          .bind(Date.now(), ticketId).run();
        await env.DB.prepare(
          "DELETE FROM person_queue WHERE person=? AND (done_at<? OR (done_at IS NULL AND created_at<?))"
        ).bind(person, Date.now() - 3600e3, Date.now() - 600e3).run();
      } catch {}
    }
  }
}

async function handleTextInner(env, ctx, person, chatId, rawText, sentAt = Date.now(), out = {}) {
  const pendingNote = async () => {
    const c = await waitPending(env, person, sentAt);
    return c ? `\n(${c} earlier post(s) still being aggregated)` : "";
  };
  let { kind, text } = classify(rawText);
  const japanese = /[぀-ヿ㐀-鿿]/.test(text);
  await schema(env);
  if (isControlMessage(text)) {
    out.kind = "ask";
    return japanese
      ? "こんにちは。メモ・タスク・期限をそのまま投げてください。記録時は「記録しました」とだけ短く返します。リストは勝手に出ません。最後の送信から20秒後に「直近のタスクを見ますか？」と聞くので、そのメッセージに👍を付けると直近分のタスクだけを返します。全件は「全部見せて」と聞いてください。"
      : "Hi — toss notes, tasks and deadlines in here, messily. Each toss gets only a very short \"Recorded.\" reply. The list does not pop up by itself: 20 seconds after your last toss I ask \"Want to see your recent tasks?\" — react 👍 to that message and just the latest batch comes back, one per message. For everything open, just ask in plain words, e.g. \"show me everything\".";
  }
  // Free-form intent: short or question-like texts go to the Brain;
  // long notes are clearly dump and keep the fast path. Explicit
  // save/find prefixes and empty text skip intent too.
  let intent = null;
  const trimmed = String(rawText || "").trim();
  let chatReplyOverride = null;
  const opsLike = OPS_LIKE.test(trimmed);
  // Explicit delete instruction (v2.36): handled in code, before
  // Brain CHAT -- the Brain could reply conversationally without
  // emitting a delete op, so nothing was deleted. Weak phrasings
  // ("delete old files tomorrow") only count when the target
  // actually matches an existing page/post; otherwise they fall
  // through as a tossed task.
  const explicitDel = explicitDeleteTarget(trimmed);
  let forceDump = false;
  if (explicitDel && kind !== "empty") {
    await pendingNote();
    if (explicitDel.all) {
      out.kind = "delete";
      await recordAsk(env, ctx, person, text);
      const r = await deleteAllPages(env, person, japanese);
      return r.reply;
    }
    const probe = explicitDel.strong ? null : await deleteByTargetProbe(env, person, explicitDel.target);
    if (explicitDel.strong || probe) {
      const r = await deleteByTarget(env, person, explicitDel.target, japanese);
      if (r.status !== "none") {
        out.kind = "delete";
        await recordAsk(env, ctx, person, text);
        return r.reply;
      }
      // No code-level match (e.g. Japanese instruction naming an
      // English-titled task): fall through to Brain CHAT, which can
      // still propose a delete op with a translated target.
    } else {
      // Weak phrasing whose target matches nothing saved
      // ("delete old files tomorrow"): this is a new tossed task.
      // Do not let Brain CHAT reinterpret it as deleting some
      // existing task (observed live: it deleted an unrelated page).
      forceDump = true;
    }
  }
  // v2.40 natural-language operations: routing used to require an
  // ask shape or a narrow OPS_LIKE keyword, so plain phrasings
  // ("牛乳買ったよ", "I bought the milk", "push the meeting to next
  // week", "did I note anything about milk") fell into dump and
  // became junk tasks. Now every short message goes through Brain
  // CHAT meaning judgement first (when there is saved context to
  // act on); pure new info comes back store=true and dumps as
  // before. Long / multi-sentence tosses and URL tosses keep the
  // fast dump path, as does the very first toss (nothing to act on).
  // Undo natural phrasing (v2.41): Brain CHAT replied "restored"
  // without emitting an undo op (JA), or asked which item (EN), so
  // nothing came back. Undo of the last deletion is unambiguous --
  // deterministic in code, before CHAT.
  if (/^(やっぱり?|ごめん)?[、,\s]*(元に)?戻して(ください)?[。.!！\s]*$/.test(trimmed)
      || /^(取り消して|復元して|undo|restore)(ください)?[。.!！\s]*$/i.test(trimmed)
      || /^(please\s+)?(bring|put)\s+(that|it)\s+back[.!\s]*$/i.test(trimmed)
      || /^(oops[,\s]*)?undo(\s+that)?[.!\s]*$/i.test(trimmed)) {
    out.kind = "undo";
    await recordAsk(env, ctx, person, text);
    const r = await restoreLastDeleted(env, person, japanese);
    return r.reply;
  }
  const sentenceCount = (trimmed.match(/[。.!！?？]/g) || []).length;
  const chatCandidate = kind === "ask"
    || (trimmed.length <= 80 && sentenceCount <= 2 && !/https?:\/\//.test(trimmed));
  if (!forceDump && kind !== "empty" && !CLEAR_COMMAND.test(trimmed)
      && chatCandidate
      && !/^(save|memo|note|保存|メモ|find|search|探す|検索)[:：]/i.test(trimmed)
      && (kind === "ask" || (await openPages(env, person)).length > 0)) {
    await pendingNote(); // context must include earlier aggregated posts
    let chat = await brainChat(env, person, trimmed);
    // Judgement variance guard (v2.46): an ops-like short message
    // ("I already booked the dentist") that Brain CHAT waves through
    // as a plain store with no op leaves the task open. Re-ask the
    // Brain once; a second store verdict is accepted as a toss.
    if (chat && !chat.oldBrain && opsLike && chat.store && !chat.ops.length && !chat.reply) {
      const retry = await brainChat(env, person, trimmed);
      if (retry && !retry.oldBrain && (retry.ops.length || !retry.store)) chat = retry;
    }
    if (chat?.oldBrain) {
      // Hosted brain predates CHAT/INTENT: skip INTENT round-trip too
      // (it would only return the same unknown-job error and add ~6s,
      // which stacked with EXTRACT caused client timeouts/500s).
    } else if (chat) {
      // Validate Brain-proposed delete ops against the message
      // itself (v2.37): the semantic judgement may propose, code
      // disposes. A delete op whose target shares no keyword with
      // the message -- and the message is not a strong explicit
      // delete phrasing (translation case) -- is dropped, so the
      // Brain cannot delete an unrelated task on a tossed note.
      // Same validation for every targeted op (v2.40): the target
      // must share a keyword with the user's message, so the Brain
      // cannot complete/delete/postpone an unrelated task on a
      // tossed note. Undo has no target. Dropped ops are reported,
      // not silently swallowed behind a confirmation reply.
      const droppedOps = [];
      {
        const msgKw = new Set(keywords(trimmed, 32));
        chat.ops = chat.ops.filter((o) => {
          // delete_all is destructive: only when the message itself
          // carries an explicit all-scope (all/everything/memory/
          // 全部/メモリ...), never on a plain tossed note.
          const ok = o.op === "delete_all"
            ? /\b(all|everything|every)\b|memory|全部|全て|すべて|全件|メモリ|記憶/i.test(trimmed)
            : o.op === "undo" || explicitDel?.strong
            || keywords(o.target, 16).some((k) => msgKw.has(k));
          if (!ok) droppedOps.push(`${o.op}: ${o.target}`);
          return ok;
        });
      }
      // 4-way classification (v2.47): question / command / idea /
      // schedule. Ambiguous -> ask back which it is (user's
      // language), never guess-search or guess-store. A command
      // that produced no op is likewise asked back instead of
      // returning a search/listing reply. Idea/schedule always
      // store (extraction aggregates schedule with its date/time).
      if (chat.clarify || chat.category === "ambiguous"
          || (chat.category === "command" && !chat.ops.length && !chat.store)) {
        out.kind = "clarify";
        await recordAsk(env, ctx, person, text);
        return chat.reply || (japanese
          ? "❓ これは質問・命令・アイデア・予定のどれですか？"
          : "❓ Is that a question, a command, an idea, or a schedule?");
      }
      if ((chat.category === "idea" || chat.category === "schedule") && !chat.ops.length)
        chat.store = true;
      const { applied, failed } = chat.ops.length
        ? await applyOps(env, person, chat.ops, japanese, trimmed) : { applied: [], failed: [] };
      const failNote = (failed.length || droppedOps.length)
        ? `\n(${japanese ? "適用できなかった" : "could not apply"}: ${[...failed, ...droppedOps].join("; ")})` : "";
      if (!chat.store && (chat.reply || applied.length || failed.length)) {
        out.kind = chat.ops[0]?.op || "ask";
        await recordAsk(env, ctx, person, text);
        let reply = (chat.reply || applied.join("\n")) + failNote;
        // Separate source stage (code-located, verbatim-verified).
        if (chat.reply && !chat.ops.length)
          reply = await appendVerifiedSources(env, person, trimmed, reply, japanese);
        return reply; // v2.35: answer only, no aggregation note attached
      }
      // Pure dump (or dump + ops): store via the mechanical path below.
      kind = "dump";
      intent = { intent: "dump", target: "" }; // sentinel: skip regex branches
      if (applied.length || failed.length) {
        out.kind = chat.ops[0]?.op || "ask";
        chatReplyOverride = (chat.reply || applied.join("\n")) + failNote;
      }
    } else {
      // CHAT timed out / failed: Brain is busy; regex fallback now
      // instead of stacking an INTENT round-trip on top.
      intent = null;
    }
  }
  if (forceDump) { kind = "dump"; intent = { intent: "dump", target: "" }; }
  // Old hosted brain may call new commands "dump"; explicit command
  // shapes win over a dump verdict so regex fallback still applies.
  if (!forceDump && intent?.intent === "dump" && /^(undo|restore|元に戻して|取り消して|復元して)$|^(?:edit|correct|change|archive|merge|split|remind|delete|remove|done)[:：\s]|を(?:アーカイブ|削除|分割)|に(?:訂正|修正|変更)|を(?:統合|合体)/i.test(trimmed))
    intent = null;
  if (intent && !chatReplyOverride) kind = intent.intent === "dump" ? "dump" : "ask";
  if (!chatReplyOverride) out.kind = intent ? intent.intent : kind;
  if (intent?.intent === "memory" || (!intent && /^(memory|メモリ|未完了一覧)$|show (me )?(everything|all|my list)|list (everything|all)|what have i got|on my plate|全部(見せて|教えて|出し)|抱えて|残ってるもの|一覧(見せて|ちょうだい)?|何が残って/i.test(rawText))) {
    out.kind = "memory";
    await recordAsk(env, ctx, person, text);
    const note = await pendingNote(); return memoryReply(await openPages(env, person), japanese) + note;
  }
  const delM = intent?.intent === "delete" ? [text, intent.target || text]
    : (!intent ? (text.match(/^(?:delete|remove)[:：\s]+(.+)$/i)
        || text.match(/^(.+?)(?:を|は)?(?:削除|消して|消去)(?:して)?$/)) : null);
  if (delM) {
    out.kind = "delete";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const r = await deleteByTarget(env, person, delM[1].trim(), japanese);
    return r.reply;
  }
  // undo delete
  if (intent?.intent === "undo" || (!intent && /^(undo|restore|元に戻して|取り消して|復元して)$/i.test(text))) {
    out.kind = "undo";
    await recordAsk(env, ctx, person, text);
    const r = await restoreLastDeleted(env, person, japanese);
    return r.reply;
  }
  // edit / correct original
  const editM = intent?.intent === "edit" ? [text, intent.target || "", intent.value || ""]
    : (!intent ? (text.match(/^(?:edit|correct|change)[:：\s]+(.+?)\s+(?:to|->|→)\s+(.+)$/i)
        || text.match(/^(.+?)を(.+?)に(?:訂正|修正|変更)(?:して)?$/)) : null);
  if (editM) {
    out.kind = "edit";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    // v2.43: same rule as Brain edit ops -- the original post is
    // never rewritten. The corrected wording (the user's own words
    // after "to / に") is stored as a new post pointing at the
    // original, and source display cites before and after verbatim.
    const r = await applyEditCorrection(env, person, editM[1].trim(), editM[2].trim(), japanese);
    if (!r) return japanese ? "訂正対象が見つからなかった。" : "No matching post to edit.";
    return r.reply;
  }
  // archive page
  const archM = intent?.intent === "archive" ? [text, intent.target || text]
    : (!intent ? (text.match(/^archive[:：\s]+(.+)$/i) || text.match(/^(.+?)をアーカイブ(?:して)?$/)) : null);
  if (archM) {
    out.kind = "archive";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const pg = await findPage(env, person, archM[1].trim());
    if (!pg) return japanese ? "該当ページが見つからなかった。" : "No matching open page.";
    await env.DB.prepare("UPDATE pages SET status='archived',updated_at=? WHERE id=?").bind(Date.now(), pg.id).run();
    return japanese ? `アーカイブした: ${pg.title}` : `Archived: ${pg.title}`;
  }
  // merge pages
  const mergeM = intent?.intent === "merge" ? [text, intent.target || "", intent.target2 || ""]
    : (!intent ? (text.match(/^merge[:：\s]+(.+?)\s+(?:and|with|into)\s+(.+)$/i)
        || text.match(/^(.+?)と(.+?)を(?:統合|合体|まとめて)(?:して)?$/)) : null);
  if (mergeM && mergeM[1] && mergeM[2]) {
    out.kind = "merge";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const a = await findPage(env, person, mergeM[1].trim());
    const b = await findPage(env, person, mergeM[2].trim());
    if (!a || !b || a.id === b.id) return japanese ? "統合できる2ページが見つからなかった。" : "Could not find two distinct pages to merge.";
    const kw = [...new Set([...a.keywords, ...b.keywords])].slice(0, 32);
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) SELECT ?,post_id,span FROM page_posts WHERE page_id=?").bind(a.id, b.id),
      env.DB.prepare("DELETE FROM page_posts WHERE page_id=?").bind(b.id),
      env.DB.prepare("UPDATE pages SET keywords=?,deadline=CASE WHEN deadline='' THEN ? ELSE deadline END,updated_at=? WHERE id=?").bind(JSON.stringify(kw), b.deadline || "", Date.now(), a.id),
      env.DB.prepare("DELETE FROM pages WHERE id=?").bind(b.id),
    ]);
    return japanese ? `統合した: ${b.title} → ${a.title}` : `Merged: ${b.title} into ${a.title}`;
  }
  // split page (basic: move latest post to a new page)
  const splitM = intent?.intent === "split" ? [text, intent.target || text]
    : (!intent ? (text.match(/^split[:：\s]+(.+)$/i) || text.match(/^(.+?)を(?:分割|分けて)(?:して)?$/)) : null);
  if (splitM) {
    out.kind = "split";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const pg = await findPage(env, person, splitM[1].trim());
    if (!pg) return japanese ? "該当ページが見つからなかった。" : "No matching open page.";
    const links = (await env.DB.prepare(
      "SELECT posts.* FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC"
    ).bind(pg.id).all()).results || [];
    if (links.length < 2) return japanese ? "原本が1件だけなので分割できない。" : "Only one post on that page; nothing to split.";
    const post = links[0];
    const now = Date.now();
    const ins = await env.DB.prepare(
      "INSERT INTO pages(person,title,status,deadline,effort_minutes,cycle,keywords,proper_nouns,created_at,updated_at) VALUES(?,?,'open','',0,'',?,'[]',?,?)"
    ).bind(person, post.body.slice(0, 80), JSON.stringify(keywords(post.body)), now, now).run();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM page_posts WHERE page_id=? AND post_id=?").bind(pg.id, post.id),
      env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)").bind(ins.meta.last_row_id, post.id, ""),
    ]);
    return japanese ? `分割した: 最新の原本を新ページへ（${pg.title}）` : `Split: latest post moved to a new page from ${pg.title}`;
  }
  // reminder (stored only; no proactive send yet)
  const remM = intent?.intent === "remind" ? [text, intent.target || text, intent.value || ""]
    : (!intent ? (text.match(/^remind(?: me)?(?: about)?[:：\s]+(.+)$/i)
        || text.match(/^(.+?)(?:を|について)?(?:リマインド|提醒|知らせて)(?:して)?$/)) : null);
  if (remM) {
    out.kind = "remind";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const pg = await findPage(env, person, remM[1].trim());
    if (!pg) return japanese ? "該当ページが見つからなかった。" : "No matching open page.";
    const whenText = remM[2] || remM[1];
    const at = parseDeadline(whenText, Date.now()) || parseDeadline(pg.deadline || "", Date.now())
      || Date.now() + 86400e3;
    await env.DB.prepare("UPDATE pages SET remind_at=?,updated_at=? WHERE id=?").bind(at, Date.now(), pg.id).run();
    const whenStr = new Date(at).toISOString().slice(0, 16).replace("T", " ") + " UTC";
    return japanese
      ? `リマインダーを保存した: ${pg.title}（${whenStr}）。能動送信はまだ未実装です。`
      : `Reminder saved: ${pg.title} (${whenStr}). Proactive sending is not implemented yet.`;
  }
  const doneM = intent?.intent === "done" ? [text, intent.target || text]
    : (!intent ? text.match(/^(?:done|完了|終わった)[:：\s]+(.+)$/i) : null);
  if (doneM) {
    out.kind = "done";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const target = await findPage(env, person, doneM[1].trim());
    if (!target) return (japanese ? "該当する未完了ページが見つからなかった。" : "No matching open page.") + await pendingNote();
    await env.DB.prepare("UPDATE pages SET status='done',updated_at=? WHERE id=?").bind(Date.now(), target.id).run();
    return japanese ? `完了にした: ${target.title}` : `Marked done: ${target.title}`;
  }
  if (kind === "empty") return japanese ? "何か投げてみて。" : "Toss something in.";
  if (kind === "dump") {
    const now = Date.now();
    // Dedupe: identical text from the same person is not stored again;
    // 👀 only, aggregation skipped. (Re-toss after delete stores anew.)
    const recentBodies = (await env.DB.prepare(
      "SELECT body FROM posts WHERE person=? AND deleted_at IS NULL ORDER BY id DESC LIMIT 50"
    ).bind(person).all()).results || [];
    const dup = recentBodies.some(r => r.body === text || r.body.startsWith(text + "\n[URL]"));
    if (dup) {
      out.kind = "dump";
      if (!out.debounceGen) out.debounceGen = await touchDebounce(env, person, chatId, japanese);
      return japanese ? `記録済み（重複のため再保存なし）: ${text.slice(0, 200)}`
                      : `Already recorded (not stored again): ${text.slice(0, 200)}`;
    }
    const urlNote = await fetchUrlNote(text);
    if (urlNote) text = text + urlNote;
    const postIns = await env.DB.prepare(
      "INSERT INTO posts(person,body,public_text,created_at,sent_at) VALUES(?,?,?,?,?)"
    ).bind(person, text, "📥", now, sentAt).run();
    const postId = postIns.meta.last_row_id;
    await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at,post_id) VALUES(?,?,?,?,?)")
      .bind(person, "dump", "📥", now, postId).run();
    // v2.34: keep only Linq's own CDN URL per photo section (never
    // the bytes, never an arbitrary host), person-scoped, so the
    // debounced list can attach the original photo. Purged in
    // purgeOld (48h / with the post at 30 days) and on post delete.
    if (Array.isArray(out.photoUrls)) {
      for (let i = 0; i < out.photoUrls.length; i++) {
        const u = out.photoUrls[i];
        let host = "";
        try { host = new URL(u).hostname; } catch {}
        if (host !== "cdn.linqapp.com") continue;
        try {
          await env.DB.prepare(
            "INSERT OR REPLACE INTO photo_sources(post_id,section_idx,person,url,created_at) VALUES(?,?,?,?,?)"
          ).bind(postId, i, person, u, now).run();
        } catch {}
      }
    }
    // No individual reply (v2.8): the debounced list is the reply.
    if (!out.debounceGen) out.debounceGen = await touchDebounce(env, person, chatId, japanese);
    let extraction = null;
    const runExtract = async (sectionText) => {
      if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return null;
      try {
        const session = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
        ).bind(session, person, chatId || "", "extract", postId, now, now).run();
        await acpSend(env, `EXTRACT\n${sectionText}`, session);
        // Poll window must cover Brain LLM time: 200ms x 45 = 9s.
        // v2.22 tightened the interval 500->200ms but left 18
        // iterations = 3.6s, which silently fell back to one-item
        // extraction.
        for (let i = 0; i < 45; i++) {
          await new Promise((r) => setTimeout(r, 200));
          const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
          if (job?.status === "done" && job.reply) return parseExtraction(job.reply, sectionText);
        }
      } catch {}
      return null;
    };
    if (out.sections?.length > 1) {
      // v2.26: one EXTRACT_BATCH job; the Brain extracts each section
      // with parallel LLM calls inside a single handler invocation.
      // Separate ACP messages stacked ~3.6s each (hosted runtime
      // serialises delivery/processing), so per-photo jobs could not
      // reach "one photo's OCR time + one extraction". Fallback: the
      // v2.23 per-photo parallel path if the batch job fails.
      let parts = null;
      if (env.BRAIN_ADDRESS && env.ACP_CLIENT_SEED) {
        try {
          const session = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
          ).bind(session, person, chatId || "", "extract_batch", postId, now, now).run();
          await acpSend(env, `EXTRACT_BATCH\n${out.sections.join("\n===SECTION===\n")}`, session);
          for (let i = 0; i < 90 && !parts; i++) {
            await new Promise((r) => setTimeout(r, 200));
            const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
            if (job?.status === "done" && job.reply) {
              try {
                const parsed = JSON.parse(job.reply);
                if (Array.isArray(parsed.sections) && parsed.sections.length === out.sections.length)
                  parts = parsed.sections.map((s, j) => parseExtraction(JSON.stringify(s), out.sections[j]));
              } catch {}
              break;
            }
          }
        } catch {}
      }
      if (!parts) parts = await Promise.all(out.sections.map(runExtract));
      const items = [], properNouns = [];
      parts.forEach((ex, i) => {
        const e = ex || parseExtraction("", out.sections[i]);
        items.push(...e.items);
        for (const pn of e.properNouns || [])
          if (!properNouns.some((y) => y.text === pn.text)) properNouns.push(pn);
      });
      extraction = { items, properNouns, publicText: "", researchMemo: "", sourceUrl: "" };
    } else {
      extraction = await runExtract(text);
    }
    if (!extraction) extraction = parseExtraction("", text);
    // Insert one item per extracted entry, linked to the post. Guard
    // against duplicate inserts for the same post (retries/races).
    const existing = await env.DB.prepare("SELECT COUNT(*) AS c FROM items WHERE post_id=?").bind(postId).first();
    if (!existing?.c) {
      for (const it of extraction.items) {
        await env.DB.prepare(
          `INSERT INTO items(person,post_id,kind,title,body,keywords,when_text,where_text,deadline,effort_minutes,public_text,research_memo,source_url,created_at)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).bind(person, postId, "text", it.title, it.body || text, JSON.stringify(it.keywords),
          it.when, it.where, it.deadline, it.effortMinutes, extraction.publicText,
          extraction.researchMemo, extraction.sourceUrl, now).run();
      }
    }
    const touched = await upsertPages(env, person, postId, extraction, now);
    await env.DB.prepare("UPDATE posts SET aggregated_at=? WHERE id=?").bind(Date.now(), postId).run();
    if (extraction.publicText && extraction.publicText !== "📥") {
      await env.DB.prepare("UPDATE posts SET public_text=? WHERE id=?").bind(extraction.publicText, postId).run();
      await env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(extraction.publicText, postId).run();
    }
    let hl = text;
    for (const it of extraction.items) {
      if (it.deadline && hl.includes(it.deadline)) hl = hl.replace(it.deadline, `**${it.deadline}**`);
    }
    if (chatReplyOverride) return chatReplyOverride;
    const titles = touched.map((pg, i) => {
      const frame = pg.linked
        ? (japanese ? `（既存タスク「${pg.title}」に紐付け）` : ` (linked to existing task "${pg.title}")`)
        : pg.untimed
          ? (japanese ? "（時間未定・別枠）" : " (no time set, separate frame)")
          : "";
      return `${i + 1}. ${extraction.items[i]?.title || pg.title}${frame}`;
    }).join("\n");
    // Internal only: callers suppress dump replies and emit the
    // debounced current list (one task per message) instead.
    return `${japanese ? "整理した" : "Filed"}:\n${titles}`;
  }
  // Due-soon display (v2.40): deterministic, sorted by resolved
  // deadline in code -- a Brain summary could drop/reorder tasks.
  if (/期限.*近い|近い.*期限|anything due soon|what('s| is) (due|coming up)|due soon/i.test(rawText)) {
    out.kind = "ask";
    await recordAsk(env, ctx, person, text);
    const pages = await attachSources(env, await openPages(env, person));
    const timed = pages
      .map((pg) => ({ pg, dl: parseDeadline(pg.deadline || "", Date.now()) }))
      .filter((r) => r.dl)
      .sort((a, b) => a.dl - b.dl);
    if (!timed.length)
      return japanese ? "期限のあるタスクはない。" : "No tasks with a deadline.";
    const lines = [japanese ? "期限が近い順:" : "Due soonest first:"];
    for (const { pg, dl } of timed) {
      const jst = new Date(dl + 9 * 3600e3);
      const d = `${jst.getUTCFullYear()}-${String(jst.getUTCMonth() + 1).padStart(2, "0")}-${String(jst.getUTCDate()).padStart(2, "0")}`;
      lines.push(`- ${pg.title} (${pg.deadline} → ${d})`);
      for (const line of pageSourceLines(pg, japanese).lines)
        lines.push(`  ${line}`);
    }
    return lines.join("\n");
  }
  // ask -- v2.35: answer the question only. No list enumeration, no
  // pending-aggregation note; a pending debounced list is held at
  // receipt (holdListForAsk) and rides the next toss batch.
  const askNote = "";
  const pages = await openPages(env, person);
  if ((intent?.intent === "what_now" || (!intent && /何をしたら|何すれば|what should i do/i.test(text))) && pages.length) {
    await recordAsk(env, ctx, person, text);
    out.kind = "what_now";
    return whatNowReply(await attachSources(env, pages), Date.now(), japanese) + askNote;
  }
  if (pages.length && intent?.intent !== "what_now" && (intent || !/何をしたら|何すれば|what should i do/i.test(rawText))) {
    const rankedPages = rankCandidates(text, pages.map(pg => ({ ...pg, body: pg.title, createdAt: pg.updated_at })));
    if (rankedPages.length) {
      await recordAsk(env, ctx, person, text);
      const pg = rankedPages[0].item;
      await attachSources(env, [pg]);
      const bits = [pg.deadline, pg.effort_minutes ? `約${pg.effort_minutes}分` : "", pg.cycle].filter(Boolean).join(" / ");
      let reply = `${pg.title}${bits ? ` (${bits})` : ""}`;
      for (const line of pageSourceLines(pg, japanese).lines)
        reply += `\n${line}`;
      return reply + askNote;
    }
  }
  const rows = (await env.DB.prepare(
    "SELECT * FROM items WHERE person=? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 200"
  ).bind(person).all()).results || [];
  const items = rows.map((r) => ({ ...r, keywords: JSON.parse(r.keywords || "[]"), createdAt: r.created_at }));
  if (intent?.intent === "what_now" || (!intent && /何をしたら|何すれば|what should i do/i.test(rawText))) {
    await recordAsk(env, ctx, person, text);
    out.kind = "what_now"; return whatNowReply(items, Date.now(), japanese) + askNote;
  }
  const ranked = rankCandidates(text, items);
  await recordAsk(env, ctx, person, text);
  let reply = askReply(text, ranked, japanese);
  const top = ranked[0]?.item;
  if (top?.research_memo) {
    reply += `\n\n${japanese ? "調べたメモ" : "Research note"}: ${top.research_memo}`;
    if (top.source_url) reply += `\n${top.source_url}`;
  }
  return reply + askNote;
}

async function selfRegister(env, inboxUrl) {
  const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
  const headers = { "content-type": "application/json", authorization: `Bearer ${env.AGENTVERSE_API_KEY}` };
  const agentsApi = "https://agentverse.ai/v2/agents";
  const existing = await fetch(`${agentsApi}/${identity.address}`, { headers });
  if (existing.status === 404) {
    const chalRes = await fetch(`https://agentverse.ai/v2/identity/${identity.address}/challenge`, { headers });
    if (!chalRes.ok) throw new Error(`challenge HTTP ${chalRes.status}`);
    const { challenge } = await chalRes.json();
    const proof = { address: identity.address, challenge,
      challenge_response: await signData(identity, new TextEncoder().encode(challenge)) };
    const proofRes = await fetch("https://agentverse.ai/v2/identity",
      { method: "POST", headers, body: JSON.stringify(proof) });
    if (!proofRes.ok) throw new Error(`identity proof HTTP ${proofRes.status}`);
  }
  const reg = {
    address: identity.address, name: "Tossbox Web Client", handle: null,
    url: inboxUrl, agent_type: "uagent",
    profile: { description: "Linq client agent for the Tossbox brain.",
      readme: "# Tossbox Web Client", avatar_url: "", banner_url: "", starter_prompts: [] },
    endpoints: [{ url: "https://agentverse.ai/v2/agents/proxy/submit", weight: 1 }],
    protocols: [CHAT_PROTOCOL_DIGEST], metadata: { is_public: "False" },
  };
  const regRes = await fetch(agentsApi, { method: "POST", headers, body: JSON.stringify(reg) });
  if (!regRes.ok) throw new Error(`register HTTP ${regRes.status}: ${await regRes.text()}`);
  const ts = Math.floor(Date.now() / 1000);
  const digest = await sha256Bytes(new TextEncoder().encode(
    `{"agent_identifier":"${identity.address}","is_active":true,"timestamp":${ts}}`));
  const statusBody = { agent_identifier: identity.address, is_active: true, timestamp: ts,
    signature: await signDigestHex(identity, digest) };
  await fetch(`https://agentverse.ai/v1/almanac/agents/${identity.address}/status`,
    { method: "POST", headers, body: JSON.stringify(statusBody) });
  return identity.address;
}

// Standard Webhooks verification (guide requirement): whsec_ secret,
// HMAC-SHA256 of `${id}.${timestamp}.${body}`, 300s replay guard.
// Fails closed: without LINQ_WEBHOOK_SECRET no webhook is accepted, so a
// forged POST cannot inject turns or trigger Linq replies.
async function verifyWebhook(env, request, rawBody) {
  const secret = env.LINQ_WEBHOOK_SECRET;
  if (!secret) return false;
  const id = request.headers.get("webhook-id");
  const ts = request.headers.get("webhook-timestamp");
  const sigHeader = request.headers.get("webhook-signature");
  if (!id || !ts || !sigHeader) return false;
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!Number.isFinite(age) || age > 300) return false;
  let keyBytes;
  try { keyBytes = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (c) => c.charCodeAt(0)); }
  catch { return false; }
  const key = await crypto.subtle.importKey(
    "raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(`${id}.${ts}.${rawBody}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return sigHeader.split(" ").some((part) => part.replace(/^v1,/, "") === expected);
}

export default {
  async fetch(request, env, ctx) {
   try { return await handleFetch(request, env, ctx); }
   catch (e) {
     const u = new URL(request.url);
     if (u.pathname === "/api/photo")
       return json({ ok: false, error: "could not process the photo — please try again in a few seconds" });
     if (u.pathname.startsWith("/api/"))
       return json({ ok: false, error: "temporarily unavailable — ask again in a few seconds",
         reply: "Still catching up — ask again in a few seconds.", kind: "ask", intent: "error" });
     return new Response("error", { status: 500 });
   }
  },
};

const CHANGELOG=[["v2.57", "2026-12-21", "Recording message is now text only and very short, and the list no longer pops up by itself (user instruction): each toss gets just \"Recorded.\" / 「記録しました」 (a mutation gets its own short confirmation instead, no longer repeated as a list note). Especially in a burst the auto-list was clutter, so now 20 quiet seconds after the LAST toss Tossbox asks \"Want to see your recent tasks? React 👍 and I'll show them.\" / 「直近のタスクを見ますか？👍で表示します」 and only a 👍 on that prompt message shows the latest-batch list, one task per message (web demo: tap the prompt's empty reaction circle; /api/list is two-step prompt/show). A newer toss resets the 20s timer; asking a question still answers only and holds the prompt; what-now/full-list asks are unchanged. Applied to web demo, Linq thread, and the KV degraded mode alike (prompt state in debounce.prompt_gen / the fallback blob). Explanation updated in the first bubble, About, greeting and judges page."],["v2.56","2026-12-21","Degraded-mode list runaway fixed (screenshot showed 30. Whole Milk...): numbering was cumulative across every batch ever tossed in fallback storage, duplicates were re-added, and extraction fell to line-splitting (one task per OCR line) because Brain replies normally land in the D1 acp_jobs table, unreachable during the read-limit outage. Now: Brain EXTRACT runs in degraded mode too -- the reply is delivered to an isolate waiter / KV mailbox under the session UUID (direct POST and ACP inbox both feed it) and validated by the same parseExtraction grounding as the normal path; Workers AI is second with a strict merge-and-cap prompt; the last resort is ONE task for the whole note, never line-split. Numbering is per-list 1..n at presentation (stored text carries no number, old baked-in numbers stripped), duplicate titles are shown once instead of re-added, and a batch adds at most 8 tasks."],["v2.55","2026-12-21","Storage warning removed from user-facing replies: the degraded-mode note (Main storage is temporarily unavailable...) no longer appears in web notes, Linq messages, ask/memory replies, or photo error text. Degraded mode itself is unchanged and stays internal (KV fallback, auto-migration on D1 recovery); empty degraded replies now use the neutral No open pages wording."],["v2.54","2026-12-21","Photo toss in degraded mode fixed: a sample photo showed Could not send the photo: unknown error while the fallback-storage note appeared for text. Cause: degraded mode was gated on schema() throwing, but schema() is DDL (CREATE IF NOT EXISTS) and still succeeds while D1 is over its daily row-READ limit, so /api/photo, /api/list and /api/turns took the normal path, the first SELECT threw, and the outer catch returned a reply shape with no ok/error for the client to show. Now dbAlive() probes an actual indexed row read (meta, cached 20s per isolate) and gates photo/list/turns/done/memory/brain and the Linq webhook degraded paths; the outer catch returns a concrete ok:false error for /api/photo, and the client shows the server reason/detail instead of unknown error. Degraded photo OCR + extraction + KV fallback storage verified live."],["v2.53","2026-12-21","Fallback storage on Workers KV while D1 is over its daily read limit: D1 free limits are per account (5M rows read/day across every database), so a second D1 database would not help, and the other Cloudflare account token has no D1/KV scope. KV has a separate free allowance (100k reads / 1k writes per day), so degraded-mode tasks are now kept as one JSON blob per person in KV (one write per toss batch, 3-day TTL covering judging) instead of isolate memory only -- they survive isolate restarts and are shared across locations (eventual consistency; same-key 1 write/sec, isolate cache authoritative in-process). When D1 reads return, the next list/webhook for that person imports the fallback tasks into real pages/posts once and marks the blob imported, so the normal path fully replaces the fallback. Luxor Sandbox / Muse VM were considered and rejected for this: no stable public endpoint with a shared secret was available to wire in before the deadline without new exposure. Avoidance going forward: indexes (v2.52), no polling full scans, judge mirror 60s, purge hourly, schema/backfill gated; a paid Workers plan remains the only way to raise the D1 ceiling itself."],["v2.52","2026-12-21","Outage fix: an RCS photo toss got no reaction and no reply. Cause: the account hit D1 free-tier daily row-read limit -- person-scoped queries had no indexes, so each one scanned whole tables (waitPending re-scanned posts every 200ms for up to 12s per ask; the 2026-12-18 backfill UPDATE scanned on every cold isolate; judge mirror polled every 15s). Every DB-backed path then threw before even the seen reaction. Fixes: indexes on posts/pages/items/turns/person_queue person keys, backfill gated behind a one-time meta flag, purge hourly, waitPending poll 600ms, judge poll 60s. And a degraded mode while the DB is unavailable: Linq tosses still get the seen reaction, photo OCR + extraction (Workers AI) and a task list reply kept in session memory only, with an honest storage-unavailable note; web demo photo/text/list/done/memory and the judges mirror likewise answer from session memory instead of erroring. Normal DB path resumes by itself when reads return. RCS media-part detection also broadened (type image/photo/media, not only mime/extension)."],["v2.51","2026-12-21","Image tap-to-copy puts the image itself on the clipboard, never its link: v2.50 fetched and PNG-encoded before calling clipboard.write, which can spend the tap user-activation window (notably Safari), and then fell back to copying the image link. Now the PNG is prepared and cached when the photo is tossed, the write is issued synchronously in the tap handler with a Promise<Blob> ClipboardItem value, a rejected write retries once with the resolved blob and then with a selection copy of the loaded image, and a final failure shows an error toast instead of copying a link. Decode falls back from createImageBitmap to an Image element where needed."],["v2.50","2026-12-21","Tap to copy your own tosses (web demo): tapping a message you sent copies it -- text to the clipboard as text, a tossed sample photo as an image (converted to PNG via canvas for ClipboardItem, with the image link copied instead where image clipboard is unavailable or fails) -- and a small toast confirms the copy (Copied / Image copied / Image link copied, Japanese on Japanese-locale browsers; a failure toast shows if copying is not possible). Manual text selection is left alone, and own bubbles are keyboard-focusable (Enter/Space copies)."],["v2.49","2026-12-21","Guidance wording no longer names specific commands: the empty-batch note, greeting, initial bubble, About and judge page used to say the full list is via \"what should I do now?\" or MEMORY, which contradicts the no-special-commands design (natural phrasing works since v2.40-v2.47). All such guidance now says to just ask in plain words, e.g. \"show me everything\" / 「全部見せて」と聞いてください. The guided scenario final line stays as one natural example utterance, and the /api/memory endpoint name in the API documentation is unchanged."],["v2.48","2026-12-21","Send-button feedback (paula): pressing Send looked as if the text stayed in the input box. Cause: the next guided-scenario line loaded into the input instantly on send. Now a text box flies in from above the thread and the wording is transplanted into the input when it lands (~0.7s), so it is visibly a new line arriving, not the sent text remaining; typing during the flight cancels the transplant. Send failures are now shown plainly: a non-OK / error response from /api/brain (which used to end silently, reaction back to eyes, no reply) or a network failure shows a red error bubble with the reason, marks the message, and puts the text back in the box for a Send retry (a pending scenario line is re-filled after the retry succeeds). Photo-send failures likewise show the error instead of a plain note."],["v2.47","2026-12-21","Message classification is now explicit 4-way -- question / command / idea / schedule -- in the Brain meaning judgement, with ask-back on ambiguity. Cause of instructions not getting through: 'clear all item in your memory' missed the deterministic delete-all pattern (noun 'item' + trailing 'in your memory'), fell to Brain CHAT, and was treated as a search/recall, listing the very items meant to be cleared. Now: delete-all scope phrasings (clear/wipe/empty all items in/from your memory, clear your memory, メモリを空にして) execute deterministically in code; the Brain must classify first, a command must emit its op (new delete_all op, code-validated to require explicit all-scope words in the message) instead of searching, idea/schedule always store (schedule aggregates with its date/time), and when it genuinely cannot tell question/command/idea/schedule apart it asks back which it is instead of guessing -- a command that produced no op is asked back too. Replies are always in the language the user wrote in, confirmations and clarification questions included."],["v2.46","2026-12-21","Three fixes from the fixed-scenario screenshot, no hardcoding: (1) Message order: consecutive sends were processed concurrently, so what-should-I-do-now asked right after I-already-booked-the-dentist was answered before the done op landed -- the dentist stayed in the list and the done note arrived after it. Now every message takes a per-person order ticket; asks/mutations wait for earlier messages to finish (plain dumps register but never wait, so parallel tosses keep their speed), Brain completion reports must carry their done op with the exact open-page title as target, and code verifies the page actually changed status. (2) Date contamination: a notebook photo dinner date (OCR 12/23 misread as 12/3) rode into the aggregated Buy-milk-and-eggs task as Next week, December 3. Extraction now uses the smallest span per item and takes when/deadline only from that span; code strips any explicit date/weekday/relative word not grounded in the item own span (equivalent forms count, e.g. December 23 vs 12/23), including a date whose only occurrence sits in a sibling item segment, and aggregation re-checks grounding before a deadline may overwrite an existing task. (3) Consistency check false alarms: it linked a flyer Tuesday Special to the Tuesday meeting and re-asked a deadline the user had already moved. The Brain check now only flags same-task contradictions the user must choose between; different things sharing a day/date/word and later updates superseding earlier wording are explicitly not conflicts, each question is re-read and dropped if resolved or cross-item, and doubt returns silence."],["v2.45","2026-12-21","Demo scenario shortened from 12 turns to 8: 4 text tosses and 4 sample photos interleaved (report/dentist/milk text, notebook, meeting memo, appendix update, sticky-note change, flyer, dentist booked), ending with asking what should I do now? Story links kept (notebook shopping to flyer sale, meeting memo to sticky-note change); whiteboard, receipt, milk-and-eggs deletion and ship-final turns dropped from the guided scenario (samples remain in the picker)."],["v2.44","2026-12-21","Demo scenario is now a fixed order instead of shuffled (v2.19): several text tosses and several sample photos alternate in one fixed sequence (report/dentist/milk text, notebook, meeting memo, appendix update, sticky-note change, flyer, dentist booked, whiteboard, milk-and-eggs deletion, receipt, ship the final version), ending with asking what should I do now? Photo turns still auto-open the picker with the target sample pulsing pale-yellow, and photo tosses carry no accompanying text. The stale ship v1 example became ship the final version."],["v2.43","2026-12-21","Source lines are never edited: an edit/correction used to rewrite the stored original post in place (replace target wording with the new wording), which garbled the quoted source (e.g. a meeting moved from 2pm to 4pm quoted as a broken merged sentence) and destroyed the before wording. Now the original post is immutable; a correction is stored as its own post, verbatim as the user wrote it, pointing at the post it corrects (posts.corrects_post_id) and linked to the same task page. Source display cites before and after each on its own line, oldest first, and a third or later correction is listed too; relevant originals scoring >=2 are likewise all cited instead of only the best two. Every source span is mechanically verified as a verbatim substring of its stored original before rendering; the AI never writes or rewrites a quote."],["v2.42","2026-12-21","Natural delete phrasing deterministic: \u6b6f\u533b\u8005\u306e\u30e1\u30e2\u3044\u3089\u306a\u3044 deleted via Brain CHAT in one live run and was stored as a toss in the next -- judgement variance on an unambiguous phrasing. X\u306e\u30e1\u30e2\u3044\u3089\u306a\u3044 / X\u306f\u3082\u3046\u3044\u3089\u306a\u3044 and drop/ditch/toss out the X note now go through the deterministic explicit-delete path in code (no code-level match still falls through to Brain CHAT for translated targets)."],["v2.41","2026-12-21","Undo natural phrasing deterministic: live JA/EN verification of v2.40 showed Brain CHAT replying restored / asking which item without emitting an undo op for \u3084\u3063\u3071\u623b\u3057\u3066 and bring that back, so the deleted task never came back. Undo of the last deletion is unambiguous, so those phrasings (plus \u53d6\u308a\u6d88\u3057\u3066/\u5fa9\u5143\u3057\u3066/undo/restore/put it back) now restore in code before CHAT, same batch semantics as before."],["v2.40","2026-12-21","Natural-language operations without fixed commands: routing used to require an ask shape or a narrow keyword list, so plain phrasings (\u725b\u4e73\u8cb7\u3063\u305f\u3088 / I bought the milk, \u6b6f\u533b\u8005\u306e\u30e1\u30e2\u3044\u3089\u306a\u3044 / drop the dentist note, \u3084\u3063\u3071\u623b\u3057\u3066 / bring that back, \u4f1a\u8b70\u3092\u6765\u9031\u306b\u56de\u3057\u3066 / push the meeting to next week, did I note anything about milk, anything due soon) fell into dump and became junk tasks (live-measured JA/EN). Now every short message goes through Brain CHAT meaning judgement first when saved context exists (pure new info returns store=true and dumps as before; long/multi-sentence/URL tosses keep the fast path). New postpone op moves a page deadline in code (\u6765\u9031/next week = +7 days from the current deadline). Every targeted Brain op is validated in code against the message keywords (dropped ops are reported), mutation confirmations ride the debounced list as a note, and full-list / due-soon displays are deterministic in code (due-soon sorted by resolved deadline with verified sources), so no command word (memory / what should I do now?) is required for delete, done, edit, postpone, list-all, due-soon, search or undo."],["v2.39","2026-12-21","Weak delete phrasing fix, second half: the force-dump sentinel for delete old files tomorrow was immediately undone by the old-brain command-shape check (delete + space), which reset intent to null and let the regex delete branch claim it as a failed delete. That check now respects forceDump, so the note is stored as a new task and shows in MEMORY."],["v2.38","2026-12-21","Delete target matching ignores time words (tomorrow/today/next week/weekdays): they leaked into page keywords, so a weak phrasing like delete old files tomorrow probed as matching an existing task, fell through to Brain CHAT, and ended as a failed delete instead of being tossed as a new task. Verified with MEMORY: deleted tasks are gone from MEMORY, undo brings them back."],["v2.37","2026-12-21","Delete-all and delete-op validation: \u5168\u90e8\u524a\u9664 (delete everything) used to fall through to Brain CHAT, which replied/stored without emitting an op, so the user only saw the empty-batch list message and nothing was deleted -- the semantic judgement phase was the only path and it did not act. Now delete-all phrasings (JA/EN) are executed deterministically in code: every open task page is soft-deleted in one batch (same stamp), the confirmation rides the list note with the count, and one undo restores the whole batch. Also, Brain-proposed delete ops are validated in code against the message (target must share a keyword with it, unless the message is a strong explicit delete phrasing such as a Japanese instruction naming an English task), and a weak delete phrasing matching nothing saved (delete old files tomorrow) is tossed as a new task without Brain reinterpretation -- live measurement had shown the Brain deleting an unrelated page for it."],["v2.36","2026-12-21","Text delete instructions work (get rid of the milk and eggs note / \u25cb\u25cb\u3092\u6d88\u3057\u3066): cause was twofold -- explicit delete phrasing went to Brain CHAT first, which could reply without emitting a delete op, and the delete that did run only soft-deleted ONE original post, so the aggregated task page stayed open with its source switched to another linked post. Now explicit delete phrasing is handled deterministically in code (weak phrasings like delete old files tomorrow still toss as a task unless the target matches an existing task), the matched task page is soft-deleted with its exclusive originals (shared originals survive for their other pages), an ambiguous target returns a confirmation question listing the candidates instead of deleting, and undo restores the page plus the originals deleted in the same batch. Delete/undo confirmations now ride the debounced list as a note instead of an empty list."],["v2.35","2026-12-21","A question gets its answer only. If a debounced list was still pending when a question arrived, the list used to flood in right after the answer (same tasks again, plus consistency checks). Now the pending list generation is held at question receipt (debounce.hold_gen; web /api/list reports held:true and the client stops polling, Linq flush stands down) and rides the next toss batch instead -- the list_at watermark is not advanced, so nothing is lost, and what-now/MEMORY still show everything on request. Ask replies no longer carry the pending-aggregation note, and the slow-ask MEMORY-first fallback (web 12s / Linq 15s full-list dump before the real answer) is removed; the working/typing indicator covers the wait."],["v2.34","2026-12-21","Linq list replies now attach your tossed photo. Cause of the missing image: sendLinq only ever sent a text part, and the inbound photo's Linq CDN URL was discarded after OCR download, so a photo task arrived as text with a [from photo] source and no picture. Now the CDN URL (cdn.linqapp.com only, never the image bytes, never an arbitrary host) is kept person-scoped per photo section -- never exposed by any API or the judges mirror, purged after 48 hours / with the post at 30 days / on post delete -- and the debounced list (and what-now) sends each task as text + media part(s) for the source section(s) core actually picked (score>=1, same correspondence rule as web v2.32). If the media send fails (expired CDN URL), it retries text-only so the task message is never lost. Real-device RCS rendering still to be confirmed by the user."],["v2.33","2026-12-21","Debounced list is latest-batch only, no duplicates: it used to re-list EVERY open task after every toss batch, so the same tasks flooded the thread repeatedly. Now only pages added/updated since the previous list was emitted (list_at watermark) come back; the full list is what-now / MEMORY. Same page / same title+deadline render once, and exact-title extraction matches the existing page instead of creating a duplicate. Junk-task fix: control/greeting messages (START from the one-tap button, hi, thanks, test...) are no longer stored or extracted -- they used to fall into the dump path and extraction invented unrelated tasks from them (toss-me-a-note); extracted items whose span is not a substring of the tossed note are dropped as invented (the original is still stored). Empty batch says so and points at what-now/MEMORY instead of claiming the list is empty."],["v2.32","2026-12-21","Source display fixes from screenshot: (1) source lines are plain text -- bubbles do not render markdown, so the **span** markers showed literally; (2) internal intake headers ([from photo sample:...]) are stripped before span location and can never be quoted as a source; (3) task/photo correspondence: a page aggregates several tosses (and one batch post holds several photo sections), so quoting the latest linked post attached the wrong photo and note (Dinner task with the sticky image). Now every linked original/section is scored in code by title-keyword overlap with its located span; the best match is quoted and its photo shown, a second distinct original scoring >=2 is cited too (meeting memo + sticky-note change shows both), and when no correspondence is established no image is attached."],["v2.31","2026-12-21","Fluorescent source marker removed (added v2.30): a wide band over a dense note does not show where to look when checking a task against its source. Photo-derived tasks in the web demo now show the original sample image plain, together with the quoted OCR text source. Judges page recent-5 dummy placeholder is plain again (no marker); the dummy itself stays. Band-OCR precomputed data is retained in samples.mjs but unused."],["v2.30","2026-12-21","Photo source evidence is now a fluorescent marker on the original image instead of a quoted OCR line (web demo): each sample photo was split by code into 8 overlapping horizontal bands and each band OCR\u2019d with the same Workers AI vision model; a task\u2019s verbatim-verified source span is matched against the band transcripts by token overlap in code, and the marker is drawn over that band of the original sample image, with a caption telling users to check the task against the highlighted source and point out mistakes with a correction message. No AI-named coordinates; a weak band match falls back to the quoted OCR line. Linq thread photos are not stored, so their sources remain quoted lines. Judges page: when the source band position is known, the dummy placeholder carries the marker at the same relative position (only relative y0/y1 is exposed, never the sample id or content); otherwise the dummy is plain."],["v2.29","2026-12-21","Judges page photo privacy: photo-derived turns in the recent-5 mirror now show a Muse-generated dummy placeholder image instead of the real photo or its contents. /api/turns returns only {kind, public_text:\"📷\", image:\"/dummy-placeholder.jpg\"} for photo turns — no real image URL and no OCR-derived text; the placeholder is served by the Worker at /dummy-placeholder.jpg."],["v2.28","2026-12-21","Explanation added (first bubble, About, judges page): check what the AI presents against its source and, if it is wrong, point it out — send a correction message and it gets fixed. Sources are shown so users can verify, not just trust."],["v2.27","2026-12-21","Removed the ticket sample photo from the web demo (picker, scenario and /sample delivery now have 6 samples): its OCR fell into a repetition loop (~40 repeats of the last lines, 23.7s OCR / 54s total) and fragmented extraction, dominating multi-photo wall time. Linq thread photos are unchanged."],["v2.26","2026-12-21","Multi-photo extraction parallelised inside the Brain: separate EXTRACT messages stacked ~3.6s each (hosted runtime serialises delivery/processing), so several photos now go as ONE EXTRACT_BATCH job and the Brain runs the per-photo LLM extractions concurrently in a single handler invocation, each photo keeping its own extraction (no fusion). Falls back to the per-photo path if the batch job fails."],["v2.25","2026-12-21","First bubble and About now say how delete/edit work, next to the reaction legend (👀 seen / 🤔 thinking / ✅ recorded / 👍 done): deleting is the 👍 reaction, which strikes the task through; editing is just sending another message with the correction. No separate edit/delete UI."],["v2.24","2026-12-21","List display no longer lost on a dropped /api/list response: the claimed generation\u2019s payload (messages + note + checks) is retained server-side and an idempotent re-request for the same generation replays the identical list (already_sent:true, with messages) instead of an empty reply. The client retries on connection failure / non-OK and renders each generation exactly once (renderedGen), so replays never duplicate bubbles. what-now/memory claims retain their payload the same way."],["v2.23","2026-12-21","Multi-photo speed: several photos tossed at once no longer queue serially. Linq image parts (cap raised 3 -> 7) download and OCR in parallel, and Brain EXTRACT runs per photo in parallel and merges into one post/list generation (one combined EXTRACT merged distinct photos into one item, then timed out into line-split fallback in live measurement); the web demo /api/photo accepts sample_ids[] for the same batch path. OCR hedging is delayed under concurrency so parallel photos do not double Workers AI calls into 429s, and a 429 gets one backed-off retry. Brain EXTRACT input/items caps raised for combined transcripts. Measured before: 3 photos in parallel took 53.2s wall in the v2.21 measurement (15.5s to list in a v2.22 re-measure -- Workers AI variance is large)."],["v2.22","2026-12-21","Brain reply direct POST (Daily Science方式): the Hosted Brain now POSTs its EXTRACT/INTENT/CHAT/CHECK result straight to the Worker (/acp/direct) over HTTPS instead of waiting for Agentverse outbound mailbox delivery; the ACP envelope still arrives as backup and merges idempotently (one-shot claim, first writer wins). Direct failure falls back to the old path unchanged. Worker brain-reply polling tightened 500ms -> 200ms."],["v2.21","2026-12-21","Photo latency: measured serial path was ~24s per photo (OCR ~16s including a per-call license agree AI run, then Brain EXTRACT ~7.5s; a failed first OCR model fell through the whole serial fallback chain, 65s observed). Now the agree call is skipped unless the error asks for it, OCR is a hedged race (Gemma starts 5s after Llama if unanswered, first usable transcript wins, LLaVA only if both fail), and /api/list builds messages and consistency checks in parallel. /api/photo reports ocr_ms."],["v2.20","2026-12-21","Schedule-tracking check with mixed text+photo tosses (meeting memo -> sticky-note change, notebook -> flyer, rapid text/photo/text): meeting time updated 2pm->3pm and prep tasks retained; mixed tosses produce one debounced list, no duplication. Fix: vision OCR sometimes appended a prose description of the image after the transcript, which polluted extraction and source lines; description paragraphs are now dropped mechanically and the OCR prompt forbids describing the image."],["v2.19","2026-12-21","Demo scenario now mixes text examples and sample photos in a shuffled order. On a photo turn the sample picker opens by itself and the sample to press pulses pale-yellow (same box-shadow pulse as Send); closing the picker pulses the \uD83D\uDCF7 button until the photo is tossed. Photo tosses carry no accompanying text \u2014 the image alone is sent."],["v2.18","2026-12-21","Consistency check: when something looks off within your own tossed context \u2014 a booking deadline after the appointment itself, an already-bought item still on the list, an unresolved change, an expired deadline, duplicates \u2014 the Brain now returns a short confirmation question riding along with the debounced list (\u2753 bubble / message), instead of silently filing it. Judgement uses only the context the Brain holds (your open tasks, originals, current time), never outside experience; identical questions are not repeated, and a normal list gets no question."],["v2.17","2026-12-21","Web demo photo toss is now sample-based: the 📷 button opens a picker with 7 prepared sample photos (notebook, sticky note, store flyer, meeting memo, receipt, whiteboard, ticket; thumbnails served by the Worker) and the chosen one goes through the same OCR -> task pipeline. Free uploads are removed from the web demo; sending your own image in the Linq thread still works."],["v2.16","2026-12-21","About modal heading split over two lines: \u201cDon\u2019t think, Toss. / Don\u2019t think, Ask.\u201d"],["v2.15","2026-12-21","Fix: the initial About modal would not close. Cause: a syntax error in the v2.14 photo-toss client code (a doubled else) invalidated the whole page script block, so no handlers ran at all \u2014 modal close/background/Esc, Send, examples and photo attach were all dead in the web demo since v2.14. Fixed the branch; served script now passes node --check."],["v2.14","2026-12-21","Photo reading: toss a photo of a note/flyer/receipt — web demo 📷 attach button, or send an image in the Linq thread (media part url downloaded server-side). Cloudflare Workers AI vision transcribes the text; the transcript (headed [from photo]) joins the same extraction/aggregation pipeline, so photo tasks appear in the debounced list with source lines quoting OCR lines located and verbatim-verified in code. The image itself is not stored. Not implemented: bbox evidence overlay (this OCR route has no token coordinates — no fabricated boxes), voice transcription."],["v2.13","2026-12-21","Web demo reaction UI: the empty reaction circle (and the \uD83D\uDC4D badge after tapping) moved from the task bubble\u2019s top corner to its bottom corner."],["v2.12","2026-12-21","Web demo reaction UI: the \uD83D\uDC4D is no longer a button inside the task bubble. Each task message now has an empty dashed reaction circle at its top corner, like an iMessage tapback slot \u2014 no \uD83D\uDC4D is shown until you tap it, then the \uD83D\uDC4D badge appears there and the task is struck through."],["v2.11","2026-12-21","Strikethrough on done: reacting \uD83D\uDC4D to a task now strikes it through instead of only removing it from the next list. Web demo: the task bubble stays with line-through. Linq iMessage: the task message itself is edited via PATCH /v3/messages/{id} with Unicode combining stroke U+0336 (15-minute / 5-edit limit). RCS/SMS cannot edit, and neither can an expired iMessage edit window, so then one struck-through copy is sent as the completion confirmation."],["v2.10","2026-12-21","Working indicator: extraction takes ~9s, so 2 seconds after a send with no list/reply yet, processing is now shown instead of silence. Web demo: animated \u201cWorking on it\u2026\u201d bubble (pending \uD83D\uDC40 reactions flip to \uD83E\uDD14), removed when the list/reply arrives. Linq: typing indicator via POST /chats/{id}/typing \u2014 iMessage-only per Linq docs (RCS/SMS requests are accepted but not delivered), so RCS/SMS chats get one \u201cWorking on it\u2026\u201d message, at most once per in-flight batch."],["v2.9","2026-12-21","Duplication fix: the current list could render twice and update replies arrived separately. Cause: ops-like tosses (\"already booked\", \"get rid of\") bumped the list generation at receipt and the list did not wait for in-flight Brain processing, so it rendered pre-update, then again identically; lingering client poll chains fetched the new generation. Now: generation bumps only for plain dumps / applied updates, the list waits for in-flight processing, each generation is claimed exactly once server-side (web /api/list and Linq flush alike), client polling is a single chain, and updates get no individual reply \u2014 the debounced list is the reply, with only a failure note riding along."],["v2.8","2026-12-21","No more reply to every toss: dumps are debounced \u2014 after 2 quiet seconds the current list is sent, one task per message (web demo and Linq thread alike; 👀/🤔/✅ reactions unchanged). First bubble now explains usage and reaction meanings, including: react 👍 to a task message when it is done (web: its 👍 button; Linq: like tapback / 👍 via reaction.added webhook). Page background drift doubled in speed (7s/8.5s)."],["v2.7","2026-12-21","Animation fix: the Send pulse and the drifting page background were both frozen on systems reporting prefers-reduced-motion (the yellow ring and gradient showed, but animation:none stopped both). Removed that override so the pulse blinks and the background drifts as intended."],["v2.6","2026-12-21","Fixes from screenshot feedback: the message pane itself is now plain; the soft drifting gradient background sits behind the whole page on wide (PC) screens with clearly visible motion (reduced-motion respected). Removed the old example buttons \u2014 examples only auto-fill the input. Send pulse strengthened (pale-yellow box-shadow + slight scale, 1s) so it visibly blinks while an example remains."],["v2.5","2026-12-21","Polish: on wide (PC) screens the message pane has a soft, slowly drifting Apple-like gradient-blob background (reduced-motion respected); a translucent \u201cDemo\u201d watermark sits in the centre of the message pane; example sentences now auto-fill the input instead of sending immediately, and while an example remains in the input the Send button pulses with a pale-yellow box-shadow (editing or sending clears it)."],["v2.4","2026-12-21","Layout: header row (Tossbox / API links / About) and START + For Judges Page row; the message pane now fills the rest of the screen (100dvh flex, internal scroll, composer pinned at the bottom) with safe-area insets for notched devices (viewport-fit=cover)."],["v2.3","2026-12-21","About modal: the explanation block (purpose, 3 steps, 30-day/public-demo note) is now a modal that starts open and expands from / shrinks into the About button; close it to use the chat. Judges button renamed to \u201cFor Judges Page\u201d."],["v2.2","2026-12-21","Judges page: added a separate \u5be9\u67fb\u54e1\u5411\u3051 / For judges page (/judge) and moved the Everyone\u2019s conversation mirror there as \u201crecent 5 turns from everyone\u201d, with API documentation and a how-it-is-built section (including what is not implemented: photo OCR / voice). START button now reads \u201cSTART on iMessage / RCS\u201d."],["v2.1","2026-12-21","Real-user counter: embedded the official Merry Shipmas /u.js web counter (data-project slug) on the companion page so outside visitors are counted. Server-side hashed telemetry for thread users is not wired (no ingest key is shown in the app)."],["v1.2","2026-12-21","Feedback fixes, all of them: purpose lead and reaction legend (arabella); send state visible and public-mirror privacy note (duc-34); immediate Recorded reply, not eyes only, and verified sources on every answer (royxzyz8393); resolved dates shown so ordering is checkable, untimed info/Ideas in a separate frame linked to related tasks, Enter/Ctrl+Enter send-key choice with locale default (era). Source workflow split: code selects, locates and verbatim-verifies the span; the AI never quotes. No response for a while shows the full MEMORY first."],["v1.1","2026-12-19","Version-history page added; fine-grained v1.x updates recorded here as they ship."],["v1.0","2026-12-18","First shipped version: toss text in the thread, ask later in plain words, what-should-I-do-now ranking with source shown; URL toss and media placeholder intake."]];
const CHANGELOG_PAGE="<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Tossbox version history</title><style>body{font-family:system-ui;max-width:760px;margin:2rem auto;padding:0 1rem;line-height:1.6}li{margin:.8rem 0}</style><h1>Tossbox — version history</h1><p>Fine-grained v1.x updates are recorded here as they ship.</p><ul>"+CHANGELOG.map(x=>"<li><b>"+x[0]+"</b> ("+x[1]+") — "+x[2]+"</li>").join("")+"</ul><p><a href='/'>Back</a></p>";

// ---- v2.52 degraded mode (D1 unavailable) ----
// On 2026-12-21 the account hit D1's free-tier daily row-read
// limit; every DB-backed path threw, so an RCS photo toss got no
// reaction and no reply at all. Until reads return (midnight UTC)
// or the plan is upgraded, fall back to a stateless path: OCR and
// extraction still run (Workers AI), tasks are kept in isolate
// memory only and the reply says so honestly. Normal DB path is
// untouched and resumes by itself once schema() succeeds again.
const memStore = new Map();
const memEvents = new Set();
// v2.53: KV-backed fallback storage. D1 free limits are per ACCOUNT
// (5M rows read/day across every database), so a second D1 database
// does not help; Workers KV has its own separate free allowance
// (100k reads / 1k writes per day). One JSON blob per person, one
// KV write per toss batch, 3-day TTL covering the judging window.
// When D1 reads return, importFallback() moves these tasks into
// D1 pages/posts and marks the blob imported, so the fallback is
// fully replaceable by the normal path. KV is eventually
// consistent and same-key writes are limited to 1/sec, so the
// isolate cache stays authoritative in-process and a failed write
// is retried on the next add.
async function memGet(env, key) {
  let m = memStore.get(key);
  if (m && Date.now() - m.updated <= 2 * 3600e3) return m;
  if (env?.FALLBACK_KV) {
    try {
      const raw = await env.FALLBACK_KV.get("person:" + key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks)) {
          m = { gen: parsed.gen | 0, nextId: parsed.nextId | 0 || 1,
            tasks: parsed.tasks.slice(0, 100), updated: parsed.updated || Date.now(),
            imported: !!parsed.imported,
            // v2.57 list-prompt state (degraded mode mirrors normal)
            last_at: Number(parsed.last_at) || 0, // ms epoch: |0 would overflow 32-bit prompt_gen: parsed.prompt_gen | 0,
            shown_gen: parsed.shown_gen | 0, prompt_mid: parsed.prompt_mid || "",
            chat_id: parsed.chat_id || "", japanese: !!parsed.japanese,
            task_mids: parsed.task_mids || {}, last_shown: parsed.last_shown || [] };
          memStore.set(key, m);
          return m;
        }
      }
    } catch {}
  }
  m = { gen: 0, nextId: 1, tasks: [], updated: Date.now(), last_at: 0, prompt_gen: 0, shown_gen: 0, prompt_mid: "", chat_id: "", japanese: false, task_mids: {}, last_shown: [] };
  memStore.set(key, m);
  if (memStore.size > 500) memStore.delete(memStore.keys().next().value);
  return m;
}
async function memSave(env, key, m) {
  if (!env?.FALLBACK_KV) return;
  try {
    await env.FALLBACK_KV.put("person:" + key, JSON.stringify(m),
      { expirationTtl: 3 * 24 * 3600 });
  } catch {}
}
// v2.56: presentation numbering is per-list (1..n), never cumulative
// across batches -- stored text carries no number (older stored tasks
// have a baked-in cumulative number, stripped here). The screenshot
// that prompted this showed "30. Whole Milk..." from accumulation.
function memText(t, i) {
  return `${i + 1}. ${String(t.text || "").replace(/^\d+\.\s*/, "")}`;
}
function memMsg(t, i) {
  return { page_id: t.page_id, text: memText(t, i),
    sample_id: t.sample_id, sample_ids: t.sample_ids };
}
async function memAdd(env, key, tasks, sampleId, at = 0, japanese = null, chatId = "") {
  const m = await memGet(env, key);
  m.gen++; m.updated = Date.now(); m.last_at = at || Date.now();
  if (japanese != null) m.japanese = !!japanese;
  if (chatId) m.chat_id = chatId;
  const norm = (v) => String(v || "").toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/g, " ").trim();
  const seen = new Map(m.tasks.map((t) => [norm(t.title), t]));
  const added = [];
  for (const t of tasks.slice(0, 8)) {
    const k = norm(t.title);
    if (!k) continue;
    if (seen.has(k)) { // duplicate toss: show the existing task, do not re-add
      const ex = seen.get(k);
      if (!added.some((a) => a.page_id === ex.page_id)) added.push(ex);
      continue;
    }
    const text = `${t.title}${t.when ? ` (${t.when})` : ""}` +
      (t.source ? `\nSource: ${t.source}` : "");
    const msg = { page_id: m.nextId++, text, gen: m.gen,
      title: t.title, when: t.when || "", source: t.source || "" };
    if (sampleId) { msg.sample_id = sampleId; msg.sample_ids = [sampleId]; }
    if (t.photo_url) msg.photo_url = t.photo_url;
    m.tasks.push(msg); added.push(msg); seen.set(k, msg);
  }
  if (m.tasks.length > 100) m.tasks = m.tasks.slice(-100);
  await memSave(env, key, m);
  return { gen: m.gen, added };
}
// v2.53: once D1 is back, move KV fallback tasks into real
// pages/posts (once; blob marked imported). Best-effort: any
// failure leaves the blob for the next attempt.
async function importFallback(env, person) {
  if (!env?.FALLBACK_KV || !person) return;
  try {
    const raw = await env.FALLBACK_KV.get("person:" + person);
    if (!raw) return;
    const m = JSON.parse(raw);
    if (!m || m.imported || !Array.isArray(m.tasks) || !m.tasks.length) return;
    const now = Date.now();
    for (const t of m.tasks.slice(0, 50)) {
      const title = String(t.title || t.text || "").slice(0, 200);
      if (!title) continue;
      const body = String(t.source || title).slice(0, 2000);
      const post = await env.DB.prepare(
        "INSERT INTO posts(person,body,public_text,created_at,aggregated_at) VALUES(?,?,?, ?,?)")
        .bind(person, body, "", now, now).run();
      const page = await env.DB.prepare(
        "INSERT INTO pages(person,title,status,deadline,created_at,updated_at) VALUES(?,?,'open',?,?,?)")
        .bind(person, title, String(t.when || "").slice(0, 60), now, now).run();
      const postId = post?.meta?.last_row_id, pageId = page?.meta?.last_row_id;
      if (postId && pageId)
        await env.DB.prepare(
          "INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)")
          .bind(pageId, postId, body.slice(0, 500)).run();
    }
    m.imported = true;
    await env.FALLBACK_KV.put("person:" + person, JSON.stringify(m),
      { expirationTtl: 3 * 24 * 3600 });
    memStore.delete(person);
  } catch {}
}
// v2.56: Brain EXTRACT without D1. Normally the Brain reply lands in
// acp_jobs (direct POST /acp/direct or ACP inbox) and the caller polls
// the row -- impossible while D1 reads are over the daily limit, which
// is why degraded extraction fell to a small Workers AI model and then
// to line-splitting (one task per OCR line, numbering climbing to 30).
// Now the reply is also delivered to an isolate-local waiter and to
// FALLBACK_KV under the unguessable session UUID, so degraded tosses
// get the same Brain extraction + parseExtraction validation/grounding
// as the normal path.
const brainWaiters = new Map();
async function deliverBrainReply(env, session, text) {
  const w = brainWaiters.get(session);
  if (w) { brainWaiters.delete(session); w(text); return true; }
  try { // per-colo cache: no KV negative-caching delay
    await caches.default.put("https://brain-mailbox.invalid/" + session,
      new Response(text, { headers: { "cache-control": "max-age=600" } }));
  } catch {}
  if (env?.FALLBACK_KV) {
    try {
      await env.FALLBACK_KV.put("brain:" + session, text,
        { expirationTtl: 600 });
      return true;
    } catch {}
  }
  return false;
}
async function brainExtract(env, text) {
  if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return null;
  const session = crypto.randomUUID();
  try {
    const waited = new Promise((resolve) => {
      brainWaiters.set(session, resolve);
      setTimeout(() => { brainWaiters.delete(session); resolve(null); }, 13000);
    });
    await acpSend(env, `EXTRACT\n${text}`, session);
    const kvPoll = (async () => {
      if (!env.FALLBACK_KV) return null;
      for (let i = 0; i < 18; i++) {
        await new Promise((r) => setTimeout(r, 700));
        try {
          const hit = await caches.default.match(
            "https://brain-mailbox.invalid/" + session);
          if (hit) return await hit.text();
        } catch {}
        try {
          const v = await env.FALLBACK_KV.get("brain:" + session);
          if (v) {
            env.FALLBACK_KV.delete("brain:" + session).catch(() => {});
            return v;
          }
        } catch {}
      }
      return null;
    })();
    const reply = await Promise.race([waited, kvPoll]);
    brainWaiters.delete(session);
    if (!reply) return null;
    const ex = parseExtraction(reply, text);
    const items = (ex.items || []).slice(0, 8).map((it) => ({
      title: it.title,
      when: it.deadline || it.when || "",
      source: it.body && text.includes(it.body) ? it.body : "",
    })).filter((it) => it.title);
    return items.length ? items : null;
  } catch { brainWaiters.delete(session); return null; }
}
async function degradedExtract(env, text) {
  const src = String(text || "").slice(0, 3000);
  if (!src.trim()) return [];
  // Same Brain extraction as the normal path, raced against the
  // Workers AI extraction below so a slow mailbox never stalls a toss.
  const brainP = brainExtract(env, src).catch(() => null);
  const aiP = aiExtract(env, src).catch(() => null);
  // Brain preferred, but only a short grace after Workers AI lands:
  // the mailbox can lag (KV negative caching / other colo), and a
  // toss must not stall ~13s waiting for it.
  const ai = await aiP;
  const brain = await Promise.race([brainP,
    new Promise((r) => setTimeout(() => r(null), ai ? 4000 : 13000))]);
  if (brain) { brain.via = "brain"; return brain; }
  if (ai) { ai.via = "workers-ai"; return ai; }
  const single = singleTask(src); single.via = "single"; return single;
}
function singleTask(src) {
  const first = src.split(/\n+/).map((l) => l.trim())
    .find((l) => l.length >= 4 && !/^\[from photo/.test(l)) || src.trim();
  return [{ title: first.slice(0, 80), when: "", source: first }];
}
async function aiExtract(env, src) {
  // Workers AI second, strict: actionable items only, merged, max 6.
  // No line-split fallback -- one task per OCR line is what produced
  // the runaway list. Last resort is ONE task for the whole note.
  if (!env.AI) return null;
  const models = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    "@cf/meta/llama-3.2-3b-instruct"];
  for (const model of models) {
  try {
    const r = await env.AI.run(model, {
      messages: [{ role: "user", content:
        "Extract only the actionable tasks/schedule items from this note. " +
        "Merge related lines (e.g. a store sale with its items and prices is ONE task). " +
        "Reply with ONLY a JSON array, max 6 items: " +
        "[{\"title\":\"...\",\"when\":\"date/time as written or empty\",\"source\":\"exact substring of the note\"}]. " +
        "Titles in the same language as the note. No tasks -> [].\n\n" + src }],
      max_tokens: 700 });
    // Workers AI may return response already parsed (object/array),
    // not a string -- String() on it gave "[object Object]" and the
    // JSON parse threw, silently killing degraded extraction.
    const resp = r?.response ?? r?.result?.response ??
      r?.choices?.[0]?.message?.content ?? r?.result?.choices?.[0]?.message?.content ?? "";
    let arr = null;
    if (Array.isArray(resp)) arr = resp;
    else if (resp && typeof resp === "object")
      arr = Array.isArray(resp.items) ? resp.items : [resp];
    else {
      const m = String(resp).match(/\[[\s\S]*\]/);
      if (!m) continue;
      arr = JSON.parse(m[0]);
    }
    const out = [];
    for (const it of Array.isArray(arr) ? arr : []) {
      const title = String(it?.title || "").trim().slice(0, 120);
      if (!title) continue;
      const source = String(it?.source || "").trim();
      out.push({ title, when: String(it?.when || "").trim().slice(0, 60),
        source: source && src.includes(source) ? source : "" });
    }
    if (out.length) return out.slice(0, 6);
  } catch {}
  }
  return null;
}
// v2.55: no storage warning is shown to users (user instruction
// 2026-12-21). Degraded mode stays internal: notes are empty and
// no extra Linq message is sent for it.
// v2.54: degraded web photo toss, shared by the dbAlive gate and
// by the normal path's catch (any DB failure mid-flight falls
// back here instead of erroring the toss).
async function degradedPhotoResponse(env, demoId, ids, sms, japanese = false, at = 0) {
  const key = "demo_" + demoId;
  const results = await Promise.all(sms.map(async (sm, i) => {
    const bytes = Uint8Array.from(atob(sm.full), (c) => c.charCodeAt(0));
    const ocr = await ocrImage(env, bytes, "image/jpeg");
    return { id: ids[i], ocr };
  }));
  let gen = (await memGet(env, key)).gen;
  const addedAll = [];
  for (const r of results) {
    if (!r.ocr.text) continue;
    const tasks = await degradedExtract(env, r.ocr.text);
    r.via = tasks.via || "";
    const res2 = await memAdd(env, key, tasks, r.id, at || Date.now(), japanese);
    gen = res2.gen; addedAll.push(...res2.added);
  }
  const first = results.find((r) => r.ocr.text);
  if (!first) return json({ ok: false, error: "could not read text from photo",
    detail: results.map((r) => r.ocr.error).join(" | ") });
  return json({ ok: true, kind: "dump", generation: gen, debounce_ms: PROMPT_DELAY_MS,
    ocr_model: first.ocr.model, ocr_text: first.ocr.text, ocr_ms: first.ocr.ms,
    extract_via: first.via || "",
    note: "", recorded_text: recordedText(japanese) }); // v2.57 short text only
}
// v2.57 degraded list prompt: same shape as normal -- short
// recorded text, 20 quiet seconds, prompt, list only on 👍.
async function degradedPromptFlush(env, person, gen) {
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    const m = await memGet(env, person);
    if (m.gen !== gen || (m.shown_gen || 0) >= gen || (m.prompt_gen || 0) >= gen) return;
    const wait = (m.last_at || 0) + PROMPT_DELAY_MS - Date.now();
    if (wait <= 0) {
      if (!m.chat_id) return;
      const mid = await sendLinq(env, m.chat_id, promptText(!!m.japanese));
      if (!mid) return;
      const m2 = await memGet(env, person);
      if (m2.gen === gen) { m2.prompt_gen = gen; m2.prompt_mid = String(mid); m2.updated = Date.now(); await memSave(env, person, m2); }
      return;
    }
    await new Promise((r) => setTimeout(r, Math.min(1000, Math.max(150, wait))));
  }
}
async function degradedSendList(env, person) {
  const m = await memGet(env, person);
  if (!m.chat_id || (m.shown_gen || 0) >= m.gen) return;
  const msgs = m.tasks.filter((t) => (t.gen || 0) > (m.shown_gen || 0));
  m.last_shown = msgs.map((t) => t.page_id);
  m.shown_gen = m.gen; m.prompt_gen = m.gen; m.prompt_mid = ""; m.updated = Date.now();
  await memSave(env, person, m);
  if (!msgs.length) {
    await sendLinq(env, m.chat_id, m.japanese
      ? "直近の投稿で追加・更新されたタスクはありません。全件は「全部見せて」と聞いてください。"
      : "No tasks added or updated by your latest tosses. For the full list, just ask in plain words, e.g. \"show me everything\".");
    return;
  }
  for (let i = 0; i < msgs.length; i++) {
    const mid = await sendLinq(env, m.chat_id, memText(msgs[i], i),
      msgs[i].photo_url ? [msgs[i].photo_url] : []);
    if (mid) { m.task_mids = m.task_mids || {}; m.task_mids[String(mid)] = msgs[i].page_id; }
  }
  m.updated = Date.now(); await memSave(env, person, m);
}
async function degradedReaction(env, event) {
  const d = event.data || {};
  const handle = d.from_handle?.handle || d.from || "";
  if (!handle || !d.message_id) return;
  const person = await hashPerson(env, handle);
  const m = await memGet(env, person);
  if (m.prompt_mid && String(d.message_id) === m.prompt_mid) {
    await degradedSendList(env, person);
    return;
  }
  const pageId = m.task_mids?.[String(d.message_id)];
  if (pageId != null) {
    const t = m.tasks.find((x) => x.page_id === pageId);
    m.tasks = m.tasks.filter((x) => x.page_id !== pageId);
    delete m.task_mids[String(d.message_id)];
    m.updated = Date.now(); await memSave(env, person, m);
    if (t && m.chat_id) await sendLinq(env, m.chat_id, "✅ " + strikeText(memText(t, 0).replace(/^1\.\s*/, "")));
  }
}
async function degradedLinq(env, ctx, event, request) {
  const data = event.data || {};
  const chatId = data.chat?.id;
  if (!chatId) return;
  const eventKey = request.headers.get("webhook-id");
  if (eventKey) {
    if (memEvents.has(eventKey)) return;
    memEvents.add(eventKey);
    if (memEvents.size > 1000) memEvents.clear();
  }
  const handle = data.sender_handle?.handle || "unknown";
  const person = await hashPerson(env, handle);
  const messageId = data.id || data.message_id;
  const text = (data.parts || []).filter((p) => p.type === "text").map((p) => p.value).join("\n");
  const mediaParts = (data.parts || []).filter((p) => p.type && p.type !== "text");
  const imageParts = mediaParts.filter(isImagePart);
  const ja = /[぀-ヿ㐀-鿿]/.test(text);
  await reactLinq(env, messageId, "👀");
  try {
    if (imageParts.length) {
      const downloaded = await Promise.all(imageParts.slice(0, 7).map(async (part) => {
        const dlUrl = part.url || part.download_url;
        if (!dlUrl || !/^https:\/\//.test(dlUrl)) return null;
        const dl = await fetch(dlUrl, { signal: AbortSignal.timeout(15000) }).catch(() => null);
        if (!dl?.ok) return null;
        const buf = new Uint8Array(await dl.arrayBuffer());
        if (!buf.length || buf.length > 10000000) return null;
        return { bytes: buf, mime: part.mime_type || dl.headers.get("content-type") || "image/jpeg", url: dlUrl };
      }));
      const photos = downloaded.filter(Boolean);
      const receiptAt = Date.now();
      let gen = 0;
      for (const ph of photos) {
        const ocr = await ocrImage(env, ph.bytes, ph.mime);
        if (!ocr.text) continue;
        const tasks = await degradedExtract(env, ocr.text + (text ? "\n" + text : ""));
        for (const t of tasks) t.photo_url = ph.url;
        gen = (await memAdd(env, person, tasks, null, receiptAt, ja, chatId)).gen;
      }
      if (gen) {
        await sendLinq(env, chatId, recordedText(ja)); // v2.57 short text only
        ctx.waitUntil(degradedPromptFlush(env, person, gen));
      } else
        await sendLinq(env, chatId, ja ? "📷 写真を受け取りましたが、文字を読み取れませんでした。" : "📷 Photo received, but no text could be read from it.");
      await reactLinq(env, messageId, "✅");
      return;
    }
    if (!text) return;
    const askLike = /[?？]\s*$/.test(text) ||
      /what should|show me|everything|memory|全部|何を|見せて/i.test(text);
    if (askLike) {
      const m = await memGet(env, person);
      m.shown_gen = m.gen; m.prompt_gen = m.gen; m.prompt_mid = ""; m.updated = Date.now();
      await memSave(env, person, m);
      if (m.tasks.length) {
        for (let i = 0; i < m.tasks.length; i++) await sendLinq(env, chatId, memText(m.tasks[i], i));
      } else {
        await sendLinq(env, chatId, ja
          ? "未完了のページはありません。"
          : "No open pages.");
      }
      return;
    }
    const receiptAt = Date.now();
    const tasks = await degradedExtract(env, text);
    const { gen } = await memAdd(env, person, tasks.length ? tasks : [{ title: text.slice(0, 80), when: "", source: text }],
      null, receiptAt, ja, chatId);
    await sendLinq(env, chatId, recordedText(ja)); // v2.57 short text only
    ctx.waitUntil(degradedPromptFlush(env, person, gen));
    await reactLinq(env, messageId, "✅");
  } catch {}
}
function isImagePart(p) {
  const t = String(p.type || "").toLowerCase();
  if (/audio|voice|video/.test(t)) return false;
  return t.includes("image") || t.includes("photo") || t === "media" ||
    String(p.mime_type || "").startsWith("image/") ||
    /\.(jpe?g|png|gif|heic|heif|webp)$/i.test(String(p.filename || p.url || ""));
}

async function handleFetch(request, env, ctx) {
    const url = new URL(request.url);
    ctx.waitUntil((async () => { try { await schema(env); await purgeOld(env); } catch {} })());
    if (url.pathname==="/judge" && request.method === "GET") return new Response(JUDGE_PAGE,{headers:{"content-type":"text/html; charset=utf-8"}});
    if (url.pathname==="/changelog") return new Response(CHANGELOG_PAGE,{headers:{"content-type":"text/html; charset=utf-8"}});
    const sampleMatch = url.pathname.match(/^\/sample\/([a-z]+)(\/thumb)?$/);
    if (sampleMatch && request.method === "GET") {
      const sm = SAMPLES.find((x) => x.id === sampleMatch[1]);
      if (!sm) return new Response("not found", { status: 404 });
      const bytes = Uint8Array.from(atob(sampleMatch[2] ? sm.thumb : sm.full), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400" } });
    }
    if (url.pathname === "/" && request.method === "GET")
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (url.pathname === "/api/health") {
      // Public endpoint: status only. Send diagnostics (Linq chat/message
      // IDs, handles) must never be returned here.
      return json({ ok: true, service: "tossbox", brain_configured: !!env.BRAIN_ADDRESS });
    }
    if (url.pathname === "/dummy-placeholder.jpg" && request.method === "GET") {
      // Muse-generated dummy image (v2.29): stands in for any real
      // tossed photo on the judges page / in /api/turns.
      const bytes = Uint8Array.from(atob(DUMMY_PLACEHOLDER), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400" } });
    }
    if (url.pathname === "/api/turns") {
      if (!(await dbAlive(env))) return json({ turns: [] }); // v2.54 DB read probe
      // Photo-derived turns (post body headed "[from photo]" or the
      // unreadable-photo placeholder) must not expose the real photo
      // or its contents here: return only the dummy placeholder.
      const rows = (await env.DB.prepare(
        `SELECT t.kind AS kind, t.public_text AS public_text, t.post_id AS post_id,
                p.body AS post_body,
                CASE WHEN p.body LIKE '[from photo%' OR p.body LIKE '[photo:%'
                     THEN 1 ELSE 0 END AS is_photo
           FROM turns t LEFT JOIN posts p ON p.id = t.post_id
          WHERE t.deleted_at IS NULL ORDER BY t.id DESC LIMIT 5`
      ).all()).results || [];
      const turns = [];
      for (const r of rows.reverse()) {
        if (!r.is_photo) { turns.push({ kind: r.kind, public_text: r.public_text }); continue; }
        const turn = { kind: r.kind, public_text: "📷", image: "/dummy-placeholder.jpg" };
        turns.push(turn);
      }
      return json({ turns });
    }
    if (url.pathname === "/api/brain" && request.method === "POST") {
      const body = await request.json().catch(() => ({})); const { text } = body;
      if (!text) return json({ error: "text required" }, 400);
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      const out = {};
      try {
        if (!(await dbAlive(env))) throw new Error("db read unavailable"); // v2.54
        const person = "demo_" + demoId;
        out.sentAt = Number(body.sent_at) || Date.now();
        out.ticketId = await acquireTicket(env, person, out.sentAt);
        // Stamp the debounce at receipt for plain dumps, so the
        // 20s prompt delay is measured from the last toss (send
        // time), not from the end of extraction.
        const japanese = /[぀-ヿ㐀-鿿]/.test(String(text));
        if (isPlainDump(text))
          out.debounceGen = await touchDebounce(env, person, "", japanese, "", out.sentAt);
        else if (!isControlMessage(text)) await holdListForAsk(env, person); // v2.35: question -> answer only
        await inflightDelta(env, person, 1);
        let reply;
        try {
          reply = await handleText(env, ctx, person, "", String(text).slice(0, 2000), Number(body.sent_at) || Date.now(), out);
        } finally { await inflightDelta(env, person, -1); }
        if (out.kind === "dump" || MUTATION_KINDS.has(out.kind)) {
          const gen = out.kind === "dump"
            ? (out.debounceGen || await touchDebounce(env, person, "", japanese, "", out.sentAt))
            : await mutationToList(env, person, "", japanese, out, reply);
          // v2.57: recording message is text only and very short.
          // A mutation's own short confirmation is that message
          // (and is cleared from the list note so it is not repeated).
          let rec = recordedText(japanese);
          if (out.kind !== "dump" && reply) {
            rec = String(reply).slice(0, 500);
            try { await env.DB.prepare("UPDATE debounce SET note='' WHERE person=? AND gen=?").bind(person, gen).run(); } catch {}
          }
          return json({ reply: rec, recorded_text: rec, kind: "dump", intent: out.kind, generation: gen, debounce_ms: DEBOUNCE_MS });
        }
        const resp = { reply, kind: "ask", intent: out.kind || null };
        if (out.kind === "what_now" || out.kind === "memory") {
          const buildStart = Date.now();
          resp.messages = await currentListMessagesWeb(env, person, japanese, true);
          // Claim the current generation so a lingering list poll does
          // not render the same list a second time -- but retain the
          // payload (v2.24) so that poll can replay it if this
          // response is dropped; client dedupes by generation.
          const row = await env.DB.prepare("SELECT gen FROM debounce WHERE person=?").bind(person).first();
          resp.generation = row?.gen || 0;
          if (resp.generation) {
            const payload = JSON.stringify({ messages: resp.messages, note: "", checks: [] });
            await env.DB.prepare(
              "UPDATE debounce SET sent_gen=MAX(sent_gen,gen),prompt_gen=MAX(prompt_gen,gen),list_gen=gen,list_payload=?,list_at=? WHERE person=?"
            ).bind(payload, buildStart, person).run();
          }
        }
        return json(resp);
      } catch (e) {
        // v2.52 degraded mode: DB unavailable -> session-memory only.
        try {
          const demoId2 = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
          const key = "demo_" + demoId2;
          const ja = /[぀-ヿ㐀-鿿]/.test(String(text));
          const askLike = /[?？]\s*$/.test(String(text)) ||
            /what should|show me|everything|memory|全部|何を|見せて/i.test(String(text));
          if (askLike) {
            const m = await memGet(env, key);
            return json({ reply: m.tasks.length ? "" : (ja ? "未完了のページはありません。" : "No open pages."), kind: "ask",
              intent: "degraded", generation: m.gen,
              messages: m.tasks.map(memMsg) });
          }
          const tasks = await degradedExtract(env, String(text));
          const { gen } = await memAdd(env, key, tasks.length ? tasks
            : [{ title: String(text).slice(0, 80), when: "", source: String(text) }],
            null, Number(body.sent_at) || Date.now(), ja);
          const rec = recordedText(ja);
          return json({ reply: rec, recorded_text: rec, kind: "dump", intent: "degraded",
            generation: gen, debounce_ms: PROMPT_DELAY_MS, note: "" });
        } catch {
          return json({ reply: "Still catching up with earlier posts — ask again in a few seconds.", kind: "ask", intent: "error" });
        }
      }
    }
    if (url.pathname === "/api/photo" && request.method === "POST") {
      // Web demo sample photo toss (v2.17): {demo_id, sample_id}.
      // No free uploads in the demo; Linq thread photos are separate.
      const body = await request.json().catch(() => ({}));
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      // v2.23: sample_ids[] tosses several photos at once -- parallel
      // OCR, one Brain EXTRACT. Single sample_id keeps the old shape.
      const ids = Array.isArray(body.sample_ids) && body.sample_ids.length
        ? [...new Set(body.sample_ids.map(String))].slice(0, 6)
        : [body.sample_id];
      const sms = ids.map((id) => SAMPLES.find((x) => x.id === id));
      if (sms.some((x) => !x)) return json({ ok: false, error: "unknown sample_id" }, 400);
      if (!(await dbAlive(env)))
        return degradedPhotoResponse(env, demoId, ids, sms, !!body.japanese, Number(body.sent_at) || Date.now());
      try {
        const photos = sms.map((sm) => ({
          bytes: Uint8Array.from(atob(sm.full), (c) => c.charCodeAt(0)), mime: "image/jpeg" }));
        const person = "demo_" + demoId;
        const out = {};
        out.ticketId = await acquireTicket(env, person, Number(body.sent_at) || Date.now());
        out.debounceGen = await touchDebounce(env, person, "", !!body.japanese, "", Number(body.sent_at) || Date.now());
        await inflightDelta(env, person, 1);
        let reply = null;
        try {
          reply = await handlePhotosBatch(env, ctx, person, "", photos, "", out, ids);
        } finally { await inflightDelta(env, person, -1); }
        if (!out.ocrText)
          return json({ ok: false, error: "could not read text from photo", detail: out.ocrError || "", model: out.ocrModel || "" });
        return json({ ok: true, kind: "dump", generation: out.debounceGen,
          recorded_text: recordedText(!!body.japanese),
          debounce_ms: DEBOUNCE_MS, ocr_model: out.ocrModel, ocr_text: out.ocrText, ocr_ms: out.ocrMs,
          photos: (out.photos || []).map((p, i) => ({ sample_id: ids[i], ok: p.ok, model: p.model, ms: p.ms, error: p.error })) });
      } catch (e) {
        // v2.54: DB died mid-flight (read limit) -- degraded path
        // still OCRs, extracts and stores to KV fallback.
        dbProbeCache = { at: Date.now(), alive: false };
        return degradedPhotoResponse(env, demoId, ids, sms, !!body.japanese, Number(body.sent_at) || Date.now());
      }
    }
    if (url.pathname === "/api/list" && request.method === "POST") {
      // v2.57: two-step. Polling (no show) only offers the prompt
      // 20 quiet seconds after the last toss; the list itself is
      // returned only on show:true (the web 👍 on the prompt).
      const body = await request.json().catch(() => ({}));
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      const person = "demo_" + demoId;
      const show = !!body.show;
      if (!(await dbAlive(env))) {
        const m = await memGet(env, person);
        const quietMs = m.last_at ? Date.now() - m.last_at : PROMPT_DELAY_MS;
        if (show) {
          // KV is eventually consistent: prompt_gen written by the
          // poll isolate may not be visible here yet, so accept the
          // show when the 20s quiet period has elapsed (the prompt
          // could only have been rendered after that) or on replay.
          if (!m.gen || (body.generation != null && Number(body.generation) > m.gen) ||
              ((m.shown_gen || 0) < m.gen && quietMs < PROMPT_DELAY_MS && (m.prompt_gen || 0) < 1))
            return json({ ready: false, prompt: false, generation: m.gen, degraded: true, messages: [], note: "", checks: [] });
          const already = (m.shown_gen || 0) >= m.gen;
          const msgs = already
            ? m.tasks.filter((t) => (m.last_shown || []).includes(t.page_id))
            : m.tasks.filter((t) => (t.gen || 0) > (m.shown_gen || 0));
          if (!already) { m.last_shown = msgs.map((t) => t.page_id); m.shown_gen = m.gen; }
          m.updated = Date.now();
          await memSave(env, person, m);
          return json({ ready: true, generation: m.gen, degraded: true, already_sent: already,
            messages: msgs.map(memMsg), note: "", checks: [] });
        }
        const promptReady = m.gen > (m.shown_gen || 0) && quietMs >= PROMPT_DELAY_MS;
        if (promptReady && (m.prompt_gen || 0) < m.gen) {
          m.prompt_gen = m.gen; m.updated = Date.now();
          await memSave(env, person, m);
        }
        return json({ ready: promptReady, prompt: promptReady, generation: m.gen, degraded: true,
          prompt_text: promptReady ? promptText(!!m.japanese) : "",
          quiet_ms: quietMs, debounce_ms: PROMPT_DELAY_MS, messages: [], note: "", checks: [] });
      }
      ctx.waitUntil(importFallback(env, person)); // v2.53
      const row = await env.DB.prepare("SELECT gen,sent_gen,last_at,japanese,note,inflight,inflight_at,list_gen,list_payload,hold_gen,prompt_gen FROM debounce WHERE person=?").bind(person).first();
      const quietMs = row ? Date.now() - row.last_at : PROMPT_DELAY_MS;
      const pending = await unaggregatedCount(env, person);
      const inflight = inflightActive(row) ? row.inflight : 0;
      // v2.35: a question intervened after this batch was tossed --
      // hold the prompt/list until the next toss bumps gen past
      // hold_gen; the answer to the question stands alone.
      const held = !!(row?.gen && row.gen <= (row.hold_gen || 0));
      const quietReady = !held && quietMs >= PROMPT_DELAY_MS && !pending && !inflight;
      if (!show) {
        let prompt = false;
        if (quietReady && row?.gen && row.sent_gen < row.gen) {
          if ((row.prompt_gen || 0) < row.gen) {
            const claim = await env.DB.prepare(
              "UPDATE debounce SET prompt_gen=? WHERE person=? AND gen=? AND prompt_gen<? AND sent_gen<? AND gen>hold_gen"
            ).bind(row.gen, person, row.gen, row.gen, row.gen).run();
            prompt = !!claim?.meta?.changes;
          } else prompt = true; // replay: prompt response may have been dropped; client dedupes by generation
        }
        return json({ ready: prompt, prompt, held, generation: row?.gen || 0,
          prompt_text: prompt ? promptText(!!row.japanese) : "",
          quiet_ms: quietMs, debounce_ms: PROMPT_DELAY_MS, pending, inflight,
          messages: [], note: "", checks: [] });
      }
      // show:true -- the 👍 on the prompt. Only after a prompt was
      // offered for some generation up to the current one.
      let messages = [], note = "", alreadySent = false, checks = [];
      const prompted = !!(row?.gen && (row.prompt_gen || 0) >= 1 &&
        (body.generation == null || Number(body.generation) <= row.gen));
      if (prompted && !held) {
        // Idempotent re-fetch (v2.24): retained payload replays.
        const retained = () => {
          if (row.list_gen !== row.gen || !row.list_payload) return false;
          try {
            const p = JSON.parse(row.list_payload);
            messages = Array.isArray(p.messages) ? p.messages : [];
            note = p.note || "";
            checks = Array.isArray(p.checks) ? p.checks : [];
            return true;
          } catch { return false; }
        };
        if (row.sent_gen >= row.gen && retained()) {
          alreadySent = true;
        } else if (row.sent_gen >= row.gen) {
          messages = await currentListMessagesWeb(env, person, !!row.japanese, true);
          const payload = JSON.stringify({ messages, note: "", checks: [] });
          await env.DB.prepare(
            "UPDATE debounce SET list_gen=?,list_payload=? WHERE person=? AND gen=?"
          ).bind(row.gen, payload, person, row.gen).run();
          alreadySent = true;
        } else {
          note = row.note || "";
          const buildStart = Date.now();
          [messages, checks] = await Promise.all([
            currentListMessagesWeb(env, person, !!row.japanese),
            brainCheck(env, person)]);
          const payload = JSON.stringify({ messages, note, checks });
          const claim = await env.DB.prepare(
            "UPDATE debounce SET sent_gen=?,prompt_gen=?,note='',list_gen=?,list_payload=?,list_at=? WHERE person=? AND gen=? AND sent_gen<? AND gen>hold_gen"
          ).bind(row.gen, row.gen, row.gen, payload, buildStart, person, row.gen, row.gen).run();
          if (!claim?.meta?.changes) {
            const again = await env.DB.prepare(
              "SELECT gen,list_gen,list_payload FROM debounce WHERE person=?"
            ).bind(person).first();
            if (again && again.gen === row.gen && again.list_gen === row.gen && again.list_payload) {
              try {
                const p = JSON.parse(again.list_payload);
                messages = Array.isArray(p.messages) ? p.messages : [];
                note = p.note || "";
                checks = Array.isArray(p.checks) ? p.checks : [];
              } catch {}
            }
            alreadySent = true;
          }
        }
      }
      return json({
        ready: prompted && !held, held, generation: row?.gen || 0, already_sent: alreadySent, note, checks,
        quiet_ms: quietMs, debounce_ms: PROMPT_DELAY_MS, pending, inflight,
        messages,
      });
    }
    if (url.pathname === "/api/done" && request.method === "POST") {
      // Web 👍 button on a list message.
      const body = await request.json().catch(() => ({}));
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      const pageId = Number(body.page_id);
      if (!Number.isInteger(pageId)) return json({ ok: false, error: "page_id required" }, 400);
      if (!(await dbAlive(env))) {
        const m = await memGet(env, "demo_" + demoId);
        const before = m.tasks.length;
        m.tasks = m.tasks.filter((t) => t.page_id !== pageId);
        m.updated = Date.now();
        await memSave(env, "demo_" + demoId, m);
        return json({ ok: m.tasks.length < before });
      }
      const upd = await env.DB.prepare(
        "UPDATE pages SET status='done',updated_at=? WHERE id=? AND person=? AND status='open'"
      ).bind(Date.now(), pageId, "demo_" + demoId).run();
      return json({ ok: !!upd?.meta?.changes });
    }
    if (url.pathname === "/api/memory" && request.method === "POST") {
      // Demo-only full MEMORY, shown when a reply takes too long.
      const body = await request.json().catch(() => ({}));
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      if (!(await dbAlive(env))) {
        const m = await memGet(env, "demo_" + demoId);
        return json({ reply: m.tasks.length
          ? m.tasks.map((t, i) => memText(t, i)).join("\n")
          : "No open pages.", kind: "memory" });
      }
      const reply = await memoryFullFor(env, "demo_" + demoId, /[぀-ヿ㐀-鿿]/.test(String(body.text || "")));
      return json({ reply, kind: "memory" });
    }
    if (url.pathname === "/admin/register" && request.method === "POST") {
      if (!env.ACP_CLIENT_SEED || !env.AGENTVERSE_API_KEY)
        return json({ error: "setup_pending: secrets not set" }, 503);
      try {
        return json({ ok: true, client_address: await selfRegister(env, `${url.origin}/acp/inbox`) });
      } catch (e) { return json({ error: String(e.message || e) }, 502); }
    }
    if (url.pathname === "/acp/direct" && request.method === "POST") {
      // Daily Science方式 (v2.22): Brain POSTs its reply directly over
      // HTTPS, bypassing Agentverse outbound delivery; the ACP envelope
      // still arrives via /acp/inbox as backup and merges idempotently
      // (first writer wins, one-shot claim below). Auth: the session is
      // an unguessable UUID minted by this Worker for a pending job;
      // no shared secret exists on the Hosted Agent side to sign with,
      // so -- as in Daily Science -- possession of the session plus a
      // still-pending job is the credential, and the claim is one-shot.
      const body = await request.json().catch(() => null);
      const session = String(body?.session || "");
      const text = String(body?.text || "");
      if (!/^[0-9a-f-]{36}$/i.test(session) || !text || text.length > 20000)
        return json({ error: "bad direct payload" }, 400);
      // v2.56: degraded-mode Brain jobs have no acp_jobs row (D1 read
      // limit); deliver to the isolate waiter / KV mailbox as well.
      const delivered = await deliverBrainReply(env, session, text);
      let claim = null;
      try {
        await schema(env);
        claim = await env.DB.prepare(
          "UPDATE acp_jobs SET status='done',reply=?,updated_at=? WHERE session=? AND status<>'done'"
        ).bind(text, Date.now(), session).run();
      } catch { if (delivered) return json({ ok: true, direct: true, degraded: true }); throw new Error("db unavailable"); }
      if (!claim?.meta?.changes) return json({ ok: true, already: true });
      const job = await env.DB.prepare("SELECT * FROM acp_jobs WHERE session=?").bind(session).first();
      if (job?.job_kind === "extract" && job.item_id) {
        const post = await env.DB.prepare("SELECT body FROM posts WHERE id=?").bind(job.item_id).first();
        const ex = parseExtraction(text, post?.body || "");
        if (ex.publicText && ex.publicText !== "\u{1F4E5}") {
          await env.DB.prepare("UPDATE posts SET public_text=? WHERE id=?").bind(ex.publicText, job.item_id).run();
          await env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(ex.publicText, job.item_id).run();
        }
      }
      return json({ ok: true, direct: true });
    }
    if (url.pathname === "/acp/inbox" && request.method === "POST") {
      const envelope = await request.json().catch(() => null);
      if (!envelope || envelope.sender !== env.BRAIN_ADDRESS) return json({ error: "unknown sender" }, 403);
      if (!(await verifyEnvelope(envelope))) return json({ error: "bad signature" }, 403);
      await schema(env);
      if (envelope.schema_digest === CHAT_SCHEMA_DIGEST) {
        const payload = decodePayload(envelope);
        const text = (payload?.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
        const job = await env.DB.prepare("SELECT * FROM acp_jobs WHERE session=?")
          .bind(envelope.session).first();
        if (job?.job_kind === "extract" && job.item_id) {
          // item_id carries post_id for extract jobs; handleText inserts
          // items. Here only refresh the public mirror.
          const post = await env.DB.prepare("SELECT body FROM posts WHERE id=?").bind(job.item_id).first();
          const ex = parseExtraction(text, post?.body || "");
          if (ex.publicText && ex.publicText !== "📥") {
            await env.DB.prepare("UPDATE posts SET public_text=? WHERE id=?").bind(ex.publicText, job.item_id).run();
            await env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(ex.publicText, job.item_id).run();
          }
        }
        await deliverBrainReply(env, envelope.session, text); // v2.56 degraded mailbox
        try {
          await env.DB.prepare("UPDATE acp_jobs SET status='done',reply=?,updated_at=? WHERE session=? AND status<>'done'")
            .bind(text, Date.now(), envelope.session).run();
        } catch {}
      }
      return json({ ok: true });
    }
    if (url.pathname === "/webhook/linq" && request.method === "POST") {
      const rawBody = await request.text();
      if (!(await verifyWebhook(env, request, rawBody)))
        return json({ error: "unverified" }, 401);
      let event = null;
      try { event = JSON.parse(rawBody); } catch {}
      if (event?.event_type === "reaction.added") {
        // 👍 on a list message completes that task. iMessage tapback
        // arrives as reaction_type "like"; RCS as custom 👍.
        const d = event.data || {};
        const isThumb = d.reaction_type === "like" || d.custom_emoji === "👍";
        if (!isThumb || d.is_from_me || !d.message_id) return json({ ok: true });
        if (!(await dbAlive(env))) { ctx.waitUntil(degradedReaction(env, event)); return json({ ok: true, degraded: true }); }
        const sent = await env.DB.prepare("SELECT person,page_id,chat_id,created_at,text FROM sent_messages WHERE message_id=?")
          .bind(String(d.message_id)).first();
        if (!sent) return json({ ok: true });
        const handle = d.from_handle?.handle || d.from || "";
        if (handle && (await hashPerson(env, handle)) !== sent.person) return json({ ok: true });
        if (sent.page_id === 0) { // v2.57: 👍 on the list prompt -> show the list
          const claim = await env.DB.prepare(
            "UPDATE sent_messages SET struck=1 WHERE message_id=? AND struck=0"
          ).bind(String(d.message_id)).run();
          if (claim?.meta?.changes && sent.chat_id)
            ctx.waitUntil(sendListLinq(env, sent.person, sent.chat_id, /直近/.test(sent.text || "")));
          return json({ ok: true });
        }
        if (!sent.page_id) return json({ ok: true });
        await env.DB.prepare("UPDATE pages SET status='done',updated_at=? WHERE id=? AND person=? AND status='open'")
          .bind(Date.now(), sent.page_id, sent.person).run();
        // Strikethrough (v2.11), claimed once so duplicate reaction
        // events do not re-edit / re-send. iMessage: PATCH edit within
        // 15 min. RCS/SMS (edit unsupported) or edit failure (15 min
        // exceeded): one struck-through copy as a new message — the
        // completion confirmation, not a per-toss reply.
        const claim = await env.DB.prepare(
          "UPDATE sent_messages SET struck=1 WHERE message_id=? AND struck=0"
        ).bind(String(d.message_id)).run();
        if (claim?.meta?.changes) {
          let original = sent.text || "";
          if (!original) {
            const pg = await env.DB.prepare("SELECT title FROM pages WHERE id=?").bind(sent.page_id).first();
            original = pg?.title || "";
          }
          if (original) {
            const struck = strikeText(original);
            const withinEditWindow = Date.now() - (sent.created_at || 0) < 15 * 60e3;
            const edited = withinEditWindow && await editLinqMessage(env, String(d.message_id), struck);
            if (!edited && sent.chat_id) await sendLinq(env, sent.chat_id, "✅ " + struck);
          }
        }
        return json({ ok: true });
      }
      if (!event || event.event_type !== "message.received") return json({ ok: true });
      try {
        if (!(await dbAlive(env))) throw new Error("db read unavailable"); // v2.54
        const eventKey = request.headers.get("webhook-id");
        if (eventKey) {
          const marked = await env.DB.prepare(
            "INSERT OR IGNORE INTO processed_events(event_key,at) VALUES(?,?)")
            .bind(eventKey, new Date().toISOString()).run();
          if (marked?.meta?.changes === 0) return json({ ok: true, duplicate: true });
        }
      } catch {
        // v2.52: DB unavailable (D1 read limit) -- stateless reply
        // instead of silence. The photo toss that found this got
        // no reaction and no answer at all.
        ctx.waitUntil(degradedLinq(env, ctx, event, request));
        return json({ ok: true, degraded: true });
      }
      const data = event.data || {};
      ctx.waitUntil((async () => { // v2.53 fallback import on recovery
        try { await importFallback(env, await hashPerson(env, data.sender_handle?.handle || "unknown")); } catch {}
      })());
      const text = (data.parts || []).filter((p) => p.type === "text").map((p) => p.value).join("\n");
      const mediaParts = (data.parts || []).filter((p) => p.type && p.type !== "text");
      const chatId = data.chat?.id;
      const handle = data.sender_handle?.handle || "unknown";
      const imageParts = mediaParts.filter(isImagePart); // v2.52: RCS part shapes vary
      if (imageParts.length && chatId) {
        // Photo toss (v2.14): media part carries url + mime_type +
        // filename (Linq Attachments docs; inbound HEIC is converted
        // to JPEG on iMessage lines). Download, OCR, join dump path.
        const person = await hashPerson(env, handle);
        const messageId = data.id || data.message_id;
        await reactLinq(env, messageId, "👀");
        const photoJa = /[぀-ヿ㐀-鿿]/.test(text || "");
        const gen = await touchDebounce(env, person, chatId, photoJa);
        const task = (async () => {
          await inflightDelta(env, person, 1);
          try {
            // v2.23: download + OCR all photos in parallel and file
            // them with ONE Brain EXTRACT (was a serial loop, cap 3).
            const downloaded = await Promise.all(imageParts.slice(0, 7).map(async (part) => {
              const dlUrl = part.url || part.download_url;
              if (!dlUrl || !/^https:\/\//.test(dlUrl)) return null;
              const dl = await fetch(dlUrl, { signal: AbortSignal.timeout(15000) }).catch(() => null);
              if (!dl?.ok) return null;
              const buf = new Uint8Array(await dl.arrayBuffer());
              if (!buf.length || buf.length > 10000000) return null;
              return { bytes: buf, mime: part.mime_type || dl.headers.get("content-type") || "image/jpeg", url: dlUrl };
            }));
            const photos = downloaded.filter(Boolean);
            const out = { debounceGen: gen };
            const reply = photos.length
              ? await handlePhotosBatch(env, ctx, person, chatId, photos, text || "", out)
              : null;
            if (!reply) {
                // OCR found no text / failed: placeholder record so the
                // toss is not lost; list note says so honestly.
                const now = Date.now();
                const postIns = await env.DB.prepare(
                  "INSERT INTO posts(person,body,public_text,created_at,sent_at,aggregated_at) VALUES(?,?,?,?,?,?)"
                ).bind(person, "[photo: text could not be read]", "📥", now, now, now).run();
                await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at,post_id) VALUES(?,?,?,?,?)")
                  .bind(person, "dump", "📥", now, postIns.meta.last_row_id).run();
                await setDebounceNote(env, person, "📷 Photo received, but no text could be read from it.");
            }
          } catch {} finally { await inflightDelta(env, person, -1); }
          await sendLinq(env, chatId, recordedText(photoJa)); // v2.57 short text only
          await reactLinq(env, messageId, "✅");
          await flushListLinq(env, person, gen, chatId, photoJa);
        })();
        ctx.waitUntil(task);
        if (text) return json({ ok: true }); // caption handled with photo
      } else if (!text && mediaParts.length && chatId) {
        // Non-image media (voice etc.): 👀 ack + placeholder post.
        // Voice transcription is not implemented yet.
        const person = await hashPerson(env, handle);
        await reactLinq(env, data.id || data.message_id, "👀");
        const now = Date.now();
        const kinds = mediaParts.map((p) => p.type).join(", ");
        const postIns = await env.DB.prepare(
          "INSERT INTO posts(person,body,public_text,created_at,sent_at,aggregated_at) VALUES(?,?,?,?,?,?)"
        ).bind(person, `[media: ${kinds}]`, "📥", now, now, now).run();
        await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at,post_id) VALUES(?,?,?,?,?)")
          .bind(person, "dump", "📥", now, postIns.meta.last_row_id).run();
        const gen = await touchDebounce(env, person, chatId, false);
        ctx.waitUntil((async () => {
          await sendLinq(env, chatId, recordedText(false));
          await flushListLinq(env, person, gen, chatId, false);
        })());
      }
      if (text && chatId) {
        const person = await hashPerson(env, handle);
        const { kind } = classify(text);
        const maybeAsk = kind === "ask" || text.trim().length <= 160;
        const messageId = data.id || data.message_id;
        // Immediate 👀 ("seen"), before any AI work.
        const seen = await reactLinq(env, messageId, "👀");
        if (maybeAsk && seen) {
          // Thinking: swap 👀 -> 🤔 while judging/searching (best-effort).
          await reactLinq(env, messageId, "👀", "remove");
          await reactLinq(env, messageId, "🤔");
        }
        const japanese = /[぀-ヿ㐀-鿿]/.test(text);
        const out = { sentAt: Date.now() };
        out.ticketId = await acquireTicket(env, person, out.sentAt);
        if (isPlainDump(text))
          out.debounceGen = await touchDebounce(env, person, chatId, japanese, "", out.sentAt);
        else if (!isControlMessage(text)) await holdListForAsk(env, person); // v2.35: question -> answer only
        const task = (async () => {
          let reply;
          await inflightDelta(env, person, 1);
          try { reply = await handleText(env, ctx, person, chatId, text, Date.now(), out); }
          catch (e) { out.kind = "ask"; reply = japanese ? "処理が追いついていない。少し待って聞き直して。" : "Still catching up — ask again in a few seconds."; }
          finally { await inflightDelta(env, person, -1); }
          // v2.57: recording message is text only and very short
          // (a mutation's own short confirmation); the list waits
          // for the 20s prompt + 👍.
          if (out.kind === "dump" || MUTATION_KINDS.has(out.kind)) {
            const gen = out.kind === "dump"
              ? (out.debounceGen || await touchDebounce(env, person, chatId, japanese, "", out.sentAt))
              : await mutationToList(env, person, chatId, japanese, out, reply);
            if (out.kind !== "dump" && reply) {
              await sendLinq(env, chatId, String(reply).slice(0, 500));
              try { await env.DB.prepare("UPDATE debounce SET note='' WHERE person=? AND gen=?").bind(person, gen).run(); } catch {}
            } else await sendLinq(env, chatId, recordedText(japanese));
            await flushListLinq(env, person, gen, chatId, japanese);
          } else if (out.kind === "what_now" || out.kind === "memory") {
            const buildStart = Date.now();
            await env.DB.prepare("UPDATE debounce SET sent_gen=MAX(sent_gen,gen),prompt_gen=MAX(prompt_gen,gen),list_at=? WHERE person=?").bind(buildStart, person).run();
            const msgs = await currentListMessages(env, person, japanese, true);
            if (msgs.length) {
              for (const m of msgs) {
                const mid = await sendLinq(env, chatId, m.text, m.media_urls || []);
                if (mid && m.page_id != null) {
                  try {
                    await env.DB.prepare(
                      "INSERT OR REPLACE INTO sent_messages(message_id,person,page_id,chat_id,created_at,text) VALUES(?,?,?,?,?,?)"
                    ).bind(String(mid), person, m.page_id, chatId, Date.now(), m.text).run();
                  } catch {}
                }
              }
            } else if (reply) await sendLinq(env, chatId, reply);
          } else if (reply) await sendLinq(env, chatId, reply);
          if (seen) {
            await reactLinq(env, messageId, "🤔", "remove");
            await reactLinq(env, messageId, out.kind === "dump" ? "✅" : "👀");
          }
        })();
        // Working indicator (v2.10): still processing after 2s ->
        // typing indicator on iMessage; on RCS/SMS (typing not
        // delivered there) one "Working on it…" message per batch.
        let taskDone = false;
        task.then(() => { taskDone = true; });
        ctx.waitUntil((async () => {
          await new Promise((r) => setTimeout(r, 2000));
          if (taskDone) return;
          await typingLinq(env, chatId, "start");
          const service = String(data.service || "").toLowerCase();
          if (!service.includes("imessage") && !taskDone && await claimWorking(env, person))
            await sendLinq(env, chatId, japanese ? "🤔 処理中…" : "🤔 Working on it…");
        })());
        ctx.waitUntil(task.then(async () => {
          await typingLinq(env, chatId, "stop");
          await clearWorking(env, person);
        }).catch(() => {}));
        // v2.35: no MEMORY-first fallback -- a question gets its
        // answer only; typing/working indicator covers the wait.
        ctx.waitUntil(task);
      }
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }
