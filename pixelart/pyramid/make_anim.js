const P = require("/home/user/Claude/.claude/skills/codixel/core/pixel.js");
const dir = "/home/user/Claude/pixelart/pyramid/";
const ref = P.load(dir + "ref.png");
const W = ref.w, H = ref.h, N = 12;
const ss = (a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const ch=(c,k)=>(c>>>(8*k))&255;
function sample(x,y){
  x=Math.min(W-1.001,Math.max(0,x)); y=Math.min(H-1.001,Math.max(0,y));
  const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,p=ref.px;
  const a=p[y0*W+x0],b=p[y0*W+x0+1],c=p[(y0+1)*W+x0],d=p[(y0+1)*W+x0+1];
  const o=[0,1,2].map(k=>Math.round((ch(a,k)*(1-fx)+ch(b,k)*fx)*(1-fy)+(ch(c,k)*(1-fx)+ch(d,k)*fx)*fy));
  return P.rgb(o[0],o[1],o[2]);
}
// 3 "ha"s over 12 frames
function motion(f){
  const ph=(f%4)/4;
  const up=Math.sin(Math.PI*ph);               // 0..1..0
  return {
    head: -4*up,                                // head lifts on each ha
    jaw: 34*up,                                 // jaw drops: mouth wide open top to bottom
    shakeX: 1.8*Math.sin(2*Math.PI*(f%4)/4),    // slight side jiggle
    rot: 0.008*Math.sin(2*Math.PI*((f%4)+1)/4)  // slight tilt
  };
}
const PIV=[262,470];            // neck pivot
function warp(m){
  const out=new P.Buf(W,H);
  const ca=Math.cos(m.rot), sa=Math.sin(m.rot);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    // head weight: face + hat, fading into shoulders
    const ex=(x-262)/260, ey=(y-250)/300;
    const wh=1-ss(0.8,1.2,Math.hypot(ex,ey));
    // rotation about the neck
    const rx=x-PIV[0], ry=y-PIV[1];
    let dx=(rx*ca - ry*sa - rx)*wh + m.shakeX*wh;
    let dy=(rx*sa + ry*ca - ry)*wh + m.head*wh;
    // jaw: stretches the mouth open from the upper lip down, rigid below the lower lip
    const wj=ss(336,398,y)*(1-ss(430,478,y))*(1-ss(95,150,Math.abs(x-212)));
    dy+=m.jaw*wj;
    out.px[y*W+x]=sample(x-dx,y-dy);
  }
  return out;
}
const big=[],small=[];
let pal;
for(let f=0;f<N;f++){
  const b=warp(motion(f));
  big.push(b);
  const avg=P.resize(b,128,128);
  const q=pal?P.quantize(avg,16,{palette:pal,dither:true}):P.quantize(avg,16,{dither:true});
  pal=pal||q.palette;
  small.push(P.cleanup(q.buf,{tol:20}));
}
P.save(P.sheet(small.map((b,i)=>({buf:b,label:"F"+i})),{cols:4,scale:3}),dir+"frames.png");
P.save(P.sheet([{buf:P.resize(ref,128,128),label:"REF"},{buf:small[0],label:"F0 REST"},{buf:small[2],label:"F2 OPEN"},{buf:small[11],label:"F11 LAST"}],{cols:4,scale:3}),dir+"preview.png");
require("fs").writeFileSync(dir+"laugh.gif",Buffer.from(P.gif(small,{delay:90,scale:3})));
require("fs").writeFileSync(dir+"laugh_1x.gif",Buffer.from(P.gif(small,{delay:90})));
console.log("ok");
