function colourOf(px){
 let [r,g,b]=px,hi=Math.max(...px),lo=Math.min(...px),d=hi-lo
 if(hi<52)return 'black'
 if(d<22)return hi>205?'white':'grey'
 let hue=((hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360
 if(hue<47&&hi<155)return 'brown'
 if(hue<63&&lo>148)return 'beige'
 if(hue>325&&lo>90)return 'pink'
 return hue<16||hue>=345?'red':hue<42?'orange':hue<67?'yellow':hue<166?'green':hue<192?'teal':hue<262?'blue':'purple'
}
async function palette(src){
 let a=await img(src),c=document.createElement('canvas');c.width=c.height=48
 let g=c.getContext('2d');g.drawImage(a,0,0,48,48)
 let data=g.getImageData(10,8,28,30).data,count={}
 for(let i=0;i<data.length;i+=4)if(data[i+3]>150){let name=colourOf([...data.slice(i,i+3)]);count[name]=(count[name]||0)+1}
 return Object.keys(count).sort((a,b)=>count[b]-count[a])[0]||''
}
function hueOf(a){return a.name.toLowerCase().match(/\b(black|white|grey|red|blue|purple|green|teal|brown|pink|beige|orange|yellow)\b/)?.[0]||a.tone||(a.color?colourOf(a.color.slice(1).match(/../g).map(v=>parseInt(v,16))):'')}
function intent(s){
 return s.toLowerCase().replace(/\b(wedding|engagement|reception|sangeet|interview|gala|shaadi|shadi)\b|લગ્ન|शादी/g,'wedding').replace(/\b(sneaker|trainer)s?\b/g,'sneaker').replace(/\b(navy|indigo)\b/g,'blue').replace(/\b(gray|charcoal)\b/g,'grey').replace(/\b(cream|ivory)\b/g,'white').replace(/\b(olive|sage)\b/g,'green').replace(/\b(exclude|skip|don't wear|avoid)\b/g,'no')
}
function preference(a,s){
 const tokens=intent(a.name+' '+a.category+' '+hueOf(a)).split(/[^a-z]+/).filter(x=>x.length>2)
 return [...new Set(tokens)].filter(x=>s.split(/[^a-z]+/).includes(x)).length*1.4
}
function harmony(a){
 let tones=a.filter(v=>v.category!=='Accessory').map(hueOf).filter(Boolean)
 let strong=new Set(tones.filter(x=>!['grey','black','white','brown','beige'].includes(x)))
 return strong.size>1?-.45*(strong.size-1):0
}
