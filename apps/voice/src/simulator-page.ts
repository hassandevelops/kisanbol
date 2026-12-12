export const SIMULATOR_HTML = `<!doctype html>
<html lang="ur"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KisanBol call simulator</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f7f8f2;color:#1d2a1d}
main{max-width:560px;margin:0 auto;padding:16px}
h1{font-size:20px;margin:8px 0}
.row{display:flex;gap:8px;margin:8px 0}
input,button{font-size:16px;padding:10px;border-radius:10px;border:1px solid #c9d2c0}
input{flex:1}button{background:#2f6b2f;color:#fff;border:0;cursor:pointer}button.secondary{background:#e3e9dc;color:#1d2a1d}
button:disabled{opacity:.5}
#log{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.agent,.farmer{padding:10px 12px;border-radius:12px;max-width:85%}
.agent{background:#fff;border:1px solid #dfe5d8;align-self:flex-start}
.farmer{background:#2f6b2f;color:#fff;align-self:flex-end}
.ur{direction:rtl;font-size:18px}.en{font-size:13px;color:#5b6b5b;margin-top:4px}
.farmer .en{color:#dfeedd}
#status{font-size:13px;color:#5b6b5b;min-height:18px}
</style></head><body><main>
<h1>KisanBol · farmer call simulator</h1>
<p class="en">The farmer only talks. Speak Urdu with the mic, or type. Every number is read back before it is saved.</p>
<div class="row"><input id="phone" value="0300-1234567" aria-label="Caller phone"><button id="call">Call</button></div>
<div id="log" aria-live="polite"></div>
<div class="row"><input id="text" placeholder="Type the farmer's answer" aria-label="Farmer answer" disabled>
<button id="send" disabled>Send</button><button id="mic" class="secondary" disabled aria-label="Speak">🎤</button></div>
<div id="status"></div>
</main><script>
const $=id=>document.getElementById(id);let session=null;
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
function add(who,say){const d=document.createElement('div');d.className=who;
d.innerHTML='<div class="ur"></div><div class="en"></div>';d.children[0].textContent=say.ur||'';d.children[1].textContent=say.en||'';
$('log').appendChild(d);d.scrollIntoView({behavior:'smooth'});}
function speak(t){if(!speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);u.lang='ur-PK';u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u);}
function setLive(on){for(const id of ['text','send'])$(id).disabled=!on;$('mic').disabled=!on||!Rec;}
async function post(url,body){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j;}
function agent(say){add('agent',say);speak(say.ur);if(say.done){session=null;setLive(false);$('status').textContent=say.handoff?'Handed off to a person.':'Call ended.';}}
$('call').onclick=async()=>{$('log').innerHTML='';$('status').textContent='Calling…';
try{const r=await post('/simulator/sessions',{phone:$('phone').value});session=r.id;setLive(true);$('status').textContent='';agent(r.say);$('text').focus();}
catch(e){$('status').textContent=e.message;}};
async function send(text){if(!session||!text.trim())return;add('farmer',{ur:text});$('text').value='';
try{const r=await post('/simulator/sessions/'+session+'/turns',{text});agent(r.say);}catch(e){$('status').textContent=e.message;}}
$('send').onclick=()=>send($('text').value);$('text').onkeydown=e=>{if(e.key==='Enter')send($('text').value);};
$('mic').onclick=()=>{const r=new Rec();r.lang='ur-PK';r.onresult=e=>send(e.results[0][0].transcript);
r.onerror=e=>$('status').textContent='Mic: '+e.error;r.onend=()=>$('mic').textContent='🎤';$('mic').textContent='…';r.start();};
</script></body></html>`;
