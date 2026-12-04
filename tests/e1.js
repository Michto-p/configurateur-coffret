const E=require('../engine.js');
const odd=m=>{const key=i=>[0,1,2].map(k=>m.pos[i+k].toFixed(3)).join(',');const ed=new Map();for(let t=0;t<m.code.length;t++){const v=[0,1,2].map(k=>key(t*9+k*3));for(let k=0;k<3;k++){const a=v[k],c=v[(k+1)%3];const kk=a<c?a+'|'+c:c+'|'+a;ed.set(kk,(ed.get(kk)||0)+1);}}let n=0;for(const c of ed.values())if(c%2)n++;return n;};
const ens=E.CATALOG.filter(g=>g.group.startsWith('Micro')).flatMap(g=>g.entries);
for (const mount of ['lid','floor']) for (const en of ens) {
 const cfg=E.defaultCfg(); const it=E.makeItem(en.type,'SW',{...en.p,tactMount:mount},-5,30,0); cfg.items.push(it);
 const M=E.computeModel(cfg); const b=E.buildBase(M).mesh(), l=E.buildLid(M).mesh();
 console.log(mount,en.p.tactH,'d',M.holes[0].tact.d,'base',b.code.length,odd(b),'lid',l.code.length,odd(l),M.warns.filter(w=>/micro/.test(w)).map(w=>w.slice(0,60)));
}
