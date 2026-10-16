(function(){
  'use strict';
  var G=window.GardenCore,A=window.GardenArt,root=document.getElementById('app'),overlay=document.getElementById('overlay');
  var KEY='yaya.state.v1',state,storageOK=true,route='home',currentMode='',q=null,memory=null,board=null,puzzleSize=2,selected=-1,completed=false,cardIndex=0;
  var active=true,lastTime=Date.now(),delay=null,hold=null,toastTimer=null,questionIndex=1;
  var modes=[
    {id:'color',title:'缤纷颜色',desc:'把彩虹装进口袋',icon:'flower',tint:'#f6e2cf',tag:'认知'},
    {id:'shape',title:'形状朋友',desc:'圆圆方方，都认识',icon:'star',tint:'#f1e7bb',tag:'观察'},
    {id:'animal',title:'动物伙伴',desc:'认识可爱的小伙伴',icon:'cat',tint:'#e8e4ed',tag:'认知'},
    {id:'count',title:'数数果园',desc:'小苹果，一起数一数',icon:'apple',tint:'#f2dfd3',tag:'数学'},
    {id:'memory',title:'记忆小花园',desc:'翻一翻，找到好朋友',icon:'leaf',tint:'#e2ebd5',tag:'记忆'},
    {id:'puzzle',title:'小小拼图家',desc:'拼出一幅春日图画',icon:'rabbit',tint:'#e2eceb',tag:'空间'},
    {id:'pattern',title:'规律小火车',desc:'下一个，会是谁呢',icon:'cloud',tint:'#e3eaf0',tag:'逻辑'}
  ];
  var parentCards=[
    {title:'和小兔打个招呼',icon:'rabbit',steps:['面对面，指着小兔说：“你好，小兔！”','把手机放下，用手比出兔耳朵，邀请宝宝模仿。','留一点时间，等待宝宝用眼神、表情或动作回应。'],note:'这张卡给家长看。互动跟着宝宝的兴趣进行，不要求做对。'},
    {title:'找找身边的颜色',icon:'flower',steps:['选一件家里熟悉的单色物品，例如红色的小球。','一边指物品，一边慢慢说：“这是红色的小球。”','请宝宝看看、指指或摸摸，再一起寻找另一件同色物品。'],note:'使用安全、较大且不易吞咽的实物，全程由家长陪伴。'},
    {title:'你拍一下，我拍一下',icon:'bear',steps:['把手机放到一边，和宝宝面对面坐好。','轻轻拍一下手，停一停，看看宝宝的反应。','把宝宝的动作模仿回来，一来一往玩一会儿。'],note:'根据宝宝当下能力调整。宝宝转头、揉眼或不感兴趣时就结束。'},
    {title:'摸摸软软的小世界',icon:'cloud',steps:['准备一块干净软布和一个安全的大积木。','由家长拿稳，邀请宝宝轻轻摸一摸。','用简单词语描述：“软软的”“滑滑的”，不要求重复。'],note:'不使用小零件、尖锐物品或绳带；物品保持在家长控制下。'},
    {title:'小动物躲在哪里',icon:'cat',steps:['拿出宝宝熟悉的大号毛绒玩具。','用软布遮住一部分，问：“小猫在哪里？”','轻轻揭开，和宝宝一起打招呼，也可以交换角色。'],note:'不遮住宝宝的脸，不把松散布料留在宝宝身边。'}
  ];
  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function add(parent){for(var i=1;i<arguments.length;i++)if(arguments[i])parent.appendChild(arguments[i]);return parent;}
  function clear(n){while(n.firstChild)n.removeChild(n.firstChild);}
  function art(key,cls,type){var n=el('span',cls||'mini');n.innerHTML=type==='shape'?A.shape(key):A.icon(key);return n;}
  function button(text,cls,fn,label){var n=el('button',cls,text);n.type='button';if(label)n.setAttribute('aria-label',label);if(fn)n.addEventListener('click',fn);return n;}
  function load(){try{return G.readState(localStorage.getItem(KEY));}catch(e){storageOK=false;return G.readState(null);}}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true;}catch(e){storageOK=false;}}
  state=load();
  function stopSpeech(){try{if(window.GardenNative)window.GardenNative.stop();}catch(e){}if(window.speechSynthesis)window.speechSynthesis.cancel();}
  function toast(msg){var t=document.getElementById('toast');t.textContent=msg;t.className='show';clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.className='';},3200);}
  function speak(text){
    if(!state.voice){toast('语音提示已关闭，可在家长区开启');return;}
    if(!active||state.resting)return;
    try{if(window.GardenNative){var status=window.GardenNative.status();if(status==='ready')window.GardenNative.speak(text);else toast(status==='loading'?'中文语音正在准备，请稍后再试':'手机暂无离线中文语音，可继续看图游戏');return;}}catch(e){toast('中文语音暂不可用，可继续看图游戏');return;}
    if(window.speechSynthesis){var voices=window.speechSynthesis.getVoices().filter(function(v){return v.localService&&v.lang.toLowerCase().indexOf('zh')===0;});if(voices.length){stopSpeech();var u=new SpeechSynthesisUtterance(text);u.voice=voices[0];u.lang='zh-CN';u.rate=.8;window.speechSynthesis.speak(u);return;}}
    toast('此设备暂无离线中文语音，可继续看图游戏');
  }
  function cleanDelay(){if(delay){clearTimeout(delay);delay=null;}cancelHold();stopSpeech();}
  function cancelHold(){clearTimeout(hold);hold=null;var b=document.querySelector('.holding');if(b)b.classList.remove('holding');}
  function shell(){clear(root);clear(overlay);var n=el('main','shell');root.appendChild(n);return n;}
  function timeText(){return Math.floor(state.usedMs/60000)+' / '+state.minutes+' 分钟';}
  function parentButton(){
    var b=button('','parent-btn',function(){toast('请按住家长区 3 秒，再回答计算题');},'家长区，长按3秒');
    add(b,art('lock','mini'),el('span','','家长区'));
    function beginHold(e){if(e.button&&e.button!==0)return;if(e.type==='touchstart')e.preventDefault();cancelHold();b.classList.add('holding');hold=setTimeout(function(){hold=null;b.classList.remove('holding');openGate();},3000);}
    (window.PointerEvent?['pointerdown']:['mousedown','touchstart']).forEach(function(name){b.addEventListener(name,beginHold,false);});
    (window.PointerEvent?['pointerup','pointercancel','pointerleave','blur']:['mouseup','mouseleave','touchend','touchcancel','blur']).forEach(function(name){b.addEventListener(name,cancelHold);});
    b.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();cancelHold();hold=setTimeout(openGate,3000);}});
    b.addEventListener('keyup',cancelHold);b.addEventListener('contextmenu',function(e){e.preventDefault();});return b;
  }
  function showHome(){
    cleanDelay();route='home';currentMode='';save();if(state.resting){showRest();return;}
    var s=shell(),top=el('header','topbar'),brand=el('div','brand');
    add(brand,art('sprout','brand-icon'),add(el('div'),el('div','brand-name','芽芽益智乐园'),el('div','eyebrow','LITTLE SPROUT, BIG WORLD')));add(top,brand,parentButton());s.appendChild(top);
    var hero=el('section','hero'),copy=el('div','hero-copy'),scene=el('div','hero-art');scene.innerHTML=A.scene();
    add(copy,el('span','tag','陪伴每一次小小发现'),el('h1','','今天，发现一点新奇'),el('p','','和宝宝一起，在玩耍中认识世界。'));add(hero,copy,scene);s.appendChild(hero);
    add(s,add(el('div','section-label'),el('span','','选择宝宝的成长阶段'),el('span','time-pill session-time',timeText())));
    var tabs=el('nav','age-tabs');tabs.setAttribute('aria-label','成长阶段');
    [['0-2','0–2岁','亲子陪伴'],['2-4','2–4岁','发现世界'],['4-6','4–6岁','动脑挑战']].forEach(function(v){
      var b=button('',''+(state.age===v[0]?'selected':''),function(){state.age=v[0];save();showHome();},v[1]);b.setAttribute('aria-pressed',String(state.age===v[0]));add(b,el('span','',v[1]),el('small','',v[2]));tabs.appendChild(b);
    });s.appendChild(tabs);
    add(s,add(el('div','section-head'),el('h2','',state.age==='0-2'?'把陪伴，变成小小的游戏':'选一个，开始探索'),el('span','',state.age==='0-2'?'给爸爸妈妈的互动卡':'每次一点点 · 快乐慢慢来')));
    var grid=el('div','game-grid'),list=state.age==='0-2'?parentCards.slice(0,4).map(function(c,i){return {id:'parent',index:i,title:c.title,desc:'放下屏幕，一起互动',icon:c.icon,tint:['#e7ebd9','#f2e3c7','#e7dfd1','#e3eceb'][i],tag:'亲子'};}):modes.filter(function(m){return state.age==='4-6'||['color','shape','animal','count'].indexOf(m.id)>=0;});
    list.forEach(function(m){var b=button('','game-card',function(){if(m.id==='parent'){cardIndex=m.index;showParentCard();}else startGame(m.id);});b.dataset.game=m.id;
      var picture=art(m.icon,'card-art');picture.style.background=m.tint;add(b,picture,el('span','card-label',m.tag),el('h3','',m.title),el('p','',m.desc),el('span','card-arrow','›'));grid.appendChild(b);});s.appendChild(grid);
    var note=el('div','together');add(note,art('sprout','mini'),add(el('div'),el('strong','',state.age==='0-2'?'家长先看卡片，再和宝宝面对面玩':'最好的游戏，是和你一起'),el('p','',state.age==='0-2'?'不需要宝宝操作手机，跟着兴趣慢慢来。':'不催促、不比较，给每一次尝试一点鼓励。')));s.appendChild(note);
    if(!storageOK)s.appendChild(el('p','storage-notice','本机存储暂不可用，关闭后设置和进度可能无法保留。'));
    s.appendChild(el('footer','footer','离线陪伴 · 无广告 · 无需账号'));window.scrollTo(0,0);
  }
  function pageHeader(s,title){var h=el('header','game-header'),back=button('','back-btn',showHome,'返回首页');add(back,art('back','mini'),el('span','','首页'));add(h,back,el('div','page-title',title),el('span','time-pill session-time',timeText()));s.appendChild(h);}
  function gameBase(title,prompt,hint){var s=shell();pageHeader(s,title);var intro=el('section','game-intro');add(intro,el('div','tiny','一起发现 · 慢慢长大'),el('h1','',prompt));intro.querySelector('h1').id='question-title';if(hint)intro.appendChild(el('p','',hint));s.appendChild(intro);return {s:s,intro:intro};}
  function feedback(s){var f=el('div','feedback');f.id='feedback';f.setAttribute('role','status');f.setAttribute('aria-live','polite');s.appendChild(f);}
  function won(){if(completed)return;completed=true;state.stats.solved++;save();var f=document.getElementById('feedback');clear(f);add(f,el('strong','','你发现啦！'),el('p','','每一次尝试，都是小小的成长'));var wrap=el('div','next-wrap');wrap.appendChild(button(currentMode==='memory'||currentMode==='puzzle'?'再玩一次':'下一题','primary',function(){questionIndex++;startGame(currentMode);}));root.querySelector('.shell').appendChild(wrap);if(state.voice)speak('你发现啦，做得很好！');}
  function startGame(mode){
    if(state.resting){showRest();return;}cleanDelay();route='game';currentMode=mode;completed=false;selected=-1;
    if(mode==='memory'){showMemory();return;}if(mode==='puzzle'){showPuzzle();return;}
    q=G.question(mode,state.age);var title=modes.filter(function(m){return m.id===mode;})[0].title,v=gameBase(title,q.prompt,'听一听，看一看，点选你的答案');
    var listen=button('','listen-btn',function(){speak(q.prompt);});add(listen,art('speaker','mini'),el('span','','听听题目'));v.intro.appendChild(listen);
    var display=el('div','task-display');
    if(mode==='count'){for(var i=0;i<q.display.count;i++)display.appendChild(art('apple','count-apple'));}
    else if(mode==='pattern'){q.display.sequence.forEach(function(key){var a=art(key,'pattern-item','shape');a.dataset.patternSymbol=key;display.appendChild(a);});display.appendChild(el('span','pattern-question','?'));}
    else{add(display,art('speaker','listening'),el('div','target-label',q.display.label));}
    v.s.appendChild(display);var choices=el('div','choices'+(q.choices.length===3?' three':''));
    q.choices.forEach(function(c){var b=button('','choice',function(){
      if(completed||state.resting)return;
      if(c.id===q.answer){b.classList.add('correct');Array.prototype.forEach.call(choices.children,function(node){node.disabled=true;});won();}
      else{b.classList.add('wrong');var f=document.getElementById('feedback');clear(f);add(f,el('p','','再观察一下，你可以的'));}
    });b.dataset.answer=c.id;
      if(c.kind==='color'){var dot=el('span','color-blob');dot.style.background=c.hex;b.appendChild(dot);}
      else if(c.kind==='number')b.appendChild(el('span','number',c.label));
      else b.appendChild(art(c.id,'choice-art',c.kind==='shape'?'shape':null));
      if(c.kind!=='number')b.appendChild(el('span','label',c.label));else b.setAttribute('aria-label',c.label);choices.appendChild(b);
    });v.s.appendChild(choices);feedback(v.s);v.s.appendChild(el('p','helper','不着急，想一想再选也很好。'));window.scrollTo(0,0);
  }
  function showMemory(){
    memory=G.createMemory(G.memoryDeck(state.age==='4-6'?4:3));var v=gameBase('记忆小花园','谁和谁，是好朋友？','点开两张卡片，找到相同的小动物'),container=el('div','memory-board');container.id='memory-board';v.s.appendChild(container);paintMemory();feedback(v.s);v.s.appendChild(el('p','helper','看一看，记一记，慢慢翻。'));window.scrollTo(0,0);
  }
  function paintMemory(){var container=document.getElementById('memory-board');if(!container)return;clear(container);memory.deck.forEach(function(key,i){
    var matched=memory.matched.indexOf(i)>=0,open=matched||memory.open.indexOf(i)>=0,b=button('','memory-card'+(open?' open':'')+(matched?' matched':''),function(){
      if(completed||state.resting)return;var result=G.reveal(memory,i);paintMemory();
      if(result==='miss'){var snapshot=memory;delay=setTimeout(function(){delay=null;if(route==='game'&&currentMode==='memory'&&snapshot===memory){G.resolveMemory(memory);paintMemory();}},850);}
      if(result==='complete')won();
    },matched?'已配对的'+animalName(key):open?animalName(key):'翻开第'+(i+1)+'张');b.dataset.card=String(i);b.dataset.animal=key;b.disabled=matched||memory.busy;
    b.appendChild(art(open?key:'sprout','mini'));container.appendChild(b);
  });}
  function animalName(id){return G.animals.filter(function(v){return v.id===id;})[0].label;}
  function showPuzzle(){
    board=G.shuffledPuzzle(puzzleSize);var v=gameBase('小小拼图家','把春天，拼回来','先点一块，再点另一块，两块就会交换位置');
    var tools=el('div','puzzle-toolbar');[2,3].forEach(function(n){var b=button(n*n+'块拼图',n===puzzleSize?'selected':'',function(){puzzleSize=n;startGame('puzzle');});b.setAttribute('aria-pressed',String(n===puzzleSize));tools.appendChild(b);});v.s.appendChild(tools);
    var frame=el('div','puzzle-frame');frame.id='puzzle-board';frame.style.gridTemplateColumns='repeat('+puzzleSize+',minmax(0,1fr))';v.s.appendChild(frame);paintPuzzle();
    var reference=el('div','puzzle-reference');reference.innerHTML=A.puzzle();add(v.s,reference,el('p','reference-label','看看完整的图画'));feedback(v.s);window.scrollTo(0,0);
  }
  function paintPuzzle(){var frame=document.getElementById('puzzle-board');clear(frame);board.forEach(function(value,index){var b=button('','tile'+(selected===index?' selected':''),function(){
    if(completed||state.resting)return;if(selected<0){selected=index;paintPuzzle();return;}G.swapPuzzle(board,selected,index);selected=-1;paintPuzzle();if(G.isSolved(board))won();
  },'第'+(index+1)+'格拼图');b.style.flexBasis=(100/puzzleSize)+'%';b.dataset.tile=String(index);b.dataset.value=String(value);b.setAttribute('aria-pressed',String(selected===index));b.innerHTML=A.puzzle();var picture=b.querySelector('svg');picture.style.width=(puzzleSize*100)+'%';picture.style.height=(puzzleSize*100)+'%';picture.style.left=-(value%puzzleSize)*100+'%';picture.style.top=-Math.floor(value/puzzleSize)*100+'%';frame.appendChild(b);});}
  function showParentCard(){
    if(state.resting){showRest();return;}cleanDelay();route='parent-card';currentMode='';var c=parentCards[cardIndex],s=shell();pageHeader(s,'亲子陪伴');
    var intro=el('div','game-intro');add(intro,el('div','tiny','0–2岁 · 给家长的互动灵感'),el('h1','','先看一看，再放下手机'));s.appendChild(intro);
    var card=el('section','parent-task');add(card,art(c.icon,'parent-illustration'),el('h2','',c.title));var steps=el('div','steps');c.steps.forEach(function(t,i){steps.appendChild(el('p','',(i+1)+'. '+t));});add(card,steps,el('p','parent-note',c.note));s.appendChild(card);
    var pager=el('div','pager');add(pager,button('上一张','secondary',function(){cardIndex=(cardIndex+parentCards.length-1)%parentCards.length;showParentCard();}),el('span','',(cardIndex+1)+' / '+parentCards.length),button('下一张','primary',function(){state.stats.cards++;cardIndex=(cardIndex+1)%parentCards.length;save();showParentCard();}));s.appendChild(pager);window.scrollTo(0,0);
  }
  function modal(title,desc){clear(overlay);var scrim=el('div','modal-scrim'),box=el('section','modal');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);add(box,el('h2','',title),el('p','',desc));scrim.appendChild(box);overlay.appendChild(scrim);return box;}
  function openGate(){
    cancelHold();var gate=G.gateQuestion(),box=modal('这是家长的小任务','请家长完成计算，进入设置。'),problem=el('div','problem',gate.a+' + '+gate.b+' = ?');problem.id='gate-problem';box.appendChild(problem);
    var input=el('input');input.type='text';input.inputMode='numeric';input.maxLength=3;input.setAttribute('aria-label','计算结果');input.autocomplete='off';box.appendChild(input);var error=el('div','gate-error');error.setAttribute('role','status');box.appendChild(error);
    function enter(){if(/^\d{2,3}$/.test(input.value.trim())&&Number(input.value)===gate.answer){clear(overlay);showSettings();}else{error.textContent='再算一算，请由家长完成';input.value='';input.focus();}}
    add(box,button('进入家长区','primary',enter),button('取消','secondary',function(){clear(overlay);}));input.addEventListener('keydown',function(e){if(e.key==='Enter')enter();});input.focus();
  }
  function showSettings(){
    accountTime();cleanDelay();route='settings';var s=shell();pageHeader(s,'家长区');var form=el('section','settings-card');form.appendChild(el('h2','','陪伴设置'));
    var age=el('select');age.id='age-setting';[['0-2','0–2岁 · 亲子陪伴'],['2-4','2–4岁 · 发现世界'],['4-6','4–6岁 · 动脑挑战']].forEach(function(v){var opt=el('option','',v[1]);opt.value=v[0];age.appendChild(opt);});age.value=state.age;
    var minutes=el('select');minutes.id='minutes-setting';[3,5,10,15].forEach(function(n){var opt=el('option','',n+' 分钟');opt.value=n;minutes.appendChild(opt);});minutes.value=String(state.minutes);
    var voice=el('input');voice.id='voice-setting';voice.type='checkbox';voice.checked=state.voice;
    function field(label,node){var line=el('label','field');line.htmlFor=node.id;add(line,el('span','',label),node);form.appendChild(line);}
    field('成长阶段',age);field('每次游玩时长',minutes);field('中文语音提示',voice);s.appendChild(form);
    var summary=el('section','settings-card');summary.appendChild(el('h2','','小小发现记录'));var stats=el('div','stats');add(stats,add(el('div'),el('strong','',String(state.stats.solved)),el('span','','完成的小游戏')),add(el('div'),el('strong','',String(state.stats.cards)),el('span','','翻过的亲子卡')));add(summary,stats);s.appendChild(summary);
    var actions=el('div','settings-actions');add(actions,button('保存设置','primary',function(){state.age=age.value;state.minutes=Number(minutes.value);state.voice=voice.checked;state.resting=state.resting||state.usedMs>=state.minutes*60000;save();showHome();toast('陪伴设置已保存');}),button('开始新一轮','secondary',function(){state.usedMs=0;state.resting=false;lastTime=Date.now();save();showHome();}),button('现在休息','secondary',function(){state.resting=true;save();showRest();}),button('清除本机记录','danger',confirmReset));s.appendChild(actions);
    var privacy=el('section','settings-card');privacy.style.marginTop='22px';add(privacy,el('h2','','安心陪伴'),el('p','','全部游戏可离线使用，无广告、无账号，不申请网络、相机、麦克风或位置权限。设置和游戏次数只存在本机，卸载后无法恢复。'),el('p','','中文朗读需要手机已有的离线中文语音；没有语音也能正常游戏。0–2岁内容给家长带玩，跟着宝宝的兴趣进行。'),el('p','','家长入口用于防误触，不是身份认证。版本 1.0.0'));s.appendChild(privacy);if(!storageOK)s.appendChild(el('p','storage-notice','本机存储不可用，关闭后数据可能丢失。'));window.scrollTo(0,0);
  }
  function confirmReset(){var box=modal('清除本机记录？','这会恢复默认分龄、语音和时长，并清除游戏次数。无法撤销。');add(box,button('确认清除','primary',function(){state=G.readState(null);lastTime=Date.now();save();showHome();toast('已恢复默认设置');}),button('保留记录','secondary',function(){clear(overlay);}));}
  function showRest(){cleanDelay();route='rest';state.resting=true;save();var s=shell(),r=el('section','rest');add(r,art('cloud','rest-art'),el('h1','','小眼睛，休息一下'),el('p','','今天又发现了好多新奇。\n现在，把时间留给真实的小世界。'),el('div','rest-idea','伸伸手，抱一抱，\n和家人看看窗外的树吧。'),parentButton());s.appendChild(r);window.scrollTo(0,0);}
  function accountTime(finalActiveInterval){var now=Date.now(),elapsed=Math.max(0,now-lastTime);lastTime=now;if(active&&(finalActiveInterval===true||!document.hidden)&&route!=='settings'&&!state.resting){state=G.tickSession(state,elapsed);save();if(state.resting)showRest();}var times=document.querySelectorAll('.session-time');for(var i=0;i<times.length;i++)times[i].textContent=timeText();}
  function pause(){accountTime(true);active=false;cleanDelay();save();}
  function resume(){active=true;lastTime=Date.now();if(memory&&memory.busy){G.resolveMemory(memory);if(route==='game'&&currentMode==='memory')paintMemory();}if(state.resting&&route!=='settings')showRest();}
  function back(){if(overlay.firstChild){clear(overlay);return;}if(route!=='home'&&route!=='rest'){showHome();return;}if(route==='home')toast('可以放下手机，和宝宝面对面玩一会儿');}
  document.addEventListener('visibilitychange',function(){if(document.hidden)pause();else resume();});window.addEventListener('pagehide',pause);window.addEventListener('blur',cancelHold);
  window.GardenApp={pause:pause,resume:resume,back:back};
  setInterval(accountTime,1000);save();showHome();
})();
