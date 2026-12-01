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
