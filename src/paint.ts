import {TAU,clamp,mix,noise,random} from './shared';

function surface(w:number,h:number){
  const canvas=new OffscreenCanvas(w,h);
  const ctx=canvas.getContext('2d')!;return {canvas,ctx};
}
export function barkMap(){
  const {canvas,ctx}=surface(512,640), im=ctx.createImageData(512,640),r=random(5801);
  for(let y=0;y<640;y++)for(let x=0;x<512;x++){
    const a=x/512*TAU,b=y/640*TAU;
    const warp=.11*Math.sin(b+2*Math.sin(a))+.046*Math.sin(b*2+a*3)+.023*Math.cos(b*5+a*2);
    const grain=a+warp;
    const vein=.5+.5*Math.sin(grain*32+Math.sin(a*7+b)*2.3);
    const thin=.5+.5*Math.cos(grain*90+Math.sin(5*a-b)*3);
    const worn=clamp((Math.sin(grain*5+Math.sin(b))+.6*Math.cos(a*3-b)-.38)*1.4,0,1);
    const val=46+36*vein+17*thin+30*worn-31*vein**7+15*(r()-.5)+10*Math.cos(a*3+b);
    const i=(y*512+x)*4;im.data[i]=val*1.08;im.data[i+1]=val*.99;im.data[i+2]=val*.90;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);return canvas.transferToImageBitmap();
}
export function soilMap(){
  const {canvas,ctx}=surface(512,512),r=random(2011);
  ctx.fillStyle='#181816';ctx.fillRect(0,0,512,512);
  for(let i=0;i<1950;i++){
    const x=r()*512,y=r()*512,rx=3+r()*7,ry=rx*mix(.63,1.02,r()),v=22+r()*26;
    for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
      if(x+dx<-rx||x+dx>512+rx||y+dy<-ry||y+dy>512+ry)continue;
      ctx.save();ctx.translate(x+dx,y+dy);ctx.scale(1,ry/rx);
      const g=ctx.createRadialGradient(-rx*.32,-rx*.43,0,0,0,rx);
      g.addColorStop(0,'rgb('+[v*1.24+9,v*1.16+8,v+7].join(',')+')');
      g.addColorStop(.56,'rgb('+[v,v*.94,v*.84].join(',')+')');g.addColorStop(1,'#12120f');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,rx,0,TAU);ctx.fill();ctx.restore();
    }
  }
  return canvas.transferToImageBitmap();
}
export function slateMap(){
  const {canvas,ctx}=surface(384,384),im=ctx.createImageData(384,384),r=random(472);
  for(let y=0;y<384;y++)for(let x=0;x<384;x++){
    const a=x/384*TAU,b=y/384*TAU;
    const warped=b*11+4*Math.sin(a)+1.3*Math.sin(a*3+b)+1.8*Math.cos(a-b);
    const seam=Math.max(0,Math.cos(warped))**13;
    const v=83+6*Math.sin(a*5+b*8)+9*Math.cos(warped*.0+a-b)+14*seam+(r()-.5)*19+8*noise(x*.1,y*.1);
    const i=(y*384+x)*4;im.data[i]=v*.91;im.data[i+1]=v*.97;im.data[i+2]=v*1.015;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);return canvas.transferToImageBitmap();
}
