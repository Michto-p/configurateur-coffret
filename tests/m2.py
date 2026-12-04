from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1400,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file:///home/claude/configurateur/index.html'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1200)
    pg.click('#steps [data-step="2"]'); pg.wait_for_timeout(300)
    r=pg.evaluate("(()=>{const r=document.querySelector('#plan').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    pg.click('#btnSel')
    pg.mouse.move(r[0]+3,r[1]+3); pg.mouse.down(); pg.mouse.move(r[0]+r[2]-3,r[1]+r[3]-3,steps=5); pg.mouse.up(); pg.wait_for_timeout(300)
    print(pg.evaluate("[...document.querySelectorAll('#props .chip')].length"), pg.inner_text('#props')[:60].replace('\n',' '))
    pg.click('#btnSel')
    before=pg.evaluate("__coffret.cfg.items.slice(0,4).map(i=>[i.cx,i.cy])")
    # drag the relay
    c=pg.evaluate("(()=>{const m=__coffret.model;const q=m.placed[0];return [q.x0+m.bx0,q.y0+m.by0,q.x1+m.bx0,q.y1+m.by0]})()")
    print(c)
    pg.keyboard.press('Control+a'); pg.wait_for_timeout(200)
    sc=pg.evaluate("(()=>{const m=__coffret.model;return [m.bx0,m.by0]})()")
    v=pg.evaluate("(()=>{const q=__coffret.model.placed[0];return [q.x0+q.x1,q.y0+q.y1]})()")
    # screen pos of relay center via plan transform unknown: click center of canvas region of relay using rect fractions
    x0=r[0]+r[2]*0.5; y0=r[1]+r[3]*0.75
    pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(x0+30,y0-10,steps=6); pg.mouse.up(); pg.wait_for_timeout(500)
    print(pg.evaluate("__coffret.cfg.items.slice(0,4).map(i=>[i.cx,i.cy])"))
    pg.screenshot(path='/tmp/m_c.png'); print(errs); b.close()
