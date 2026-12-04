from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1400,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file:///home/claude/configurateur/index.html'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1000)
    pg.evaluate("""()=>{const c=__coffret;c.cfg.items=c.cfg.items.filter(i=>i.type!=='relay'&&i.type!=='wemos');c.update();}""")
    pg.evaluate("""()=>{const E=__coffret;const en={label:'Prises',type:'socket',p:{mod:true,n:3,w:50,d:50,depth:48,tol:0.3,winZ:14,winE:14,winW:6,winH:2}};E.addFromCatalog(en)}""")
    pg.wait_for_timeout(1200)
    pg.click('label:has-text("Fermé")'); pg.wait_for_timeout(1200)
    el=pg.query_selector('#gl'); el.screenshot(path='/tmp/w_a.png'); print(errs); b.close()
