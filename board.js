// 화면에서 8×8 체스판 위치를 찾는다. 못 찾으면 null
export function findBoard(data,W,H){
  const L=new Float32Array(W*H);
  for(let i=0;i<W*H;i++)L[i]=.3*data[i*4]+.59*data[i*4+1]+.11*data[i*4+2];
  const vx=new Int32Array(W),vy=new Int32Array(H);     // 칸 경계처럼 보이는 밝기 변화의 개수
  for(let y=2;y<H;y++)for(let x=2;x<W;x++){
    const i=y*W+x,a=Math.abs(L[i]-L[i-2]),b=Math.abs(L[i]-L[i-2*W]);
    if(a>7&&a<60)vx[x-1]++;
    if(b>7&&b<60)vy[y-1]++;
  }
  /* 같은 간격으로 놓인 7개의 안쪽 경계를 찾는다 */
  function lines(v){
    const n=v.length,peak=i=>Math.max(v[i-1]||0,v[i]||0,v[i+1]||0),all=[];
    for(let s=20;s*8<=n;s+=.25)for(let o=0;o+8*s<=n;o++){
      let min=1e9;
      for(let k=1;k<8&&min>0;k++)min=Math.min(min,peak(Math.round(o+k*s)));
      if(min>=s*1.2)all.push({o,s,q:min});
    }
    all.sort((a,b)=>b.q-a.q);
    const top=[];
    for(const c of all){
      if(!top.some(t=>Math.abs(t.o-c.o)<3&&Math.abs(t.s-c.s)<1))top.push(c);
      if(top.length>=60)break;
    }
    return top;
  }
  /* 후보가 실제 체크무늬인지 각 칸의 네 귀퉁이 색으로 확인한다 */
  function checker(x,y,s){
    const cells=[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const v=[];
      for(const fx of[.07,.93])for(const fy of[.07,.93]){
        const px=Math.round(x.o+(c+fx)*x.s),py=Math.round(y.o+(r+fy)*y.s);
        v.push(L[py*W+px]??0);
      }
      v.sort((a,b)=>a-b);cells.push({p:(r+c)%2,v:(v[1]+v[2])/2});
    }
    const med=p=>{const a=cells.filter(c=>c.p===p).map(c=>c.v).sort((a,b)=>a-b);return a[16]};
    const m0=med(0),m1=med(1),gap=Math.abs(m0-m1);
    if(gap<7)return 0;
    return cells.filter(c=>Math.abs(c.v-(c.p?m1:m0))<gap*.4).length/64;
  }
  const xs=lines(vx),ys=lines(vy);let best=null;
  for(const x of xs)for(const y of ys){
    if(Math.abs(x.s-y.s)>x.s*.025)continue;
    const score=checker(x,y);
    if(score<.84)continue;
    const key=score*1e6+x.q+y.q;
    if(!best||key>best.key)best={key,x,y};
  }
  if(!best)return null;
  /* 7개 경계의 실제 위치에 직선을 맞춰 소수점 단위로 보정 */
  function refine(v,{o,s}){
    const pos=[];
    for(let k=1;k<8;k++){
      const c=Math.round(o+k*s);let m=c;
      for(let i=c-2;i<=c+2;i++)if((v[i]||0)>(v[m]||0))m=i;
      let sum=0,w=0;
      for(let i=m-1;i<=m+1;i++){const q=v[i]||0;sum+=q*i;w+=q}
      pos.push(sum/w+.5);
    }
    const mean=pos.reduce((a,b)=>a+b)/7;
    const step=pos.reduce((a,p,i)=>a+(i-3)*(p-mean),0)/28;
    return{o:mean-4*step,s:step};
  }
  const x=refine(vx,best.x),y=refine(vy,best.y);
  return{x:x.o/W,y:y.o/H,w:8*x.s/W,h:8*y.s/H};
}
