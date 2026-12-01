/* Run against the HTML5 export. Instrumentation exposes read-only runtime state to the test. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium, firefox, webkit, devices } = require(process.env.ATLAS_PLAYWRIGHT || 'playwright-core');
const root = path.resolve(__dirname,'..');
const exportDir = process.env.ATLAS_DIST || path.join(root,'dist');
const screenshotsDir = process.env.ATLAS_SCREENSHOTS || path.join(root,'screenshots');
const clock = () => performance.now();
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const profiles = {
  phone: {...devices['Pixel 7 landscape'], viewport:{width:844,height:390},deviceScaleFactor:1},
  tablet: {...devices['iPad (gen 7) landscape'], viewport:{width:1024,height:768}},
  portrait: {...devices['Pixel 7'], viewport:{width:390,height:844}}
};

async function until(read, predicate, timeout = 6000, description = 'condition', delay = 33) {
  const stop = clock()+timeout;
  let last;
  while (clock()<stop) {
    last=await read();
    if (last !== undefined && predicate(last)) return last;
    await new Promise(resolve=>setTimeout(resolve,delay));
  }
  throw new Error(description+' timed out: '+(JSON.stringify(last) ?? 'undefined').slice(0,580));
}

async function serve() {
  const server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory',exportDir],
    {cwd:root,stdio:['ignore','pipe','ignore']});
  const port=await new Promise((resolve,reject)=>{
    server.stdout.on('data',(chunk)=>{
      const match=String(chunk).match(/port (\d+)/);
      if (match) resolve(match[1]);
    });
    server.on('error',reject);
    server.on('exit',(code)=>reject(new Error('HTTP server exited '+code)));
  });
  return {server,url:'http://127.0.0.1:'+port+'/'};
}

async function harness(browser,url,context,frameGap = 0,runtimeOptions = {}) {
  const page=await browser.newPage(context);
  const problems=[];
  const requests = new Set();
  page.on('pageerror',e=>problems.push(e.message));
  page.on('console',m=>{if (m.type()==='error') problems.push(m.text());});
  page.on('request',r=>requests.add(r.url()));
  page.on('response',r=>{ if (r.status()>=400) problems.push('HTTP '+r.status()+' '+r.url()); });
  const html=fs.readFileSync(path.join(exportDir,'index.html'),'utf8');
  if (frameGap) await page.addInitScript(ms=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=callback=>raf(scheduled=>{
      const draw=now=>now-scheduled>=ms ? callback(now) : raf(draw);
      raf(draw);
    });
  },frameGap);
  // Use the actual HTTP page and resources. Expose the existing game object inside this context.
  await page.route(url,async route=>{
    const response=await route.fetch();
    assert.equal(response.status(),200);
    const actual=await response.text();
    assert.equal(actual,html);
    const body=actual.replace('var game = new gdjs.RuntimeGame',
      'Object.assign(gdjs.runtimeGameOptions,'+JSON.stringify(runtimeOptions)+');\n'+
      'var game = window.atlasGame = new gdjs.RuntimeGame');
    await route.fulfill({response,body});
  });
  await page.goto(url);
  const scene=()=>page.evaluate(()=>{
    const current=window.atlasGame?.getSceneStack().getCurrentScene();
    return current?.atlas ? current.getName() : '';
  });
  const telemetry=()=>page.evaluate(()=>window.atlasGame?.getSceneStack().getCurrentScene()?.atlas?.getTelemetry?.());
  const rect=()=>page.locator('canvas').boundingBox();
  const screenshot=(name)=>page.screenshot({path:path.join(screenshotsDir,name+'.png'),timeout:22000});
  const activeScene=(name)=>until(scene,s=>s===name,15000,'scene '+name);
  const activePlay=async name=>{
    await activeScene(name);
    return until(telemetry,t=>t.mode==='play',12000,'gameplay in '+name);
  };
  const finish=()=>{
    assert.deepEqual(problems,[]);
    assert.deepEqual([...requests].filter(target=>!target.startsWith(url)),[]);
  };
  return {page,scene,telemetry,rect,screenshot,activeScene,activePlay,finish,problems,requests};
}

async function touchControls(harness,browserName) {
  const {page,rect}=harness;
  const cdp=browserName==='chromium' ? await page.context().newCDPSession(page) : null;
  let active=false;
  const coords=async (x,y)=>{
    const r=await rect();
    return {x:Math.round(r.x+x*r.width/1280),y:Math.round(r.y+y*r.height/720)};
  };
  const send=async (kind,x,y)=>{
    if (cdp) {
      await cdp.send('Input.dispatchTouchEvent',{
        type:kind,touchPoints:kind==='touchEnd' || kind==='touchCancel' ? [] : [{...await coords(x,y),id:1}]
      });
    }
  };
  return {
    async tap(x,y) {
      const p=await coords(x,y);
      await page.touchscreen.tap(p.x,p.y);
    },
    async point(x,y) {
      assert(cdp,'Continuous touch needs Chrome DevTools Protocol');
      await send(active?'touchMove':'touchStart',x,y);
      active=true;
    },
    async release() {
      if (active) await send('touchEnd');
      active=false;
    },
    async cancel() {
      if (active) await send('touchCancel');
      active=false;
    }
  };
}

function toPoint(x,y) { return {x,y}; }

function collisionFreeRoute(from, target, data, extra = []) {
  const walls=[...data.obstacles,{...data.landing,r:39},...extra];
  const valid=(x,y)=>x>=44 && x<=1236 && y>=112 && y<=646 &&
    walls.every(w=>Math.hypot(x-w.x,y-w.y) >= w.r+18.5);
  function clear(a,b) {
    const steps=Math.max(1,Math.ceil(distance(a,b)/6));
    for (let i=1;i<=steps;i++) {
      if (!valid(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps)) return false;
    }
    return true;
  }
  if (clear(from,target)) return [target];
  const grid=12;
  const nearby=Array.from({length:81},(_,i)=>[(i%9)-4,Math.floor(i/9)-4]);
  const start=nearby.map(([x,y])=>toPoint(Math.round(from.x/grid)*grid+x*grid,
    Math.round(from.y/grid)*grid+y*grid)).sort((a,b)=>distance(a,from)-distance(b,from))
    .find(p=>valid(p.x,p.y) && clear(from,p));
  assert(start,'Unable to leave '+JSON.stringify(from));
  const open=[{...start,g:0,f:distance(start,target),prev:null}];
  const key=(a)=>a.x+':'+a.y;
  const best=new Map([[key(start),0]]);
  const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  while (open.length) {
    open.sort((a,b)=>b.f-a.f);
    const current=open.pop();
    if (distance(current,target)<35 && clear(current,target)) {
      const result=[target];
      for (let step=current;step;step=step.prev) result.unshift(step);
      const smooth=[];
      for (let i=0,anchor=from;i<result.length;) {
        let j=result.length-1;
        while (j>i && !clear(anchor,result[j])) j--;
        anchor=result[j];
        smooth.push({x:anchor.x,y:anchor.y});
        i=j+1;
      }
      return smooth;
    }
    for (const [dx,dy] of dirs) {
      const point=toPoint(current.x+dx*grid,current.y+dy*grid);
      const g=current.g+grid*Math.hypot(dx,dy);
      if (!clear(current,point) || g >= (best.get(key(point)) ?? Infinity)) continue;
      best.set(key(point),g);
      open.push({...point,g,f:g+distance(point,target),prev:current});
    }
  }
  throw new Error('No route to '+JSON.stringify(target));
}

async function moveTo(h,touch,target,tolerance=8,extra=[]) {
  const start=await h.telemetry();
  const route=collisionFreeRoute(start.robot,target,start,extra);
  let previous=start.robot;
  for (const [i,p] of route.entries()) {
    await touch.point(p.x,p.y);
    await until(h.telemetry,t=>t && (distance(t.robot,p)<(i===route.length-1?tolerance:5) ||
      t.mode!=='play'),Math.max(11000,distance(previous,p)*115),
      'movement to '+JSON.stringify(p));
    previous=p;
  }
}

async function checkFittedField(h) {
  const {width,height}=await h.page.evaluate(()=>({width:innerWidth,height:innerHeight}));
  const scale=Math.min(width/1280,height/720);
  return until(h.rect,r=>Math.abs(r.width-1280*scale)<2 && Math.abs(r.height-720*scale)<2 &&
    Math.abs(2*r.x+r.width-width)<2 && Math.abs(2*r.y+r.height-height)<2,4000,'centered 16:9 field');
}

async function checkMenuCredits(h) {
  const credits=await h.page.evaluate(()=>{
    const scene=window.atlasGame.getSceneStack().getCurrentScene();
    return Object.fromEntries(scene.getLayer('Interface').getRendererObject().children
      .filter(child=>child instanceof PIXI.Text)
      .map(child=>[child.text,{fontSize:child.style.fontSize,fill:child.style.fill,
        x:child.x,y:child.y,bounds:child.getBounds()}]));
  });
  const names=['Егор Ермолаев','Андрей Ермолаев'];
  const roles=['Creative Director & Game Designer','Technical Director & Developer'];
  const footer=['Developed with AI assistance','© 2026 INVICAT117'];
  for (const text of [...names,...roles,...footer]) {
    const box=credits[text]?.bounds;
    assert(box && box.x>=0 && box.y>=0 && box.x+box.width<=1280 && box.y+box.height<=720,
      'Menu credit missing or clipped: '+text);
  }
  assert(credits[names[0]].x<credits[names[1]].x);
  assert(credits[roles[0]].bounds.x+credits[roles[0]].bounds.width<credits[roles[1]].bounds.x);
  assert.equal(credits[names[0]].y,credits[names[1]].y);
  assert.equal(credits[names[0]].fontSize,credits[names[1]].fontSize);
  assert.equal(credits[names[0]].fill,credits[names[1]].fill);
  assert(names.every((name,i)=>credits[name].fontSize>credits[roles[i]].fontSize));
  assert(footer.every(text=>credits[text].y>credits[names[0]].y));
}

async function portraitAndTablet(chrome,url) {
  const h=await harness(chrome,url,profiles.portrait);
  try {
    await h.activeScene('Splash');
    const started=clock();
    await h.activeScene('Menu');
    const elapsed=clock()-started;
    assert(elapsed>2250 && elapsed<5400,'Timed intro '+elapsed);
    await h.page.getByRole('status').waitFor({state:'visible'});
    const rect=await h.rect();
    assert(Math.abs(rect.width/rect.height-16/9)<.02);
    assert(Math.abs(rect.x+(rect.width/2)-195)<2);
    await h.screenshot('07-phone-portrait');
    await h.page.setViewportSize({width:844,height:390});
    await h.page.getByRole('status').waitFor({state:'hidden'});
    await checkFittedField(h);
    await h.page.setViewportSize({width:844,height:310});
    await checkFittedField(h);
    await h.page.setViewportSize({width:844,height:390});
    await checkFittedField(h);
    await h.page.setViewportSize({width:390,height:844});
    await h.page.getByRole('status').waitFor({state:'visible'});
    await until(h.rect,r=>Math.abs(r.width/r.height-16/9)<.02,4000,'portrait proportions restored');
    h.finish();
    console.log('PASS timed intro '+Math.round(elapsed)+' ms; phone keeps 16:9 across rotation and toolbar height changes');
  } finally { await h.page.close(); }
  const tablet=await harness(chrome,url,profiles.tablet);
  try {
    await tablet.activeScene('Splash');
    const touch=await touchControls(tablet,'chromium');
    await touch.tap(640,450);
    await tablet.activeScene('Menu');
    await checkMenuCredits(tablet);
    await touch.tap(165,541);
    await tablet.activePlay('Planet');
    const r=await tablet.rect();
    assert(Math.abs(r.width-1024)<2 && Math.abs(r.height-576)<2);
    assert(Math.abs(r.y-96)<2);
    await tablet.screenshot('06-tablet-landscape');
    tablet.finish();
    console.log('PASS tablet 1024×768; tap to skip and start, centered letterboxing');
  } finally { await tablet.page.close(); }
}

async function fullscreenMenu(chrome,url) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    const touch=await touchControls(h,'chromium');
    await h.activeScene('Splash');
    await touch.tap(640,446);
    await h.activeScene('Menu');
    const isFullscreen=()=>h.page.evaluate(()=>document.fullscreenElement===document.documentElement);
    const menuText=()=>h.page.evaluate(()=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const menu=scene.getLayer('Interface').getRendererObject();
      return menu.children.flatMap(child=>[child.text,...child.children.map(n=>n.text)]).filter(Boolean);
    });
    await checkFittedField(h);
    await checkMenuCredits(h);
    await h.screenshot('phone-menu');
    await touch.tap(910,74);
    await until(isFullscreen,Boolean,5000,'native fullscreen');
    await until(menuText,text=>text.includes('Оконный режим'),5000,'fullscreen exit label');
    await checkFittedField(h);
    await checkMenuCredits(h);
    await touch.tap(910,74);
    await until(isFullscreen,active=>!active,5000,'exit fullscreen through menu');
    await until(menuText,text=>text.includes('Во весь экран'),5000,'fullscreen entry label');
    await checkFittedField(h);
    await touch.tap(910,74);
    await until(isFullscreen,Boolean,5000,'fullscreen re-entry');
    await h.page.evaluate(()=>document.exitFullscreen());
    await until(menuText,text=>text.includes('Во весь экран'),5000,'external exit updates menu');
    await checkFittedField(h);

    await h.page.evaluate(()=>{
      Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true});
    });
    await touch.tap(910,74);
    await until(menuText,text=>text.includes('Полноэкранный режим недоступен в этом браузере'),
      5000,'fullscreen unavailable message');
    assert.equal(await isFullscreen(),false);
    await checkFittedField(h);
    await touch.tap(166,542);
    await h.activePlay('Planet');
    await checkFittedField(h);
    const start=(await h.telemetry()).robot;
    await touch.point(433,545);
    await until(h.telemetry,t=>t.robot.x>start.x+65,5000,'touch after fullscreen transitions');
    await touch.release();
    assert.equal((await h.telemetry()).robot.aim,null);
    h.finish();
    console.log('PASS native fullscreen toggles and external exit, unavailable API, letterboxed touch input');
  } finally { await h.page.close(); }
}

async function observeMusic(page) {
  const cdp=await page.context().newCDPSession(page);
  return async()=>{
    // Playwright's page.evaluate supplies user activation in Chromium.
    const {result}=await cdp.send('Runtime.evaluate',{returnByValue:true,expression:`(() => {
      const game=window.atlasGame;
      const scene=game?.getSceneStack().getCurrentScene();
      const loop=game?.getSoundManager().getSoundOnChannel(0);
      const canvas=document.querySelector('canvas')?.getBoundingClientRect();
      return {scene:scene?.atlas && scene.getName(), canvas:canvas?.toJSON(),
        activated:navigator.userActivation.hasBeenActive, context:window.Howler?.ctx?.state,
        musicEnabled:game?.atlasAudio?.musicEnabled, playing:loop?.playing() ?? false,
        position:loop?.getSeek() ?? 0, volume:loop?.getVolume()};
    })()`});
    return result.value;
  };
}

const musicPlaying=state=>state.playing && state.position>.1 && state.context==='running' && state.volume===.52;

async function musicAutoplay(chrome,url) {
  for (const muted of [false,true]) {
    const storageState={cookies:[],origins:[{origin:new URL(url).origin,
      localStorage:[{name:'invicat117-mute-music',value:muted ? '1' : '0'}]}]};
    const h=await harness(chrome,url,{viewport:{width:920,height:540},storageState});
    try {
      const read=await observeMusic(h.page);
      const splash=await until(read,state=>state.scene==='Splash',15000,'splash before autoplay');
      assert.equal(splash.playing,false);
      const menu=await until(read,state=>state.scene==='Menu',6500,'menu without input');
      assert.equal(menu.musicEnabled,!muted);
      if (muted) {
        await h.page.waitForTimeout(300);
        assert.equal((await read()).playing,false);
      } else {
        const started=await until(read,musicPlaying,5000,'menu music without input');
        assert.equal(started.scene,'Menu');
        assert.equal(started.activated,false);
      }
      h.finish();
    } finally { await h.page.close(); }
  }
  console.log('PASS menu music autoplays without input when allowed and respects saved mute');
}

async function musicStartup(chrome,url) {
  for (const [sceneName,x,y,touch] of [
    ['Splash',640,446,true], ['Menu',700,610,false], ['Menu',165,541,true]
  ]) {
    const h=await harness(chrome,url,touch ? profiles.phone : {viewport:{width:920,height:540}});
    try {
      const read=await observeMusic(h.page);
      const before=await until(read,state=>state.scene===sceneName,15000,sceneName+' before first input');
      assert.equal(before.activated,false);
      assert.equal(before.playing,false);
      const px=before.canvas.x+before.canvas.width*x/1280;
      const py=before.canvas.y+before.canvas.height*y/720;
      if (touch) await h.page.touchscreen.tap(px,py);
      else await h.page.mouse.click(px,py);
      await until(read,musicPlaying,
        5000,`music playing after first ${sceneName} ${touch ? 'tap' : 'click'}`);
      h.finish();
    } finally { await h.page.close(); }
  }
  console.log('PASS music starts after the first splash tap, menu click, or Start tap');
}

async function missionSettings(chrome,url) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    const touch=await touchControls(h,'chromium');
    await h.activeScene('Splash');
    await touch.tap(640,446);
    await h.activeScene('Menu');
    await h.page.evaluate(()=>window.atlasGame.getVariables().get('StartLevel').setNumber(1));
    await touch.tap(165,541);
    await h.activePlay('Planet');
    const visibleLabels=()=>h.page.evaluate(()=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const labels=node=>node.visible ? [node.text,...node.children.flatMap(labels)] : [];
      return labels(scene.getLayer('Interface').getRendererObject()).filter(Boolean);
    });
    const preferences=()=>h.page.evaluate(()=>{
      const game=window.atlasGame, audio=game.atlasAudio;
      const loop=game.getSoundManager().getSoundOnChannel(0);
      return {music:audio.musicEnabled,effects:audio.effectsEnabled,playing:loop.playing(),
        musicSaved:localStorage.getItem('invicat117-mute-music'),effectsSaved:localStorage.getItem('invicat117-mute-effects')};
    });
    const hasLabel=label=>until(visibleLabels,values=>values.includes(label),5000,label);
    await touch.tap(1224,46);
    const open=await until(h.telemetry,t=>t.settingsOpen,5000,'open settings');
    await hasLabel('Отключить музыку');
    await hasLabel('Отключить звуки');
    await hasLabel('Полноэкранный режим');
    await h.screenshot('mission-settings');
    assert.equal((await h.telemetry()).playTime,open.playTime);

    await touch.tap(1050,177);
    await hasLabel('Включить музыку');
    let audio=await preferences();
    assert.equal(audio.music,false);
    assert.equal(audio.effects,true);
    assert.equal(audio.playing,false);
    assert.equal(audio.musicSaved,'1');
    await touch.tap(1050,177);
    await hasLabel('Отключить музыку');
    await touch.tap(1050,241);
    await hasLabel('Включить звуки');
    audio=await preferences();
    assert.equal(audio.music,true);
    assert.equal(audio.effects,false);
    assert.equal(audio.playing,true);
    assert.equal(audio.effectsSaved,'1');
    const emitted=await h.page.evaluate(()=>{
      const game=window.atlasGame, manager=game.getSoundManager();
      manager.setPlayedSoundsLogEnabled(true);
      game.atlasAudio.fx('collect');
      return manager.getPlayedSoundsLog();
    });
    assert.deepEqual(emitted,[]);
    await touch.tap(1050,241);
    await hasLabel('Отключить звуки');

    await touch.tap(1050,304);
    await hasLabel('Оконный режим');
    assert(await h.page.evaluate(()=>document.fullscreenElement===document.documentElement));
    await touch.tap(1050,304);
    await hasLabel('Полноэкранный режим');
    assert.equal(await h.page.evaluate(()=>Boolean(document.fullscreenElement)),false);
    assert.equal((await h.telemetry()).playTime,open.playTime);
    assert.equal((await h.telemetry()).totalPlayTime,open.totalPlayTime);
    await touch.tap(1230,46);
    await until(h.telemetry,t=>!t.settingsOpen && t.playTime>open.playTime,5000,'resume after closing settings');
    assert.equal((await h.telemetry()).robot.aim,null);
    h.finish();
    console.log('PASS gameplay settings pause, independent audio preferences, fullscreen, and safe dismissal');
  } finally { await h.page.close(); }
}

async function responsiveness(chrome,url) {
  const h=await harness(chrome,url,profiles.phone,100);
  try {
    const touch=await touchControls(h,'chromium');
    await h.activeScene('Splash');
    await touch.tap(640,446);
    await h.activeScene('Menu');
    await touch.tap(166,542);
    await h.activePlay('Planet');
    const start=await h.telemetry();
    const began=clock();
    await touch.point(410,550);
    await h.page.waitForTimeout(810);
    await touch.release();
    const elapsed=(clock()-began)/1000;
    const moving=await h.telemetry();
    assert(moving.robot.x-start.robot.x>=125,'The robot barely moved at low frame rate');
    assert((moving.playTime-start.playTime)/elapsed>=.72,'Scene clock slowed down');
    assert(distance(start.gun,moving.gun)>20,'The cannon patrol barely moved');
    assert.equal(moving.robot.aim,null);
    await h.page.waitForTimeout(280);
    assert(distance(moving.robot,(await h.telemetry()).robot)<.1,'Robot kept moving after release');

    await touch.point(67,475);
    await until(h.telemetry,t=>{
      assert(distance(t.robot,t.landing)>=54.8,'Robot crossed the ship collider');
      return t.robot.x<82;
    },6500,'single hold around the ship');
    await touch.release();

    const beforeBrief=(await h.telemetry()).robot;
    await touch.point(70,365);
    await h.page.waitForTimeout(70);
    await touch.release();
    const afterBrief=(await h.telemetry()).robot;
    assert(distance(beforeBrief,afterBrief)>1,'Brief touch disappeared between frames');
    assert.equal(afterBrief.aim,null);
    h.finish();
    console.log('PASS throttled frames, '+Math.round(moving.robot.x-start.robot.x)+
      ' px in '+elapsed.toFixed(2)+' s, ship detour, brief touch and release');
  } finally { await h.page.close(); }
}

// Measure the displayed sprite in CSS pixels using the renderer's current transform.
async function phoneScreenSpeed(chrome,url) {
  const h=await harness(chrome,url,{...profiles.phone,deviceScaleFactor:3},420);
  try {
    const touch=await touchControls(h,'chromium');
    await h.activeScene('Splash');
    await touch.tap(640,446);
    await h.activeScene('Menu');
    await touch.tap(166,542);
    await h.activePlay('Planet');
    const rendered=()=>h.page.evaluate(()=>{
      const game=window.atlasGame;
      const sprite=game.getSceneStack().getCurrentScene().getObjects('Robot')[0].getRendererObject();
      const bounds=sprite.getBounds();
      const renderer=game.getRenderer().getPIXIRenderer();
      const field=renderer.view.getBoundingClientRect();
      return {x:field.left+(bounds.x+bounds.width/2)*field.width/renderer.screen.width,
        width:field.width,version:gdjs.projectData.properties.version};
    });
    const start=(await h.telemetry()).robot;
    const before=await rendered();
    const project=JSON.parse(fs.readFileSync(path.join(root,'UknownPlanet.json'),'utf8'));
    assert.equal(before.version,project.properties.version);
    await h.page.evaluate(()=>{
      window.addEventListener('pointerdown',()=>{window.holdStart=performance.now();},{capture:true,once:true});
      window.addEventListener('pointerup',()=>{window.holdEnd=performance.now();},{capture:true,once:true});
    });
    await touch.point(718,526);
    await h.page.waitForTimeout(680);
    await touch.release();
    const stopped=(await h.telemetry()).robot;
    // A released pointer may land between draws; wait for the engine to show its final position.
    const next=await until(rendered,p=>Math.abs((p.x-before.x)*1280/before.width-(stopped.x-start.x))<2,
      4000,'rendered sprite after release');
    const held=await h.page.evaluate(()=>(window.holdEnd-window.holdStart)/1000);
    const pixels=next.x-before.x;
    const share=pixels/before.width;
    const speed=(await h.telemetry()).runSpeed;
    const expected=Math.min(.36,Math.max(0,held-.10)*speed/1280);
    assert(share>=expected*.90,'Touch moved the visible robot only '+pixels+' CSS pixels in '+held+' seconds');
    await h.page.waitForTimeout(530);
    assert(Math.abs((await rendered()).x-next.x)<1,'Visible robot slid after release');
    await touch.point(start.x,start.y);
    await until(h.telemetry,t=>distance(t.robot,start)<3,4500,'return to the spawn');
    await touch.release();
    const cell={x:596,y:151};
    await touch.point(cell.x,cell.y);
    const arrived=await until(h.telemetry,t=>{
      assert(t.obstacles.every(o=>distance(t.robot,o)>=o.r+15.99),'Robot entered a solid obstacle');
      return distance(t.robot,cell)<3 && t.robot.speed===0;
    },5500,'stationary touch beyond the central rocks');
    await touch.release();
    assert.equal(arrived.robot.speed,0);
    assert.notEqual(arrived.carriedCell,null);
    assert.equal(arrived.collected,0);
    h.finish();
    console.log('PASS single stationary touch from the ship through the rocks to the northern cell');
    console.log('PASS v'+next.version+', DPR 3, frames 420+ ms apart: '+Math.round(pixels)+
      ' CSS px / '+Math.round(before.width)+' px = '+Math.round(100*share)+'% of field width in '+
      held.toFixed(2)+' s of stationary touch; sprite stopped on release');
  } finally { await h.page.close(); }
}

async function contactDamage(chrome,url) {
  for (const [enemy,source] of [['gun','gunnerContact'],['blade','duelistContact']]) {
    const h=await harness(chrome,url,profiles.phone);
    try {
      const touch=await touchControls(h,'chromium');
      await h.activeScene('Splash');
      await touch.tap(640,446);
      await h.activeScene('Menu');
      // Hold the enemies still and delay weapon attacks to isolate body contact.
      await h.page.evaluate(()=>{
        const vars=window.atlasGame.getVariables();
        vars.get('StartLevel').setNumber(1);
        for (const name of ['GunnerPatrolSpeed','DuelistPatrolSpeed','DuelistChaseSpeed'])
          vars.get(name).setNumber(0);
        for (const name of ['GunnerAimTime','DuelistWindupTime'])
          vars.get(name).setNumber(60);
      });
      await touch.tap(166,542);
      await h.activePlay('Planet');
      const target=(await h.telemetry())[enemy];
      await touch.point(target.x,target.y);
      const first=await until(h.telemetry,t=>t.damageCount>0,12000,source+' initial hit');
      assert.equal(first.lastDamage.source,source);
      assert.equal(first.energy,80);
      const second=await until(h.telemetry,t=>t.damageCount>1,3500,source+' sustained contact');
      assert.equal(second.energy,60);
      assert.equal(second.lastDamage.source,source);
      const interval=second.lastDamage.time-first.lastDamage.time;
      assert(interval>=1.5-1e-6 && interval<1.52,'Protection interval '+interval);
      if (enemy==='gun') {
        await touch.point(target.x,target.y-70);
        await until(h.telemetry,t=>distance(t.robot,target)>55,2000,'move out of contact');
        await touch.release();
        await until(h.telemetry,t=>t.robot.invincible===0,3500,'contact protection expires');
        assert.equal((await h.telemetry()).energy,60);
      } else {
        const lost=await until(h.telemetry,t=>t.result==='lost',8500,'defeat from contact');
        assert.equal(lost.lastDamage.source,source);
        assert.equal(lost.damageCount,5);
        assert.equal(lost.energy,0);
        await touch.release();
        await touch.tap(460,498);
        const retry=await h.activePlay('Planet');
        assert.equal(retry.energy,100);
        assert.equal(retry.totalPlayTime,lost.totalPlayTime+retry.playTime);
      }
      h.finish();
      console.log('PASS '+source+' costs 20 energy, repeat interval '+interval.toFixed(3)+' s');
    } finally { await h.page.close(); }
  }
}

async function phoneRun(chrome,url,combatOnly=false) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    await h.activeScene('Splash');
    await h.page.evaluate(()=>window.atlasGame.getSoundManager().setPlayedSoundsLogEnabled(true));
    if (!combatOnly) {
      await h.page.waitForTimeout(790);
      await h.screenshot('phone-splash');
    }
    const touch=await touchControls(h,'chromium');
    const beforeSkip=clock();
    await touch.tap(640,446);
    await h.activeScene('Menu');
    assert(clock()-beforeSkip<1600,'Touch skip');
    if (!combatOnly) await h.screenshot('phone-menu');
    await touch.tap(1154,74);
    const audio=()=>h.page.evaluate(()=>{
      const g=window.atlasGame;
      return {enabled:g.atlasAudio.enabled,unlocked:g.atlasAudio.unlocked,
        volume:g.getSoundManager().getGlobalVolume(),
        playing:g.getSoundManager().getSoundOnChannel(0)?.playing(),
        context:Howler.ctx?.state};
    });
    assert.equal((await audio()).enabled,false);
    assert.equal((await audio()).volume,0);
    await touch.tap(1154,74);
    await until(audio,a=>a.enabled && a.unlocked && a.playing && a.context==='running',5500,'music playing');
    if (combatOnly) await h.page.evaluate(()=>{
      const vars=window.atlasGame.getVariables();
      vars.get('GunnerAimTime').setNumber(1.15);
      vars.get('DuelistWindupTime').setNumber(.96);
    });
    await touch.tap(166,542);
    await h.activePlay('Planet');
    assert.equal((await h.telemetry()).cells.length,10);
    assert.equal((await h.telemetry()).heals.length,2);
    if (!combatOnly) {
      await h.screenshot('phone-planet');
      const start=(await h.telemetry()).robot;
      await touch.point(296,43);
      await h.page.waitForTimeout(245);
      await touch.release();
      assert(distance(start,(await h.telemetry()).robot)<.1,'HUD touch moved the robot');
      await touch.point(289,550);
      await until(h.telemetry,t=>t.robot.x-start.x>22,4500,'hold-to-move');
      await touch.point(274,516);
      await until(h.telemetry,t=>t.robot.y<533,4500,'drag to new target');
      await touch.release();
      const stopped=(await h.telemetry()).robot;
      await h.page.waitForTimeout(460);
      assert(distance(stopped,(await h.telemetry()).robot)<.1,'Robot moved after release');
      assert.equal((await h.telemetry()).energy,100);
      await touch.point(159,519);
      await until(h.telemetry,t=>t.robot.x<227,4000,'ship collision approach');
      await h.page.waitForTimeout(810);
      const block=await h.telemetry();
      assert(distance(block.robot,block.landing)>=54.8,'Robot penetrated the ship');
      await touch.cancel();
      assert.equal((await h.telemetry()).robot.aim,null);
      await touch.point(249,556);
      await until(h.telemetry,t=>t.robot.x>243,4500,'move away from ship');
      await moveTo(h,touch,toPoint(223,622),7);
      await touch.point(39,628);
      await until(h.telemetry,t=>t.robot.x<53,14000,'field border');
      await h.page.waitForTimeout(220);
      const border=await h.telemetry();
      assert(border.robot.x>=44,'robot crossed left boundary');
      await touch.release();
      console.log('PASS touch press, drag, release and cancel; HUD isolation and collisions; music and mute');

      await require('./levels.cjs').checkCrystalDelivery(h,touch,{until,moveTo});
      h.finish();
      return;
    }

    // Approach the cannon from the north where its line of sight remains clear.
    for (const [x,y] of [[280,485],[282,365],[222,314],[218,218],[390,194],[561,178],[661,115],[759,115],[886,141]]) {
      await moveTo(h,touch,toPoint(x,y));
    }
    await touch.release();
    async function moveAsideDuringWarning(enemy, destination, readyTime) {
      const warned=await until(h.telemetry,t=>t[enemy].phase==='warn' && t[enemy].until>readyTime,
        35000,enemy+' warning');
      await touch.point(destination.x,destination.y);
      if (enemy==='blade') await h.screenshot('09-sword-warning');
      const after=await until(h.telemetry,t=>t[enemy].phase==='cool' &&
        t.playTime>warned.playTime+1.15,16000,enemy+' dodge');
      await touch.release();
      assert.equal(after.damageCount,warned.damageCount,enemy+' dodge registered damage');
      return after;
    }

    await moveAsideDuringWarning('gun',toPoint(812,141),.88);
    await moveTo(h,touch,toPoint(886,141));
    await touch.release();
    const beforeHit=await h.telemetry();
    const hit=await until(h.telemetry,t=>t.damageCount>beforeHit.damageCount &&
      t.lastDamage?.source==='cannon',30000,'cannon contact',14);
    assert.equal(hit.energy,beforeHit.energy-20);
    const protection=hit.robot.invincible+hit.playTime-hit.lastDamage.time;
    assert(Math.abs(protection-1.5)<.02,'Expected 1.5 s protection after cannon');
    await h.screenshot('08-cannon-damage');
    const after=await until(h.telemetry,t=>t.robot.invincible===0,15000,'protection expires');
    assert.equal(after.energy,hit.energy);
    assert(after.playTime>=hit.lastDamage.time+1.5);

    // Sweep through the battery near the cannon, then encounter the second alien on its lower side.
    await moveTo(h,touch,toPoint(906,315),18);
    await touch.release();
    const recharge=await h.telemetry();
    assert(recharge.heals[1].collected);
    assert.equal(recharge.energy,hit.energy+20-(recharge.damageCount-hit.damageCount)*20);
    await moveTo(h,touch,toPoint(770,526),9);
    await touch.release();
    await moveAsideDuringWarning('blade',toPoint(786,611),.72);
    await moveTo(h,touch,toPoint(770,526),9);
    await touch.release();
    const beforeSlash=await h.telemetry();
    const slash=await until(h.telemetry,t=>t.damageCount>beforeSlash.damageCount &&
      t.lastDamage?.source==='sword',30000,'sword contact',14);
    assert.equal(slash.energy,beforeSlash.energy-20);
    const swordProtection=slash.robot.invincible+slash.playTime-slash.lastDamage.time;
    assert(Math.abs(swordProtection-1.5)<.02,'Expected 1.5 s protection after sword');
    await moveTo(h,touch,toPoint(372,522),18);
    await touch.release();
    const recharge2=await h.telemetry();
    assert(recharge2.heals[0].collected);
    assert.equal(recharge2.energy,slash.energy+20-(recharge2.damageCount-slash.damageCount)*20);
    console.log('PASS both attacks can be dodged; cannon and sword damage, 20% heals and protection');

    await moveTo(h,touch,toPoint(770,526),7);
    await touch.release();
    const lost=await until(h.telemetry,t=>t.result==='lost',95000,'defeat near the duelist');
    assert.equal(lost.energy,0);
    assert(['sword','duelistContact'].includes(lost.lastDamage.source));
    await h.screenshot('10-defeat');
    await touch.tap(460,498);
    await until(h.telemetry,t=>t.mode==='play' && t.energy===100 && t.playTime<1,15000,'replay after defeat');
    await touch.point(803,504);
    await touch.release();
    assert.equal((await h.telemetry()).robot.aim,null);
    const soundNames=await h.page.evaluate(()=>window.atlasGame.getSoundManager().getPlayedSoundsLog()
      .map(item=>item.soundName.split('/').pop().replace('.wav','')));
    for (const effect of ['warning','cannon','sword','hit','heal','failure']) assert(soundNames.includes(effect),effect);
    h.finish();
    console.log('PASS defeat from normal AI, restart after defeat, combat sounds and local-only requests');
  } catch (error) {
    console.error('Browser errors:',h.problems);
    console.error('Final telemetry:',await h.telemetry().catch(()=>null));
    fs.mkdirSync(path.join(root,'.work'),{recursive:true});
    await h.page.screenshot({path:path.join(root,'.work','failure-debug.png')}).catch(()=>{});
    throw error;
  } finally { await h.page.close(); }
}

async function leaveMission(chrome,url) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    await h.activeScene('Splash');
    const touch=await touchControls(h,'chromium');
    await touch.tap(640,440);
    await h.activeScene('Menu');
    await touch.tap(175,542);
    await h.activePlay('Planet');
    await moveTo(h,touch,toPoint(803,503),8);
    await touch.release();
    await until(h.telemetry,t=>t.result==='lost',95000,'defeat before menu');
    await touch.tap(795,494);
    await h.activeScene('Menu');
    await touch.tap(175,542);
    await h.activePlay('Planet');
    const fresh=await h.telemetry();
    assert.equal(fresh.energy,100);
    assert.equal(fresh.collected,0);
    assert.equal(fresh.ship.animation,'Damaged');
    h.finish();
    console.log('PASS return to menu from defeat and clean mission from the Start button');
  } finally { await h.page.close(); }
}

async function desktopShots(chrome,url) {
  const h=await harness(chrome,url,{viewport:{width:1280,height:720}});
  try {
    await h.activeScene('Splash');
    await h.page.waitForTimeout(750);
    await h.screenshot('01-splash');
    await h.activeScene('Menu');
    await h.screenshot('02-menu');
    await h.page.mouse.click(185,542);
    await h.activePlay('Planet');
    await h.screenshot('03-planet');
    h.finish();
    console.log('PASS desktop mouse and screenshots at 1280×720');
  } finally { await h.page.close(); }
}

async function otherBrowser(engine,name,url) {
  const browser=await engine.launch({headless:true,
    ...(name==='firefox' ? {firefoxUserPrefs:{'webgl.force-enabled':true}} : {})});
  try {
    const context=name==='webkit' ? profiles.tablet : {viewport:{width:920,height:540}};
    const h=await harness(browser,url,context);
    try {
      await h.activeScene('Splash');
      if (name==='webkit') {
        const touch=await touchControls(h,name);
        await touch.tap(640,440);
        await h.activeScene('Menu');
        await touch.tap(180,542);
      } else {
        await h.activeScene('Menu');
        const r=await h.rect();
        await h.page.mouse.click(r.x+r.width*180/1280,r.y+r.height*542/720);
      }
      await h.activePlay('Planet');
      const r=await h.rect();
      const before=(await h.telemetry()).robot;
      await h.page.mouse.move(r.x+r.width*303/1280,r.y+r.height*550/720);
      await h.page.mouse.down();
      await until(h.telemetry,t=>t.robot.x>before.x+25,8500,'movement '+name);
      await h.page.mouse.up();
      await h.screenshot('browser-'+name);
      h.finish();
      console.log('PASS '+name+' '+browser.version()+' startup, menu, scaled canvas and movement');
    } finally { await h.page.close(); }
  } finally { await browser.close(); }
}

(async()=>{
  const {server,url}=await serve();
  const requested=process.argv.slice(2);
  const all=requested.length===0;
  try {
    const chromeOptions={executablePath:process.env.ATLAS_CHROME || '/opt/google/chrome/chrome',
      args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
        ...(process.env.ATLAS_WEBGL1 ? ['--disable-webgl2'] : [])]};
    if (all || requested.includes('audio')) {
      const browser=await chromium.launch({...chromeOptions,
        args:[...chromeOptions.args,'--autoplay-policy=no-user-gesture-required']});
      try { await musicAutoplay(browser,url); }
      finally { await browser.close(); }
    }
    if (all || ['phone','sizes','combat','contact','desktop','menu','audio','settings','movement','levels','meteors','third','startLevel','previewStart'].some(name=>requested.includes(name))) {
      const browser=await chromium.launch(chromeOptions);
      try {
        console.log('Chrome '+browser.version());
        if (all || requested.includes('movement')) {
          await responsiveness(browser,url);
          await phoneScreenSpeed(browser,url);
        }
        if (all || requested.includes('sizes')) {
          await portraitAndTablet(browser,url);
          await fullscreenMenu(browser,url);
        }
        if (all || requested.includes('phone')) await phoneRun(browser,url);
        if (all || requested.includes('combat')) await phoneRun(browser,url,true);
        if (all || requested.includes('contact')) await contactDamage(browser,url);
        if (all || requested.includes('menu')) await leaveMission(browser,url);
        if (all || requested.includes('audio')) await musicStartup(browser,url);
        if (all || requested.includes('settings')) await missionSettings(browser,url);
        if (requested.includes('desktop')) await desktopShots(browser,url);
        const levelTests = require('./levels.cjs');
        const helpers = {harness,until,touchControls,moveTo,checkFittedField,profiles,distance};
        for (const name of ['levels','meteors','third','startLevel','previewStart']) {
          if (requested.includes(name) || (all && name!=='third')) await levelTests[name](browser,url,helpers);
        }
      } finally { await browser.close(); }
    }
    if (all || requested.includes('firefox')) await otherBrowser(firefox,'firefox',url);
    if (all || requested.includes('webkit')) await otherBrowser(webkit,'webkit',url);
  } finally { server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
