gdjs.EmeraldCanyonCode = {};
gdjs.EmeraldCanyonCode.localVariables = [];
gdjs.EmeraldCanyonCode.idToCallbackMap = new Map();
gdjs.EmeraldCanyonCode.GDBackdropObjects1= [];
gdjs.EmeraldCanyonCode.GDRobotObjects1= [];
gdjs.EmeraldCanyonCode.GDGunnerObjects1= [];
gdjs.EmeraldCanyonCode.GDDuelistObjects1= [];
gdjs.EmeraldCanyonCode.GDCellObjects1= [];
gdjs.EmeraldCanyonCode.GDHealObjects1= [];
gdjs.EmeraldCanyonCode.GDBoltObjects1= [];
gdjs.EmeraldCanyonCode.GDCannonObjects1= [];
gdjs.EmeraldCanyonCode.GDSwordObjects1= [];
gdjs.EmeraldCanyonCode.GDObstacleObjects1= [];
gdjs.EmeraldCanyonCode.GDShipObjects1= [];
gdjs.EmeraldCanyonCode.GDTypefaceTitleObjects1= [];
gdjs.EmeraldCanyonCode.GDTypefaceTextObjects1= [];
gdjs.EmeraldCanyonCode.GDTypefaceMonoObjects1= [];
gdjs.EmeraldCanyonCode.GDMeteorRockObjects1= [];


gdjs.EmeraldCanyonCode.userFunc0x79edb8 = function GDJSInlineCode(runtimeScene) {
"use strict";
// Shared GDevelop event code. Coordinates are in the 1280 × 720 project space.
const WIDTH = 1280;
const HEIGHT = 720;
const INK = 0x14162d;
const WHITE = 0xfff1de;
const MINT = 0xa3f5e6;
const GOLD = 0xffcb95;
const SOFT = 0xc7bbd0;
const PI2 = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const game = runtimeScene.getGame();

function layer(name) {
  return runtimeScene.getLayer(name).getRendererObject();
}

function box(graphics, x, y, w, h, radius, fill, alpha = 1, border, opacity = 1) {
  graphics.lineStyle(border === undefined ? 0 : 1.25, border ?? 0, opacity);
  graphics.beginFill(fill, alpha).drawRoundedRect(x, y, w, h, radius).endFill();
}

function ink(container) {
  return container.addChild(new PIXI.Graphics());
}

function label(container, str, size, color = WHITE, style = 'Text', x = 0, y = 0, anchorX = 0, anchorY = 0) {
  const family = game.getFontManager().getFontFamily('assets/fonts/Atlas' + style + '.ttf');
  const text = new PIXI.Text(str, {
    fontFamily: [family, 'sans-serif'],
    fontSize: size,
    fill: color,
    letterSpacing: style === 'Mono' ? 1.25 : style === 'Title' && size < 30 ? .3 : 0,
    padding: 3
  });
  text.resolution = 1.5;
  text.position.set(x, y);
  text.anchor.set(anchorX, anchorY);
  return container.addChild(text);
}

function line(g, color, alpha, width, points) {
  g.lineStyle(width, color, alpha);
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
}

function traceRing(g, x, y, r, color, alpha, width = 1.5) {
  g.lineStyle(width, color, alpha).drawCircle(x, y, r);
}

function diamond(g, x, y, r, color, alpha = 1) {
  g.lineStyle(0);
  g.beginFill(color, alpha).drawPolygon([x, y-r, x+r*.71, y, x, y+r, x-r*.71, y]).endFill();
}

function sparkle(g, x, y, size, color, alpha) {
  const b = size * .17;
  g.lineStyle(0);
  g.beginFill(color, alpha).drawPolygon([x-size,y,x-b,y-b,x,y-size,x+b,y-b,x+size,y,
    x+b,y+b,x,y+size,x-b,y+b]).endFill();
}

function symbol(g, kind, x, y, color = MINT) {
  if (kind === 'arrow') {
    line(g, color, 1, 2.6, [x-8,y,x+8,y,x+1,y-7]);
    line(g, color, 1, 2.6, [x+8,y,x+1,y+7]);
  } else if (kind === 'sound' || kind === 'mute') {
    g.lineStyle(0);
    g.beginFill(color).drawPolygon([x-10,y-4,x-5,y-4,x+1,y-9,x+1,y+9,x-5,y+4,x-10,y+4]).endFill();
    if (kind === 'sound') {
      g.lineStyle(1.7,color).arc(x-1,y,7,-.74,.74).moveTo(x+7,y-8);
      g.arc(x-3,y,13,-.70,.70);
    } else {
      line(g,color,1,1.7,[x+5,y-4,x+12,y+4]);
      line(g,color,1,1.7,[x+12,y-4,x+5,y+4]);
    }
  } else if (kind === 'power') {
    g.lineStyle(0);
    g.beginFill(color).drawPolygon([x+3,y-13,x-9,y+1,x-1,y+1,x-4,y+12,x+9,y-3,x+1,y-3]).endFill();
  } else if (kind === 'touch') {
    traceRing(g,x,y,9,color,.83,1.5);
    traceRing(g,x,y,4,color,.95,1.4);
    line(g,color,.80,1.5,[x+4,y+4,x+10,y+10,x+8,y+19]);
  } else if (kind === 'restart') {
    g.lineStyle(2,color).arc(x,y,8,-1.25,4.1);
    line(g,color,1,2,[x-8,y-10,x-7,y-4,x-1,y-4]);
  } else if (kind === 'settings') {
    const outline = [];
    for (let tooth=0; tooth<8; tooth++) {
      for (let corner=0; corner<4; corner++) {
        const angle = (tooth+corner/4)*PI2/8;
        const radius = corner===1 || corner===2 ? 13 : 10;
        outline.push(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius);
      }
    }
    g.lineStyle(2,color).drawPolygon(outline);
    traceRing(g,x,y,4,color,1,2);
  } else if (kind === 'close') {
    line(g,color,1,2,[x-8,y-8,x+8,y+8]);
    line(g,color,1,2,[x+8,y-8,x-8,y+8]);
  } else if (kind === 'fullscreen' || kind === 'windowed') {
    const edge = kind === 'fullscreen' ? 10 : 4;
    const arm = kind === 'fullscreen' ? 4 : 10;
    for (const dx of [-1,1]) {
      for (const dy of [-1,1]) {
        line(g,color,1,2,[x+dx*arm,y+dy*edge,x+dx*edge,y+dy*edge,x+dx*edge,y+dy*arm]);
      }
    }
  }
}

function button(container, x, y, w, h, text, options = {}) {
  const owner = container.addChild(new PIXI.Container());
  owner.position.set(x,y);
  const drawing = ink(owner);
  const caption = text ? label(owner,text,options.size || 25,options.primary ? INK : WHITE,
      'Title',options.center ? w/2 : 22,h/2,options.center ? .5 : 0,.5) : null;
  let icon = options.icon;
  let active = false;
  const render = () => {
    drawing.clear();
    const fill = options.primary ? (active ? 0xd6fff5 : MINT) : (active ? 0x3a3751 : 0x21223b);
    if (options.primary) box(drawing,0,5,w,h,12,0x131827,.70);
    box(drawing,0,0,w,h,12,fill,1,options.primary ? 0xe4fff2 : 0x6e637e,.85);
    if (icon) symbol(drawing,icon,caption ? w-29 : w/2,h/2,options.primary ? INK : MINT);
  };
  render();
  return {
    contains(px, py) { return px >= x && px <= x+w && py >= y && py <= y+h; },
    refresh(kind) { icon = kind; render(); },
    setText(text) { if (caption) caption.text = text; },
    press(value) { active = value; render(); }
  };
}

function fullscreenControl(control, status, enterText) {
  const active = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  let previous;
  return {
    update() {
      const current = active();
      if (current === previous) return;
      previous = current;
      control.setText(current ? 'Оконный режим' : enterText);
      control.refresh(current ? 'windowed' : 'fullscreen');
      status.text = '';
    },
    async toggle() {
      status.text = '';
      const exiting = active();
      const target = exiting ? document : document.documentElement;
      const change = exiting ? document.exitFullscreen ?? document.webkitExitFullscreen :
        target.requestFullscreen ?? target.webkitRequestFullscreen;
      const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
      if (!change || (!exiting && enabled === false)) {
        status.text = 'Полноэкранный режим недоступен в этом браузере';
        return;
      }
      try {
        await change.call(target);
      } catch {
        status.text = 'Браузер отклонил переключение режима';
      }
    }
  };
}

function audioShared() {
  if (game.atlasAudio) return game.atlasAudio;
  game.enableMetrics(false);
  const sound = game.getSoundManager();
  let musicEnabled = true, effectsEnabled = true;
  let effectChannels = 0;
  const musicVolume = 52;
  try {
    const legacy = localStorage.getItem('invicat117-mute');
    musicEnabled = (localStorage.getItem('invicat117-mute-music') ?? legacy) !== '1';
    effectsEnabled = (localStorage.getItem('invicat117-mute-effects') ?? legacy) !== '1';
  } catch { /* storage can be unavailable */ }
  const audio = {
    musicEnabled, effectsEnabled, unlocked: false,
    get enabled() { return this.musicEnabled || this.effectsEnabled; },
    unlock() {
      this.unlocked = true;
      this.resumeAudio();
    },
    resumeAudio() {
      const context = globalThis.Howler?.ctx;
      if (context?.state === 'suspended' || context?.state === 'interrupted') {
        context.resume().then(() => this.startMusic(), () => {});
      }
    },
    fx(name, volume = 63) {
      if (!this.unlocked || !this.effectsEnabled) return;
      let channel = 1;
      while (channel<=effectChannels && sound.getSoundOnChannel(channel)?.stopped()===false) channel++;
      effectChannels = Math.max(effectChannels,channel);
      sound.playSoundOnChannel('assets/sounds/' + name + '.wav',channel,false,volume,1);
    },
    startMusic() {
      if (!this.musicEnabled) return;
      const context = globalThis.Howler?.ctx;
      if (context ? context.state !== 'running' : !this.unlocked) return;
      const loop = sound.getSoundOnChannel(0);
      if (!loop) sound.playSoundOnChannel('assets/music/low_orbit.wav',0,true,musicVolume,1);
      else if (loop.paused()) loop.play();
    },
    toggle() {
      this.setPreferences(!this.enabled,!this.enabled);
    },
    setPreferences(musicOn,effectsOn) {
      this.musicEnabled = musicOn;
      this.effectsEnabled = effectsOn;
      sound.setGlobalVolume(this.enabled ? 100 : 0);
      const loop = sound.getSoundOnChannel(0);
      if (loop) {
        loop.setVolume(musicOn ? musicVolume/100 : 0);
        if (!musicOn) loop.pause();
      }
      if (!effectsOn) {
        for (let channel=1; channel<=effectChannels; channel++) {
          const effect = sound.getSoundOnChannel(channel);
          effect?.setVolume(0);
          effect?.stop();
        }
      }
      try {
        localStorage.setItem('invicat117-mute-music',musicOn ? '0' : '1');
        localStorage.setItem('invicat117-mute-effects',effectsOn ? '0' : '1');
        localStorage.setItem('invicat117-mute',this.enabled ? '0' : '1');
      } catch { /* private browsing */ }
      this.startMusic();
    }
  };
  sound.setGlobalVolume(audio.enabled ? 100 : 0);
  sound.loadAudio('assets/music/low_orbit.wav',false);
  for (const effect of ['ident','ui','collect','heal','warning','cannon','sword','hit','repair','launch','success','failure',
      'meteor_approach','meteor_impact']) {
    sound.loadAudio('assets/sounds/' + effect + '.wav',false);
  }
  return game.atlasAudio = audio;
}

function setPointerHandler(handler) {
  const audio = audioShared();
  if (!game.atlasInput) {
    const renderer = game.getRenderer();
    const canvas = renderer.getCanvas();
    const state = { handler, active: null, reset: null };
    game.atlasInput = state;
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.webkitTouchCallout = 'none';
    canvas.setAttribute('aria-label', 'Робот на неизвестной планете');
    document.documentElement.lang = 'ru';
    const host = canvas.parentElement;
    if (host) {
      host.style.touchAction = 'none';
      host.style.overscrollBehavior = 'none';
    }
    const hint = document.createElement('div');
    hint.textContent = 'Поверните устройство горизонтально';
    hint.setAttribute('role','status');
    hint.style.cssText = 'display:none;position:fixed;top:calc(50% + 29vw + 18px);left:0;right:0;text-align:center;color:#c7bbd0;font:15px system-ui,sans-serif;letter-spacing:.2px;pointer-events:none';
    document.body.appendChild(hint);
    const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
    const updateRotationHint = () => { hint.style.display = portrait.matches ? 'block' : 'none'; };
    if (portrait.addEventListener) portrait.addEventListener('change',updateRotationHint);
    else portrait.addListener(updateRotationHint);
    updateRotationHint();
    renderer.keepAspectRatio(true);
    const coords = (event) => {
      const rect = canvas.getBoundingClientRect();
      return [(event.clientX-rect.left) * WIDTH / rect.width,
              (event.clientY-rect.top) * HEIGHT / rect.height];
    };
    canvas.addEventListener('pointerdown', (event) => {
      if (state.active !== null || (event.pointerType !== 'touch' && event.button !== 0)) return;
      if (event.cancelable) event.preventDefault();
      state.active = event.pointerId;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(event.pointerId); } catch { /* window listeners keep tracking */ }
      }
      state.handler.down(...coords(event));
    }, {passive: false});
    window.addEventListener('pointermove', (event) => {
      if (state.active !== event.pointerId) return;
      if (event.cancelable) event.preventDefault();
      state.handler.move(...coords(event));
    }, {passive: false});
    const finish = (event, canceled) => {
      if (state.active !== event.pointerId) return;
      state.active = null;
      if (event.cancelable) event.preventDefault();
      if (canceled) state.handler.cancel();
      else {
        // A touch activates browser audio on release.
        audio.unlock();
        state.handler.up(...coords(event));
        audio.startMusic();
      }
    };
    window.addEventListener('pointerup', (event) => finish(event,false), {passive: false});
    window.addEventListener('pointercancel', (event) => finish(event,true));
    canvas.addEventListener('lostpointercapture', (event) => finish(event,true));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    state.reset = () => {
      const previous = state.active;
      state.active = null;
      state.handler.cancel();
      if (previous !== null && canvas.hasPointerCapture?.(previous)) canvas.releasePointerCapture(previous);
    };
    window.addEventListener('blur',state.reset);
    document.addEventListener('visibilitychange',state.reset);
  } else {
    game.atlasInput.reset();
    game.atlasInput.handler = handler;
  }
}

function controls(hitRegions, onPlayfield = null) {
  let selected = null;
  let moving = false;
  return {
    down(x,y) {
      selected = hitRegions.find(region => region.button.contains(x,y)) || null;
      if (selected) selected.button.press(true);
      else if (onPlayfield && onPlayfield.down(x,y)) moving = true;
    },
    move(x,y) {
      if (selected) selected.button.press(selected.button.contains(x,y));
      if (moving) onPlayfield.move(x,y);
    },
    up(x,y) {
      if (selected) {
        selected.button.press(false);
        if (selected.button.contains(x,y)) selected.action();
      }
      selected = null;
      if (moving) onPlayfield.stop();
      moving = false;
    },
    cancel() {
      if (selected) selected.button.press(false);
      selected = null;
      if (moving) onPlayfield.stop();
      moving = false;
    }
  };
}

function goto(name) {
  // GDJS clears pending scene changes at the beginning of every frame.
  runtimeScene.atlasDestination = name;
}

function tickScene(initialize) {
  if (!runtimeScene.atlas) {
    // The editor can launch the selected scene instead of the project's first scene.
    if (game.isPreview() && !game.isInGameEdition() && !game.atlasStarted) {
      game.atlasStarted = true;
      const firstScene = game.getGameData().firstLayout;
      if (runtimeScene.getName() !== firstScene) {
        runtimeScene.getRenderer().getRendererObject().visible = false;
        gdjs.evtTools.runtimeScene.replaceScene(runtimeScene,firstScene,false);
        return;
      }
    }
    runtimeScene.atlas = initialize();
  }
  runtimeScene.atlas.tick(runtimeScene.getElapsedTime()/1000);
  if (runtimeScene.atlasDestination) {
    gdjs.evtTools.runtimeScene.replaceScene(runtimeScene,runtimeScene.atlasDestination,false);
    runtimeScene.atlasDestination = null;
  }
}

// The Levels array in GDevelop defines the order and configuration of all levels.
function levelRegistry() {
  const variables = game.getVariables();
  const levels = variables.get('Levels').toJSObject();
  variables.get('TotalLevels').setNumber(levels.length);
  return levels;
}

function startLevel(number) {
  if (!Number.isInteger(number)) return false;
  const level = levelRegistry()[number - 1];
  if (!level) return false;
  game.getVariables().get('CurrentLevel').setNumber(number);
  goto(level.Scene);
  return true;
}

function startNewGame() {
  game.atlasPlayTime = 0;
  const setting = game.getVariables().get('StartLevel');
  const number = setting.getType() === 'number' ? setting.getAsNumber() : 1;
  if (!startLevel(number)) startLevel(1);
}

function activeLevel() {
  const levels = levelRegistry();
  const index = levels.findIndex(level => level.Scene === runtimeScene.getName());
  if (index < 0) throw new Error('Missing Levels entry for ' + runtimeScene.getName());
  game.getVariables().get('CurrentLevel').setNumber(index + 1);
  return {...levels[index], number:index+1, total:levels.length};
}

function levelIntro(front, number) {
  const value = game.getVariables().get('LevelIntroDuration').getAsNumber();
  const duration = Number.isFinite(value) && value > 0 ? value : 3;
  const overlay = front.addChild(new PIXI.Container());
  const panel = ink(overlay);
  const scan = ink(overlay);
  const title = label(overlay,'УРОВЕНЬ ' + number,78,WHITE,'Title',640,352,.5,.5);
  title.style.dropShadow = true;
  title.style.dropShadowColor = MINT;
  title.style.dropShadowDistance = 0;
  title.style.dropShadowBlur = 12;
  title.style.dropShadowAlpha = .65;
  panel.beginFill(0x111226,.86).drawRect(0,0,WIDTH,HEIGHT).endFill();
  box(panel,333,244,614,224,23,0x191c34,.97,0x637384,.9);
  line(panel,MINT,.65,2,[356,281,356,267,403,267]);
  line(panel,MINT,.65,2,[924,431,924,445,877,445]);
  line(panel,MINT,.25,1,[421,409,859,409]);
  let elapsed = 0;
  return {
    duration,
    get elapsed() { return elapsed; },
    tick(dt) {
      elapsed = Math.min(duration,elapsed+dt);
      if (elapsed >= duration) {
        overlay.destroy({children:true});
        return true;
      }
      const p = elapsed/duration;
      overlay.alpha = ease(p/.18)*clamp((1-p)/.16,0,1);
      title.y = 352+11*(1-ease(p/.2));
      scan.clear();
      line(scan,MINT,.30+Math.sin(elapsed*5)*.11,9,[421,409,421+438*p,409]);
      line(scan,MINT,.94,2,[421,409,421+438*p,409]);
      sparkle(scan,421+438*p,409,5,MINT,.9);
      return false;
    }
  };
}

// Resolve numeric settings from the current level each time the storm starts.
function meteorSettings(settings, bound) {
  const positive = (key, fallback) => {
    const value = settings[key];
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
  };
  const impact = Math.max(.4,positive('ImpactDelay',2));
  const min = positive('SpawnIntervalMin',2.5), max = positive('SpawnIntervalMax',4);
  return {
    impact,
    warning:clamp(positive('WarningDuration',2),.2,impact),
    flight:clamp(positive('FlightDuration',.6),.1,impact),
    limit:Math.max(1,Math.floor(positive('MaxSimultaneousMeteors',2))),
    min:Math.min(min,max), max:Math.max(min,max),
    radius:clamp(positive('BlastRadius',90),8,Math.min(bound.x1-bound.x0,bound.y1-bound.y0)/2-12),
    explosion:Math.max(.15,positive('ExplosionDuration',.5))
  };
}

function meteorAttacks(settings, field, sky, robot, landing, bound, runSpeed, clearPath, blocking, hurt, audio) {
  const warning = ink(field);
  const effects = ink(sky);
  const attacks = [];
  const orange = 0xff7943;
  const hot = 0xffbd70;
  const offset = {x:326,y:248};
  const heading = Math.atan2(offset.y,offset.x);
  const radius = settings.radius;
  const interval = () => lerp(settings.min,settings.max,Math.random());
  let next = Math.max(4,interval());
  let serial = 0;

  function covers(point, target, margin = 0) {
    return Math.hypot(point.x-target.x,point.y-target.y) <= radius+margin;
  }

  function insideBounds({x,y}, margin = 0) {
    return x>=bound.x0+margin && x<=bound.x1-margin && y>=bound.y0+margin && y<=bound.y1-margin;
  }

  function hasExit(target, hazards) {
    const threatened = [target,...hazards].filter(hazard => covers(robot,hazard,22));
    if (!threatened.length) return true;
    const lead = Math.min(settings.warning,...threatened.map(hazard => settings.impact-(hazard.age || 0)));
    // Reserve reaction time and acceleration before checking a straight path out of all circles.
    const travel = Math.min(radius*2+32,Math.max(0,lead-.35)*runSpeed);
    for (const fraction of [.45,.72,1]) {
      for (let i=0;i<16;i++) {
        const angle=i*PI2/16;
        const exit={x:robot.x+Math.cos(angle)*travel*fraction,y:robot.y+Math.sin(angle)*travel*fraction};
        if (insideBounds(exit) && !covers(exit,target,18) && !hazards.some(a=>covers(exit,a,18)) &&
            !blocking(exit.x,exit.y,17) && clearPath(robot,exit)) return true;
      }
    }
    return false;
  }

  function chooseTarget() {
    const hazards = attacks.filter(a=>a.phase!=='explosion');
    const nearRobot = Math.random() < .58;
    for (let i=0;i<32;i++) {
      const a = Math.random()*PI2;
      const d = Math.sqrt(Math.random())*radius*1.35;
      const target = nearRobot && i<12 ? {x:robot.x+Math.cos(a)*d,y:robot.y+Math.sin(a)*d} : {
        x:lerp(bound.x0+radius,bound.x1-radius,Math.random()),
        y:lerp(bound.y0+radius,bound.y1-radius,Math.random())
      };
      if (!insideBounds(target,radius) || blocking(target.x,target.y,12) || covers(landing,target,98) ||
          attacks.some(other=>covers(target,other,radius+24)) || !hasExit(target,hazards)) continue;
      return target;
    }
    return null;
  }

  function head(attack) {
    const t = clamp((attack.age-settings.impact+settings.flight)/settings.flight,0,1);
    // Keep the meteor on screen from the start, even for targets near the top or left edge.
    const approach = Math.min(1,(attack.x-32)/offset.x,(attack.y-32)/offset.y);
    const remaining = approach*(1-t*(.52+.48*t));
    return {x:attack.x-offset.x*remaining,y:attack.y-offset.y*remaining,t};
  }

  function removeRock(attack) {
    if (!attack.rock) return;
    attack.rock.deleteFromScene(runtimeScene);
    attack.rock = null;
  }

  function clear() {
    for (const attack of attacks) removeRock(attack);
    attacks.length = 0;
    next = Infinity;
    warning.clear();
    effects.clear();
  }

  function update(dt) {
    for (let i=attacks.length-1;i>=0;i--) {
      const attack = attacks[i];
      attack.age += dt;
      if (attack.phase === 'explosion') {
        if (attack.age >= settings.impact+settings.explosion) attacks.splice(i,1);
      } else if (attack.age >= settings.impact) {
        attack.phase = 'explosion';
        removeRock(attack);
        audio.fx('meteor_impact',76);
        if (covers(robot,attack)) hurt('meteor');
        // A fatal hit clears the controller from the shared damage handler.
        if (!attacks.length) return;
      } else if (attack.phase === 'warning' && attack.age >= settings.impact-settings.flight) {
        attack.phase = 'flight';
        attack.rock = runtimeScene.createObject('MeteorRock');
        attack.rock.setLayer('AirFX');
        attack.rock.setZOrder(1);
        audio.fx('meteor_approach',60);
      }
    }
    next -= dt;
    if (next > 0) return;
    next = Math.max(0,next+interval());
    if (attacks.length >= settings.limit) return;
    const target = chooseTarget();
    if (target) attacks.push({...target, id:++serial, age:0, phase:'warning', rock:null});
  }

  function drawWarning({x,y,age}) {
    const p = clamp(age/settings.impact,0,1);
    const pulse = .5+.5*Math.sin(PI2*(2*p+3*p*p));
    warning.lineStyle(0).beginFill(0xe83e26,.18+.12*p+.051*pulse).drawCircle(x,y,radius).endFill();
    traceRing(warning,x,y,radius,orange,.71+.25*pulse,3);
    traceRing(warning,x,y,radius-4,0xff983f,.18+.25*pulse,2);
    const ring = radius*.86, start = -Math.PI/2;
    warning.lineStyle(4,0xffe3ab,.95);
    warning.moveTo(x,y-ring).arc(x,y,ring,start,start+PI2*(1-p));
    const arm = Math.min(20,radius*.46), gap = arm*.39;
    line(warning,hot,.88,2,[x-arm,y,x-gap,y]);
    line(warning,hot,.88,2,[x+gap,y,x+arm,y]);
    line(warning,hot,.88,2,[x,y-arm,x,y-gap]);
    line(warning,hot,.88,2,[x,y+gap,x,y+arm]);
    diamond(warning,x,y,Math.min(4,radius*.26),hot,.9);
  }

  function drawFlight(attack) {
    const {x,y,t} = head(attack);
    const u = Math.cos(heading), v = Math.sin(heading);
    const size = 14+t*7;
    attack.rock.setSize(size*3.1,size*3.1);
    attack.rock.setAngle((heading+t*2)*180/Math.PI);
    attack.rock.setCenterPositionInScene(x,y);
    effects.lineStyle(0);
    for (let i=0;i<3;i++) {
      const tail = 177-i*45;
      const w = size*(.95-i*.25);
      const bend = Math.sin(t*21+i)*16;
      effects.beginFill([0xe84c32,0xff8a43,0xffdf8d][i],.27+i*.21)
        .drawPolygon([x-v*w,y+u*w,x-u*tail-v*bend,y-v*tail+u*bend,x+v*w,y-u*w]).endFill();
    }
    for (let i=0;i<8;i++) {
      const journey = (t*3+i/8)%1;
      const tail = 17+journey*156;
      const sidestep = Math.sin(i*2.7)*journey*30;
      sparkle(effects,x-u*tail-v*sidestep,y-v*tail+u*sidestep,3-journey*2,hot,(1-journey)*.83);
    }
  }

  function drawExplosion({x,y,age,id}) {
    const t = clamp((age-settings.impact)/settings.explosion,0,1);
    const fade = 1-t;
    traceRing(effects,x,y,radius*(.20+ease(t)),hot,fade*.9,2+fade*3);
    traceRing(effects,x,y,radius*(.12+ease(t)*.67),orange,fade*.56,2);
    effects.lineStyle(0);
    for (let i=0;i<6;i++) {
      const a = i*PI2/6+id;
      const r = (12+36*t)*(1+(i%3)*.17);
      effects.beginFill(0x65536b,fade*.28).drawCircle(x+Math.cos(a)*r,y+Math.sin(a)*r-17*t,10+19*t).endFill();
    }
    for (let i=0;i<10;i++) {
      const a = i*PI2/10+id*.43;
      const r = radius*(.08+(.44+i%3*.17)*ease(t));
      const px = x+Math.cos(a)*r, py = y+Math.sin(a)*r-22*Math.sin(t*Math.PI);
      diamond(effects,px,py,2+fade*(i%3+1),i%3 ? orange : hot,fade);
      if (i%2===0 && t<.7) sparkle(effects,px,py,8*fade,hot,fade*.66);
    }
    effects.beginFill(orange,fade*fade*.53).drawCircle(x,y,radius*(.23+.46*t)).endFill();
    if (t<.42) sparkle(effects,x,y,radius*(.32+.25*t),0xfff0c1,(1-t/.42)*.95);
  }

  return {
    update, clear,
    destroy() {
      clear();
      warning.destroy();
      effects.destroy();
    },
    draw() {
      warning.clear();
      effects.clear();
      for (const attack of attacks) {
        if (attack.age<settings.warning && attack.phase!=='explosion') drawWarning(attack);
        if (attack.phase==='flight') drawFlight(attack);
        if (attack.phase==='explosion') drawExplosion(attack);
      }
    },
    telemetry() {
      return {
        settings:{...settings},
        rocks:runtimeScene.getObjects('MeteorRock').length,
        attacks:attacks.map(({id,x,y,age,phase})=>({id,x,y,age,phase,
          warning:age<settings.warning && phase!=='explosion',
          head:phase==='flight' || phase==='explosion' ? head({x,y,age}) : null}))
      };
    }
  };
}

function missionSettings(front,audio) {
  const overlay = front.addChild(new PIXI.Container());
  overlay.visible = false;
  const panel = overlay.addChild(new PIXI.Container());
  panel.visible = false;
  const background = ink(panel);
  background.beginFill(0x0d1022,.36).drawRect(0,0,WIDTH,HEIGHT).endFill();
  box(background,863,94,392,292,16,0x1c1c35,.99,0x6e637e);
  label(panel,'Настройки',26,WHITE,'Title',885,111);
  const music = button(panel,885,151,348,54,'Отключить музыку',{size:21,icon:'sound'});
  const effects = button(panel,885,214,348,54,'Отключить звуки',{size:21,icon:'sound'});
  const fullscreen = button(panel,885,277,348,54,'Полноэкранный режим',{size:21,icon:'fullscreen'});
  const status = label(panel,'',15,SOFT,'Text',885,342);
  status.style.wordWrap = true;
  status.style.wordWrapWidth = 348;
  const screen = fullscreenControl(fullscreen,status,'Полноэкранный режим');
  const gear = button(overlay,1195,14,60,66,null,{icon:'settings'});

  function refreshAudio() {
    music.setText(audio.musicEnabled ? 'Отключить музыку' : 'Включить музыку');
    music.refresh(audio.musicEnabled ? 'sound' : 'mute');
    effects.setText(audio.effectsEnabled ? 'Отключить звуки' : 'Включить звуки');
    effects.refresh(audio.effectsEnabled ? 'sound' : 'mute');
  }

  function toggle() {
    audio.fx('ui');
    panel.visible = !panel.visible;
    gear.refresh(panel.visible ? 'close' : 'settings');
    if (panel.visible) {
      status.text = '';
      refreshAudio();
      screen.update();
    }
  }

  const trigger = {button:gear,action:toggle};
  const menuControls = controls([
    trigger,
    {button:music,action() { audio.fx('ui'); audio.setPreferences(!audio.musicEnabled,audio.effectsEnabled); refreshAudio(); }},
    {button:effects,action() { audio.setPreferences(audio.musicEnabled,!audio.effectsEnabled); audio.fx('ui'); refreshAudio(); }},
    {button:fullscreen,action() { audio.fx('ui'); screen.toggle(); }},
    {button:{contains(x,y) { return x<863 || x>1255 || y<94 || y>386; },press() {}},action:toggle}
  ]);
  return {
    trigger, controls:menuControls,
    get open() { return panel.visible; },
    update(playing) {
      overlay.visible = playing;
      if (panel.visible) screen.update();
    }
  };
}

function planet() {
  const level = activeLevel();
  const previousPlayTime = game.atlasPlayTime ?? 0;
  const cellTint = /^#[\da-f]{6}$/i.test(level.CrystalGlow) ? parseInt(level.CrystalGlow.slice(1),16) : MINT;
  const field = layer('GroundFX');
  const front = layer('Interface');
  const pickupPads = ink(field);
  const ground = ink(field);
  const sky = layer('AirFX');
  const air = ink(sky);
  const frame = ink(front);
  const audio = audioShared();
  const get = (name) => runtimeScene.getObjects(name)[0];
  const position = (obj) => ({x:obj.getCenterXInScene(), y:obj.getCenterYInScene()});
  const ship = get('Ship');
  const landing = position(ship);
  const deliveryRadius = 80;
  const shipScale = ship.getScale();
  const robotObject = get('Robot');
  const robot = Object.assign(position(robotObject), {
    object:robotObject, speed:0, aim:null, invincible:0, collecting:0, energy:100,
    path:[], facingLeft:false
  });
  const globals = game.getVariables();
  const setting = (name) => {
    const override = level.Gameplay?.[name];
    return Math.max(0,Number.isFinite(override) ? override : globals.get(name).getAsNumber());
  };
  const runSpeed = setting('RobotMoveSpeed');
  const gunnerPatrolSpeed = setting('GunnerPatrolSpeed');
  const duelistPatrolSpeed = setting('DuelistPatrolSpeed');
  const duelistChaseSpeed = setting('DuelistChaseSpeed');
  const gunnerAimTime = setting('GunnerAimTime');
  const duelistWindupTime = setting('DuelistWindupTime');
  const duelistSwingTime = setting('DuelistSwingTime');
  // Changing the patrol speed also changes the pace of the patrol target.
  const gunnerPatrolRate = gunnerPatrolSpeed * (1.55 / 86);
  const duelistPatrolRate = duelistPatrolSpeed * (1.80 / 83);
  const acceleration = 4800;
  const robotRadius = 16;
  const alienRadius = 17;
  const shotSpeed = 250;
  const bound = { x0:44, y0:112, x1:1236, y1:646 };
  const inside = (x,y) => x>=26 && x<=1254 && y>=95 && y<=663;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const angleTo = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
  const angleDelta = (angle,target) => Math.atan2(Math.sin(angle-target),Math.cos(angle-target));
  const obstacles = runtimeScene.getObjects('Obstacle').map(object => {
    const r = object.getVariables().get('Radius').getAsNumber();
    const center = position(object);
    object.setAnimationIndex(object.getVariables().get('Kind').getAsNumber());
    return {x:center.x,y:center.y+r*12/43,r};
  });
  const solids = [...obstacles,{...landing,r:39}];
  const item = (object,i) => ({...position(object), object, i, size:object.getScale(), collected:false});
  const cells = runtimeScene.getObjects('Cell').map(item);
  const heals = runtimeScene.getObjects('Heal').map(item);
  for (const cell of cells) cell.object.setAnimationName(level.CrystalAnimation || 'Default');
  function enemy(name, weaponName, angle) {
    const object = get(name);
    return {
      ...position(object), home:position(object), object, weapon:get(weaponName),
      phase:'patrol', until:1.8, aim:angle, moving:false, activeAttack:false
    };
  }
  const gun = enemy('Gunner','Cannon',Math.PI*.85);
  const blade = enemy('Duelist','Sword',Math.PI*1.1);
  const bolts = [];
  const bursts = [];
  const motes = [];
  let age = 0;
  let playTime = 0;
  let collected = 0;
  let carriedCell = null;
  let mode = 'intro';
  let stateTime = 0;
  let lastNotice = '';
  let lastDamage = null;
  let damageCount = 0;
  let notice = { text:'', until:0 };
  let renderedStats = '';
  let result = null;
  let updatedAt = performance.now();
  let drawnAt = 0;
  let lastMeteorTick = 0;
  let padsDirty = true;
  let meteors = null;

  function syncMeteorStorm() {
    const levelVariables = globals.get('Levels').getChildAt(level.number-1);
    const config = levelVariables.hasChild('MeteorSettings') ? levelVariables.getChild('MeteorSettings') : null;
    const enabled = config?.hasChild('Enabled') && config.getChild('Enabled').toJSObject() === true;
    if (!enabled) {
      meteors?.destroy();
      meteors = null;
    } else if (!meteors) {
      const settings = meteorSettings(config.toJSObject(),bound);
      meteors = meteorAttacks(settings,field,sky,robot,landing,bound,runSpeed,clearPath,blocking,hurt,audio);
    }
  }

  const energyText = label(front,'100%',27,WHITE,'Title',295,45,1,.5);
  const countText = label(front,'00 / 10',27,WHITE,'Mono',1163,45,1,.5);
  label(front,'ЭНЕРГИЯ',16,SOFT,'Mono',89,25);
  label(front,'КРИСТАЛЛЫ',16,SOFT,'Mono',1012,17);
  const task = label(front,'Подберите кристалл',25,WHITE,'Title',640,45,.5,.5);
  const message = label(front,'',20,WHITE,'Text',640,690,.5,.5);
  const site = label(front,'КОРАБЛЬ',14,GOLD,'Mono',landing.x,landing.y+64,.5,.5);
  const settingsMenu = missionSettings(front,audio);
  const resultLayer = front.addChild(new PIXI.Container());
  const intro = levelIntro(front,level.number);
  function setAim(x,y) {
    const target = {x:clamp(x,bound.x0,bound.x1),y:clamp(y,bound.y0,bound.y1)};
    if (robot.aim && distance(robot.aim,target)<1) return;
    robot.aim = target;
    robot.path = routeTo(target);
  }
  const playControls = controls([{
    button:settingsMenu.trigger.button,
    action() { if (mode==='play') settingsMenu.trigger.action(); }
  }], {
    down(x,y) {
      if (mode !== 'play' || !inside(x,y)) return false;
      audio.startMusic();
      setAim(x,y);
      return true;
    },
    move(x,y) {
      if (mode === 'play') setAim(x,y);
    },
    stop() { robot.aim = null; robot.speed = 0; robot.path = []; }
  });
  let endControls = playControls;
  const activeControls = () => settingsMenu.open ? settingsMenu.controls : endControls;
  setPointerHandler({
    down(x,y) { advanceToNow(); activeControls().down(x,y); },
    move(x,y) { advanceToNow(); activeControls().move(x,y); },
    up(x,y) { advanceToNow(); activeControls().up(x,y); },
    cancel() { updatedAt = performance.now(); lastMeteorTick = playTime; activeControls().cancel(); }
  });
  audio.startMusic();

  function announce(text, duration = 2.5) {
    notice = {text,until:age+duration};
  }

  function blocking(x,y,radius) {
    return solids.find(o => (x-o.x)**2+(y-o.y)**2 < (o.r+radius)**2);
  }

  function drift(unit, dx, dy, radius) {
    const x = clamp(unit.x+dx,bound.x0,bound.x1);
    const y = clamp(unit.y+dy,bound.y0,bound.y1);
    if (!blocking(x,y,radius)) {
      unit.x=x;
      unit.y=y;
    } else {
      if (!blocking(x,unit.y,radius)) unit.x=x;
      if (!blocking(unit.x,y,radius)) unit.y=y;
    }
  }

  // Build the small navigation grid once. Every edge must leave clearance for the whole robot.
  const gridStep = 20;
  let nodes;
  function clearPath(a,b) {
    return !solids.some(o => collideLine(a,b,o,o.r+robotRadius+.15));
  }

  function buildGrid() {
    const grid=new Map();
    const result=[];
    for (let y=bound.y0;y<=bound.y1;y+=gridStep) {
      for (let x=bound.x0;x<=bound.x1;x+=gridStep) {
        if (blocking(x,y,robotRadius+.5)) continue;
        const node={x,y,id:result.length,neighbors:[]};
        for (const [dx,dy] of [[-1,0],[-1,-1],[0,-1],[1,-1]]) {
          const other=grid.get((x+dx*gridStep)+','+(y+dy*gridStep));
          if (other && clearPath(node,other)) {
            node.neighbors.push(other);
            other.neighbors.push(node);
          }
        }
        grid.set(x+','+y,node);
        result.push(node);
      }
    }
    return result;
  }

  function routeTo(touch) {
    let goal=touch;
    const wall=blocking(touch.x,touch.y,robotRadius+.5);
    if (wall) {
      const angle=angleTo(wall,robot);
      const radius=wall.r+robotRadius+1;
      goal={x:clamp(wall.x+Math.cos(angle)*radius,bound.x0,bound.x1),
            y:clamp(wall.y+Math.sin(angle)*radius,bound.y0,bound.y1)};
    }
    if (clearPath(robot,goal)) return [goal];
    if (!nodes) nodes = buildGrid();
    let start=null, best=Infinity;
    for (const node of nodes) {
      const gap=(node.x-robot.x)**2+(node.y-robot.y)**2;
      if (gap<best && clearPath(robot,node)) {
        start=node;
        best=gap;
      }
    }
    if (!start) return [];
    const queue=[start];
    const parent=new Int16Array(nodes.length).fill(-1);
    parent[start.id]=start.id;
    let end=start, nearest=Infinity;
    let reached=false;
    for (let i=0;i<queue.length;i++) {
      const node=queue[i];
      const gap=distance(node,goal);
      if (gap<nearest) { end=node; nearest=gap; }
      if (gap<gridStep*2 && clearPath(node,goal)) {
        end=node;
        reached=true;
        break;
      }
      for (const next of node.neighbors) {
        if (parent[next.id]!==-1) continue;
        parent[next.id]=node.id;
        queue.push(next);
      }
    }
    const reverse=reached ? [goal] : [];
    for (let node=end;;node=nodes[parent[node.id]]) {
      reverse.push(node);
      if (node===start) break;
    }
    const path=[];
    let anchor=robot, index=reverse.length-1;
    while (index>=0) {
      let next=0;
      while (next<index && !clearPath(anchor,reverse[next])) next++;
      anchor=reverse[next];
      path.push(anchor);
      index=next-1;
    }
    return path;
  }

  function collideLine(a,b,o,r) {
    const dx=b.x-a.x, dy=b.y-a.y;
    const t=clamp(((o.x-a.x)*dx+(o.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(a.x+t*dx-o.x,a.y+t*dy-o.y) < r;
  }

  function openLine(a,b) {
    return !solids.some(o => collideLine(a,b,o,o.r*.88));
  }

  function inCone(unit, amount, direction = unit.aim) {
    return Math.abs(angleDelta(angleTo(unit,robot),direction)) <= amount;
  }

  function particleBurst(x,y,color,kind = 'burst', count = 12) {
    bursts.push({x,y,color,kind,age:0});
    for (let i=0; i<count; i++) {
      const a = i*2.39996 + age*3.2;
      const speed = 31 + (i*29)%102;
      motes.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
        life:.37+(i%5)*.105, initial:.37+(i%5)*.105, r:1.5+i%3,color});
    }
  }

  function enter(modeName) {
    game.atlasPlayTime = previousPlayTime + playTime;
    mode = modeName;
    padsDirty = true;
    stateTime = 0;
    robot.aim = null;
    robot.speed = 0;
    robot.path = [];
    playControls.cancel();
    for (const bolt of bolts) bolt.object.deleteFromScene(runtimeScene);
    bolts.length = 0;
    meteors?.clear();
    bursts.length = 0;
    motes.length = 0;
    gun.phase = 'patrol';
    blade.phase = 'patrol';
  }

  function hurt(source) {
    if (mode !== 'play' || robot.invincible > 0) return;
    robot.energy = Math.max(0, robot.energy-20);
    lastDamage = {source, time:playTime};
    damageCount++;
    robot.invincible = 1.5;
    particleBurst(robot.x,robot.y,0xff819d,'hit',14);
    audio.fx('hit',72);
    announce('−20% энергии');
    if (robot.energy === 0) {
      carriedCell?.object.hide();
      enter('shutdown');
      audio.fx('failure',70);
    }
  }

  function animateRobot() {
    const glow = Math.sin(age*7);
    robot.object.setCenterPositionInScene(robot.x,robot.y - (robot.speed ? (1+glow)*.8 : glow*.75));
    robot.object.setZOrder(Math.round(robot.y)+2);
    if (mode==='play') robot.object.flipX(robot.facingLeft);
    if (mode === 'shutdown') {
      robot.object.setAnimationName('Off');
      robot.object.setOpacity(255*clamp(1.15-stateTime*.44,.34,1)*(.88+.12*Math.cos(age*29)));
      return;
    }
    if (mode === 'repair') {
      robot.object.setAnimationName(stateTime < 1.55 ? 'Victory' : 'Move');
      robot.object.setOpacity(255*clamp(1-(stateTime-2.0)*3,0,1));
      return;
    }
    robot.object.setAnimationName(robot.invincible > 1.19 ? 'Hit' :
      robot.collecting > 0 ? 'Collect' : robot.speed > 5 ? 'Move' : 'Idle');
    robot.object.setOpacity(robot.invincible > 0 ? 145+110*(.5+.5*Math.cos(robot.invincible*37)) : 255);
    if (carriedCell) {
      const {object} = carriedCell;
      const halfHeight = object.getHeight()/2;
      const headY = robot.object.getCenterYInScene()-robot.object.getHeight()/2;
      const aboveHead = headY-halfHeight-5;
      const belowHud = 85+halfHeight;
      // Move the marker beside the head near the top edge to keep it clear of the HUD.
      const offset = clamp((belowHud-aboveHead)/34,0,1)*52;
      const x = robot.x + (robot.x < WIDTH/2 ? offset : -offset);
      object.setCenterPositionInScene(x,Math.max(aboveHead,belowHud));
    }
  }

  function walk(unit, target, speed, dt, radius) {
    const a = angleTo(unit,target);
    const travel = Math.min(distance(unit,target),speed*dt);
    const oldX = unit.x, oldY = unit.y;
    drift(unit, Math.cos(a)*travel, Math.sin(a)*travel, radius);
    unit.moving = Math.hypot(unit.x-oldX,unit.y-oldY) > .025;
    if (unit.moving) unit.aim = a;
  }

  function attackProgress(remaining, duration) {
    return duration > 0 ? clamp(1-remaining/duration,0,1) : 1;
  }

  function drawEnemy(unit, sword = false) {
    unit.object.setAnimationName(unit.moving && mode==='play' ? 'Move' : 'Idle');
    unit.object.setCenterPositionInScene(unit.x,unit.y);
    unit.object.setZOrder(Math.round(unit.y));
    unit.object.flipX(Math.cos(unit.aim)<-.15);
    let aim = unit.aim;
    if (sword && unit.phase === 'slash') {
      aim += lerp(-1.24,1.24,ease(attackProgress(unit.until,duelistSwingTime)));
    }
    if (sword && unit.phase === 'warn') aim -= 1.15;
    const offset = sword ? 20 : 17;
    unit.weapon.setAngle(aim*180/Math.PI);
    unit.weapon.setCenterPositionInScene(unit.x+Math.cos(aim)*offset,unit.y+Math.sin(aim)*offset+6);
    unit.weapon.setZOrder(Math.round(unit.y)+1);
    unit.weapon.setOpacity(mode === 'play' ? 255 : 140);
  }

  function shot() {
    const a = gun.aim;
    const x = gun.x + 38*Math.cos(a), y = gun.y + 38*Math.sin(a);
    const object = runtimeScene.createObject('Bolt');
    object.setLayer('Actors');
    object.setScale(.82);
    object.setAngle(a*180/Math.PI);
    object.setCenterPositionInScene(x,y);
    object.setZOrder(Math.round(y)+3);
    bolts.push({x,y,vx:shotSpeed*Math.cos(a),vy:shotSpeed*Math.sin(a),life:2.64,object});
    particleBurst(x,y,0xffa3c4,'shot',7);
    audio.fx('cannon',56);
  }

  function updateGunner(dt) {
    gun.moving = false;
    gun.until -= dt;
    if (gun.phase === 'warn') {
      if (gun.until <= 0) {
        shot();
        gun.phase = 'cool';
        gun.until = 2.65;
      }
    } else {
      const i = age*gunnerPatrolRate;
      const point = {x:gun.home.x+35*Math.cos(i), y:gun.home.y+40*Math.sin(i)};
      walk(gun,point,gunnerPatrolSpeed,dt,alienRadius);
      if (gun.until <= 0 && distance(gun,robot) < 268 && openLine(gun,robot)) {
        gun.phase = 'warn';
        gun.until = gunnerAimTime;
        gun.aim = angleTo(gun,robot);
        gun.moving = false;
        audio.fx('warning',46);
      }
    }
  }

  function updateDuelist(dt) {
    blade.moving = false;
    const gap = distance(blade,robot);
    blade.until -= dt;
    if (blade.phase === 'warn') {
      if (blade.until <= 0) {
        blade.phase = 'slash';
        blade.until = duelistSwingTime;
        blade.activeAttack = false;
        audio.fx('sword',56);
      }
    } else if (blade.phase === 'slash') {
      if (!blade.activeAttack && gap < 63 && inCone(blade,1.10) && openLine(blade,robot)) {
        blade.activeAttack = true;
        hurt('sword');
      }
      if (blade.until <= 0) {
        blade.phase = 'cool';
        blade.until = 1.35;
      }
    } else if (blade.phase === 'cool' && blade.until > 0) {
      return;
    } else if (gap < 191 && distance(robot,blade.home) < 247 &&
        distance(blade,blade.home) < 226 && openLine(blade,robot)) {
      if (gap <= 52) {
        blade.phase = 'warn';
        blade.until = duelistWindupTime;
        blade.aim = angleTo(blade,robot);
        audio.fx('warning',35);
      } else {
        blade.phase = 'chase';
        walk(blade,robot,duelistChaseSpeed,dt,alienRadius);
      }
    } else {
      blade.phase = 'patrol';
      const i = age*duelistPatrolRate;
      const point = {x:blade.home.x+31*Math.cos(i),y:blade.home.y+24*Math.sin(i)};
      walk(blade,point,duelistPatrolSpeed,dt,alienRadius);
    }
  }

  function updateBolts(dt) {
    for (let i=bolts.length-1; i>=0; i--) {
      const b = bolts[i];
      const next = {x:b.x+b.vx*dt,y:b.y+b.vy*dt};
      b.life -= dt;
      const hits = collideLine(b,next,robot,21);
      const block = solids.some(o => collideLine(b,next,o,o.r*.87));
      if (hits || block || !inside(next.x,next.y) || b.life <= 0) {
        b.object.deleteFromScene(runtimeScene);
        bolts.splice(i,1);
        if (hits || block) particleBurst(next.x,next.y,0xff9fca,'shot',5);
        if (hits && !block) hurt('cannon');
        if (mode !== 'play') return;
      } else {
        b.x=next.x;
        b.y=next.y;
      }
    }
  }

  function updateCrystal(atShip) {
    if (carriedCell) {
      if (!atShip) return;
      carriedCell.collected = true;
      carriedCell.object.deleteFromScene(runtimeScene);
      carriedCell = null;
      collected++;
      if (collected < cells.length) {
        announce('Кристалл доставлен',1.45);
        particleBurst(landing.x,landing.y,cellTint,'pickup',16);
        audio.fx('collect',67);
      }
      return;
    }

    const cell = cells.find(c => !c.collected && distance(robot,c)<=34);
    if (!cell) return;
    carriedCell = cell;
    padsDirty = true;
    cell.object.setLayer('AirFX');
    cell.object.setScale(cell.size*.68);
    robot.collecting=.52;
    particleBurst(cell.x,cell.y,cellTint,'pickup',17);
    audio.fx('collect',55);
    announce('Кристалл подобран',1.45);
  }

  function updateHeals() {
    for (const h of heals) {
      if (h.collected || distance(robot,h)>34) continue;
      if (robot.energy === 100) {
        if (age > notice.until) announce('Здесь можно восстановить энергию',1.5);
        continue;
      }
      h.collected=true;
      padsDirty=true;
      h.object.deleteFromScene(runtimeScene);
      robot.energy=Math.min(100,robot.energy+20);
      robot.collecting=.48;
      particleBurst(h.x,h.y,0xb9f994,'pickup',18);
      audio.fx('heal',71);
      announce('+20% энергии');
    }
  }

  function play(dt) {
    playTime += dt;
    robot.invincible = Math.max(0,robot.invincible-dt);
    robot.collecting = Math.max(0,robot.collecting-dt);
    if (robot.path.length) {
      const target=robot.path[0];
      const gap=distance(robot,target);
      const brake=robot.path.length===1 ? Math.sqrt(2*acceleration*gap) : runSpeed;
      robot.speed=Math.min(runSpeed, robot.speed+acceleration*dt, brake);
      const step=Math.min(robot.speed*dt,gap);
      const dx=target.x-robot.x, dy=target.y-robot.y;
      if (Math.abs(dx)>.1) robot.facingLeft=dx<0;
      if (step>=gap) {
        robot.x=target.x;
        robot.y=target.y;
        robot.path.shift();
        if (!robot.path.length) robot.speed=0;
      } else {
        robot.x+=dx*step/gap;
        robot.y+=dy*step/gap;
      }
    }
    const atShip = distance(robot,landing)<deliveryRadius;
    updateCrystal(atShip);
    updateHeals();
    if (atShip && collected === cells.length) {
      if (level.number < level.total) {
        enter('transit');
        audio.fx('collect',67);
        return;
      }
      enter('repair');
      particleBurst(landing.x,landing.y,MINT,'pickup',21);
      audio.fx('repair',76);
      return;
    }
    updateGunner(dt);
    updateDuelist(dt);
    if (distance(robot,gun) <= robotRadius + alienRadius) hurt('gunnerContact');
    if (distance(robot,blade) <= robotRadius + alienRadius) hurt('duelistContact');
    if (mode === 'play') updateBolts(dt);
  }

  function showResult(won) {
    mode = 'result';
    result = won ? 'won' : 'lost';
    const g = ink(resultLayer);
    g.beginFill(0x0c0c20,.67).drawRect(0,0,1280,720).endFill();
    box(g,303,145,674,430,26,0x181a33,1,won ? MINT : 0xe995b1,.68);
    line(g,won ? MINT : 0xe995b1,.55,1.3,[345,190,573,190]);
    line(g,won ? MINT : 0xe995b1,.55,1.3,[707,190,935,190]);
    const accent = won ? MINT : 0xffadc6;
    traceRing(g,640,217,36,accent,.34,1.2);
    if (won) {
      diamond(g,640,217,24,MINT,.19);
      line(g,MINT,1,4,[628,216,637,225,654,207]);
    } else {
      symbol(g,'power',640,217,accent);
    }
    label(resultLayer,won ? 'Миссия выполнена!' : 'Миссия не выполнена',
      47,WHITE,'Title',640,294,.5,.5);
    label(resultLayer,won ? 'Корабль восстановлен и вышел на орбиту.' :
      'Энергия закончилась. Попробуйте ещё раз.',23,SOFT,'Text',640,352,.5,.5);
    const time = won ? game.atlasPlayTime : playTime;
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2,'0');
    const stats = won ? `ВРЕМЯ ПРОХОЖДЕНИЯ  ${minutes}:${seconds}` :
      `КРИСТАЛЛЫ ${collected} / ${cells.length}     ЭНЕРГИЯ ${robot.energy}%     ${minutes}:${seconds}`;
    label(resultLayer,stats,18,accent,'Mono',640,406,.5,.5);
    const retry = button(resultLayer,354,462,295,65,won ? 'Играть ещё' : 'Повторить',{primary:true,icon:'restart'});
    const menu = button(resultLayer,669,462,257,65,'В главное меню',{center:true,size:22});
    const resultButtons = [{button:retry,action() {
      audio.fx('ui');
      if (won) startNewGame();
      else startLevel(level.number);
    }},
      {button:menu,action() { audio.fx('ui'); goto('Menu'); }}];
    endControls = controls(resultButtons);
    if (won) audio.fx('success',80);
  }

  let boardFrom = null;
  function repair(dt) {
    if (stateTime >= 1.18 && ship.getAnimationName() !== 'Ready') {
      ship.setAnimationName('Ready');
      particleBurst(landing.x,landing.y,MINT,'pickup',22);
    }
    if (stateTime > 1.52 && !boardFrom) boardFrom={x:robot.x,y:robot.y};
    if (boardFrom) {
      const boarded = ease((stateTime-1.52)/.84);
      robot.x=lerp(boardFrom.x,landing.x,boarded);
      robot.y=lerp(boardFrom.y,landing.y+15,boarded);
      robot.object.flipX(landing.x<boardFrom.x);
    }
    if (stateTime >= 2.45 && stateTime-dt < 2.45) audio.fx('launch',80);
    if (stateTime >= 2.78) {
      const rising = ((stateTime-2.78)/1.86)**2;
      const x=landing.x+rising*285;
      const y=landing.y-rising*650;
      ship.setScale(shipScale*(1-.32*clamp(rising,0,1)));
      ship.setAngle(rising*18);
      ship.setCenterPositionInScene(x,y);
      ship.setZOrder(685);
      if (stateTime-dt < 2.78) particleBurst(landing.x,landing.y+35,GOLD,'pickup',30);
    }
    if (stateTime > 4.61) showResult(true);
  }

  function hud() {
    const signature=robot.energy+':'+collected+':'+mode+':'+Boolean(carriedCell);
    if (signature !== renderedStats) {
      renderedStats=signature;
      energyText.text=robot.energy+'%';
      energyText.style.fill=robot.energy<=40 ? 0xffa7c3 : WHITE;
      countText.text=String(collected).padStart(2,'0')+' / '+String(cells.length).padStart(2,'0');
      task.text = mode==='shutdown' ? 'Связь потеряна' : mode==='repair' ? 'Восстанавливаем корабль' :
          mode==='transit' ? 'Уровень пройден' :
          carriedCell ? 'Отнесите кристалл к кораблю' :
          collected===cells.length ? 'Вернитесь к кораблю' : 'Подберите кристалл';
      frame.clear();
      box(frame,25,14,292,66,14,0x1c1c35,.95,0x51465d);
      box(frame,334,14,613,66,14,0x181a30,.7,0x3e3852);
      box(frame,963,14,220,66,14,0x1c1c35,.95,0x51465d);
      symbol(frame,'power',57,46,robot.energy<=40 ? 0xffadc6 : MINT);
      diamond(frame,990,47,12,cellTint,.85);
      for (let i=0; i<5; i++) {
        box(frame,91+i*29,57,23,6,3,i<robot.energy/20 ? (robot.energy<=40 ? 0xfa9abc : MINT) : 0x48445e);
      }
      for (let i=0; i<cells.length; i++) {
        diamond(frame,1016+i*14.2,61,4,i<collected ? cellTint : 0x544d69,.94);
      }
      box(frame,25,674,1230,31,8,0x1b1b32,.9,0x43384d,.7);
      site.alpha = mode === 'play' ? 1 : .3;
    }
    let current = '';
    if (mode==='shutdown') current='Робот отключается';
    else if (mode==='transit') current='Переходим к следующему уровню';
    else if (mode==='repair') current=stateTime<1.45 ? 'Энергоэлементы активированы' :
      stateTime<2.48 ? 'Робот возвращается на борт' : 'Запуск двигателей';
    else if (age<notice.until) current=notice.text;
    else if (collected===cells.length) current='Подойдите к кораблю, чтобы начать восстановление';
    else current='Коснитесь поля и удерживайте палец для движения';
    if (lastNotice !== current) {
      lastNotice=current;
      message.text=current;
    }
  }

  function drawWarnings() {
    if (gun.phase==='warn') {
      const t=attackProgress(gun.until,gunnerAimTime);
      const color=0xffa2ce;
      traceRing(air,gun.x,gun.y,26+t*14,color,.7,2.3);
      sparkle(air,gun.x,gun.y-49,7+t*3,color,.8+.2*Math.sin(age*25));
      const a=gun.aim, cos=Math.cos(a), sin=Math.sin(a);
      for (let k=36; k<470; k+=25) {
        const p={x:gun.x+cos*k,y:gun.y+sin*k};
        if (!inside(p.x,p.y) || !openLine(gun,p)) break;
        line(air,color,.35+t*.56,t> .79 ? 3 : 2,[p.x,p.y,p.x+cos*12,p.y+sin*12]);
      }
    }
    if (blade.phase==='warn' || blade.phase==='slash') {
      const attacking=blade.phase==='slash';
      const color=attacking ? 0xe8ffb8 : 0xffd78e;
      const time=attacking ? 1 : attackProgress(blade.until,duelistWindupTime);
      const theta=blade.aim;
      const r=63;
      ground.lineStyle(2,color,.41+time*.5);
      ground.beginFill(color,attacking ? .22 : .09+time*.11);
      ground.moveTo(blade.x,blade.y).arc(blade.x,blade.y,r,theta-1.1,theta+1.1)
        .lineTo(blade.x,blade.y).endFill();
      if (attacking) {
        air.lineStyle(5,color,.75*(1-attackProgress(blade.until,duelistSwingTime)));
        air.arc(blade.x,blade.y,r-7,theta-1.1,theta+1.1);
      } else sparkle(air,blade.x,blade.y-44,9,color,.86);
    }
  }

  function drawPads(items,color) {
    for (const c of items) {
      if (c.collected || c===carriedCell) continue;
      pickupPads.lineStyle(0);
      pickupPads.beginFill(color,.10).drawEllipse(c.x,c.y+11,22,10).endFill();
      pickupPads.lineStyle(1.4,color,.43).drawEllipse(c.x,c.y+11,18,7);
    }
  }

  function drawItems(items,color) {
    for (const c of items) {
      if (c.collected || c===carriedCell) continue;
      const wave=Math.sin(age*4.2+c.i*.89);
      c.object.setScale(c.size*(1+wave*.075));
      c.object.setCenterPositionInScene(c.x,c.y-3.5+wave*3);
      if (color) sparkle(air,c.x+17,c.y-13+wave*3,2.5,color,.62+wave*.3);
    }
  }

  function drawLanding() {
    const ready=collected===cells.length;
    const {x,y}=landing;
    ground.lineStyle(ready ? 2.25 : 1.3,ready ? MINT : GOLD,.37+.16*Math.sin(age*4));
    ground.drawEllipse(x,y,ready ? 84 : 78,ready ? 59 : 53);
    if (carriedCell && mode==='play') {
      ground.lineStyle(2,cellTint,.72).drawCircle(x,y,deliveryRadius);
    }
    if (ready && mode==='play') {
      const wave=(age*.65)%1;
      ground.lineStyle(2,MINT,.75*(1-wave)).drawEllipse(x,y,73+wave*20,50+wave*16);
      for (let i=0;i<4;i++){
        const a=i*Math.PI/2+age*.52;
        diamond(air,x+Math.cos(a)*88,y+Math.sin(a)*60,4,MINT,.90);
      }
    }
    if (mode==='repair' && stateTime<2.25) {
      for (let i=0;i<10;i++) {
        const theta=i*PI2/10+stateTime*2.4;
        const r=(1-ease(stateTime/1.65))*145+18;
        const ex=x+Math.cos(theta)*r, ey=y+Math.sin(theta)*r*.66;
        line(air,MINT,.26,1.5,[x,y,ex,ey]);
        diamond(air,ex,ey,6,MINT,clamp((2.3-stateTime)*3,0,1));
      }
    }
    if (mode==='repair' && stateTime>=2.45) {
      const pos=position(ship);
      const power=clamp((stateTime-2.45)*4,0,1);
      for (const offset of [-39,0,39]) {
        const by=pos.y+41;
        const flare=(50+11*Math.sin(age*32+offset))*power;
        air.lineStyle(0);
        air.beginFill(0xfaa7a9,.48*power).drawPolygon([pos.x+offset-13,by,pos.x+offset+13,by,
          pos.x+offset+3-flare*.31,by+flare,pos.x+offset-2-flare*.32,by+flare]).endFill();
        air.beginFill(MINT,.82*power).drawPolygon([pos.x+offset-7,by,pos.x+offset+7,by,
          pos.x+offset-flare*.19,by+flare*.75]).endFill();
      }
    }
  }

  function renderEffects(dt) {
    if (padsDirty) {
      padsDirty = false;
      pickupPads.clear();
      if (mode==='play') {
        drawPads(cells,cellTint);
        drawPads(heals,0xc9f59e);
      }
    }
    ground.clear();
    air.clear();
    drawLanding();
    if (mode==='play') {
      drawItems(cells);
      drawItems(heals,0xc9f59e);
      drawWarnings();
      if (robot.aim) {
        const cursor=robot.aim;
        if (distance(robot,cursor)>22) {
          traceRing(ground,cursor.x,cursor.y,11+3*Math.sin(age*8),MINT,.50);
          diamond(ground,cursor.x,cursor.y,3,MINT,.75);
        }
      }
      if (robot.invincible>0) traceRing(air,robot.x,robot.y,27,0xffa1c0,
        .31+.22*Math.cos(robot.invincible*36),1.6);
    }
    for (let i=bursts.length-1;i>=0;i--) {
      const b=bursts[i];
      b.age+=dt;
      if (b.age>.61) {
        bursts.splice(i,1);
      } else {
        const t=b.age/.61;
        if (b.kind!=='shot') traceRing(air,b.x,b.y,8+37*ease(t),b.color,(1-t)*.76,2.4);
        if (t<.45) sparkle(air,b.x,b.y,10*(1-t/.55),b.color,(1-t)*.88);
      }
    }
    for (let i=motes.length-1;i>=0;i--) {
      const p=motes[i];
      p.life-=dt;
      if (p.life<=0) {
        motes.splice(i,1);
      } else {
        p.x+=p.vx*dt;
        p.y+=p.vy*dt;
        sparkle(air,p.x,p.y,p.r,p.color,Math.min(1,p.life/p.initial*1.45));
      }
    }
  }

  function advanceToNow() {
    const now=performance.now();
    const dt=(now-updatedAt)/1000*runtimeScene.getTimeManager().getTimeScale();
    updatedAt=now;
    if (dt<=0 || mode==='result' || settingsMenu.open || document.hidden || game.isPaused()) return;
    if (mode==='intro') {
      if (intro.tick(dt)) {
        mode = 'play';
        padsDirty = true;
        game.atlasInput.reset();
      }
    } else if (mode==='play') {
      // A slow display frame still advances the level in short, collision-safe steps.
      // Visibility changes reset updatedAt. Bound recovery from a suspended OS process.
      const elapsed=Math.min(dt,2);
      const steps=Math.ceil(elapsed*100);
      const step=elapsed/steps;
      for (let n=0;n<steps && mode==='play';n++) {
        age+=step;
        play(step);
      }
    } else {
      age+=dt;
      stateTime+=dt;
      if (mode==='repair') repair(dt);
      else if (mode==='shutdown' && stateTime>=1.1) showResult(false);
      else if (mode==='transit' && stateTime>=.35) startLevel(level.number+1);
    }
  }

  return {
    tick() {
      advanceToNow();
      if (mode==='intro' || mode==='play') syncMeteorStorm();
      if (mode==='play') {
        // Keep warnings visible long enough to react even when frames are throttled.
        const dt = Math.min(.09,playTime-lastMeteorTick);
        lastMeteorTick = playTime;
        if (dt>0 && !settingsMenu.open) meteors?.update(dt);
        meteors?.draw();
      }
      if (mode!=='result') {
        settingsMenu.update(mode==='play');
        animateRobot();
        drawEnemy(gun);
        drawEnemy(blade,true);
        for (const b of bolts) {
          b.object.setCenterPositionInScene(b.x,b.y);
          b.object.setZOrder(Math.round(b.y)+3);
        }
        hud();
        renderEffects(age-drawnAt);
        drawnAt=age;
      }
    },
    // Read-only telemetry for the scene debugger and repeatable browser checks.
    getTelemetry() {
      return {
        mode, result, playTime, stateTime, energy:robot.energy, collected, lastDamage, damageCount,
        totalPlayTime:previousPlayTime + playTime,
        carriedCell:carriedCell?.i ?? null, settingsOpen:settingsMenu.open,
        level:level.number, totalLevels:level.total,
        intro:{elapsed:intro.elapsed,duration:intro.duration},
        crystalAnimation:level.CrystalAnimation || 'Default', meteors:meteors?.telemetry() ?? null,
        runSpeed, shotSpeed,
        robot:{x:robot.x,y:robot.y,invincible:robot.invincible,speed:robot.speed,aim:robot.aim},
        gun:{x:gun.x,y:gun.y,aim:gun.aim,phase:gun.phase,until:gun.until},
        blade:{x:blade.x,y:blade.y,aim:blade.aim,phase:blade.phase,until:blade.until},
        cells:cells.map(({x,y,collected})=>({x,y,collected})),
        heals:heals.map(({x,y,collected})=>({x,y,collected})), obstacles, landing,
        ship:{...position(ship),animation:ship.getAnimationName()},
        bolts:bolts.map(({x,y,vx,vy,life})=>({x,y,vx,vy,life}))
      };
    }
  };
}

tickScene(planet);
};
gdjs.EmeraldCanyonCode.eventsList0 = function(runtimeScene) {

{


gdjs.EmeraldCanyonCode.userFunc0x79edb8(runtimeScene);

}


};

gdjs.EmeraldCanyonCode.func = function(runtimeScene) {
runtimeScene.getOnceTriggers().startNewFrame();

gdjs.EmeraldCanyonCode.GDBackdropObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDRobotObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDGunnerObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDDuelistObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDCellObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDHealObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDBoltObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDCannonObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDSwordObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDObstacleObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDShipObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDTypefaceTitleObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDTypefaceTextObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDTypefaceMonoObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDMeteorRockObjects1.length = 0;

gdjs.EmeraldCanyonCode.eventsList0(runtimeScene);
gdjs.EmeraldCanyonCode.GDBackdropObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDRobotObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDGunnerObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDDuelistObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDCellObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDHealObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDBoltObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDCannonObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDSwordObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDObstacleObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDShipObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDTypefaceTitleObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDTypefaceTextObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDTypefaceMonoObjects1.length = 0;
gdjs.EmeraldCanyonCode.GDMeteorRockObjects1.length = 0;


return;

}

gdjs['EmeraldCanyonCode'] = gdjs.EmeraldCanyonCode;
