const E=require('../engine.js');
const src=require('fs').readFileSync('./test_engine.js','utf8');
const check=eval('('+src.match(/function check[\s\S]*?\n}\n/)[0].replace('function check','function')+')');
for (const sh of ['heart','star','circle']) { const c=E.defaultCfg(); c.p.shape=sh; const t=Date.now(); const M=E.computeModel(c); const b=E.buildBase(M).mesh(), l=E.buildLid(M).mesh(); console.log(sh,M.Lin|0,M.Win|0,'bosses',M.bosses.map(b=>(b.x|0)+'/'+(b.y|0)).join(' '),Date.now()-t,'ms'); check('base',b); check('lid',l); }
