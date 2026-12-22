const $ = id => document.getElementById(id);
const fleet=[4,3,3,2,2,2,1,1,1,1];
const letters='АБВГДЕЖЗИК';
let session=null, s=null, placed=[], vertical=false, hover=null, busy=false;
function error(msg='') { $('error').textContent=msg; }
async function api(action, data={}) {
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...session,...data})});
  const body=await res.json();
  if(!res.ok) throw Error(body.error||'Ошибка соединения');
  return body;
}
function accept(next) {
  const reset=s && s.ready && !next.ready;
  if(reset){placed=[];vertical=false;hover=null;}
  const changed=JSON.stringify(s)!==JSON.stringify(next);
  s=next;
  if(changed) render();
}
async function act(action,data={}) {
  if(busy) return;
  busy=true;error();
  try {accept(await api(action,data));}
  catch(e){error(e.message);}
  finally{busy=false;}
}
function extractCode(value) {
  value=value.trim();
  try {return new URL(value).searchParams.get('room')||'';} catch {return value;}
}
async function enter(create) {
  error();
  const code=extractCode($('code').value);
  if(!create && !code) return error('Введите код комнаты.');
  try {
    const result=await api(create?'create':'join',create?{}:{code});
    session={code:result.code,token:result.token};
    sessionStorage.setItem('seaSession',JSON.stringify(session));
    placed=[];s=null;
    history.replaceState(null,'',location.pathname);
    accept(result);
  } catch(e){error(e.message);}
}
function cells(start,len,vert) {
  if(start<0 || start>=100) return [];
  const row=Math.floor(start/10), col=start%10;
  if((vert?row:col)+len>10) return [];
  return Array.from({length:len},(_,i)=>start+i*(vert?10:1));
}
function fits(ship, ships) {
  return ship.length>0 && ship.every(n=>ships.flat().every(m=>Math.abs(n%10-m%10)>1 || Math.abs(Math.floor(n/10)-Math.floor(m/10))>1));
}
function auto() {
  for(let attempt=0;attempt<500;attempt++){
    const ships=[];
    for(const len of fleet) {
      let found=false;
      for(let j=0;j<300;j++){
        const ship=cells(Math.floor(Math.random()*100),len,Math.random()<.5);
        if(fits(ship,ships)){ships.push(ship);found=true;break;}
      }
      if(!found) break;
    }
    if(ships.length===fleet.length){placed=ships;return;}
  }
  error('Не удалось расставить флот. Попробуйте ещё раз.');
}
function board(id, mine) {
  const root=$(id);root.replaceChildren();
  const own=s.ready?s.ships:placed;
  const occupied=new Set(own.flat()), incoming=new Set(s.incoming), outgoing=new Set(s.outgoing);
  const enemy=new Set(s.enemyShips.flat());
  const placing=mine&&!s.ready && s.winner===null;
  const preview=placing && hover!==null && placed.length<fleet.length ? cells(hover,fleet[placed.length],vertical):[];
  for(let r=-1;r<10;r++) for(let c=-1;c<10;c++){
    if(r===-1 || c===-1){
      const el=document.createElement('span');el.className='axis';el.textContent=r===-1?(c===-1?'':letters[c]):String(r+1);root.append(el);continue;
    }
    const n=r*10+c, el=document.createElement('button');
    el.className='cell';el.type='button';
    const hit=mine?incoming.has(n)&&occupied.has(n):outgoing.has(n)&&(enemy.has(n)||s.winner===null);
    const knownHit=mine?hit:outgoing.has(n) && (s.winner!==null?enemy.has(n):s.hits?.includes(n));
    const miss=mine?incoming.has(n)&&!occupied.has(n):outgoing.has(n)&&!knownHit;
    if(mine&&occupied.has(n) || !mine&&s.winner!==null&&enemy.has(n)) el.classList.add('ship');
    if(knownHit){el.classList.add('hit');el.textContent='●';}
    else if(miss){el.classList.add('miss');el.textContent='·';}
    if(placing&&preview.includes(n)) el.classList.add(fits(preview,placed)?'preview':'invalid');
    el.setAttribute('aria-label',(mine?'Ваше поле ':'Поле соперника ')+letters[c]+(r+1));
    const canShoot=!mine&&s.ready&&s.opponentReady&&s.winner===null&&s.turn===s.seat&&!outgoing.has(n);
    el.disabled=!(placing&&placed.length<fleet.length || canShoot);
    el.onclick=()=>{
      if(placing){
        const ship=cells(n,fleet[placed.length],vertical);
        if(!fits(ship,placed)) return error('Корабли не должны соприкасаться.');
        error();placed.push(ship);hover=null;render();
      } else if(canShoot) act('shot',{cell:n});
    };
    if(placing) el.onmouseenter=()=>{if(hover!==n){hover=n; paintPreview();}};
    root.append(el);
  }
}
function paintPreview(){
  const buttons=$('mine').querySelectorAll('button');
  const ship=placed.length<fleet.length && hover!==null?cells(hover,fleet[placed.length],vertical):[];
  buttons.forEach((b,i)=>{b.classList.remove('preview','invalid');if(ship.includes(i)) b.classList.add(fits(ship,placed)?'preview':'invalid');});
}
$('mine').onmouseleave=()=>{hover=null;paintPreview();};
function render(){
  if(!s) return;
  $('lobby').hidden=true;$('game').hidden=false;
  const finished=s.winner!==null;
  $('controls').hidden=s.ready||finished;
  $('again').hidden=!finished;
  $('again').disabled=s.again;
  $('again').textContent=s.again?'Ждём согласия соперника':'Реванш';
  $('invite').hidden=s.joined;
  if(finished){$('phase').textContent='ПАРТИЯ ОКОНЧЕНА';$('message').textContent=s.winner===s.seat?'Вы победили!':'Соперник победил';$('hint').textContent='Можно сыграть ещё раз.';}
  else if(!s.ready){$('phase').textContent='РАССТАНОВКА';$('message').textContent='Расставьте корабли';$('hint').textContent=s.joined?'Соперник подключён.':'Пригласите второго игрока по ссылке.';}
  else if(!s.opponentReady){$('phase').textContent='ОЖИДАНИЕ';$('message').textContent='Флот готов';$('hint').textContent=s.joined?'Соперник расставляет корабли.':'Ждём второго игрока.';}
  else {$('phase').textContent='ИГРА';$('message').textContent=s.turn===s.seat?'Ваш ход':'Ход соперника';$('hint').textContent=s.turn===s.seat?'Выберите клетку на поле соперника.':'Ожидайте следующего хода.';}
  $('next').textContent=placed.length===fleet.length?'Флот расставлен':`Корабль ${placed.length+1} из ${fleet.length} · длина ${fleet[placed.length]} · выберите начальную клетку`;
  $('ready').disabled=placed.length!==fleet.length;
  $('rotate').textContent=vertical?'Вертикально ↕':'Горизонтально ↔';
  board('mine',true);board('enemy',false);
}
$('create').onclick=()=>enter(true);
$('join').onclick=()=>enter(false);
$('rotate').onclick=()=>{vertical=!vertical;render();};
$('random').onclick=()=>{error();auto();hover=null;render();};
$('clear').onclick=()=>{placed=[];hover=null;error();render();};
$('ready').onclick=()=>act('ready',{ships:placed});
$('again').onclick=()=>act('again');
$('leave').onclick=()=>{sessionStorage.removeItem('seaSession');session=null;s=null;placed=[];location.href=location.pathname;};
$('invite').onclick=async()=>{
  const url=location.origin+location.pathname+'?room='+session.code;
  try {await navigator.clipboard.writeText(url);$('invite').textContent='Ссылка скопирована';}
  catch {window.prompt('Скопируйте ссылку',url);}
};
async function poll(){
  if(!session||busy) return;
  busy=true;
  try {accept(await api('state'));}
  catch(e){error(e.message+' Проверьте соединение или выйдите из комнаты.');}
  finally {busy=false;}
}
const room=new URLSearchParams(location.search).get('room');
if(room){$('code').value=room;}
else {
  try {session=JSON.parse(sessionStorage.getItem('seaSession')||'null');} catch {}
  if(session) poll();
}
setInterval(poll,1200);
