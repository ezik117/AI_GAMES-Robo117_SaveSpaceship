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
