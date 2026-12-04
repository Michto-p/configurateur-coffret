const E=require('../engine.js');
const src=require('fs').readFileSync('./test_engine.js','utf8');
const check=eval('('+src.match(/function check[\s\S]*?\n}\n/)[0].replace('function check','function')+')');
function run(label,cfg,opts){
  const t0=Date.now(); const M=E.computeModel(cfg);
  console.log('==',label,'kind',M.shape.kind,'Lin',M.Lin,'Win',M.Win,'H',M.H,'bosses',M.bosses.map(b=>[b.x,b.y].join('/')).join(' '),'warns',M.warns);
  const b=E.buildBase(M).mesh(), l=E.buildLid(M).mesh(); check('base',b); check('lid',l);
  console.log('ms',Date.now()-t0); return M;
}
const mk=E.makeItem;
// 1. L manuel
let c=E.defaultCfg(); c.p.shape='notch'; c.p.nSide='hd'; c.p.nW=30; c.p.nH=14; run('L manuel (alim dans encoche?)',c);
// 2. auto avec layout en L naturel
c=E.defaultCfg(); c.items=[mk('relay','R8',{},70,28,0), mk('wemos','W',{},18.25,79.9,0)]; c.p.shape='auto'; run('auto L',c);
c.p.shape='rect'; const M0=run('rect meme',c);
// 3. U manuel
c=E.defaultCfg(); c.items=[mk('block','A',{w:30,d:30,h:15},20,20,0), mk('block','B',{w:30,d:30,h:15},120,20,0), mk('block','C',{w:130,d:25,h:15},70,60,0)];
c.p.shape='auto'; run('auto U',c);
// 4. decos : wall text, symbol, holes, knock port
c=E.defaultCfg(); const lab=mk('label','T',{text:'230V',face:'mur',side:'bas',pos:70,z:8,bw:12,bh:5},0,0,0); lab.rects=[[0,0,12,1],[0,4,12,5],[5,0,7,5]]; c.items.push(lab);
const sy=mk('symbol','S',{kind:'eclair',face:'couvercle',bw:10,bh:12},70,45,0); sy.rects=[[0,0,10,12]]; c.items.push(sy);
c.items.push(mk('hole','H1',{w:15.2,face:'couvercle',open:'knock'},120,28,0));
c.items.push(mk('hole','H2',{w:15.2,face:'dessous',open:'knock'},120,60,0));
c.items.push(mk('port','K',{side:'droite',pos:40,w:15.2,shape:'round',open:'knock',z:3},0,0,0));
run('decos+trous',c);
// 5. screws more
c=E.defaultCfg(); c.p.screws='more'; c.items=[mk('block','big',{w:260,d:120,h:15},130,60,0)]; run('more',c);
