function splash() {
  levelRegistry();
  const front = layer('Interface');
  const fx = ink(front);
  const title = label(front,'INVICAT117 presents',54,WHITE,'Title',640,442,.5,.5);
  const skip = label(front,'Коснитесь, чтобы пропустить',20,SOFT,'Text',640,621,.5,.5);
  const logo = runtimeScene.getObjects('Emblem')[0];
  const audio = audioShared();
  const started = performance.now();
  let exited = false;
  function next() {
    if (exited) return;
    exited = true;
    audio.fx('ident',58);
    goto('Menu');
  }
  setPointerHandler({down() {}, move() {}, up: next, cancel() {}});
  return {
    tick() {
      const age = (performance.now() - started) / 1000;
      const fade = ease(age / .75) * clamp((3.05 - age) / .42,0,1);
      title.alpha = fade;
      title.y = 442 + (1 - ease(age / .75)) * 17;
      skip.alpha = fade * .78;
      logo.setOpacity(255 * fade);
      logo.setAngle((1 - ease(age / 1.08)) * -19);
      fx.clear();
      for (let i = 0; i < 24; i++) {
        const a = i * 2.39996 + age * (i % 2 ? .19 : -.22);
        const r = 85 + i * 7 + 12 * Math.sin(age * 1.6 + i);
        sparkle(fx,640 + Math.cos(a)*r,307 + Math.sin(a)*r*.61,
          i % 4 ? 1.8 : 4.2,i % 3 ? MINT : GOLD,fade * (.2 + (i % 5) * .10));
      }
      const scanY = 210 + 290 * ease(age / 2.8);
      line(fx,MINT,.28 * fade,1.4,[396,scanY,883,scanY]);
      line(fx,0x575775,.95*fade,1.1,[536,508,744,508]);
      line(fx,MINT,.85*fade,2,[536,508,536+208*clamp(age/3,0,1),508]);
      if (age >= 3) next();
    }
  };
}

tickScene(splash);
