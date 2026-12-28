// Carry source pixels through a four-corner warp, with low-frequency lighting.
async function restoreDetail(base,group,done){
 const host=$('#repair'),original=await img(base)
 host.innerHTML=`<div class="spread"><b>Restore fabric detail</b><button id="discard">Cancel</button></div>
 <p>Drag the four dots around the print on the garment. Move the matching dots on the preview. Keep the corners in order and clear of skin and seams.</p>
 <select aria-label="Garment" id="sourceItem">${group.map((x,i)=>`<option value="${i}">${esc(x.item.name)}</option>`).join('')}</select>
 <div class="panels"><div>Garment<canvas id="fabric"></canvas></div><div>Preview<canvas id="target"></canvas></div></div>
 <label>Original fabric strength<input id="opacity" type="range" min="0" max="100" value="100"></label>
 <label>Follow shadows<input id="shadow" type="range" min="0" max="100" value="58"></label>
 <label>Soft edges<input id="soft" type="range" min="0" max="30" value="15"></label>
 <div class="row"><button id="resetDetail">Reset corners</button><button class="dark" id="applyDetail">Apply detail</button></div>`
 function exit(){host.hidden=true;host.innerHTML='';$('#resultTools').hidden=false}
 $('#discard').onclick=exit
 function make(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 const W=original.width,H=original.height,result=make(W,H),ctx=result.getContext('2d')
 ctx.drawImage(original,0,0)
 const clean=ctx.getImageData(0,0,W,H),buf=ctx.createImageData(W,H)
 function quad(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
 function configure(c,pic,box,points){
   let [x,y,w,h]=box;c.width=500;c.height=Math.round(500*h/w)
   let g=c.getContext('2d'),k=500/w,index=-1
   c.onpointerdown=e=>{
    let r=c.getBoundingClientRect(),px=x+(e.clientX-r.left)*w/r.width,py=y+(e.clientY-r.top)*h/r.height
    let d=points.map(a=>Math.hypot(a[0]-px,a[1]-py));index=d.indexOf(Math.min(...d));c.setPointerCapture(e.pointerId)
   }
   c.onpointermove=e=>{
    if(!c.hasPointerCapture(e.pointerId)||index<0)return
    let r=c.getBoundingClientRect(),a=points[index]
    a[0]=x+w*Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));a[1]=y+h*Math.min(1,Math.max(0,(e.clientY-r.top)/r.height));refresh()
   }
   return ()=>{g.clearRect(0,0,c.width,c.height);g.drawImage(pic,x,y,w,h,0,0,c.width,c.height)
    g.beginPath();for(let [a,b] of points)g.lineTo((a-x)*k,(b-y)*k);g.closePath();g.lineWidth=3;g.strokeStyle='#b95325';g.stroke()
    for(let [a,b] of points){g.beginPath();g.arc((a-x)*k,(b-y)*k,11,0,Math.PI*2);g.fillStyle='white';g.fill();g.stroke()}
   }
 }
 let refresh=()=>{}
 async function init(){
   const entry=group[+$('#sourceItem').value],source=await img(entry.item.src),sw=source.width,sh=source.height
   const sc=make(sw,sh).getContext('2d');sc.drawImage(source,0,0)
   const texture=sc.getImageData(0,0,sw,sh).data,mask=entry.mask.getContext('2d').getImageData(0,0,W,H).data
   let l=W,t=H,r=0,b=0
   for(let i=0;i<W*H;i+=2)if(mask[4*i+3]>128){let x=i%W,y=Math.floor(i/W);l=Math.min(x,l);t=Math.min(y,t);r=Math.max(x,r);b=Math.max(y,b)}
   const w=r-l,h=b-t,srcPts=quad(sw*.21,sh*.322,sw*.58,sh*.455),dstPts=quad(l+w*.18,t+h*.315,w*.64,h*.57)
   const blur=make(W,H).getContext('2d');blur.filter='blur('+Math.max(3,w*.045)+'px)';blur.drawImage(original,0,0)
   const light=blur.getImageData(0,0,W,H).data
   const left=configure($('#fabric'),source,[0,0,sw,sh],srcPts),right=configure($('#target'),result,[l-w*.1,t-h*.1,w*1.2,h*1.2],dstPts)
   function draw(){
    const opacity=+$('#opacity').value/100,shading=+$('#shadow').value/100,soft=+$('#soft').value/100
    buf.data.set(clean.data)
    const [a,d,e,f]=dstPts
    let sum=0,n=0
    for(let y=t;y<=b;y+=3)for(let x=l;x<=r;x+=3){let i=(y*W+x)*4;if(mask[i+3]){sum+=light[i+1];n++}}
    const mean=Math.max(1,sum/n)
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
      let i=(y*W+x)*4;if(!mask[i+3])continue
      let u=.5,v=.5
      for(let j=0;j<4;j++){
        let ax=(d[0]-a[0])*(1-v)+(e[0]-f[0])*v,ay=(d[1]-a[1])*(1-v)+(e[1]-f[1])*v
        let bx=(f[0]-a[0])*(1-u)+(e[0]-d[0])*u,by=(f[1]-a[1])*(1-u)+(e[1]-d[1])*u
        let dx=x-a[0]-u*ax-v*(f[0]-a[0]),dy=y-a[1]-u*ay-v*(f[1]-a[1]),det=ax*by-ay*bx
        if(det<=.001){u=-1;break}
        u+=(dx*by-dy*bx)/det;v+=(dy*ax-dx*ay)/det
      }
      let edge=Math.min(u,v,1-u,1-v);if(!(edge>0))continue
      function pos(k){return (1-v)*((1-u)*srcPts[0][k]+u*srcPts[1][k])+v*((1-u)*srcPts[3][k]+u*srcPts[2][k])}
      let sx=pos(0),sy=pos(1),ix=Math.floor(sx),iy=Math.floor(sy),j=(iy*sw+ix)*4
      if(ix>=sw-1||iy>=sh-1)continue
      let alpha=opacity*texture[j+3]/255*Math.min(1,edge/(soft||.0001))*mask[i+3]/255
      let gain=1+shading*Math.max(-.3,Math.min(.24,light[i+1]/mean-1))
      let rx=sx-ix,ry=sy-iy
      for(let k=0;k<3;k++){
        let q=j+k,z=q+4*sw
        let pixel=(1-ry)*((1-rx)*texture[q]+rx*texture[q+4])+ry*((1-rx)*texture[z]+rx*texture[z+4])
        buf.data[i+k]=clean.data[i+k]*(1-alpha)+alpha*gain*pixel
      }
    }
    ctx.putImageData(buf,0,0);left();right()
   }
   refresh=draw;draw()
 }
 $('#sourceItem').onchange=$('#resetDetail').onclick=init
 for(let id of ['opacity','shadow','soft'])$('#'+id).oninput=()=>refresh()
 $('#applyDetail').onclick=()=>{done(result.toDataURL());exit()}
 await init()
}
