import { resolvePeerContact, ContactBody } from '../src/services/playerContact.ts';
let fails=0; const ok=(c:boolean,m:string)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const body=(x:number,y:number,s=30,vx=0,vy=0):ContactBody=>({x,y,width:s,height:s,vx,vy});

// 1. no overlap
ok(resolvePeerContact(body(0,0),1,{x:100,y:0,scale:1},1,1).kind==='none','no overlap -> none');
// 2. landing on head
let r=resolvePeerContact(body(100,72,30,0,5),1,{x:100,y:100,scale:1},1,1);
ok(r.kind==='stand' && (r as any).y===70 && !(r as any).crush,'landing on a same-size head -> stand at y=70, no crush');
// 3. big lands hard on small -> crush
r=resolvePeerContact(body(100,60,60,0,9),2,{x:110,y:110,scale:0.5},1,1) ;
ok(r.kind==='stand' && (r as any).crush,'big (2x) landing fast on small (0.5x) -> crush');
// 4. big lands SOFTLY on small -> no crush
r=resolvePeerContact(body(100,60,60,0,1),2,{x:110,y:110,scale:0.5},1,1);
ok(r.kind==='stand' && !(r as any).crush,'big landing gently -> no crush');
// 5. same size fast landing -> no crush
r=resolvePeerContact(body(100,72,30,0,9),1,{x:100,y:100,scale:1},1,1);
ok(r.kind==='stand' && !(r as any).crush,'same-size fast landing -> no crush');
// 6. head bonk (peer above me)
r=resolvePeerContact(body(100,128,30,0,-6),1,{x:100,y:100,scale:1},1,1);
ok(r.kind==='bonk' && (r as any).vy===0.5,'jumping into someone above -> bonk');
// 7. side push is symmetric: both players move apart by half the overlap each
const A=body(100,100), Bp={x:120,y:100,scale:1};
const ra=resolvePeerContact(A,1,Bp,1,1) as any;
const rb=resolvePeerContact(body(120,100),1,{x:100,y:100,scale:1},1,-1) as any;
const gap=(120+rb.dx)-(100+ra.dx);
ok(ra.kind==='side'&&rb.kind==='side'&&gap>=30,`side bump: both resolve, gap after = ${gap.toFixed(2)}px (>=30 means clear)`);
ok(ra.dx<0 && rb.dx>0,'left player pushed left, right player pushed right');
// 8. bigger peer pushes harder
const light=resolvePeerContact(body(100,100),1,{x:120,y:90,scale:1},1,1) as any;
const heavy=resolvePeerContact(body(100,100),1,{x:120,y:70,scale:2},1,1) as any;
ok(Math.abs(heavy.knock)>Math.abs(light.knock),`bigger peer knocks harder (${heavy.knock.toFixed(2)} vs ${light.knock.toFixed(2)})`);
// 9. flipped gravity: standing on the underside
r=resolvePeerContact(body(100,128,30,0,-5),1,{x:100,y:100,scale:1},-1,1);
ok(r.kind==='stand' && (r as any).y===130,'flipped gravity: stand against underside (y=130)');
// 10. exact same spot -> deterministic tiebreak, opposite directions
const t1=resolvePeerContact(body(100,100),1,{x:100,y:100,scale:1},1,1) as any;
const t2=resolvePeerContact(body(100,100),1,{x:100,y:100,scale:1},1,-1) as any;
ok(t1.kind==='side'&&t2.kind==='side'&&t1.dx*t2.dx<0,'two players on the same spot split in opposite directions');
console.log(fails? `\n${fails} FAILED`:'\nall passed'); process.exit(fails?1:0);
