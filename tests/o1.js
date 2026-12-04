const E=require('../engine.js');
const cfg=E.defaultCfg(); const g='gx';
cfg.items.filter(i=>i.type==='wemos'||i.type==='block').forEach(i=>i.g=g);
const lab=E.makeItem('label','T',{text:'x',face:'couvercle'},E.defaultCfg().items[1].cx,E.defaultCfg().items[1].cy+12,0); lab.g=g; cfg.items.push(lab);
const rel=()=>{const a=cfg.items.filter(i=>i.g===g);return a.map(i=>[i.cx-a[0].cx,i.cy-a[0].cy,i.rot])};
console.log(JSON.stringify(rel()));
const o=E.makeOptimizer(cfg,300); while(!o.step(50)); console.log(o.apply()); console.log(JSON.stringify(rel()));
