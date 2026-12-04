const E=require('../engine.js');
function edges(mesh){const m=new Map();const k=i=>mesh.pos[i].toFixed(3)+','+mesh.pos[i+1].toFixed(3)+','+mesh.pos[i+2].toFixed(3);
 for(let t=0;t<mesh.code.length;t++){const v=[0,1,2].map(j=>k(t*9+j*3));for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3];const key=a<b?a+'|'+b:b+'|'+a;m.set(key,(m.get(key)||0)+((a<b)?1:-1));}}
 let bad=0;for(const x of m.values())if(x!==0)bad++;return bad;}
const cfg=E.defaultCfg();
const cw=E.CATALOG[0].entries.find(e=>e.label.includes('CW'));cfg.items.push(E.makeItem('relay','CW',cw.p,150,60,0));
const M=E.computeModel(cfg);console.log(M.Lin,M.Win,M.H,M.warns);
const pv=E.previewBoxes(M);console.log('boxes',pv.length);
const t=Date.now();const stl=E.stlComponents(M);console.log('stl bytes',stl.byteLength,'ms',Date.now()-t);
const b=E.buildBase(M).mesh();console.log('base bad edges',edges(b));
