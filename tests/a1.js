const E=require('../engine.js');
const odd=m=>{const key=i=>[0,1,2].map(k=>m.pos[i+k].toFixed(3)).join(',');const ed=new Map();for(let t=0;t<m.code.length;t++){const v=[0,1,2].map(k=>key(t*9+k*3));for(let k=0;k<3;k++){const a=v[k],c=v[(k+1)%3];const kk=a<c?a+'|'+c:c+'|'+a;ed.set(kk,(ed.get(kk)||0)+1);}}let n=0;for(const c of ed.values())if(c%2)n++;return n;};
const all=E.CATALOG.flatMap(g=>g.entries.map(x=>({...x,g:g.group})));
let bad=0,n=0;
for(const cf of ['pilot','insert','clips']) for(const en of all){ if(en.type==='port'&&cf!=='pilot')continue;
 for(const rot of [0,90]){const cfg=E.defaultCfg(); cfg.p.compFix=cf; cfg.items.push(E.makeItem(en.type,en.label,en.p,60,140,rot));
 let M;try{M=E.computeModel(cfg);}catch(e){console.log('ERR',en.label,e.message);bad++;continue}
 const b=E.buildBase(M).mesh(),l=E.buildLid(M).mesh();const o=odd(b)+odd(l);n++;if(o){bad++;console.log('odd',cf,en.label,rot,odd(b),odd(l))} E.previewBoxes(M);}}
console.log('cases',n,'bad',bad);
// lid independence: lid must have no solid below H-1.5 except rim/bosses
const cfg=E.defaultCfg();cfg.p.compFix='clips';const M=E.computeModel(cfg);console.log('relay clips warns',M.warns.length, M.pillars.length);
