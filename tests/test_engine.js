const E=require('../engine.js');
function check(name,mesh){
  const n=mesh.code.length; const p=mesh.pos; const em=new Map(); let vol=0;
  const key=(a,b,c)=>a.toFixed(2)+','+b.toFixed(2)+','+c.toFixed(2);
  const bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
  for(let t=0;t<n;t++){const v=[];for(let k=0;k<3;k++){const i=t*9+k*3;v.push([p[i],p[i+1],p[i+2]]);for(let a=0;a<3;a++){bb[a]=Math.min(bb[a],p[i+a]);bb[a+3]=Math.max(bb[a+3],p[i+a]);}}
    vol+=(v[0][0]*(v[1][1]*v[2][2]-v[1][2]*v[2][1])-v[0][1]*(v[1][0]*v[2][2]-v[1][2]*v[2][0])+v[0][2]*(v[1][0]*v[2][1]-v[1][1]*v[2][0]))/6;
    for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];const ka=key(...a),kb=key(...b);const e=ka<kb?ka+'|'+kb:kb+'|'+ka;const d=ka<kb?1:-1;const r=em.get(e)||[0,0];if(d>0)r[0]++;else r[1]++;em.set(e,r);}}
  let open=0,nm=0;for(const [e,r] of em){if(r[0]!==1||r[1]!==1){ if(r[0]+r[1]===2&&r[0]===r[1]) {} ; open++;}}
  // T-junction free by construction; non-manifold edges = edges with counts !=1/1
  console.log(name,'tris',n,'vol(cm3)',(vol/1000).toFixed(1),'bbox',bb.map(v=>v.toFixed(1)).join(' '),'bad edges',open);
}
function run(label,cfg){
  const t0=Date.now(); const M=E.computeModel(cfg);
  console.log('==',label,'Lin',M.Lin,'Win',M.Win,'H',M.H,'bosses',M.bosses.length,'wins',M.wins.length,'warns',M.warns);
  const b=E.buildBase(M).mesh(), l=E.buildLid(M).mesh(); check('base',b); check('lid',l);
  console.log('ms',Date.now()-t0); return M;
}
run('defaut',E.defaultCfg());
// DIN + prise
const c=E.defaultCfg(); const mk=E.makeItem;
c.items=[ mk('relay','Carte 8 relais',{},70,28,0), mk('rail','Rail',{mods:8},90,120,0), mk('din','Disj',{n:2},0,0,0), mk('din','Diff',{n:2},0,0,0), mk('socket','Prise',{}, 160, 40,0), mk('wemos','W',{},18,78,0) ];
// pose les disjoncteurs sur le rail: rail x0=90-75=15 ; slot origin 20
c.items[2].cx=20+17.5+0; c.items[2].cy=120; c.items[3].cx=20+52.5+0; c.items[3].cy=120;
run('din+prise',c);
// rotation 90 du relais
const c2=E.defaultCfg(); c2.items[0].rot=90; c2.items[0].cx=70; run('relais rot90',c2);
const c3=E.defaultCfg(); c3.p.railMode='printed'; c3.items.push(mk('rail','R',{mods:6},60,130,0)); run('rail imprime',c3);
