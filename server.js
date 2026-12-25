const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const rooms = new Map();
const fleet = [4,3,3,2,2,2,1,1,1,1];
const id = () => randomBytes(12).toString('hex');
function validFleet(ships) {
  if (!Array.isArray(ships) || ships.length !== fleet.length) return false;
  const lengths = ships.map(s => Array.isArray(s) ? s.length : 0).sort((a,b)=>b-a);
  if (lengths.some((n,i)=>n!==fleet[i])) return false;
  const seen = new Set();
  for (const ship of ships) {
    if (ship.some(n=>!Number.isInteger(n)||n<0||n>=100)) return false;
    const sorted = [...ship].sort((a,b)=>a-b);
    const step = sorted.length < 2 ? 1 : sorted[1]-sorted[0];
    if (![1,10].includes(step) || sorted.some((n,i)=>n!==sorted[0]+i*step)) return false;
    if (step===1 && sorted.some(n=>Math.floor(n/10)!==Math.floor(sorted[0]/10))) return false;
    for (const n of ship) {
      for (const m of seen) if (Math.abs(n%10-m%10)<=1 && Math.abs(Math.floor(n/10)-Math.floor(m/10))<=1) return false;
    }
    if (new Set(ship).size!==ship.length) return false;
    ship.forEach(n=>seen.add(n));
  }
  return true;
}
const colors=['#398a99','#587bd6','#a575d6','#d29445','#4baf81','#d66c80'];
function player(color) { return { token:id(), ships:null, shots:[], again:false, wins:0, color:colors.includes(color)?color:colors[0] }; }
function sunkShips(ships,shots) {
  return (ships||[]).filter(ship=>ship.every(n=>shots.includes(n)));
}
function around(ships,shots) {
  const cells=new Set();
  for(const ship of sunkShips(ships,shots)) for(const n of ship)
    for(let r=Math.max(0,Math.floor(n/10)-1);r<=Math.min(9,Math.floor(n/10)+1);r++)
      for(let c=Math.max(0,n%10-1);c<=Math.min(9,n%10+1);c++)
        if(!shots.includes(r*10+c) && !ship.includes(r*10+c)) cells.add(r*10+c);
  return [...cells];
}
function state(r,i) {
  const p=r.players[i], other=r.players[1-i];
  return { seat:i, joined:!!other, ready:!!p.ships, opponentReady:!!other?.ships,
    ships:p.ships || [], incoming:other?.shots || [], outgoing:p.shots,
    hits:p.shots.filter(n=>other?.ships?.flat().includes(n)),
    color:p.color, enemyColor:other?.color || colors[0], wins:p.wins, enemyWins:other?.wins || 0,
    sunk:sunkShips(other?.ships,p.shots), ownSunk:sunkShips(p.ships,other?.shots || []),
    autoDots:around(other?.ships,p.shots), ownDots:around(p.ships,other?.shots || []),
    turn:r.turn, winner:r.winner, again:p.again, opponentAgain:!!other?.again,
    enemyShips:r.winner!==null ? other?.ships || [] : [] };
}
const files = {'/':'index.html','/app.js':'app.js','/audio.js':'audio.js','/style.css':'style.css','/victory.mp3':'victory.mp3','/defeat.mp3':'defeat.mp3'};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
  if(req.method==='GET' && files[url.pathname]) {
    const f=files[url.pathname];
    res.writeHead(200,{'Content-Type': f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.mp3')?'audio/mpeg':'text/javascript; charset=utf-8','Cache-Control':f.endsWith('.mp3')?'public, max-age=3600':'no-cache'});
    return fs.createReadStream(path.join(__dirname,f)).pipe(res);
  }
  if(req.method!=='POST' || !url.pathname.startsWith('/api/')) return send(404,{error:'Страница не найдена'});
  let raw='';
  try {
    for await (const chunk of req) {raw+=chunk;if(raw.length>16000) return send(413,{error:'Слишком большой запрос'});}
    const b=JSON.parse(raw||'{}');
    if(url.pathname==='/api/create') {
      const code=id().slice(0,12), p=player(b.color);
      const r={players:[p],turn:0,winner:null,updated:Date.now()};
      rooms.set(code,r);return send(200,{code,token:p.token,...state(r,0)});
    }
    const r=rooms.get(b.code);
    if(!r) return send(404,{error:'Комната не найдена. Создайте новую.'});
    if(url.pathname==='/api/join') {
      if(r.players.length>=2) return send(409,{error:'В комнате уже два игрока.'});
      const p=player(b.color);r.players.push(p);r.updated=Date.now();return send(200,{code:b.code,token:p.token,...state(r,1)});
    }
    const i=r.players.findIndex(p=>p.token===b.token);
    if(i<0) return send(403,{error:'Не удалось войти в комнату.'});
    const p=r.players[i], other=r.players[1-i];
    if(url.pathname==='/api/color') {
      if(!colors.includes(b.color)) return send(400,{error:'Выберите цвет из палитры.'});
      p.color=b.color;
    } else if(url.pathname==='/api/ready') {
      if(p.ships || !validFleet(b.ships)) return send(400,{error:'Проверьте расстановку кораблей.'});
      p.ships=b.ships;
    } else if(url.pathname==='/api/shot') {
      if(!p.ships || !other?.ships || r.winner!==null || r.turn!==i || !Number.isInteger(b.cell) || b.cell<0 || b.cell>=100 || p.shots.includes(b.cell) || around(other.ships,p.shots).includes(b.cell))
        return send(400,{error:'Сейчас нельзя выбрать эту клетку.'});
      p.shots.push(b.cell);
      if(other.ships.flat().every(n=>p.shots.includes(n))) {r.winner=i;p.wins++;}
      else if(!other.ships.flat().includes(b.cell)) r.turn=1-i;
    } else if(url.pathname==='/api/again') {
      if(r.winner===null) return send(400,{error:'Игра ещё продолжается.'});
      p.again=true;
      if(other?.again) {for(const q of r.players){q.ships=null;q.shots=[];q.again=false;}r.winner=null;r.turn=1-i;}
    } else if(url.pathname!=='/api/state') return send(404,{error:'Неизвестное действие'});
    r.updated=Date.now();return send(200,state(r,i));
  } catch {return send(400,{error:'Не удалось обработать запрос.'});}
});
setInterval(()=>{for(const [k,r] of rooms) if(Date.now()-r.updated>6*3600000) rooms.delete(k);},600000).unref();
server.listen(process.env.PORT || 3000,'0.0.0.0',()=>console.log('Sea Battle: http://localhost:'+(process.env.PORT||3000)));
