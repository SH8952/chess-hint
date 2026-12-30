// 고득점 모드: 승리에 지장 없는 후보 수 중에서 내 말을 지키며 점수가 큰 수를 고른다
import {Chess} from './chess.js';
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const gainOf=m=>(m.captured?VAL[m.captured]:0)+(m.promotion?VAL[m.promotion]-1:0);

/* sq에서 말을 주고받을 때 지금 둘 차례인 쪽이 얻는 점수. 가장 싼 말부터 잡는다고 본다 */
function recapture(g,sq){
  const target=g.get(sq);
  const from=g.attackers(sq,g.turn()).sort((a,b)=>(VAL[g.get(a).type]||10)-(VAL[g.get(b).type]||10));
  for(const f of from){
    try{g.move({from:f,to:sq,promotion:'q'})}catch(e){continue}   // 핀에 걸린 말 등 둘 수 없는 잡기
    const v=Math.max(0,VAL[target.type]-recapture(g,sq));g.undo();
    return v;
  }
  return 0;
}
/* 상대가 다음 한 수의 잡기로 얻을 수 있는 최대 점수 */
function exchange(g){
  let best=0;
  for(const m of g.moves({verbose:true})){
    if(!m.captured||gainOf(m)<=best)continue;
    g.move(m);best=Math.max(best,gainOf(m)-recapture(g,m.to));g.undo();
  }
  return best;
}

/* lines: 엔진 후보 [{move:'e2e4',type:'cp'|'mate',v}] (첫 번째가 최선). 고른 후보를 돌려준다 */
export function pick(game,lines){
  const top=lines[0];
  // 체크메이트가 보이면 바로 끝낸다. 지고 있는 외통 국면도 엔진 최선수를 따른다
  if(!top||top.type==='mate')return top;
  const min=top.v>=500?Math.max(top.v-200,400):top.v-60;
  const g=new Chess();game.history().forEach(m=>g.move(m));   // 반복 무승부 판정에 기록이 필요
  let chosen=null,key=null;
  for(const c of lines){
    if(!c||c.type!=='cp'||c.v<min)continue;
    const m=g.move({from:c.move.slice(0,2),to:c.move.slice(2,4),promotion:c.move[4]});
    const lost=exchange(g),draw=g.isDraw();
    g.undo();
    if(draw&&top.v>200)continue;          // 유리할 때 무승부가 되는 수는 제외
    const k=[gainOf(m)-lost,-lost,c.v];   // ① 점수 손익 ② 덜 잃기 ③ 형세
    if(!key||(k[0]-key[0]||k[1]-key[1]||k[2]-key[2])>0){chosen=c;key=k}
  }
  return chosen||top;
}
