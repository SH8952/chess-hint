// 듀오링고 화면(공유 영상)을 읽어 수를 자동 반영한다. 보기만 하며, 영상은 어디에도 전송하지 않는다.
import {Chess} from './chess.js';
import {findBoard} from './board.js';

export function initSync(api){
  const $=id=>document.getElementById(id);
  // PC(윈도우·맥)에서만 버튼을 보여 준다. 태블릿·휴대폰 화면은 기존 그대로 둔다
  const ua=navigator.userAgent;
  if(!navigator.mediaDevices?.getDisplayMedia||!/Windows|Mac OS X/.test(ua)||/Android|iPhone|iPad/.test(ua)||(/Mac OS X/.test(ua)&&navigator.maxTouchPoints>1))return;
  const video=document.createElement('video');video.muted=true;video.playsInline=true;
  const cv=document.createElement('canvas');cv.width=cv.height=320;
  const ctx=cv.getContext('2d',{willReadFrequently:true});
  let area=null,timer=null,stream=null,prev='',same=0,unknownSince=0;
  $('link').hidden=false;
  const say=t=>{$('syncMsg').textContent=t};

  /* 화면에서 64칸을 '.', 'w', 'b'로 읽는다 (왼쪽 위부터) */
  function read(){
    const W=video.videoWidth,H=video.videoHeight;if(!W)return null;
    ctx.drawImage(video,area.x*W,area.y*H,area.w*W,area.h*H,0,0,320,320);
    const d=ctx.getImageData(0,0,320,320).data;
    let out='';
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const px=(x,y)=>{const i=((r*40+y)*320+c*40+x)*4;return[d[i],d[i+1],d[i+2]]};
      const corner=[];
      for(const[x0,y0]of[[3,3],[34,3],[3,34],[34,34]])for(let y=0;y<3;y++)for(let x=0;x<3;x++)corner.push(px(x0+x,y0+y));
      const bg=[0,1,2].map(k=>corner.map(p=>p[k]).sort((a,b)=>a-b)[corner.length>>1]);
      let diff=0,bright=0,n=0;
      for(let y=7;y<33;y++)for(let x=7;x<33;x++){
        const p=px(x,y);n++;
        if(Math.max(...p.map((v,k)=>Math.abs(v-bg[k])))>18){
          diff++;
          if(.3*p[0]+.59*p[1]+.11*p[2]>170)bright++;
        }
      }
      out+=diff/n<.17?'.':bright/n>.12?'w':'b';
    }
    return out;
  }
  const expect=(g,me)=>{
    const s=g.board().flat().map(p=>p?p.color:'.').join('');
    return me==='w'?s:[...s].reverse().join('');
  };
  const START_W='b'.repeat(16)+'.'.repeat(32)+'w'.repeat(16);   // 내가 백
  const START_B='w'.repeat(16)+'.'.repeat(32)+'b'.repeat(16);   // 내가 흑

  /* 현재 국면에서 depth수 이내로 화면과 일치하는 수순을 찾는다. 결과 국면이 하나일 때만 채택 */
  function find(game,me,seen,depth){
    const found=new Map();
    (function walk(g,line){
      for(const m of g.moves({verbose:true})){
        if(m.promotion&&m.promotion!=='q')continue;
        g.move(m);
        const l=[...line,{from:m.from,to:m.to,promotion:m.promotion}];
        if(l.length===depth){if(expect(g,me)===seen)found.set(g.fen().split(' ')[0],l)}
        else walk(g,l);
        g.undo();
      }
    })(new Chess(game.fen()),[]);
    return found.size===1?[...found.values()][0]:null;
  }

  function match(seen){
    const game=api.game(),me=api.me();
    if(seen===expect(game,me))return true;
    let line=find(game,me,seen,1);
    if(line){api.apply(line);return true}
    // 새 판 시작
    if(seen===START_W){api.reset('w');return true}
    if(seen===START_B){api.reset('b');return true}
    if(find(new Chess(),'b',seen,1)){api.reset('b');api.apply(find(new Chess(),'b',seen,1));return true}
    // 듀오링고에서 되돌리기를 누른 경우
    const back=new Chess(),moves=game.history();
    for(let n=1;n<=Math.min(2,moves.length);n++){
      back.reset();moves.slice(0,-n).forEach(m=>back.move(m));
      if(expect(back,me)===seen){api.undo(n);return true}
    }
    line=find(game,me,seen,2);
    if(line){api.apply(line);return true}
    return false;
  }

  function tick(){
    const seen=read();if(!seen)return;
    same=seen===prev?same+1:0;prev=seen;
    if(same<2)return;               // 이동 애니메이션이 끝날 때까지 기다림
    if(match(seen)){unknownSince=0;say('🟢 화면 연결됨 · 자동 반영 중')}
    else{
      unknownSince||=Date.now();
      if(Date.now()-unknownSince>2500)say('🟡 판을 읽을 수 없습니다. 광고·팝업이 아니라면 "판 다시 지정"을 눌러 주세요.');
    }
  }

  /* 체스판 영역 지정: 왼쪽 위 모서리와 오른쪽 아래 모서리를 클릭 */
  function calibrate(){
    clearInterval(timer);
    const box=$('calib'),c=$('calibCanvas'),g=c.getContext('2d');
    const shot=document.createElement('canvas');shot.width=video.videoWidth;shot.height=video.videoHeight;
    shot.getContext('2d').drawImage(video,0,0);
    c.width=shot.width;c.height=shot.height;
    let pts=[];
    const draw=()=>{
      g.drawImage(shot,0,0);g.strokeStyle='#22ff66';g.fillStyle='#22ff66';g.lineWidth=Math.max(2,c.width/600);
      pts.forEach(p=>g.fillRect(p[0]-4,p[1]-4,8,8));
      if(pts.length===2){const[[x1,y1],[x2,y2]]=pts;
        for(let i=0;i<=8;i++){const x=x1+(x2-x1)*i/8,y=y1+(y2-y1)*i/8;g.beginPath();g.moveTo(x,y1);g.lineTo(x,y2);g.moveTo(x1,y);g.lineTo(x2,y);g.stroke()}}
      $('calibOk').disabled=pts.length!==2;
      $('calibText').textContent=note||['① 체스판(칸)의 왼쪽 위 모서리를 클릭하세요','② 체스판(칸)의 오른쪽 아래 모서리를 클릭하세요','초록 선이 칸에 맞으면 확인을 누르세요'][pts.length];
    };
    let note='';
    const auto=()=>{
      const a=findBoard(shot.getContext('2d').getImageData(0,0,shot.width,shot.height).data,shot.width,shot.height);
      if(a){pts=[[a.x*c.width,a.y*c.height],[(a.x+a.w)*c.width,(a.y+a.h)*c.height]];note='체스판을 찾았습니다. 초록 선이 칸에 맞으면 확인을 누르세요'}
      else{pts=[];note='자동으로 찾지 못했습니다. 칸의 왼쪽 위 → 오른쪽 아래 모서리를 클릭하세요'}
      draw();
    };
    $('calibAuto').onclick=auto;
    c.onclick=e=>{
      const r=c.getBoundingClientRect();
      if(pts.length===2)pts=[];
      note='';pts.push([(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]);draw();
    };
    $('calibRetry').onclick=()=>{pts=[];note='';draw()};
    $('calibOk').onclick=()=>{
      const[[x1,y1],[x2,y2]]=pts;
      area={x:Math.min(x1,x2)/c.width,y:Math.min(y1,y2)/c.height,w:Math.abs(x2-x1)/c.width,h:Math.abs(y2-y1)/c.height};
      try{localStorage.setItem('chessHintArea',JSON.stringify(area))}catch(e){}
      box.style.display='none';start();
    };
    box.style.display='flex';auto();
  }
  function start(){prev='';same=0;unknownSince=0;clearInterval(timer);timer=setInterval(tick,200);$('recal').hidden=$('find').hidden=false;document.body.classList.add('linked');api.connected();say('🟢 화면 연결됨 · 자동 반영 중')}
  function stop(){
    clearInterval(timer);stream?.getTracks().forEach(t=>t.stop());stream=null;
    $('link').textContent='듀오링고 화면 연결';$('recal').hidden=$('find').hidden=true;document.body.classList.remove('linked');$('calib').style.display='none';say('');
  }
  $('link').onclick=async()=>{
    if(stream)return stop();
    try{stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:10},audio:false})}
    catch(e){return say('화면 공유가 취소되었습니다.')}
    stream.getVideoTracks()[0].addEventListener('ended',stop);
    video.srcObject=stream;await video.play();
    if(!video.videoWidth)await new Promise(r=>video.onresize=r);
    $('link').textContent='화면 연결 끊기';
    try{area=JSON.parse(localStorage.getItem('chessHintArea'))}catch(e){area=null}
    area?start():calibrate();
  };
  $('recal').onclick=calibrate;
  $('find').onclick=calibrate;
}
