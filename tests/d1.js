const E=require('../engine.js');
let cfg=E.defaultCfg(); let M=E.computeModel(cfg);
console.log('auto',M.Lin,M.Win,M.bosses.length,M.extra,M.warns);
const dist=(M)=>M.bosses.map(b=>[Math.round(b.x),Math.round(b.y)]);
console.log(dist(M), 'Lin/Win',M.Lin,M.Win);
cfg=E.defaultCfg(); cfg.p.fixL=200; cfg.p.fixW=130; M=E.computeModel(cfg); console.log('fix',M.Lin,M.Win,M.bosses.length,M.warns, dist(M));
cfg=E.defaultCfg(); cfg.p.fixL=100; cfg.p.fixW=60; M=E.computeModel(cfg); console.log('small',M.Lin,M.Win,M.warns.slice(0,3));
