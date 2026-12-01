const assert = require('node:assert/strict');

async function openMenu(h,touch) {
  await h.activeScene('Splash');
  await touch.tap(640,445);
  await h.activeScene('Menu');
  await h.page.evaluate(()=>window.atlasGame.getSoundManager().setPlayedSoundsLogEnabled(true));
}

const globalValue = (h,name) => h.page.evaluate(key=>window.atlasGame.getVariables().get(key).toJSObject(),name);

async function title(h,number) {
  const caption = await h.page.evaluate(number=>{
    const scene=window.atlasGame.getSceneStack().getCurrentScene();
    const front=scene.getLayer('Interface').getRendererObject();
    return front.children.flatMap(child=>child.children || []).some(child=>child.text==='УРОВЕНЬ '+number);
  },number);
  assert(caption,'Visible level title '+number);
}

async function checkLevelLaunch(h,touch,setting,name,number) {
  await openMenu(h,touch);
  await h.page.evaluate(value=>{
    window.atlasGame.getVariables().get('StartLevel').setNumber(value);
  },setting);
  await touch.tap(170,540);
  await h.activeScene(name);
  await title(h,number);
  const state=await h.activePlay(name);
  assert.equal(state.level,number);
  assert.equal(await globalValue(h,'CurrentLevel'),number);
  assert.equal(state.energy,100);
  assert.equal(state.collected,0);
  h.finish();
}

async function startLevel(chrome,url,{harness,touchControls,profiles}) {
  for (const [setting,name,number] of [
    [1,'Planet',1], [2,'MeteorField',2], [3,'EmeraldCanyon',3], [4,'Planet',1], [1.5,'Planet',1]
  ]) {
    const h=await harness(chrome,url,profiles.phone);
    try {
      const touch=await touchControls(h,'chromium');
      await checkLevelLaunch(h,touch,setting,name,number);
    } finally { await h.page.close(); }
  }
  console.log('PASS StartLevel 1–3 and fallback for invalid level numbers');
}

async function previewStart(chrome,url,{harness,touchControls,profiles}) {
  for (const [editorScene,setting,expectedScene] of [
    ['MeteorField',1,'Planet'], ['MeteorField',2,'MeteorField'], ['Menu',2,'MeteorField']
  ]) {
    const options={isPreview:true,initialRuntimeGameStatus:{sceneName:editorScene}};
    const h=await harness(chrome,url,profiles.phone,0,options);
    try {
      const touch=await touchControls(h,'chromium');
      await checkLevelLaunch(h,touch,setting,expectedScene,setting);
    } finally { await h.page.close(); }
  }
  console.log('PASS Preview from a selected scene opens the splash and menu, then follows StartLevel');
}

const crystalDisplay = h => h.page.evaluate(()=>{
  const scene=window.atlasGame.getSceneStack().getCurrentScene();
  const robot=scene.getObjects('Robot')[0];
  const cells=scene.getObjects('Cell');
  const carried=cells.find(cell=>cell.getLayer()==='AirFX');
  const texts=scene.getLayer('Interface').getRendererObject().children.map(child=>child.text);
  return {
    count:texts.find(text=>/^\d+ \/ \d+$/.test(text)),
    remaining:cells.length,
    carried:carried && {
      animation:carried.getAnimationName(),
      size:carried.getWidth(),
      groundSize:cells.find(cell=>cell!==carried).getWidth(),
      x:carried.getCenterXInScene(), y:carried.getCenterYInScene(),
      headY:robot.getCenterYInScene()-robot.getHeight()/2
    }
  };
});

async function checkCrystalDelivery(h,touch,{until,moveTo}) {
  const start=await h.telemetry();
  await moveTo(h,touch,start.cells[0]);
  await touch.release();
  const pickedUp=await until(h.telemetry,t=>t.carriedCell===0,4000,'first crystal pickup');
  assert.equal(pickedUp.collected,0);
  assert.equal(pickedUp.cells[0].collected,false);
  const display=await until(()=>crystalDisplay(h),state=>state.carried,4000,'crystal carried above Robo');
  assert.equal(display.count,'00 / 10');
  assert.equal(display.remaining,10);
  assert.equal(display.carried.animation,start.crystalAnimation);
  assert(display.carried.size<display.carried.groundSize);
  assert(Math.abs(display.carried.x-pickedUp.robot.x)<3 && display.carried.y<display.carried.headY);

  await moveTo(h,touch,start.cells[1]);
  await touch.release();
  const nearSecond=await h.telemetry();
  assert.equal(nearSecond.carriedCell,0);
  assert.equal(nearSecond.collected,0);
  assert.equal((await crystalDisplay(h)).remaining,10);
  await deliverCrystal(h,touch,until,start.landing,1);
  const delivered=await h.telemetry();
  assert.equal(delivered.carriedCell,null);
  assert(delivered.cells[0].collected);
  assert(!delivered.cells[1].collected);
  const after=await until(()=>crystalDisplay(h),state=>state.count==='01 / 10',4000,'delivery on the HUD');
  assert.equal(after.carried,undefined);
  assert.equal(after.remaining,9);
  await h.page.waitForTimeout(150);
  assert.equal((await h.telemetry()).collected,1);
  console.log('PASS '+start.crystalAnimation+' crystal is carried at reduced size, only one at a time, and counted once at the ship');
}

async function deliverCrystal(h,touch,until,landing,total) {
  await touch.point(landing.x,landing.y);
  const state=await until(h.telemetry,t=>t.collected===total,12000,'delivery '+total);
  assert.equal(state.carriedCell,null);
  await touch.release();
  return state;
}

async function deliverRemaining(h,touch,until) {
  await h.page.evaluate(()=>window.atlasGame.getSceneStack().getCurrentScene().getTimeManager().setTimeScale(2));
  let state=await h.telemetry();
  const total=state.cells.length;
  for (let count=state.collected+1; count<=total; count++) {
    const target=state.cells.find(cell=>!cell.collected);
    await touch.point(target.x,target.y);
    await until(h.telemetry,t=>t.carriedCell!==null,12000,'pickup '+count);
    state=await deliverCrystal(h,touch,until,state.landing,count);
  }
  return state;
}

async function levels(chrome,url,helpers) {
  const {harness,until,touchControls,checkFittedField,profiles,distance} = helpers;
  const h=await harness(chrome,url,{...profiles.phone,viewport:{width:800,height:400}});
  try {
    const touch=await touchControls(h,'chromium');
    await openMenu(h,touch);
    assert.equal(await globalValue(h,'TotalLevels'),3);
    const registry=await globalValue(h,'Levels');
    assert.equal(registry[2].MeteorSettings.Enabled,true);
    // Keep progression deterministic across thirty deliveries. Combat and impacts have dedicated tests.
    await h.page.evaluate(()=>{
      const vars=window.atlasGame.getVariables();
      vars.get('StartLevel').setNumber(1);
      for (const name of ['GunnerPatrolSpeed','DuelistPatrolSpeed','DuelistChaseSpeed']) vars.get(name).setNumber(0);
      vars.get('GunnerAimTime').setNumber(120);
      vars.get('DuelistWindupTime').setNumber(120);
      const levels=vars.get('Levels');
      levels.getChildAt(1).getChild('Gameplay').fromJSObject({GunnerAimTime:120,DuelistWindupTime:120});
      for (const index of [0,1]) levels.getChildAt(index).getChild('MeteorSettings').getChild('Enabled').setBoolean(false);
      const third=levels.getChildAt(2).getChild('MeteorSettings');
      for (const name of ['SpawnIntervalMin','SpawnIntervalMax']) third.getChild(name).setNumber(120);
    });
    await touch.tap(170,540);
    await h.activeScene('Planet');
    const initial=await h.telemetry();
    assert.equal(initial.mode,'intro');
    assert.equal(initial.intro.duration,3);
    assert.equal(initial.totalPlayTime,0);
    await title(h,1);
    await touch.point(460,520);
    const frozen=await until(h.telemetry,t=>t.intro.elapsed>=.8,5500,'intro running');
    for (const key of ['robot','gun','blade','energy','collected','playTime','totalPlayTime']) assert.deepEqual(frozen[key],initial[key]);
    const first=await h.activePlay('Planet');
    assert.equal(first.intro.elapsed,3);
    assert.equal(await globalValue(h,'CurrentLevel'),1);
    assert.equal(first.energy,100);
    assert.equal(first.collected,0);
    assert.equal(first.crystalAnimation,'Default');
    assert.equal(first.meteors,null);
    assert(distance(first.robot,initial.robot)<.1,'Touch from the title initiated a move');
    await touch.release();
    await checkFittedField(h);
    await checkCrystalDelivery(h,touch,helpers);
    const firstFinish=await deliverRemaining(h,touch,until);
    await h.activeScene('MeteorField');
    const second=await h.telemetry();
    await title(h,2);
    assert.equal(second.mode,'intro');
    assert.equal(second.totalPlayTime,firstFinish.playTime);
    assert.equal(second.level,2);
    assert.equal(second.totalLevels,3);
    assert.equal(await globalValue(h,'CurrentLevel'),2);
    assert.equal(second.energy,100);
    assert.equal(second.collected,0);
    assert.equal(second.carriedCell,null);
    assert.equal(second.ship.animation,'Damaged');
    assert.notDeepEqual(second.obstacles,first.obstacles);
    assert.notDeepEqual(second.cells,first.cells);
    assert.equal(second.crystalAnimation,'Ruby');
    assert.equal(second.meteors,null);
    assert.equal(await h.page.evaluate(()=>window.atlasGame.getSceneStack().getCurrentScene()
      .getObjects('Cell')[0].getAnimationName()),'Ruby');
    await h.screenshot('level-2-intro');
    await h.activePlay('MeteorField');
    await checkCrystalDelivery(h,touch,helpers);
    const secondFinish=await deliverRemaining(h,touch,until);
    await h.activeScene('EmeraldCanyon');
    await title(h,3);
    const third=await h.activePlay('EmeraldCanyon');
    const previousPlayTime=firstFinish.playTime+secondFinish.playTime;
    assert.equal(third.totalPlayTime,previousPlayTime+third.playTime);
    assert.equal(third.collected,0);
    assert.equal(third.carriedCell,null);
    assert.equal(third.crystalAnimation,'Emerald');
    assert.equal(third.meteors.settings.radius,registry[2].MeteorSettings.BlastRadius);
    assert.notDeepEqual(third.obstacles,second.obstacles);
    assert.notDeepEqual(third.cells,second.cells);
    await h.screenshot('level-3-emerald-canyon');
    await checkCrystalDelivery(h,touch,helpers);
    await deliverRemaining(h,touch,until);
    const repair=await until(h.telemetry,t=>t.mode==='repair' || t.result==='won',9000,'final repair');
    assert.equal(repair.collected,10);
    assert(repair.cells.every(cell=>cell.collected));
    assert.equal(repair.carriedCell,null);
    assert.deepEqual(repair.meteors.attacks,[]);
    await until(h.telemetry,t=>t.ship.animation==='Ready' && t.ship.y<t.landing.y-9,14000,'takeoff');
    const won=await until(h.telemetry,t=>t.result==='won',15000,'victory');
    assert.equal(won.level,3);
    assert.equal(won.totalPlayTime,previousPlayTime+repair.playTime);
    const resultStats=await h.page.evaluate(()=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const front=scene.getLayer('Interface').getRendererObject();
      const panel=front.children.find(child=>child.children.some(item=>item.text==='Миссия выполнена!'));
      return panel.children.map(child=>child.text).filter(text=>/^(ВРЕМЯ ПРОХОЖДЕНИЯ|КРИСТАЛЛЫ|ЭНЕРГИЯ)/i.test(text));
    });
    const seconds=Math.floor(won.totalPlayTime);
    assert.deepEqual(resultStats,[`ВРЕМЯ ПРОХОЖДЕНИЯ  ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`]);
    await h.screenshot('level-3-victory');
    await touch.tap(455,495);
    await h.activeScene('Planet');
    const fresh=await h.telemetry();
    assert.equal(fresh.level,1);
    assert.equal(fresh.energy,100);
    assert.equal(fresh.collected,0);
    assert.equal(fresh.carriedCell,null);
    assert.equal(fresh.totalPlayTime,0);
    assert.equal(await globalValue(h,'CurrentLevel'),1);
    const sounds=await h.page.evaluate(()=>window.atlasGame.getSoundManager().getPlayedSoundsLog()
      .map(item=>item.soundName.split('/').pop().replace('.wav','')));
    for (const sound of ['ui','low_orbit','collect','repair','launch','success']) assert(sounds.includes(sound),sound);
    h.finish();
    console.log('PASS all three levels, combined victory time, takeoff and replay');
  } catch (error) {
    console.error('Level telemetry',await h.telemetry().catch(()=>null),h.problems);
    throw error;
  } finally { await h.page.close(); }
}

async function openMeteor(h,touch,options={}) {
  await openMenu(h,touch);
  await h.page.evaluate(options=>{
    const game=window.atlasGame;
    const vars=game.getVariables();
    for (const name of ['GunnerPatrolSpeed','DuelistPatrolSpeed','DuelistChaseSpeed']) vars.get(name).setNumber(0);
    const levels=vars.get('Levels');
    const level=levels.getChildAt(1);
    level.getChild('Gameplay').fromJSObject({GunnerAimTime:60,DuelistWindupTime:60});
    const meteor=level.getChild('MeteorSettings');
    meteor.getChild('Enabled').setBoolean(true);
    for (const [name,value] of Object.entries(options)) meteor.getChild(name).setNumber(value);
    game.atlasInput.handler.cancel();
    game.getSceneStack().getCurrentScene().atlasDestination='MeteorField';
    Math.random=()=>.10;
  },options);
  return h.activePlay('MeteorField');
}

async function checkMeteorVisuals(chrome,url,{harness,until,touchControls,moveTo,checkFittedField,profiles,distance}) {
  const h=await harness(chrome,url,{...profiles.tablet,deviceScaleFactor:1});
  try {
    const touch=await touchControls(h,'chromium');
    // Keep an explosion alive longer than the 1.5-second immunity window.
    const first=await openMeteor(h,touch,{BlastRadius:90,MaxSimultaneousMeteors:2,
      ExplosionDuration:2.1,SpawnIntervalMin:4.25,SpawnIntervalMax:4.25});
    assert.equal(first.meteors.settings.radius,90);
    assert.equal(first.meteors.settings.limit,2);
    await checkFittedField(h);
    await moveTo(h,touch,{x:650,y:520});
    await touch.release();
    assert.equal((await h.telemetry()).meteors.attacks.length,0);
    const read = async () => (await h.telemetry()).meteors.attacks;
    const [warning]=await until(read,a=>a.length===1 && a[0].phase==='warning',14000,'first meteor warning',25);
    assert(warning.warning);
    assert(distance((await h.telemetry()).robot,warning)<90);

    const isHidden=await h.page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));
      return document.hidden;
    });
    assert(isHidden);
    const before=await h.telemetry();
    await h.screenshot('level-2-meteor-warning');
    await h.page.waitForTimeout(700);
    const after=await h.telemetry();
    assert.equal(after.playTime,before.playTime);
    assert.deepEqual(after.meteors.attacks,before.meteors.attacks);
    await h.page.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await moveTo(h,touch,{x:635,y:643});
    await touch.release();
    const {flight,image}=await until(()=>h.page.evaluate(id=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const flight=scene.atlas.getTelemetry().meteors.attacks.find(a=>a.id===id && a.phase==='flight');
      const texture=scene.getObjects('MeteorRock')[0]?.getRendererObject().texture;
      const source=texture?.baseTexture.resource?.source;
      const image=source ? {url:source.currentSrc || source.src,width:texture.width,height:texture.height} : null;
      if (flight && image) scene.getTimeManager().setTimeScale(0);
      return {flight,image};
    },warning.id),state=>Boolean(state.flight && state.image),8000,'visible flight',18);
    assert.equal(flight.id,warning.id);
    assert.equal(flight.x,warning.x);
    assert.equal(flight.y,warning.y);
    assert(flight.warning);
    assert(flight.head.x<flight.x && flight.head.y<flight.y);
    assert.deepEqual(image,{url:new URL('meteor.png',url).href,width:96,height:96});
    await h.screenshot('level-2-meteor-flight');
    assert.equal((await h.telemetry()).energy,100);
    await h.page.evaluate(()=>window.atlasGame.getSceneStack().getCurrentScene().getTimeManager().setTimeScale(1));
    const [explosion]=await until(read,a=>a[0]?.phase==='explosion',8000,'explosion',18);
    assert.equal(explosion.warning,false);
    assert.equal(explosion.head.x,warning.x);
    assert.equal(explosion.head.y,warning.y);
    const outside=await h.telemetry();
    assert(distance(outside.robot,warning)>90);
    assert.equal(outside.energy,100);
    assert.equal(outside.meteors.rocks,0);
    await moveTo(h,touch,{x:650,y:520});
    await touch.release();
    const [next]=await until(read,a=>a[0]?.phase==='warning' && a[0].id!==warning.id,14000,'second warning');
    assert(distance((await h.telemetry()).robot,next)<90);
    const atWarning=await h.telemetry();
    const hit=await until(h.telemetry,t=>t.damageCount===1,9000,'meteor damage',18);
    assert.equal(hit.lastDamage.source,'meteor');
    assert.equal(hit.energy,80);
    assert.equal(hit.meteors.attacks[0].phase,'explosion');
    assert(hit.robot.invincible>1.3);
    const afterHit=await until(h.telemetry,t=>t.meteors.attacks.length===0,7000,'explosion cleanup');
    assert.equal(afterHit.energy,80);
    assert.equal(afterHit.damageCount,1);
    assert.equal(afterHit.robot.invincible,0);
    assert.equal(afterHit.meteors.rocks,0);
    assert.equal(afterHit.collected,atWarning.collected);
    assert.deepEqual(afterHit.cells,atWarning.cells);
    assert.deepEqual(afterHit.heals,atWarning.heals);
    for (const enemy of ['gun','blade']) assert.equal(distance(afterHit[enemy],atWarning[enemy]),0);
    const sounds=await h.page.evaluate(()=>window.atlasGame.getSoundManager().getPlayedSoundsLog()
      .map(item=>item.soundName.split('/').pop().replace('.wav','')));
    for (const sound of ['meteor_approach','meteor_impact','hit']) assert(sounds.includes(sound),sound);
    h.finish();
    console.log('PASS tablet touch, safe start, frozen timers in background, warning radius, diagonal flight, impact centering, 20% hit, dodge and effect removal');
  } catch (error) {
    console.error('Meteor telemetry',await h.telemetry().catch(()=>null),h.problems);
    throw error;
  } finally { await h.page.close(); }
}

async function crowdedMeteors(chrome,url,{harness,until,touchControls,moveTo,profiles,distance}) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    const touch=await touchControls(h,'chromium');
    const fresh=await openMeteor(h,touch,{BlastRadius:90,MaxSimultaneousMeteors:2,
      ImpactDelay:1.04,WarningDuration:2,FlightDuration:.38,
      SpawnIntervalMin:.48,SpawnIntervalMax:.24,ExplosionDuration:-1});
    const settings=fresh.meteors.settings;
    assert.equal(settings.warning,1.04);
    assert.equal(settings.min,.24);
    assert.equal(settings.max,.48);
    assert.equal(settings.explosion,.5);
    await moveTo(h,touch,{x:779,y:508});
    await touch.release();
    const paired=await until(h.telemetry,t=>t.meteors.attacks.length===2,18000,'two independent warnings',20);
    const [first,second]=paired.meteors.attacks;
    assert(first.warning && second.warning);
    assert(first.age>second.age+.16);
    assert(distance(first,second)>settings.radius*2);
    assert(distance(first,paired.robot)<settings.radius);
    await h.page.evaluate(()=>{
      const atlas=window.atlasGame.getSceneStack().getCurrentScene().atlas;
      const tick=atlas.tick;
      window.atlasFrameSample={start:performance.now(),frames:0};
      atlas.tick=function(...args) {
        window.atlasFrameSample.frames++;
        return tick.apply(this,args);
      };
    });
    await until(h.telemetry,t=>t.meteors.attacks.some(a=>a.id===first.id && a.phase==='flight'),
      8000,'flight before the shield check',18);
    await touch.point(779,459);
    const contact=await until(h.telemetry,t=>t.damageCount===1,6500,'contact before impact',17);
    assert.equal(contact.lastDamage.source,'duelistContact');
    assert.equal(contact.energy,80);
    const impact=await until(h.telemetry,t=>{
      assert(t.meteors.attacks.length<=2);
      return t.meteors.attacks.some(a=>a.id===first.id && a.phase==='explosion');
    },8000,'impact while invincible',18);
    assert(distance(first,impact.robot)<settings.radius);
    assert(impact.robot.invincible>0);
    assert.equal(impact.damageCount,1);
    assert.equal(impact.energy,80);
    await touch.release();
    let peak=0;
    const defeat=await until(h.telemetry,t=>{
      peak=Math.max(peak,t.meteors.attacks.length);
      assert(t.meteors.attacks.length<=2);
      return t.result==='lost';
    },22000,'loss on level two',27);
    assert.equal(peak,2);
    const fps=await h.page.evaluate(()=>{
      const {start,frames}=window.atlasFrameSample;
      return frames*1000/(performance.now()-start);
    });
    console.log('Meteor stress run: '+fps.toFixed(1)+' fps in browser emulation');
    assert.equal(defeat.level,2);
    assert.equal(defeat.energy,0);
    assert.equal(defeat.meteors.rocks,0);
    assert.deepEqual(defeat.meteors.attacks,[]);
    await touch.tap(455,495);
    const retry=await until(h.telemetry,t=>t.mode==='intro',9000,'retry of the current level');
    assert.equal(retry.level,2);
    assert.equal(retry.energy,100);
    assert.equal(retry.collected,0);
    assert.equal(retry.playTime,0);
    assert.equal(retry.meteors.rocks,0);
    assert.deepEqual(retry.meteors.attacks,[]);
    await title(h,2);
    await h.activePlay('MeteorField');
    await touch.point(779,459);
    await until(h.telemetry,t=>t.result==='lost',26000,'second loss');
    await touch.release();
    await touch.tap(795,495);
    await h.activeScene('Menu');
    await touch.tap(175,542);
    await h.activeScene('Planet');
    assert.equal((await h.telemetry()).level,1);
    assert.equal((await h.telemetry()).meteors,null);
    h.finish();
    console.log('PASS independent warnings and shared cap, corrected invalid settings, invincibility, loss/retry cleanup and return to menu');
  } catch (error) {
    console.error('Crowded meteor telemetry',await h.telemetry().catch(()=>null),h.problems);
    throw error;
  } finally { await h.page.close(); }
}

async function denseMeteors(chrome,url,{harness,until,touchControls,moveTo,profiles}) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    const touch=await touchControls(h,'chromium');
    const initial=await openMeteor(h,touch,{BlastRadius:20,MaxSimultaneousMeteors:5,
      SpawnIntervalMin:.08,SpawnIntervalMax:.12});
    assert.equal(initial.meteors.settings.radius,20);
    assert.equal(initial.meteors.settings.limit,5);
    await h.page.evaluate(()=>{
      let seed=23;
      Math.random=()=>{
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return seed/4294967296;
      };
    });
    await moveTo(h,touch,{x:650,y:520});
    await touch.release();
    const renderState=()=>h.page.evaluate(()=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const storms=scene.atlas.getTelemetry().meteors;
      const circles=scene.getLayer('GroundFX').getRendererObject().children.flatMap(
        child=>(child.geometry?.graphicsData || []).map(data=>data.shape));
      const visibleRocks=scene.getObjects('MeteorRock').filter(rock=>{
        const x=rock.getCenterXInScene(), y=rock.getCenterYInScene();
        return rock.getRendererObject().visible && x>0 && x<1280 && y>0 && y<720;
      }).length;
      const warnings=storms?.attacks.filter(attack=>attack.warning) || [];
      const correctCircles=warnings.filter(attack=>circles.some(circle=>
        circle.x===attack.x && circle.y===attack.y && circle.radius===20)).length;
      return {visibleRocks,rocks:storms?.rocks ?? 0,active:storms?.attacks.length ?? 0,correctCircles,
        radiusMarks:circles.filter(circle=>circle.radius===20).length};
    });
    await until(renderState,state=>{
      assert(state.active<=5);
      return state.visibleRocks===5 && state.correctCircles===5;
    },14000,'five visible meteors with 20-pixel warning circles',16);

    const paused=await h.page.evaluate(()=>{
      const game=window.atlasGame;
      const settings=game.getVariables().get('Levels').getChildAt(1).getChild('MeteorSettings');
      settings.getChild('Enabled').setBoolean(false);
      return game.getSceneStack().getCurrentScene().atlas.getTelemetry();
    });
    await until(renderState,state=>state.rocks===0 && state.visibleRocks===0 && state.radiusMarks===0 && state.active===0,
      3000,'clear active meteors and warnings when disabled');
    const stopped=await until(h.telemetry,t=>t.playTime>=paused.playTime+1.6,6500,'disabled beyond pending impacts');
    assert.equal(stopped.meteors,null);
    assert.equal(stopped.damageCount,paused.damageCount);

    await h.page.evaluate(()=>{
      const levels=window.atlasGame.getVariables().get('Levels');
      const settings=levels.getChildAt(1).getChild('MeteorSettings');
      settings.getChild('BlastRadius').setNumber(26);
      settings.getChild('Enabled').setBoolean(true);
    });
    const resumed=await until(h.telemetry,t=>t.meteors?.attacks.length>0,10000,'resume after enabling');
    assert.equal(resumed.meteors.settings.radius,26);
    assert.equal((await globalValue(h,'Levels'))[0].MeteorSettings.Enabled,false);
    h.finish();
    console.log('PASS five visible meteors; warning circles use BlastRadius; live disable cancels pending impacts and enable restarts');
  } finally { await h.page.close(); }
}

async function third(chrome,url,{harness,until,touchControls,profiles}) {
  const h=await harness(chrome,url,profiles.phone);
  try {
    const touch=await touchControls(h,'chromium');
    await checkLevelLaunch(h,touch,3,'EmeraldCanyon',3);
    const state=await h.telemetry();
    assert.equal(state.crystalAnimation,'Emerald');
    assert.equal(state.cells.length,10);
    assert.equal(state.meteors.settings.radius,45);
    assert.equal(state.meteors.settings.limit,7);
    assert.equal(state.meteors.settings.min,.04);
    assert.equal(state.meteors.settings.max,.06);
    const textures=await h.page.evaluate(()=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const image=obj=>obj.getRendererObject().texture.baseTexture.resource.source.src;
      return {cells:scene.getObjects('Cell').map(image),backdrop:image(scene.getObjects('Backdrop')[0])};
    });
    assert(textures.cells.every(url=>url.endsWith('/cell_emerald.png')));
    assert(textures.backdrop.endsWith('/field_emerald.png'));
    const meteorFlight=()=>h.page.evaluate(()=>{
      const scene=window.atlasGame.getSceneStack().getCurrentScene();
      const active=scene.atlas.getTelemetry().meteors.attacks.length;
      const visible=scene.getObjects('MeteorRock').filter(rock=>{
        const x=rock.getCenterXInScene(), y=rock.getCenterYInScene();
        return rock.getRendererObject().visible && x>0 && x<1280 && y>0 && y<720;
      }).length;
      return {active,visible};
    });
    await until(meteorFlight,({active,visible})=>{
      assert(active<=7);
      return visible===7;
    },16000,'seven meteors in flight on the third level',20);
    h.finish();
    console.log('PASS direct third level launch, ten green crystals and seven meteors in flight at once');
  } finally { await h.page.close(); }
}

module.exports={levels,third,startLevel,previewStart,checkCrystalDelivery,async meteors(...args) {
  await denseMeteors(...args);
  await checkMeteorVisuals(...args);
  await crowdedMeteors(...args);
}};
