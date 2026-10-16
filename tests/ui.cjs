// Integration tests catch broken game interactions, stale callbacks and session bypass.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||path.join(__dirname,'../node_modules')]}));
const root=path.join(__dirname,'../assets');
async function main(){
  assert.ok(fs.existsSync(path.join(root,'index.html')),'offline game page must exist');
  const server=http.createServer((req,res)=>{
    const name=req.url==='/'?'index.html':req.url.slice(1).split('?')[0];
    if(!['index.html','core.js','art.js','app.js','style.css'].includes(name)){res.writeHead(404);return res.end();}
    res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');
    res.end(fs.readFileSync(path.join(root,name)));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox'].concat((process.env.CHROME_ARGS||'').split(' ').filter(Boolean))});
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
    const page=await context.newPage();
    const errors=[],remote=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(url))remote.push(r.url());});
    await page.goto(url);await page.getByRole('heading',{name:'今天，发现一点新奇'}).waitFor();
    await page.getByRole('button',{name:'4–6岁'}).click();
    for(const mode of ['color','shape','animal','count','pattern']){
      await page.locator('[data-game="'+mode+'"]').click();
      let answer;
      if(mode==='count')answer=String(await page.locator('.count-apple').count());
      else if(mode==='pattern'){
        const seq=await page.locator('[data-pattern-symbol]').evaluateAll(es=>es.map(e=>e.dataset.patternSymbol));
        answer=seq[0]===seq[1]||new Set(seq.slice(0,3)).size===3?seq[2]:seq[1];
      }else{
        const labels={red:'红色',yellow:'黄色',blue:'蓝色',green:'绿色',purple:'紫色',circle:'圆形',triangle:'三角形',square:'正方形',star:'星形',cat:'小猫',rabbit:'兔子',bear:'小熊',dog:'小狗',fox:'狐狸',panda:'熊猫'};
        const prompt=await page.locator('#question-title').textContent();answer=Object.keys(labels).find(k=>prompt.includes(labels[k]));
      }
      const choices=await page.locator('[data-answer]').evaluateAll(es=>es.map(e=>e.dataset.answer));
      await page.locator('[data-answer="'+choices.find(x=>x!==answer)+'"]').click();
      await page.getByText('再观察一下，你可以的').waitFor();
      await page.locator('[data-answer="'+answer+'"]').click();
      await page.getByText('你发现啦！').waitFor();
      await page.getByRole('button',{name:'下一题'}).click();
      await page.getByRole('button',{name:'返回首页'}).click();
    }
    await page.locator('[data-game="memory"]').click();
    const cards=await page.locator('[data-card]').evaluateAll(es=>es.map(e=>e.dataset.animal));
    const different=cards.findIndex(x=>x!==cards[0]);
    await page.locator('[data-card="0"]').click();await page.locator('[data-card="'+different+'"]').click();
    await page.getByRole('button',{name:'返回首页'}).click();
    await page.locator('[data-game="count"]').click();
    await page.waitForTimeout(1000);await page.locator('[data-answer]').first().waitFor();
    await page.getByRole('button',{name:'返回首页'}).click();
    await page.locator('[data-game="memory"]').click();
    const deck=await page.locator('[data-card]').evaluateAll(es=>es.map(e=>e.dataset.animal));
    for(const animal of new Set(deck))for(const i of deck.map((v,i)=>v===animal?i:-1).filter(i=>i>=0)) await page.locator('[data-card="'+i+'"]').click();
    await page.getByText('你发现啦！').waitFor();await page.getByRole('button',{name:'返回首页'}).click();
    await page.locator('[data-game="puzzle"]').click();
    await page.getByRole('button',{name:'9块拼图'}).click();
    let board=await page.locator('[data-tile]').evaluateAll(es=>es.map(e=>+e.dataset.value));
    for(let i=0;i<board.length;i++)if(board[i]!==i){
      const j=board.indexOf(i);await page.locator('[data-tile="'+i+'"]').click();await page.locator('[data-tile="'+j+'"]').click();[board[i],board[j]]=[board[j],board[i]];
    }
    await page.getByText('你发现啦！').waitFor();await page.getByRole('button',{name:'返回首页'}).click();
    await page.getByRole('button',{name:'0–2岁'}).click();
    await page.locator('[data-game="parent"]').first().click();
    const before=await page.locator('.parent-task h2').textContent();await page.getByRole('button',{name:'下一张'}).click();
    assert.notEqual(await page.locator('.parent-task h2').textContent(),before);
    await page.getByRole('button',{name:'返回首页'}).click();
    async function parent(){
      const btn=page.getByRole('button',{name:'家长区，长按3秒'});await btn.scrollIntoViewIfNeeded();const box=await btn.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(3100);await page.mouse.up();
      const text=await page.locator('#gate-problem').textContent();const nums=text.match(/\d+/g).map(Number);
      await page.getByLabel('计算结果').fill(String(nums[0]+nums[1]));await page.getByRole('button',{name:'进入家长区'}).click();
    }
    await parent();await page.getByLabel('每次游玩时长').selectOption('3');await page.getByLabel('中文语音提示').uncheck();await page.getByRole('button',{name:'保存设置'}).click();
    await page.reload();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('yaya.state.v1')).minutes),3);
    // Exercise real expiry rather than mutating storage that pagehide correctly saves over.
    await page.evaluate(()=>{const now=Date.now.bind(Date);Date.now=function(){return now()+181000;};});
    await page.getByRole('heading',{name:'小眼睛，休息一下'}).waitFor();
    await page.reload();await page.getByRole('heading',{name:'小眼睛，休息一下'}).waitFor();
    await parent();await page.getByRole('button',{name:'开始新一轮'}).click();await page.getByRole('heading',{name:'今天，发现一点新奇'}).waitFor();
    await parent();await page.getByRole('button',{name:'清除本机记录'}).click();await page.getByRole('button',{name:'确认清除'}).click();
    await page.getByRole('heading',{name:'今天，发现一点新奇'}).waitFor();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('yaya.state.v1')).stats.solved),0);
    fs.mkdirSync(path.join(__dirname,'../qa'),{recursive:true});
    for(const [name,width,height]of [['phone',390,844],['small',320,568],['landscape',844,390],['tablet',768,1024]]){
      await page.setViewportSize({width,height});await page.screenshot({path:path.join(__dirname,'../qa/'+name+'.png'),fullPage:true});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow at '+name);
    }
    await page.setViewportSize({width:390,height:844});await page.locator('[data-game="color"]').click();await page.screenshot({path:path.join(__dirname,'../qa/game.png'),fullPage:true});
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log('PASS UI: seven games, parenting, gate, settings, rest reload, reset, four sizes, zero page errors or remote requests');
  }finally{if(browser)await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
