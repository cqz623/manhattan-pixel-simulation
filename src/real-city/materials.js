/** Small generated textures at declared metric tile sizes; no photographic appearance is claimed. */
export function metricTexture(T,kind){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');const base={brick:'#ac8875',stone:'#bbb5a9',concrete:'#b8b5ae',asphalt:'#55585b'}[kind];c.fillStyle=base;c.fillRect(0,0,128,128);let seed=127;
 for(let n=0;n<1400;n++){seed=(seed*1664525+1013904223)>>>0;const x=seed%128;seed=(seed*1664525+1013904223)>>>0;const y=seed%128;c.fillStyle=n%2?'#ffffff06':'#00000006';c.fillRect(x,y,1,1);}
 c.strokeStyle=kind==='brick'?'#d1c1af':kind==='asphalt'?'#707173':'#96938c';c.lineWidth=kind==='asphalt'?.35:1;
 if(kind==='brick'){for(let y=0;y<128;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(128,y);for(let x=(y/16%2)*32;x<128;x+=64){c.moveTo(x,y);c.lineTo(x,y+16);}c.stroke();}}
 else if(kind!=='asphalt'){c.beginPath();c.moveTo(0,0);c.lineTo(128,0);c.moveTo(0,0);c.lineTo(0,128);c.stroke();}
 const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;const meters={brick:1.2,stone:1,concrete:2,asphalt:6}[kind];t.repeat.set(1/meters,1/meters);t.colorSpace=T.SRGBColorSpace;return t;
}
