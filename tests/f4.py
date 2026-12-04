from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1400,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file:///home/claude/configurateur/index.html'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1200)
    pg.click('#steps [data-step="3"]'); pg.wait_for_timeout(300)
    pg.click('#sugg3 >> text=Taille fixe'); pg.wait_for_timeout(900)
    print(pg.evaluate("[__coffret.model.Lin,__coffret.model.Win,__coffret.cfg.p.fixL,__coffret.cfg.p.boxX]"))
    pg.click('#sugg3 .row >> nth=1 >> text=+5'); pg.wait_for_timeout(500)
    pg.click('#sugg3 .row >> nth=1 >> text=+5'); pg.wait_for_timeout(900)
    print(pg.evaluate("[__coffret.model.Lin,__coffret.model.Win,__coffret.model.bx0,__coffret.model.bosses.map(b=>[b.x|0,b.y|0]),__coffret.model.warns.length]"))
    pg.click('#sugg3 >> text=Centrer les éléments'); pg.wait_for_timeout(900)
    print(pg.evaluate("[__coffret.model.bx0,__coffret.model.warns.length]"))
    pg.screenshot(path='/tmp/f_a.png'); print(errs); b.close()
