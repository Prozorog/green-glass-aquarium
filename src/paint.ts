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
    const grain=a+warp+.028*Math.sin(3*b+2*Math.cos(4*a-b));
    const vein=.5+.5*Math.sin(grain*32+Math.sin(a*7+b)*2.3);
    const thin=.5+.5*Math.cos(grain*90+Math.sin(5*a-b)*3);
    const worn=clamp((Math.sin(grain*5+Math.sin(b))+.6*Math.cos(a*3-b)-.38)*1.4,0,1);
    const flake=noise(x*.065+warp*4,y*.028+13),fracture=noise(x*.19,y*.056);
    const knot=noise(x*.036+8,y*.052)*noise(x*.081+(b*2),y*.043+4);
    const val=22+knot*45+36*vein+14*thin+43*worn*flake-29*vein**7+18*(r()-.5)+10*Math.cos(a*3+b)+18*fracture;
    const i=(y*512+x)*4;im.data[i]=val*1.08;im.data[i+1]=val*.99;im.data[i+2]=val*.90;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);
  for(let i=0;i<520;i++){
    const x=r()*512,y=r()*640,len=4+r()**2*96,width=.45+r()**2*2.9,bend=(r()-.5)*3.6;
    for(const dy of [0,-640]){
      const yy=y+dy;
      ctx.lineWidth=width;ctx.strokeStyle=r()>.29?'rgba(21,20,17,.68)':'rgba(165,154,131,.48)';
      ctx.beginPath();ctx.moveTo(x,yy);ctx.bezierCurveTo(x+bend*1.1,yy+len*.25,x-bend*.3,yy+len*.62,x+bend,yy+len);ctx.stroke();
      if(width>1.7){ctx.lineWidth=.63;ctx.strokeStyle='rgba(182,166,145,.54)';ctx.beginPath();ctx.moveTo(x+width*.65,yy+len*.11);ctx.quadraticCurveTo(x+bend+width*.5,yy+len*.57,x+bend+.6,yy+len*.83);ctx.stroke();}
    }
  }
  return canvas.transferToImageBitmap();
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
    const cloud=noise(x*.020+4,y*.020+6),grain=noise(x*.15,y*.15),fracture=noise(x*.048+cloud,y*.055);
    const slip=y*.047+x*.009+noise(x*.013,y*.01)*2.2+fracture*.33;
    const seam=Math.max(0,1-Math.abs((slip%1)-.5)*17)*Math.max(0,cloud-.37);
    const v=61+30*cloud+12*grain+12*fracture+27*seam+(r()-.5)*19;
    const i=(y*384+x)*4;im.data[i]=v*.91;im.data[i+1]=v*.97;im.data[i+2]=v*1.015;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);return canvas.transferToImageBitmap();
}
export function barkNormal(image:ImageBitmap){
  const {canvas,ctx}=surface(image.width,image.height);ctx.drawImage(image,0,0);
  const input=ctx.getImageData(0,0,image.width,image.height).data,out=ctx.createImageData(image.width,image.height);
  const height=(x:number,y:number)=>input[((y+image.height)%image.height*image.width+(x+image.width)%image.width)*4]/255;
  for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
    const nx=(height(x-1,y)-height(x+1,y))*2.1,ny=(height(x,y-1)-height(x,y+1))*.96;
    const l=Math.hypot(nx,ny,1),i=(y*image.width+x)*4;
    out.data.set([(nx/l*.5+.5)*255,(ny/l*.5+.5)*255,(1/l*.5+.5)*255,255],i);
  }
  ctx.putImageData(out,0,0);return canvas.transferToImageBitmap();
}
