import {species} from './catalog';
import {Pigment,band} from './spec';
import {TAU,clamp,smooth} from '../shared';
for(const s of species){
  const width=1024,height=512,canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d')!;
  const im=ctx.createImageData(width,height),mask=new OffscreenCanvas(256,128),mc=mask.getContext('2d')!,mi=mc.createImageData(256,128),p=new Pigment();
  for(let j=0;j<height;j++){
    const v=j/height,y=Math.sin(v*TAU),side=Math.asin(y),rows=side*10.2;
    for(let i=0;i<width;i++){
      const u=i/(width-1),k=(j*width+i)*4;p.a=1;p.ir=0;s.paint(p,u,y,v);
      const scale=Math.cos((u*47+Math.floor(rows)*.5)*TAU)*.45+Math.cos(rows*TAU)*.55;
      const detail=smooth(.21,.30,u)*(1-smooth(.88,1,u));
      const gill=.211+.042*Math.cos(y*2.3)+y*.033;
      if(s.id!=='amano-shrimp'){
        p.add(0x655e4e,Math.exp(-((u-gill)**2)/.000035)*band(y,-.71,.54,.22)*.28);
        const mouth=-.18+(s.id==='honey-gourami'?.24:s.id==='harlequin-rasbora'?.20:s.id==='corydoras'?-.25:s.id==='otocinclus'?-.35:0)+u*.8;
        p.add(0x655e50,(1-smooth(.034,.098,u))*Math.exp(-((y-mouth)**2)/.0042)*.53);
        p.add(0xc3bcaa,.097*detail*Math.exp(-((y+.095)**2)/.002));
      }
      const cheek=band(u,.055,.27,.055)*band(y,-.65,.57,.23);
      let relief=scale*detail*(s.id==='glass-catfish'?1:2.65);
      if(s.id==='harlequin-rasbora'){
        const track=side*7.7,cell=Math.floor(track),across=track-cell-.5;
        const along=u*36+cell*.5,arc=.60-.76*across*across;
        const rim=Math.exp(-((along-Math.floor(along)-arc)**2)/.012);
        const flank=band(y,-.73,.72,.26)*band(u,.21,.74,.12);
        relief=(rim-.33)*flank*7.2;p.ir+=rim*flank*.12;
      }
      const offset=relief+2.1*Math.sin(u*9+y*4)+cheek*(2.1*Math.sin(u*165+y*7)+1.6*Math.cos(y*53-u*79));
      im.data[k]=p.r+offset;im.data[k+1]=p.g+offset;im.data[k+2]=p.b+offset;im.data[k+3]=255*clamp(p.a,0,1);
      if(i%4===0&&j%4===0){const m=(j/4*256+i/4)*4;mi.data[m]=mi.data[m+1]=mi.data[m+2]=p.ir*255;mi.data[m+3]=255;}
    }
  }
  ctx.putImageData(im,0,0);mc.putImageData(mi,0,0);
  const skin=canvas.transferToImageBitmap(),ir=mask.transferToImageBitmap();self.postMessage({id:s.id,skin,ir},{transfer:[skin,ir]});
}
