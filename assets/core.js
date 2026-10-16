(function(root,factory){
  'use strict';
  var api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.GardenCore=api;
})(typeof window!=='undefined'?window:this,function(){
  'use strict';
  var colors=[{id:'red',label:'红色',hex:'#ed7e72'},{id:'yellow',label:'黄色',hex:'#f5ca63'},{id:'blue',label:'蓝色',hex:'#7eaed2'},{id:'green',label:'绿色',hex:'#77aa83'},{id:'purple',label:'紫色',hex:'#b39acb'}];
  var shapes=[{id:'circle',label:'圆形'},{id:'triangle',label:'三角形'},{id:'square',label:'正方形'},{id:'star',label:'星形'}];
  var animals=[{id:'cat',label:'小猫'},{id:'rabbit',label:'兔子'},{id:'bear',label:'小熊'},{id:'dog',label:'小狗'},{id:'fox',label:'狐狸'},{id:'panda',label:'熊猫'}];
  function int(n,rng){return Math.floor((rng||Math.random)()*n);}
  function shuffle(arr,rng){var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=int(i+1,rng),t=a[i];a[i]=a[j];a[j]=t;}return a;}
  function choose(pool,answer,n,rng){return shuffle([answer].concat(shuffle(pool.filter(function(v){return v.id!==answer.id;}),rng).slice(0,n-1)),rng);}
  function question(mode,age,rng){
    var older=age==='4-6',n=older?4:3,pool,target,q;
    if(mode==='count'){
      var count=1+int(older?10:5,rng);
      pool=[];for(var i=1;i<=(older?10:5);i++)pool.push({id:String(i),label:String(i),kind:'number'});
      target=pool[count-1];
      q={prompt:'数一数，有几个苹果？',display:{kind:'count',count:count},answer:target.id,choices:choose(pool,target,n,rng)};
    }else if(mode==='pattern'){
      pool=shapes.map(function(s){return {id:s.id,label:s.label,kind:'shape'};});
      var symbols=shuffle(pool,rng),pattern=older?int(3,rng):0;
      var unit=pattern===0?[symbols[0].id,symbols[1].id]:pattern===1?[symbols[0].id,symbols[0].id,symbols[1].id]:[symbols[0].id,symbols[1].id,symbols[2].id];
      var sequence=[];for(var k=0;k<5;k++)sequence.push(unit[k%unit.length]);
      target=pool.filter(function(s){return s.id===unit[sequence.length%unit.length];})[0];
      q={prompt:'接下来，应该是哪一个？',display:{kind:'pattern',unit:unit,sequence:sequence},answer:target.id,choices:choose(pool,target,n,rng)};
    }else{
      var source=mode==='color'?colors:mode==='shape'?shapes:animals;
      var kind=mode==='color'?'color':mode==='shape'?'shape':'animal';
      pool=source.map(function(s){return {id:s.id,label:s.label,kind:kind,hex:s.hex};});target=pool[int(pool.length,rng)];
      q={prompt:(mode==='animal'?'找一找，哪一个是':'请找出')+target.label+'？',answer:target.id,choices:choose(pool,target,n,rng),display:{kind:'listen',label:target.label}};
    }
    return q;
  }
  function memoryDeck(pairs,rng){var list=shuffle(animals,rng).slice(0,Math.max(2,Math.min(6,pairs))).map(function(v){return v.id;});return shuffle(list.concat(list),rng);}
  function createMemory(deck){return {deck:deck.slice(),open:[],matched:[],busy:false};}
  function reveal(s,index){
    if(s.busy||index<0||index>=s.deck.length||s.open.indexOf(index)>=0||s.matched.indexOf(index)>=0)return 'ignore';
    s.open.push(index);if(s.open.length===1)return 'first';
    if(s.deck[s.open[0]]===s.deck[s.open[1]]){s.matched=s.matched.concat(s.open);s.open=[];return s.matched.length===s.deck.length?'complete':'match';}
    s.busy=true;return 'miss';
  }
  function resolveMemory(s){if(s.busy){s.open=[];s.busy=false;}}
  function shuffledPuzzle(size,rng){var a=[];for(var i=0;i<size*size;i++)a.push(i);a=shuffle(a,rng);if(isSolved(a))a.push(a.shift());return a;}
  function swapPuzzle(a,i,j){if(i>=0&&j>=0&&i<a.length&&j<a.length){var t=a[i];a[i]=a[j];a[j]=t;}return a;}
  function isSolved(a){return a.every(function(v,i){return v===i;});}
  function defaults(){return {age:'2-4',minutes:5,voice:true,usedMs:0,resting:false,stats:{solved:0,cards:0}};}
  function safeNumber(v,max){return typeof v==='number'&&isFinite(v)&&v>=0?Math.min(max,Math.floor(v)):0;}
  function readState(text){
    var s=defaults(),o;try{o=JSON.parse(text);}catch(e){return s;}if(!o||typeof o!=='object'||Array.isArray(o))return s;
    if(['0-2','2-4','4-6'].indexOf(o.age)>=0)s.age=o.age;
    if([3,5,10,15].indexOf(o.minutes)>=0)s.minutes=o.minutes;
    if(typeof o.voice==='boolean')s.voice=o.voice;
    s.usedMs=safeNumber(o.usedMs,86400000);s.resting=o.resting===true||s.usedMs>=s.minutes*60000;
    if(o.stats&&typeof o.stats==='object'){s.stats.solved=safeNumber(o.stats.solved,999999);s.stats.cards=safeNumber(o.stats.cards,999999);}
    return s;
  }
  function tickSession(s,ms){
    var next=readState(JSON.stringify(s));
    if(!next.resting)next.usedMs+=safeNumber(ms,86400000);
    next.resting=next.resting||next.usedMs>=next.minutes*60000;return next;
  }
  function gateQuestion(rng){var a=10+int(80,rng),b=10+int(30,rng);return {a:a,b:b,answer:a+b};}
  return {colors:colors,shapes:shapes,animals:animals,shuffle:shuffle,question:question,memoryDeck:memoryDeck,createMemory:createMemory,reveal:reveal,resolveMemory:resolveMemory,shuffledPuzzle:shuffledPuzzle,swapPuzzle:swapPuzzle,isSolved:isSolved,readState:readState,tickSession:tickSession,gateQuestion:gateQuestion};
});
