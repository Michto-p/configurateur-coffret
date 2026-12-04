const E=require('../engine.js');global.DIN_MOD=E.DIN_MOD;const Pj=require('./project.js');
const cfg=E.defaultCfg();const M=E.computeModel(cfg);
console.log(Pj.buildBOM(cfg,M).map(r=>r.qty+'x '+r.label).join('\n'));
const svg=Pj.buildSVG(cfg,M);require('fs').writeFileSync('/tmp/s1.svg',svg);console.log('svg',svg.length);
console.log(Pj.buildPrompt(cfg,M,'').slice(0,1500));
