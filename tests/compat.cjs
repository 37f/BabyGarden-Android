// Catches missing input/layout fallbacks and dropped foreground time on native pause.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||path.join(__dirname,'../node_modules')]}));
async function main(){
  const server=http.createServer((req,res)=>{const name=req.url==='/'?'index.html':req.url.slice(1);if(!['index.html','style.css','core.js','art.js','app.js'].includes(name)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(path.join(__dirname,'../assets',name)));});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  const failures=[];
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox'].concat((process.env.CHROME_ARGS||'').split(' ').filter(Boolean))});
    const page=await browser.newPage({viewport:{width:320,height:568}});page.setDefaultTimeout(5000);
    await page.addInitScript(()=>{
      Object.defineProperty(window,'PointerEvent',{value:undefined,configurable:true});
      // A modern browser still emits pointer events after deleting its constructor.
      // Block delivery too, so the app must actually use mouse/touch fallback.
      document.addEventListener('pointerdown',e=>e.stopImmediatePropagation(),true);
    });
    await page.goto('http://127.0.0.1:'+server.address().port);await page.getByRole('button',{name:'4–6岁'}).click();
    await page.locator('[data-game="puzzle"]').click();
    await page.addStyleTag({content:'.puzzle-frame,.game-grid,.choices,.memory-board{display:flex!important;flex-wrap:wrap!important}.tile{aspect-ratio:auto!important}'});
    try{const bounds=await page.locator('[data-tile="0"]').boundingBox();assert.ok(bounds.height>60&&Math.abs(bounds.height-bounds.width)<3,'puzzle stays square without aspect-ratio or CSS grid');}catch(e){failures.push(e.message);}
    const elapsed=await page.evaluate(()=>{
      const before=JSON.parse(localStorage.getItem('yaya.state.v1')).usedMs,now=Date.now;
      Object.defineProperty(document,'hidden',{value:true,configurable:true});Date.now=function(){return now()+750;};
      window.GardenApp.pause();const after=JSON.parse(localStorage.getItem('yaya.state.v1')).usedMs;
      delete document.hidden;Date.now=now;window.GardenApp.resume();return after-before;
    });
    try{assert.ok(elapsed>=750,'pause credits final active fraction before document becomes hidden');}catch(e){failures.push(e.message);}
    await page.getByRole('button',{name:'返回首页'}).click();
    const entry=page.getByRole('button',{name:'家长区，长按3秒'});await entry.scrollIntoViewIfNeeded();const b=await entry.boundingBox();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(3100);await page.mouse.up();
    try{await page.getByRole('heading',{name:'这是家长的小任务'}).waitFor();}catch(e){failures.push('parent entry must work through mouse/touch fallback without PointerEvent');}
    assert.deepEqual(failures,[]);
    console.log('PASS compatibility: no PointerEvent, no grid/aspect-ratio, foreground pause precision');
  }finally{if(browser)await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
