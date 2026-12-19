const fs=require('fs'),sharp=require('sharp');const base='tmp/demo19/';
(async()=>{for(const f of process.argv.slice(2)){
const sources=fs.readdirSync(base+f).filter(n=>n.endsWith('.png')).sort();
const w=415,h=310,cols=3;const frames=await Promise.all(sources.map(async(n,i)=>({input:await sharp(base+f+'/'+n).resize(w-5,h-5,{fit:'contain',background:'#dae1dd'}).png().toBuffer(),top:Math.floor(i/cols)*h,left:(i%cols)*w})));if(!sources.length)continue;
await sharp({create:{width:w*cols,height:h*Math.ceil(sources.length/cols),channels:3,background:'#515559'}}).composite(frames).png().toFile(base+'work/'+f+'_review.png');console.log(f,sources.join(' '));}})()