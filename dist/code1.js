gdjs.MenuCode = {};
gdjs.MenuCode.localVariables = [];
gdjs.MenuCode.idToCallbackMap = new Map();
gdjs.MenuCode.GDBackdropObjects1= [];
gdjs.MenuCode.GDHeroObjects1= [];
gdjs.MenuCode.GDEmblemObjects1= [];
gdjs.MenuCode.GDMenuMatteObjects1= [];
gdjs.MenuCode.GDRoboTitleObjects1= [];
gdjs.MenuCode.GDMissionTitleObjects1= [];
gdjs.MenuCode.GDMenuTaglineObjects1= [];
gdjs.MenuCode.GDMenuSynopsisObjects1= [];
gdjs.MenuCode.GDTypefaceTitleObjects1= [];
gdjs.MenuCode.GDTypefaceTextObjects1= [];
gdjs.MenuCode.GDTypefaceMonoObjects1= [];
gdjs.MenuCode.GDMeteorRockObjects1= [];


gdjs.MenuCode.userFunc0x7a04c0 = function GDJSInlineCode(runtimeScene) {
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

function menu() {
  const front = layer('Interface');
  const ambient = ink(front);
  const layout = ink(front);
  const audio = audioShared();
  if (audio.musicEnabled) {
    audio.resumeAudio();
    audio.startMusic();
  }
  const hero = runtimeScene.getObjects('Hero')[0];
  const headline = label(front,'Робот на\nнеизвестной\nпланете',69,WHITE,'Title',59,143);
  headline.style.lineHeight = 70;
  label(front,'INVICAT117',22,WHITE,'Mono',116,72,0,.5);

  label(front,'Сигнал бедствия',19,MINT,'Text',62,119);
  line(layout,0x8b768d,.55,1,[62,376,491,376]);
  const synopsis = label(front,
    'Аварийная посадка. Соберите десять\nэнергоэлементов и верните корабль в строй.',
    23,WHITE,'Text',62,399);
  synopsis.style.lineHeight = 34;
  const start = button(front,62,507,320,70,'Начать игру',{primary:true,icon:'arrow',size:29});
  const fullscreen = button(front,785,45,292,58,'Во весь экран',{icon:'fullscreen',size:24});
  const fullscreenStatus = label(front,'',19,WHITE,'Text',1218,126,1,.5);
  const screen = fullscreenControl(fullscreen,fullscreenStatus,'Во весь экран');
  const sound = button(front,1093,45,125,58,'Звук',{icon:audio.enabled ? 'sound' : 'mute',size:20});
  symbol(layout,'touch',416,530,MINT);
  const movementHint = label(front,'Удерживайте палец,\nчтобы двигаться',19,SOFT,'Text',440,542,0,.5);
  movementHint.style.lineHeight = 24;

  const credits = [
    {role:'Creative Director & Game Designer',name:'Егор Ермолаев',x:62},
    {role:'Technical Director & Developer',name:'Андрей Ермолаев',x:411},
  ];
  line(layout,0x8b768d,.55,1,[62,592,713,592]);
  for (const {role,name,x} of credits) {
    line(layout,MINT,.75,2,[x,592,x+28,592]);
    label(front,role,18,SOFT,'Text',x,610,0,.5);
    label(front,name,29,WHITE,'Title',x,640,0,.5);
  }

  layout.lineStyle(0).beginFill(INK,.90).drawRect(0,674,WIDTH,46).endFill();
  line(layout,0x8b768d,.55,1,[62,674,1218,674]);
  label(front,'Developed with AI assistance',17,SOFT,'Text',62,697,0,.5);
  label(front,'© 2026 INVICAT117',17,SOFT,'Mono',640,697,.5,.5);
  label(front,'v' + gdjs.projectData.properties.version,16,SOFT,'Mono',1218,697,1,.5);
  setPointerHandler(controls([
    {button:start, action() { audio.fx('ui'); startNewGame(); }},
    {button:fullscreen, action() { audio.fx('ui'); screen.toggle(); }},
    {button:sound, action() { audio.toggle(); audio.fx('ui'); sound.refresh(audio.enabled ? 'sound' : 'mute'); }}
  ]));

  let age = 0;
  return {
    tick(dt) {
      screen.update();
      age += dt;
      hero.setCenterPositionInScene(957,475 + Math.sin(age*1.8)*3);
      ambient.clear();
      for (let i = 0; i < 26; i++) {
        const x = 654 + (i * 71) % 582 + Math.sin(age*.55 + i*1.6)*12;
        const y = 236 + (i * 61) % 419 - (age*(3+i%7)) % 39;
        sparkle(ambient,x,y,i%4 ? 1.6 : 3.4,i%3 ? GOLD : MINT,
          .21+.23*(.5+.5*Math.sin(age*1.7+i)));
      }
      traceRing(ambient,1081,291,16+4*Math.sin(age*2),MINT,.12,1.2);
    }
  };
}

tickScene(menu);
};
gdjs.MenuCode.eventsList0 = function(runtimeScene) {

{


gdjs.MenuCode.userFunc0x7a04c0(runtimeScene);

}


};

gdjs.MenuCode.func = function(runtimeScene) {
runtimeScene.getOnceTriggers().startNewFrame();

gdjs.MenuCode.GDBackdropObjects1.length = 0;
gdjs.MenuCode.GDHeroObjects1.length = 0;
gdjs.MenuCode.GDEmblemObjects1.length = 0;
gdjs.MenuCode.GDMenuMatteObjects1.length = 0;
gdjs.MenuCode.GDRoboTitleObjects1.length = 0;
gdjs.MenuCode.GDMissionTitleObjects1.length = 0;
gdjs.MenuCode.GDMenuTaglineObjects1.length = 0;
gdjs.MenuCode.GDMenuSynopsisObjects1.length = 0;
gdjs.MenuCode.GDTypefaceTitleObjects1.length = 0;
gdjs.MenuCode.GDTypefaceTextObjects1.length = 0;
gdjs.MenuCode.GDTypefaceMonoObjects1.length = 0;
gdjs.MenuCode.GDMeteorRockObjects1.length = 0;

gdjs.MenuCode.eventsList0(runtimeScene);
gdjs.MenuCode.GDBackdropObjects1.length = 0;
gdjs.MenuCode.GDHeroObjects1.length = 0;
gdjs.MenuCode.GDEmblemObjects1.length = 0;
gdjs.MenuCode.GDMenuMatteObjects1.length = 0;
gdjs.MenuCode.GDRoboTitleObjects1.length = 0;
gdjs.MenuCode.GDMissionTitleObjects1.length = 0;
gdjs.MenuCode.GDMenuTaglineObjects1.length = 0;
gdjs.MenuCode.GDMenuSynopsisObjects1.length = 0;
gdjs.MenuCode.GDTypefaceTitleObjects1.length = 0;
gdjs.MenuCode.GDTypefaceTextObjects1.length = 0;
gdjs.MenuCode.GDTypefaceMonoObjects1.length = 0;
gdjs.MenuCode.GDMeteorRockObjects1.length = 0;


return;

}

gdjs['MenuCode'] = gdjs.MenuCode;
