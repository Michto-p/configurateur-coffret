import re
t=open('template.html',encoding='utf-8').read()
e=open('engine.js',encoding='utf-8').read()
e=e[e.index('// ==ENGINE-START=='):e.index('// ==ENGINE-END==')]
pj=open('project.js',encoding='utf-8').read()
pj=pj[pj.index('// ==PROJECT-START=='):pj.index('// ==PROJECT-END==')]
u=open('ui.js',encoding='utf-8').read()
t=t.replace('/*ENGINE*/',e+'\n'+pj).replace('/*UI*/',u)
open('index.html','w',encoding='utf-8').write(t)
print(len(t))
