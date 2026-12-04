const E=require('../engine.js');
function edges(mesh){const m=new Map();const k=(i)=>mesh.pos[i].toFixed(3)+','+mesh.pos[i+1].toFixed(3)+','+mesh.pos[i+2].toFixed(3);
 for(let t=0;t<mesh.code.length;t++){const v=[0,1,2].map(j=>k(t*9+j*3));for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3];const key=a<b?a+'|'+b:b+'|'+a;m.set(key,(m.get(key)||0)+((a<b)?1:-1));}}
 let bad=0;for(const x of m.values())if(x!==0)bad++;return bad;}
const cfg=E.defaultCfg(); cfg.p.fix='insert';
const conn=(lab,pos,side)=>{for(const g of E.CATALOG)for(const e of g.entries)if(e.label.startsWith(lab)){const it=E.makeItem('port',e.label,e.p,0,0,0);it.p.side=side;it.p.pos=pos;return it}};
cfg.items.push(conn('Entrée secteur',20,'bas'),conn('Jack DC 5',100,'bas'));
const lab=E.makeItem('label','Noel',{},70,50,0);
lab.rects=[];for(let i=0;i<20;i++)lab.rects.push([i*1.2,0,i*1.2+0.8,8]);lab.p.bw=24;lab.p.bh=8;
const lab2=E.makeItem('label','Dessous',{face:'dessous',mode:'relief',depth:0.6},70,50,90);lab2.rects=[[0,0,10,2],[0,4,6,6]];lab2.p.bw=10;lab2.p.bh=6;
cfg.items.push(lab,lab2);
let M=E.computeModel(cfg);console.log('warns',M.warns,'Lin',M.Lin,'Win',M.Win,'H',M.H,'boss',M.bosses.length,M.bosses[0]&&M.bosses[0].s,'decos',M.decos.length);
const b=E.buildBase(M).mesh(),l=E.buildLid(M).mesh();console.log('base',b.code.length,edges(b),'lid',l.code.length,edges(l));
const pv=E.previewBoxes(M);console.log('preview',pv.length);
// optimizer
const c2=E.defaultCfg(); const m0=E.computeModel(c2);
const o=E.makeOptimizer(c2,300);const t=Date.now();o.step(300);console.log('opt ms',Date.now()-t,'base',o.baseCost|0,'best',o.bestCost|0,o.best?'found':'none');
if(o.apply()){const m1=E.computeModel(c2);console.log('after',m1.Lin,m1.Win,m1.warns);}
console.log('before',m0.Lin,m0.Win);
