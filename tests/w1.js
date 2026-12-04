const E=require('../engine.js');
const odd=m=>{const key=i=>[0,1,2].map(k=>m.pos[i+k].toFixed(3)).join(',');const ed=new Map();for(let t=0;t<m.code.length;t++){const v=[0,1,2].map(k=>key(t*9+k*3));for(let k=0;k<3;k++){const a=v[k],c=v[(k+1)%3];const kk=a<c?a+'|'+c:c+'|'+a;ed.set(kk,(ed.get(kk)||0)+1);}}let n=0;for(const c of ed.values())if(c%2)n++;return n;};
const ens=E.CATALOG.flatMap(g=>g.entries).filter(x=>/Wago 221/.test(x.label));
console.log(ens.map(x=>x.label+' '+x.p.w));
for(const rot of [0,90,180,270]) for(const en of ens){
 const cfg=E.defaultCfg(); const it=E.makeItem(en.type,en.label,en.p,60,120,rot); cfg.items.push(it);
 const M=E.computeModel(cfg); const b=E.buildBase(M).mesh(), l=E.buildLid(M).mesh();
 const bad=odd(b)+odd(l); if(bad||rot===0&&en.p.wago===3) console.log(rot,en.p.wago,'odd',odd(b),odd(l),b.code.length,l.code.length,M.warns.filter(w=>/Wago/.test(w)));
 E.previewBoxes(M);
}
console.log('done');
