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
