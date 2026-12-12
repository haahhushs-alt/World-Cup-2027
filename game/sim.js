// World Cup 2027 — match simulation. Coordinates and velocities use metres and seconds.
(function (global) {
  'use strict';
  const WC = global.WC = global.WC || {};
  const LEN = 52.5, WID = 34, GOAL = 3.66, BAR = 2.44, R = 0.11, GRAVITY = 9.81;
  const ROLL_DRAG = .40, TAU = 2*Math.PI;
  const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const len = (x, z) => Math.hypot(x, z);
  const distance = (a, b) => len(a.x-b.x, a.z-b.z);
  const pick = (a, b, t) => a + (b-a)*t;
  const unit = (x,z) => {const n = len(x,z) || 1; return [x/n,z/n];};
  const segmentDist = (p,a,b) => {
    const x=b.x-a.x,z=b.z-a.z,t=clip(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
    return len(p.x-a.x-t*x,p.z-a.z-t*z);
  };
  const FORM = [[-49,0,'GK',1],[-30,-23,'RB',2],[-34,-8,'CB',4],[-34,8,'CB',5],
    [-30,23,'LB',3],[-14,0,'DM',6],[-7,-13,'CM',8],[-7,13,'CM',10],
    [8,-22,'RW',7],[13,0,'ST',9],[8,22,'LW',11]];
  const DEFAULT_NAMES = [
    ['Vega','Costa','Duarte','Ríos','Leal','Mora','Vidal','Reyes','Cruz','Soler','Paz'],
    ['Meyer','Brandt','Keller','Adler','Stahl','Falk','Lenz','Winter','Wolf','Bauer','Klein']
  ];
  const LABELS={kickoff:'开球',throw:'界外球',corner:'角球',goalKick:'球门球',free:'直接任意球',
    indirect:'间接任意球',offside:'越位 · 间接任意球',penalty:'点球',drop:'坠球'};
  const TACTIC = {defend:'defend',defensive:'defend',defense:'defend',balanced:'balanced',balance:'balanced',attack:'attack',attacking:'attack',offensive:'attack'};
  const KICKS = new Set(['shoot','chip','curve','power','pass','highPass','oneTwo','halfPass','through','powerThrough','loftThrough']);
  const SHOTS = new Set(['shoot','chip','curve','power']);
  const SKILLS = new Set(['skill','stepover','roulette','feint','roll','rainbow','dragBack','skillLeft','skillRight']);
  const SETTINGS = [
    {reaction:0.96,v:0.86,tackle:0.43,accuracy:0.62,save:0.53},
    {reaction:0.69,v:0.95,tackle:0.60,accuracy:0.76,save:0.65},
    {reaction:0.45,v:1.01,tackle:0.74,accuracy:0.86,save:0.76},
    {reaction:0.27,v:1.06,tackle:0.83,accuracy:0.94,save:0.85}
  ];
  class Sim {
    constructor(options={}) {
      this.mode=options.mode||'match';
      this.difficulty=clip(Math.round(Number(options.difficulty)||0),0,3);
      this.tactic=TACTIC[options.tactic]||'balanced';
      this.random=typeof options.random==='function'?options.random:Math.random;
      this.half=1; this.clock=0; this.elapsed=0; this.phase='restart';
      this.score=[0,0];this.goals=[]; this.teams=[]; this.players=[]; this.events=[];
      this.teams=[options.homeNames || DEFAULT_NAMES[0],options.awayNames || DEFAULT_NAMES[1]];
      for(let t=0;t<2;t++) FORM.forEach(([fx,fz,role,number],i)=>{
        const entry=this.teams[t][i] || DEFAULT_NAMES[t][i], dir=this.attackDir(t);
        this.players.push({id:11*t+i,team:t,number:entry.number||number,name:typeof entry==='string'?entry:entry.name||DEFAULT_NAMES[t][i],
          role,keeper:i===0,active:true,stamina:1,cards:0,goals:0,x:fx*dir,z:fz*dir,vx:0,vz:0,heading:t?Math.PI:0,
          anim:'idle',animTime:0,think:0,runFor:0,duel:0,skillTime:0,stride:i*.89,lean:0,baseX:fx,baseZ:fz});
      });
      this.ball={x:0,y:R,z:0,vx:0,vy:0,vz:0,spin:0,owner:null};
      this.controlled=9; this.input={x:0,z:0,sprint:false};
      this.lastTouch=null; this.possession=[0,0]; this.stats={shots:[0,0],fouls:[0,0],corners:[0,0],offsides:[0,0],saves:[0,0],passes:[0,0],completed:[0,0],tackles:[0,0],yellow:[0,0],red:[0,0]};
      this.replayFrames=[]; this.replayView=null; this.recordIn=0; this.replayAt=0;
      this.stageTime=0; this.subTime=0; this.added=0; this.addedPosted=false; this.restart=null;
      this.lock=0; this.ownerTime=0; this.kickData=null; this.offside=new Set(); this.advantage=null;
      this.practice={attempts:0,goals:0}; this.practiceTime=0; this.sprintBurst=0;
      this.subs=[0,0];this.windows=[0,0];this.restartSerial=0;this.lastWindow=[-1,-1];this.pending=[[],[]];this.bench=(options.bench||[['','Vela','Toro','Luca','Santos','Melo','Pardo'],['','Graf','Lutz','Ernst','Roth','Haas','Maas']]).map(a=>a.map((n,i)=>({name:n||'Vale',number:12+i,used:false})));
      this.switchCooldown=0;
      this.tackleWindow=0;
      this.resetFormation();
      if(this.mode==='penalty'||this.mode==='freekick') this.practiceRestart();
      else this.setRestart('kickoff',0,0,0);
    }
    attackDir(t=0){return (t===0?1:-1)*(this.half===1?1:-1);}
    get frame(){return this.replayView || this;}
    get selected(){return this.players[this.controlled];}
    get difficultySettings(){return SETTINGS[this.difficulty];}
    emit(type,label,details={}){this.events.push(Object.assign({type,label},details)); if(this.events.length>200)this.events.shift();}
    drainEvents(){return this.events.splice(0);}
    setTactic(v){
      if(TACTIC[v]) {this.tactic=TACTIC[v];this.emit('tactic',{balanced:'平衡',defend:'防守',attack:'进攻'}[this.tactic]);}
    }
    setDifficulty(v){this.difficulty=clip(Math.round(Number(v)||0),0,3);}
    playerList(t){return this.players.filter(p=>p.team===t && p.active);}
    nearest(t,x,z,exclude=-1,allowKeeper=false){
      let best=null,n=Infinity;
      for(const p of this.players){
        if(!p.active||p.team!==t||p.id===exclude||(!allowKeeper&&p.keeper))continue;
        const d=len(p.x-x,p.z-z); if(d<n){n=d;best=p;}
      } return best;
    }
    chooseControl(p){
      if(!p||!p.active||p.team!==0)return;
      this.controlled=p.id;
    }
    resetFormation(){
      for(const p of this.players){const d=this.attackDir(p.team);p.x=p.baseX*d;p.z=p.baseZ*d;
        p.vx=0;p.vz=0;p.heading=d>0?0:Math.PI;p.runFor=0;p.anim='idle';p.animTime=0;}
    }
    put(p,x,z){
      if(!p)return;p.x=clip(x,-LEN+0.24,LEN-0.24);p.z=clip(z,-WID+0.24,WID-0.24);p.vx=p.vz=0;
    }
    inBox(player,x,z){return (x*this.attackDir(player.team)<-LEN+16.5 && Math.abs(z)<20.16);}
    practiceRestart(){
      this.resetFormation();
      const pk=this.mode==='penalty',d=this.attackDir(0),z=pk?0:pick(-11,11,this.random());
      this.setRestart(pk?'penalty':'free',0,d*(LEN-(pk?11:22+this.random()*6)),z);
      this.practiceTime=0;
    }
    requestSub(team,player,slot){
      const p=this.players[player],sub=this.bench[team]?.[slot];
      if(this.mode!=='match'||this.subs[team]+this.pending[team].length>=5||!p?.active||p.team!==team||!sub||sub.used||this.pending[team].some(a=>a.player===player||a.slot===slot))return false;
      if(this.windows[team]>=3 && this.phase!=='halftime' &&
        !(this.phase==='restart'&&this.lastWindow[team]===this.restartSerial))return false;
      this.pending[team].push({player,slot});if(['halftime','restart'].includes(this.phase))this.applySubs(team,this.phase==='halftime');return true;
    }
    applySubs(team,interval=false){
      if(!this.pending[team].length||(!interval&&this.windows[team]>=3&&this.lastWindow[team]!==this.restartSerial))return;
      for(const {player,slot} of this.pending[team]){const p=this.players[player],sub=this.bench[team][slot];if(!p.active||sub.used)continue;
        p.name=sub.name;p.number=sub.number;p.cards=0;p.goals=0;p.stamina=1;sub.used=true;this.subs[team]++;this.emit('sub','替补上场 · '+p.name);}
      if(!interval&&this.lastWindow[team]!==this.restartSerial){this.windows[team]++;this.lastWindow[team]=this.restartSerial;}this.pending[team]=[];
    }
    setRestart(type,team,x,z){
      this.queuedKick=null;this.receiving=null;this.goalImpact=null;
      this.manualSwitch=0;this.switchCooldown=0;this.tackleWindow=0;this.sprintBurst=0;
      this.helper=null;this.rebound=false;
      for(const player of this.players){
        player.runFor=0;player.skillTime=0;player.jockey=false;player.wall=false;
        player.anim='idle';player.animTime=0;player.vx=player.vz=0;
      }
      if(this.mode!=='match' && this.phase==='live' && this.practiceTime>0){
        this.endPracticeAttempt('本轮结束');return;
      }
      this.restartSerial++;
      this.applySubs(0);this.applySubs(1);this.phase='restart';this.stageTime=0;this.replayFrames=[];this.replayView=null;this.recordIn=0;this.advantage=null;this.kickData=null;this.offside.clear();
      const d=this.attackDir(team);
      x=clip(x,-LEN,LEN);z=clip(z,-WID,WID);
      if(type==='kickoff'){this.resetFormation();x=z=0;}
      if(type==='goalKick'){x=d*(-LEN+5.5);z=(z<0?-1:1)*8.7;}
      if(type==='corner'){x=d*(LEN-0.2);z=Math.sign(z||1)*(WID-0.25);this.stats.corners[team]++;}
      if(type==='penalty'){x=d*(LEN-11);z=0;}
      if((type==='indirect'||type==='offside')&&x*d>LEN-5.5&&Math.abs(z)<9.16)x=d*(LEN-5.5);
      let p=type==='kickoff'||type==='penalty'?this.players[11*team+9]:this.nearest(team,x,z);
      if(type==='goalKick'||type==='drop'&&x*d<-36&&Math.abs(z)<20)p=this.players[11*team];
      if(!p||!p.active)p=this.nearest(team,x,z,-1,true);
      if(!p){this.finishMatch();return;}
      this.restart={type,team,x,z,taker:p.id};
      const b=this.ball;Object.assign(b,{x,z,y:type==='throw'?2:R,vx:0,vy:0,vz:0,spin:0,owner:null});
      this.lastTouch=null;
      this.put(p,x-d*0.5,z);
      for(const q of this.players){
        if(!q.active||q.id===p.id)continue;
        const friendly=q.team===team;
        if(type==='kickoff'){
          if(q.x*this.attackDir(q.team)>-0.5)q.x=-this.attackDir(q.team)*(friendly?4:10);
          if(!friendly&&distance(q,b)<9.2)this.put(q,d*9.25,q.z||1);
        } else if(type==='corner'){
          if(!q.keeper && (q.id%11>=8 || (!friendly && q.id%11<=4))){
            const lane=(q.id%11>=8?q.id%11-9:q.id%11-2.5)*3.8;
            this.put(q,d*(LEN-(friendly?8:6)-(q.id%3)*1.4),lane);
          }
        } else if(type==='penalty'){
          if(q.keeper && !friendly){this.put(q,d*(LEN-0.12),0);continue;}
          if(!q.keeper){this.put(q,d*(LEN-18.4-2*(q.id%4)),((q.id%6)-2.5)*5+(friendly?1:-1));}
        } else if(type==='goalKick'&&!friendly && q.x*d<-LEN+16.5&&Math.abs(q.z)<20.16)q.x=d*(-LEN+17);
        else if((type==='free'||type==='indirect')&&x*d>20&&!friendly&&!q.keeper&&[2,3,5].includes(q.id%11)){
          const i=[2,3,5].indexOf(q.id%11)-1;
          const [ux,uz]=unit(d*LEN-x,-z);
          this.put(q,x+9.5*ux-i*.69*uz,z+9.5*uz+i*.69*ux);
          q.wall=true;q.heading=Math.atan2(-uz,-ux);
        }
        if(q.team!==team){
          const radius=type==='throw'?2.05:type==='drop'?4.1:9.17;
          if(['free','indirect','offside','corner','throw','drop'].includes(type)&&distance(q,b)<radius){
            const [ux,uz]=unit(q.x-x||d,q.z-z);this.put(q,x+ux*radius,z+uz*radius);
          }
        }
      }
      p.heading=Math.atan2(type==='throw'?-Math.sign(z):0,type==='throw'?0:d);
      if(type==='penalty'||(type==='free'&&x*d>20)){
        p.heading=Math.atan2(-z,d*LEN-x);
        this.put(p,x-Math.cos(p.heading)*.48+Math.sin(p.heading)*.39,z-Math.sin(p.heading)*.48-Math.cos(p.heading)*.39);
        const keeper=this.players[11*(1-team)];
        keeper.heading=d===1?Math.PI:0;
        if(type==='free')this.put(keeper,d*(LEN-1.4),clip(z*.09,-1.7,1.7));
      }
      if(team===0)this.chooseControl(p);else this.chooseControl(this.nearest(0,x,z));
      this.emit('restart',LABELS[type],{restart:type,team,player:p.id});
    }
    get setPiece(){
      const restart=this.restart;
      return this.phase==='restart'&&restart?.team===0&&
        (restart.type==='penalty'||(restart.type==='free'&&restart.x*this.attackDir()>20));
    }
    placement(stick){
      const lateral=clip(stick.z,-1,1);
      const height=clip(stick.x*this.attackDir(),-1,1);
      return {z:lateral*3.29,y:1.18+height*.96};
    }
    endPracticeAttempt(label){
      this.kickData=null;this.phase='attempt';this.stageTime=0;this.practiceTime=0;this.ball.owner=null;
      this.emit('practice',label,{attempts:this.practice.attempts,goals:this.practice.goals});
    }
    startRestart(kind,aim){
      const rest=this.restart;if(!rest)return false;
      const p=this.players[rest.taker];
      if(rest.type==='penalty'&&!SHOTS.has(kind))return false;
      if(rest.type==='throw'&&SHOTS.has(kind))kind='highPass';
      if(rest.type==='drop'){
        this.phase='live';this.restart=null;this.takeBall(p);return true;
      }
      if(!KICKS.has(kind))return false;
      this.capture();this.phase='live';this.stageTime=0;this.restart=null;this.takeBall(p);
      Object.assign(this.ball,{x:rest.x,z:rest.z,y:rest.type==='throw'?2:R});
      if(this.mode!=='match'){this.practice.attempts++;this.practiceTime=8;}
      this.kick(p,kind,rest.type,aim);
      if(rest.type==='throw'){p.anim='throw';p.animTime=.5;}
      return true;
    }
    takeBall(p,settle=false){
      const b=this.ball;
      if(this.kickData?.team===p.team&&!this.kickData.shot&&this.kickData.kicker!==p.id)this.stats.completed[p.team]++;
      this.rebound=false;
      this.helper=null;
      this.tackleWindow=0;
      this.receiving=settle?{id:p.id,x:b.x,y:b.y,z:b.z}:null;this.lastTouch=p.id;b.owner=p.id;b.vx=b.vy=b.vz=b.spin=0;
      this.kickData=null;this.offside.clear();this.ownerTime=0;
      p.think=p.team===1?this.difficultySettings.reaction*(.55+this.random()*.6):.6;
      if(p.team===0)this.chooseControl(p);
      if(settle)this.emit('receive','接球',{player:p.id,team:p.team});
      this.syncBall(p);
      const queued=this.queuedKick;
      this.queuedKick=null;
      if(settle&&queued?.player===p.id&&queued.until>=this.elapsed){
        this.action(queued.kind,queued.power,queued.aim);
      }
    }
    syncBall(p){
      const b=this.ball,speed=len(p.vx,p.vz),foot=Math.sin(p.stride),roll=Math.cos(p.stride)**2;
      const reach=p.keeper&&this.inBox(p,p.x,p.z)?.25:.39+Math.min(speed*.04,.32)+roll*Math.min(.48,speed*.052);
      const step=p.anim==='skill'?Math.sin(Math.PI*clip(p.animTime/.42,0,1)):0;
      const side=foot*(.12+.02*Math.min(speed,5))-step*(p.skillSide||0)*.23;
      b.x=p.x+Math.cos(p.heading)*reach+Math.sin(p.heading)*side;
      b.z=p.z+Math.sin(p.heading)*reach-Math.cos(p.heading)*side;
      b.y=R+roll*Math.min(.046,speed*.0055);
      if(p.anim==='catch')b.y=R+.96*clip(p.animTime/.28,0,1);
      b.vx=p.vx;b.vz=p.vz;
      const receive=this.receiving;
      if(receive?.id===p.id){
        const t=clip(this.ownerTime/.18,0,1),progress=1-(1-t)**2;
        b.x=pick(receive.x,b.x,progress);
        b.y=pick(receive.y,b.y,progress);
        b.z=pick(receive.z,b.z,progress);
        if(t>=1)this.receiving=null;
      }
    }
    action(kind,power=.65,aim=this.input){this.shotPower=clip(power,.4,1);if(kind==='pullback')kind='dragBack';
      if(kind==='skip'){if(this.phase==='goal')this.startReplay();else if(this.phase==='replay')this.afterGoal();
        else if(this.phase==='halftime')this.newHalf();else if(this.phase==='attempt')this.practiceRestart();return true;}
      if(this.phase==='restart'){
        if(this.restart.team===0 && (KICKS.has(kind)||kind==='tackle'))return this.startRestart(kind==='tackle'?'pass':kind,aim);
        return false;
      }
      if(this.phase!=='live')return false;
      const p=this.selected;
      if(kind==='switch'||kind==='directionalSwitch'){
        if(this.ball.owner===p.id)return false;
        const target=this.switchTarget(kind==='directionalSwitch'?aim:null);
        if(!target)return false;
        this.queuedKick=null;this.manualSwitch=1.45;this.tackleWindow=0;
        this.chooseControl(target);
        return true;
      }
      if(kind==='sprint'||kind==='tackle'){
        if(kind==='sprint')this.sprintBurst=.27;
        if(this.players[this.ball.owner]?.team===1){
          this.tackleWindow=kind==='tackle'?.24:.16;
          this.tryTackle(p,true);
        }
        return true;
      }
      if(this.ball.owner!==p.id){
        if(KICKS.has(kind)&&this.ball.owner===null&&this.kickData?.target===p.id&&this.kickData.team===0){
          this.queuedKick={player:p.id,kind,power,aim:{x:aim.x,z:aim.z},until:this.elapsed+.38};
          return true;
        }
        return false;
      }
      if(kind==='fake'||SKILLS.has(kind)) {
        if(p.skillTime>0)return false;
        const sign=['skillLeft','dragBack'].includes(kind)?-1:1;
        const angle=({roulette:1.25,roll:.9,dragBack:2.85,fake:.48,stepover:.26,rainbow:.64}[kind]||.80)*sign;
        const axis=len(aim.x,aim.z)>.32?Math.atan2(aim.z,aim.x):p.heading;
        p.skillTime=kind==='dragBack'?.42:kind==='fake'?.24:.32;
        p.skillHeading=kind==='fake'?axis:p.heading+angle;
        p.skillSide=sign;p.skillKind=kind;
        p.anim=kind==='fake'?'kick':'skill';p.animTime=kind==='fake'?.31:.42;
        if(kind==='fake')p.kickStyle='fake';
        this.emit('skill',kind==='fake'?'假射':'花式过人',{player:p.id,action:kind});return true;
      }
      if(KICKS.has(kind)){this.kick(p,kind,null,aim);return true;}return false;
    }
    receiver(p,kind,ax,az){
      const d=this.attackDir(p.team),through=kind.toLowerCase().includes('through');
      const long=kind==='highPass'||kind==='loftThrough'||kind==='powerThrough';
      const targetDist=long?27:through?20:14;
      let best=null,n=-Infinity;
      for(const q of this.playerList(p.team)){
        if(q.id===p.id)continue;
        const dx=q.x-p.x,dz=q.z-p.z,dist=len(dx,dz)||1;
        const lane=dx/dist*ax+dz/dist*az;
        let nearestEnemy=9,clearance=4;
        for(const e of this.players)if(e.active&&e.team!==p.team){
          nearestEnemy=Math.min(nearestEnemy,distance(e,q));
          if(distance(e,p)>2)clearance=Math.min(clearance,segmentDist(e,p,q));
        }
        const open=clip(nearestEnemy-3,-3,5);
        const value=lane*16-Math.abs(dist-targetDist)*.31+open*.49+clearance*(kind==='highPass'||kind==='loftThrough'?.18:.9)+(through?clip(dx*d,-20,24)*.16:0)-
          (q.keeper&&ax*d>-.4?15:0)+(q.runFor>0?2:0)-(dist<2?18:0);
        if(value>n){n=value;best=q;}
      }return best;
    }
    kick(p,kind,restartType=null,aim=this.input){
      const b=this.ball,d=this.attackDir(p.team),shot=SHOTS.has(kind),human=p.team===0&&p.id===this.controlled;
      const dx=Math.cos(p.heading),dz=Math.sin(p.heading);
      const manual=human&&len(aim.x,aim.z)>.12;
      let [ax,az]=manual?unit(aim.x,aim.z):unit(dx,dz);
      let tx,tz,speed,lift,target=null;
      if(shot){
        this.stats.shots[p.team]++;
        const styleAccuracy=human?.94:this.difficultySettings.accuracy;
        const pressure=this.nearest(1-p.team,p.x,p.z,-1,true);
        const rushed=pressure?clip(1-distance(p,pressure)/4,0,1):0,range=clip((LEN-p.x*d-12)/22,0,1),angle=clip(Math.abs(p.z)/19,0,1);
        const scatter=(human?1.15:2.9)*(1.9-styleAccuracy)*(1+range*.65+rushed*.8+angle*.7);
        const error=(this.random()-.5)*scatter*(kind==='power'?1.45:1);
        const placed=human&&(restartType==='penalty'||(restartType==='free'&&p.x*d>20));
        const targetPoint=placed?this.placement(aim):null;
        tx=d*(LEN+(placed?0:1));
        const keeper=this.players[11*(1-p.team)];
        const corner=human?.72:.30+.37*styleAccuracy;
        const side=manual?clip(az,-1,1):keeper.z>.4?-corner:keeper.z<-.4?corner:(this.random()<.5?-corner:corner);
        tz=placed?targetPoint.z+error*.48:clip(side*(GOAL+.33)+error,-GOAL-1.8,GOAL+1.8);
        speed={shoot:27.5,power:36,curve:25.6,chip:16.5}[kind]*(.96+.08*this.random())*(human?.68+(this.shotPower||.65)*.48:1);
        if(restartType==='free'&&kind!=='power')speed*=.86;
        const time=len(tx-b.x,tz-b.z)/speed;
        const aimY=placed?targetPoint.y:kind==='power'?.65:kind==='chip'?1.85:kind==='curve'?1.55:1.0;
        lift=clip((aimY+(human?.04:.35)*this.random()*(rushed+angle)-b.y)/Math.max(.18,time)+.5*GRAVITY*time,1.2,kind==='chip'?13:10);
        if(kind==='chip'&&time>.75&&!placed)lift+=.35;
        if(placed)lift=(aimY-b.y)/time+.5*GRAVITY*(time-1/60);
      }else{
        target=this.receiver(p,kind,ax,az);
        if(!target)return;
        const through=['through','powerThrough','loftThrough'].includes(kind);
        const travel=clip(distance(b,target)/21,.18,1.15);
        const lead=through?(kind==='powerThrough'?6.3:4.3):0;
        tx=clip(target.x+target.vx*travel+lead*d,-LEN+1,LEN-1);
        tz=clip(target.z+target.vz*travel,-WID+1,WID-1);
        // A lone player taking a corner aims between the six-yard box and the penalty mark.
        if(restartType==='corner'&&!manual){tx=d*(LEN-9.5);tz=pick(-2.8,2.8,this.random());}
        const dist=len(tx-b.x,tz-b.z);
        const aerial=kind==='highPass'||kind==='loftThrough'||kind==='halfPass'||restartType==='throw'||restartType==='corner';
        speed=clip((through?12:10.7)+dist*(through?.63:.56),10,through?34:30);
        if(aerial){
          const flight=clip((kind==='halfPass'?.61:1.04)+dist*.018,.55,2.35);
          speed=dist/flight;lift=GRAVITY*flight*.5+(R-b.y)/flight;
        }else lift=.34;
        if(kind==='oneTwo'){p.runFor=3.2;p.runX=clip(p.x+15*d,-48,48);p.runZ=clip(p.z+(p.z<=target.z?-3:3),-31,31);}
        this.stats.passes[p.team]++;
      }
      let [ux,uz]=unit(tx-b.x,tz-b.z);
      const curve=kind==='curve'?(tz>=0?-1:1)*d*(restartType==='free'?14.8:11.4):0;
      if(curve){const time=len(tx-b.x,tz-b.z)/speed;
        [ux,uz]=unit(ux+uz*curve*time/(2*speed),uz-ux*curve*time/(2*speed));}
      this.offside.clear();
      if(!['throw','goalKick','corner'].includes(restartType)){
        const opponents=this.playerList(1-p.team).map(q=>q.x*d).sort((a,c)=>c-a);
        const line=Math.max(0,b.x*d,opponents[1]??LEN);
        for(const q of this.playerList(p.team))if(q.id!==p.id&&q.x*d>line+.06)this.offside.add(q.id);
      }
      p.skillTime=0;
      b.owner=null;b.vx=ux*speed;b.vz=uz*speed;b.vy=lift;b.spin=curve;
      p.heading=Math.atan2(uz,ux);p.anim='kick';p.kickStyle=kind;p.animTime=.36;this.lock=.10;this.lastTouch=p.id;
      this.kickData={team:p.team,kicker:p.id,kind,target:target?.id??null,restartType,age:0,shot,saveTried:false,
        station:{x:b.x,z:b.z},leadPoint:['through','powerThrough','loftThrough'].includes(kind)?{x:tx,z:tz}:null,
        stick:{x:human?aim.x:0,z:human?aim.z:0}};
      const onCourse=b.vx*d>1 && Math.abs(b.z+(d*LEN-b.x)*b.vz/b.vx)<GOAL+1.1;
      this.kickData.threat=shot||onCourse;
      if(!shot)this.kickData.passDistance=len(tx-b.x,tz-b.z);
      if(this.kickData.threat){
        const goalie=this.players[11*(1-p.team)];
        const skill=goalie.team===1?this.difficultySettings.save:.74;
        this.kickData.reaction=.26-.16*skill+(this.random()-.5)*.06;
        this.kickData.readError=(this.random()-.5)*(1.8-1.35*skill);
      }
      this.emit('kick',shot?'射门':'传球',{player:p.id,team:p.team,action:kind});
      if(target&&p.team===0)this.chooseControl(target);
    }
    switchTarget(direction){
      const from=this.selected,b=this.ball;
      const tx=b.x+clip(b.vx*.33,-7,7),tz=b.z+clip(b.vz*.33,-7,7);
      const [ax,az]=direction?unit(direction.x,direction.z):[0,0];
      let best=null,minimum=Infinity;
      for(const q of this.players){
        if(!q.active||q.team!==0||q.keeper||q===from)continue;
        const dx=q.x-from.x,dz=q.z-from.z,dist=len(dx,dz)||1;
        let cost=len(q.x-tx,q.z-tz)+clip((q.x-tx)*this.attackDir(),0,10)*.32;
        if(direction){
          const alignment=(dx*ax+dz*az)/dist;
          if(alignment<.3)continue;
          cost=dist*.45+cost*.16+32*(1-alignment);
        }
        if(cost<minimum){minimum=cost;best=q;}
      }
      return best;
    }
    defend(p,owner,boost,dt){
      const {x,z,jockey,sprint}=this.input;
      const b=this.ball,goal=this.attackDir()*-LEN;
      const [gx,gz]=unit(goal-b.x,-b.z);
      const offset=jockey?1.9:.35;
      const dx=b.x+owner.vx*.13+gx*offset-p.x;
      const dz=b.z+owner.vz*.13+gz*offset-p.z;
      if(jockey){
        this.move(p,dx*.87+x*1.75,dz*.87+z*1.75,boost?7.3:5.35,dt);
        p.heading=Math.atan2(owner.z-p.z,owner.x-p.x);p.jockey=true;
      }else if(sprint&&len(x,z)<.18){
        this.move(p,dx,dz,8.1,dt);
      }else{
        this.move(p,x,z,boost?8.25*(.72+.28*p.stamina):5.75,dt);
      }
      if(this.tackleWindow>0||sprint&&!jockey&&distance(p,b)<1.08)this.tryTackle(p,this.tackleWindow>0);
    }
    tryTackle(p,forced){
      const other=this.players[this.ball.owner];if(!other||!p.active||other.team===p.team||p.duel>0||other.skillTime>0||other.anim==='catch'||distance(p,other)>1.65)return;
      const ballGap=distance(p,this.ball);
      if(ballGap>(forced?1.87:1.5))return;
      if(!p.team&&p.id===this.controlled)this.tackleWindow=0;
      const behind=(p.x-other.x)*Math.cos(other.heading)+(p.z-other.z)*Math.sin(other.heading)<-.45;
      p.duel=forced?.94:1.12;this.emit('tackle','抢断',{player:p.id});p.anim='tackle';p.animTime=.4;
      if(this.random()<(behind?(forced?.19:.085):(forced?.051:.022))){
        this.stats.fouls[p.team]++;const severe=this.random()<.05;
        if(severe||this.random()<.35){p.cards+=severe?2:1;const red=p.cards>=2;p.active=!red;
          this.stats[red?'red':'yellow'][p.team]++;this.emit('card',red?'红牌罚下':'黄牌警告',{player:p.id});}
        if(!severe && p.active && !this.inBox(p,other.x,other.z) && other.vx*this.attackDir(other.team)>2.8 && this.random()<.6){
          this.advantage={team:other.team,x:other.x,z:other.z,left:2.4};this.emit('advantage','进攻有利');
        }else this.setRestart(this.inBox(p,other.x,other.z)?'penalty':'free',other.team,other.x,other.z);
        if(this.playerList(p.team).length<7)this.finishMatch();
      }else{
        const base=p.team?this.difficultySettings.tackle:.72;
        const chance=clip(base+(1.05-ballGap)*.3+(forced?.09:0)-(behind?.22:0),.12,.98);
        if(this.random()<chance){
          this.stats.tackles[p.team]++;
          this.takeBall(p,true);
        }
      }
    }
    move(p,dx,dz,speed,dt){
      const n=len(dx,dz),s=n>.035?speed/Math.max(1,n):0;
      const oldSpeed=len(p.vx,p.vz),targetSpeed=n*s;
      const alignment=oldSpeed>.2&&n>.035?(p.vx*dx+p.vz*dz)/(oldSpeed*n):1;
      const response=targetSpeed<oldSpeed||alignment<0?15:targetSpeed>6.5?6.8:11.5;
      const blend=1-Math.exp(-dt*response);
      p.vx=pick(p.vx,dx*s,blend);p.vz=pick(p.vz,dz*s,blend);
      p.x=clip(p.x+p.vx*dt,-LEN+.12,LEN-.12);p.z=clip(p.z+p.vz*dt,-WID+.12,WID-.12);
      const actual=len(p.vx,p.vz),angle=actual>.16?Math.atan2(p.vz,p.vx):p.heading;
      const turn=Math.atan2(Math.sin(angle-p.heading),Math.cos(angle-p.heading));
      p.heading+=clip(turn,-dt*12,dt*12);
      p.lean=pick(p.lean,clip(turn*actual*.19,-.28,.28),1-Math.exp(-dt*10));
      const previousFoot=Math.floor((p.stride+Math.PI/2)/Math.PI);
      p.stride+=dt*Math.min(12.7,actual*3.35/(1+actual*.13));
      if(this.ball.owner===p.id && this.ownerTime>.2 && actual>1 &&
        Math.floor((p.stride+Math.PI/2)/Math.PI)!==previousFoot)this.emit('dribble','带球触球',{player:p.id,speed:actual});
      if(p.stride>TAU*100)p.stride-=TAU*100;
    }
    meetPass(p,speed,dt){
      const b=this.ball;
      // Find the first playable point on the present trajectory, including the ground run-out.
      const pass=this.kickData,human=p.id===this.controlled,stick=this.input;
      if(human&&stick.sprint&&len(stick.x,stick.z)>.75&&len(stick.x-pass.stick.x,stick.z-pass.stick.z)>1){
        this.move(p,stick.x,stick.z,speed,dt);return;
      }
      const airborne=b.y>R+.015||b.vy>.6;
      const flight=airborne?(b.vy+Math.sqrt(b.vy*b.vy+2*GRAVITY*Math.max(0,b.y-R)))/GRAVITY:0;
      let tx=b.x,tz=b.z;
      for(let i=1;i<=32;i++){
        const t=i*.08,air=Math.min(t,flight);
        const seconds=air-Math.expm1(-ROLL_DRAG*(t-air))/ROLL_DRAG;
        tx=clip(b.x+b.vx*seconds,-LEN+.3,LEN-.3);
        tz=clip(b.z+b.vz*seconds,-WID+.3,WID-.3);
        const height=b.y+b.vy*t-.5*GRAVITY*t*t;
        if(pass.leadPoint&&(tx-pass.leadPoint.x)*this.attackDir(p.team)<-.75)continue;
        if(height<1.48 && len(tx-p.x,tz-p.z)<.7+speed*Math.max(0,t-.07))break;
      }
      const steer=human?.5:0;
      this.move(p,tx-p.x+stick.x*steer,tz-p.z+stick.z*steer,speed,dt);
    }
    keepGoal(p,dt){
      const b=this.ball,k=this.kickData,d=this.attackDir(p.team);
      if(p.id===b.owner){
        if(this.ownerTime>.88)this.kick(p,'highPass');
        return;
      }
      if(p.anim==='dive'&&p.animTime>.24){
        // Carry the keeper's push-off through the dive, then slide to a stop.
        p.z=clip(p.z+p.vz*dt,-WID+.12,WID-.12);
        p.vz*=Math.exp(-dt*6);
        return;
      }
      const shot=k?.threat&&k.team!==p.team&&b.vx*d<0;
      const line=d*(-LEN+1.05);
      // Cover the line from the ball to goal centre. Step out against a breakaway.
      const range=Math.max(.1,b.x*d+LEN);
      const carrier=this.players[b.owner];
      const closing=carrier&&carrier.team!==p.team&&range<10&&Math.abs(b.z)<8;
      const depth=closing?clip(range*.44,1.3,3.5):clip(range*.125,1.05,5.3);
      let tx=d*(-LEN+depth),tz=clip(b.z*depth/range,-3.12,3.12);
      if(closing&&carrier.skillTime<=0&&distance(p,b)<1.06&&p.anim!=='dive'){
        p.anim='catch';p.animTime=.54;
        this.emit('save','门将出击',{player:p.id,parry:false});
        this.takeBall(p,true);
        return;
      }
      let speed=5.3;
      if(shot){
        if(k.age<k.reaction)return;
        const flight=clip((p.x-b.x)/b.vx,0,1.3);
        const lateral=b.z+b.vz*flight+.5*Math.sign(b.vx)*b.spin*flight*flight+k.readError;
        const height=Math.max(R,b.y+b.vy*flight-.5*GRAVITY*flight**2);
        tx=k.shot?line:d*(-LEN+clip((b.x*d+LEN)*.26,1.1,5.8));
        tz=clip(lateral,-3.8,3.8);speed=6.65;
        const gap=tz-p.z;
        if(flight<.22&&Math.abs(gap)>.68&&Math.abs(lateral)<5.25&&height<3.15){
          p.diveSide=Math.sign(gap)*d;p.diveHeight=height;
          p.anim='dive';p.animTime=.76;
          p.vx=0;
          p.vz=k.restartType==='penalty'?0:Math.sign(gap)*clip((Math.abs(gap)-.85)*4,0,6.7);
          if(p.vz)return;
        }
      }
      this.move(p,tx-p.x,tz-p.z,speed,dt);
      p.heading=d===1?0:Math.PI;
    }
    saveShot(p,k){
      const b=this.ball,d=this.attackDir(p.team),gap=b.z-p.z;
      const skill=p.team?this.difficultySettings.save:.74;
      const dive=p.anim==='dive',extension=dive?clip((.76-p.animTime)/.18,0,1):0;
      const reach=.76+(p.diveSide*gap*d>0?extension*(1.21+skill*.71):0);
      if(k.saveTried||Math.abs(p.x-b.x)>.69||Math.abs(gap)>reach||b.y>2.38)return false;
      k.saveTried=true;
      const pace=len(b.vx,b.vz),edge=Math.abs(gap)/reach;
      const chance=clip(.65+.51*skill-.18*edge-.011*Math.max(0,pace-23)-.09*Math.max(0,b.y-1.4),.18,.975);
      if(this.random()>(k.shot?chance:.985))return false;
      if(k.shot)this.stats.saves[p.team]++;
      const parry=pace>32||edge>.73||dive||b.y>1.95;
      this.emit('save',parry?'门将扑出':'门将抱住',{player:p.id,parry});
      if(!parry){
        p.anim='catch';p.animTime=.54;
        this.takeBall(p,true);
        return true;
      }
      const side=Math.sign(gap||b.vz||1);
      const wide=edge>.81&&Math.abs(b.z)>1.6;
      b.vx=d*(wide?-3.2:5+pace*.13);
      b.vz=side*(wide?12:6+pace*.12);b.vy=1.7+this.random()*2.2;b.spin=0;
      this.lastTouch=p.id;this.kickData=null;this.lock=.19;this.rebound=true;
      this.manualSwitch=.55;
      this.queuedKick=null;
      // An intentional save preserves offside positions until another player touches the ball.
      if(p.team===1)this.chooseControl(this.nearest(0,b.x+b.vx*.64,b.z+b.vz*.64));
      return true;
    }
    playPlayers(dt){
      const b=this.ball,owner=this.players[b.owner],diff=this.difficultySettings;
      const hunt=[0,1].map(t=>this.nearest(t,b.x+b.vx*.2,b.z+b.vz*.2)?.id);
      this.helper=(owner?.team===1&&this.input.press)?this.nearest(0,b.x+owner.vx*.21,b.z+owner.vz*.21,this.controlled):null;
      const cover=owner?this.nearest(1-owner.team,b.x,b.z,hunt[1-owner.team]):null;
      for(const p of this.players){
        if(!p.active)continue;
        p.jockey=false;p.animTime-=dt;if(p.animTime<=0)p.anim='idle';p.duel-=dt;p.skillTime-=dt;p.runFor-=dt;p.think-=dt;
        const d=this.attackDir(p.team),controlled=p.id===this.controlled;
        if(controlled&&p.keeper&&owner!==p){
          this.keepGoal(p,dt);
          continue;
        }
        if(controlled&&p.keeper&&owner===p&&this.ownerTime>=8&&this.inBox(p,b.x,b.z)){
          this.setRestart('corner',1-p.team,p.x,Math.sign(p.z||1)*WID);return;
        }
        if(controlled){const boost=this.input.sprint||this.sprintBurst>0; p.stamina=clip(p.stamina+dt*(boost?-.007:.004),.47,1);
          if(owner?.team===1)this.defend(p,owner,boost,dt);
          else if(!owner&&this.kickData?.target===p.id)this.meetPass(p,boost?8.25:7.1,dt);
          else if(p.skillTime>0){
            const speed=p.skillKind==='dragBack'?4.2:boost?7.3:5.9;
            const steer=p.skillTime<.13?.54:.11;
            this.move(p,Math.cos(p.skillHeading)+steer*this.input.x,Math.sin(p.skillHeading)+steer*this.input.z,speed,dt);
          }
          else this.move(p,this.input.x,this.input.z,boost?8.25*(.72+.28*p.stamina):5.75,dt);
          if(this.phase!=='live'||b.owner!==(owner?.id??null))return;
          continue;}
        if(p.keeper){
          this.keepGoal(p,dt);
          if(this.phase!=='live'||b.owner!==(owner?.id??null))return;
          continue;
        }
        if(p.wall&&this.kickData?.restartType==='free'&&this.kickData.shot&&this.kickData.age<.62){
          p.anim='wall';p.animTime=.62-this.kickData.age;
          continue;
        }
        const tactic=p.team?0:({attack:7,defend:-7,balanced:0}[this.tactic]);
        let tx,tz,spd=5;
        if(p===owner){
          tx=d*(LEN-1);tz=p.z*.66;spd=5.9*diff.v;
          if(p.think<=0){p.think=diff.reaction+.18;
            const close=distance(p,this.nearest(1-p.team,p.x,p.z,-1,true));
            const range=LEN-p.x*d;
            // Recycle possession if a defender screens the shooting lane.
            const screened=this.players.some(q=>q.active&&q.team!==p.team&&!q.keeper&&
              (q.x-p.x)*d>.4&&segmentDist(q,p,{x:d*LEN,z:0})<1.32);
            const openShot=range<17&&Math.abs(p.z)<11&&close>1.75&&!screened;
            if(openShot||range<9&&Math.abs(p.z)<10)this.kick(p,'shoot');
            else if(range<16&&Math.abs(p.z)>=12){
              p.heading=Math.atan2(-p.z,d*(range-9));
              this.kick(p,'halfPass');
            }
            else if((close<4.3||range<20&&screened||Math.abs(p.z)>18||this.ownerTime>3)&&this.random()<.8)this.kick(p,this.random()<.34?'through':'pass');}
        }else if(this.kickData?.target===p.id){
          this.meetPass(p,7*diff.v,dt);continue;
        }else if(p===this.helper||(!this.helper||p.team!==0)&&p.id===hunt[p.team]&&owner?.team!==p.team&&this.kickData?.team!==p.team){
          tx=b.x+clip(b.vx*.22,-3,3);tz=b.z+clip(b.vz*.22,-3,3);spd=7*(p.team?diff.v:1);
          if(p===this.helper)spd=7.8;
          if(owner&&p.team!==owner.team){
            this.tryTackle(p,false);
            if(this.phase!=='live'||b.owner!==owner.id)return;
          }
        }else if(p===cover){
          // Cover the shooting lane behind the pressing teammate.
          const gap=clip((LEN+b.x*d)*.17,1.55,4.7);
          tx=clip(b.x-d*gap,-50,50);tz=b.z*(1-gap/Math.max(5,LEN+b.x*d));spd=6.9;
          if(distance(p,b)<1.48){
            this.tryTackle(p,false);
            if(this.phase!=='live'||b.owner!==owner.id)return;
          }
        }else{
          const has=owner?.team===p.team||this.kickData?.team===p.team;
          tx=d*clip(p.baseX+(has?14:-5)+b.x*d*.36+tactic,-47,48);
          tz=clip(p.baseZ*.88+b.z*.25,-31,31);
          if(!has&&p.id%11<=4){
            // Keep a compact back four around the box without retreating onto the goal line.
            const danger=clip((-b.x*d-10)/23,0,1);
            const line=clip(b.x*d-6,-42,-24);
            tx=pick(tx,d*line,danger*.87);
            tz=pick(tz,p.baseZ*.60+b.z*.30,danger);
            spd=6.0;
          }
          if(has && p.runFor>0){tx=p.runX;tz=p.runZ;spd=7.8;}
        }
        if(this.phase!=='live')return;
        this.move(p,tx-p.x,tz-p.z,spd,dt);
      }
    }
    freeBall(dt){
      const b=this.ball,k=this.kickData;if(k)k.age+=dt;
      const speed=len(b.vx,b.vz)||1, prev={x:b.x,y:b.y,z:b.z};
      const ax=-b.vz/speed*b.spin,az=b.vx/speed*b.spin;
      b.vx+=ax*dt;b.vz+=az*dt;b.spin*=Math.exp(-dt*.35);
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=GRAVITY*dt;
      if(b.y<=R){
        if(b.vy< -1.1)this.emit('bounce','落地',{impact:-b.vy});
        b.y=R;b.vy=Math.abs(b.vy)>.9?-b.vy*.38:0;
        const overrun=k?.passDistance?distance(b,k.station)-k.passDistance:0;
        const friction=ROLL_DRAG+clip(overrun*.23,0,1.55);
        const drag=Math.max(0,Math.exp(-dt*friction)-dt*.74/speed);
        b.vx*=drag;b.vz*=drag;
      }
      const last=this.players[this.lastTouch],team=last?.team??0;
      if(Math.abs(prev.x)<LEN && Math.abs(b.x)>=LEN){
        const crossAt=(Math.sign(b.x)*LEN-prev.x)/(b.x-prev.x),height=pick(prev.y,b.y,crossAt),lateral=Math.abs(pick(prev.z,b.z,crossAt));
        if((Math.abs(lateral-GOAL)<R+.06&&height<=BAR+R)||(Math.abs(height-BAR)<R+.06&&lateral<=GOAL+.06)){
          b.x=Math.sign(b.x)*(LEN-R-.07);b.vx*=-.65;b.vz*=.8;b.vy*=.8;this.emit('post','击中门框');return;}}
      if(Math.abs(b.x)>LEN+R){const sign=Math.sign(b.x),t=clip((sign*(LEN+R)-prev.x)/(b.x-prev.x||1),0,1);
        const z=pick(prev.z,b.z,t),y=pick(prev.y,b.y,t),scoring=this.attackDir(0)===sign?0:1;
        if(Math.abs(z)<GOAL-R && y<BAR-R && !['throw','indirect','offside'].includes(k?.restartType) && !(k?.restartType&&k.team!==scoring))this.goal(scoring);
        else {
          if(k?.shot&&k.team===scoring&&Math.abs(z)<GOAL+2.8&&y<BAR+1.8)this.emit('nearMiss','射门擦过球门');
          this.setRestart(team===scoring?'goalKick':'corner',1-team,b.x,z);
        }return;}
      if(Math.abs(b.z)>WID+R){this.setRestart('throw',1-team,b.x,Math.sign(b.z)*WID);return;}
      if(this.lock>0)return;
      const candidates=this.players.filter(p=>p.active&&(!k||p.id!==k.kicker||k.age>.52)).sort((a,c)=>distance(a,b)-distance(c,b));
      for(const p of candidates){
        const goalie=p.keeper&&this.inBox(p,b.x,b.z);
        if(goalie&&k?.threat&&k.team!==p.team){
          if(this.saveShot(p,k))return;
          continue;
        }
        const blocking=p.anim==='wall';
        const jump=blocking?.34*Math.sin(Math.PI*p.animTime/.62):0;
        if(distance(p,b)>(blocking?.42:1)||b.y>(goalie?2.35:blocking?1.79+jump:1.55))continue;
        if(goalie&&p.anim==='dive'&&p.animTime>.28)continue;
        if(k?.restartType&&k.kicker===p.id){this.setRestart('indirect',1-p.team,p.x,p.z);return;}
        if(this.offside.has(p.id)){this.stats.offsides[p.team]++;this.setRestart('offside',1-p.team,p.x,p.z);return;}
        this.takeBall(p,!goalie);return;
      }
    }
    capture(){
      this.replayFrames.push({players:this.players.map(p=>({...p})),ball:{...this.ball},controlled:this.controlled,goalImpact:this.goalImpact?{...this.goalImpact}:null});
      if(this.replayFrames.length>77)this.replayFrames.shift();
    }
    goal(team){
      this.score[team]++;this.scoring=team;
      const last=this.players[this.lastTouch],own=last&&last.team!==team;
      this.scorer=last?.team===team?last:this.nearest(team,this.ball.x,this.ball.z);
      if(this.scorer&&!own)this.scorer.goals++;
      const minute=Math.max(1,Math.ceil(this.clock/60));
      this.goals.push({team,minute,name:last?.name||this.scorer?.name||'',own:!!own});
      if(this.mode!=='match'&&team===0)this.practice.goals++;
      const b=this.ball,d=this.attackDir(team),travel=clip((1.64-b.y*.23)/Math.max(5,Math.abs(b.vx)),.045,.26);
      this.goalImpact={side:d,age:-travel,travel,x:b.x,y:b.y,z:b.z,
        hitY:clip(b.y+b.vy*travel-.5*GRAVITY*travel**2,R,2.37),
        hitZ:clip(b.z+b.vz*travel,-3.56,3.56),force:clip(len(b.vx,b.vz)/30,.22,1.2)};
      b.owner=null;
      this.capture();this.phase='goal';this.stageTime=0;this.emit('goal','进球',{team,player:this.scorer?.id});}
    netBall(dt){
      const hit=this.goalImpact,b=this.ball;
      for(const p of this.players){
        if(!p.active)continue;
        p.animTime-=dt;if(p.animTime<=0)p.anim='idle';
        if(p===this.scorer && this.stageTime<.85)this.move(p,Math.cos(p.heading),Math.sin(p.heading),1.9,dt);
        else if(this.scorer&&p.team===this.scoring&&p!==this.scorer&&distance(p,this.scorer)<10 && distance(p,this.scorer)>2.4)
          this.move(p,this.scorer.x-p.x,this.scorer.z-p.z,2.9,dt);
        else this.move(p,0,0,0,dt);
      }
      hit.age+=dt;
      const t=clip(1+hit.age/hit.travel,0,1),after=Math.max(hit.age,0);
      const depth=1.92-.32*hit.hitY;
      b.x=pick(hit.x,hit.side*(LEN+depth),t)+hit.side*hit.force*(.47*Math.sin(after*13)*Math.exp(-after*7)-.40*(1-Math.exp(-after*3)));
      b.z=pick(hit.z,hit.hitZ,t);b.y=Math.max(R,pick(hit.y,hit.hitY,t)-.5*GRAVITY*after**2);
      if(hit.age>=0 && hit.age<dt)this.emit('net','球网',{force:hit.force});
      if(after>0)b.vx=b.vy=b.vz=0;
      this.recordIn-=dt;if(this.recordIn<=0&&after<.88){this.capture();this.recordIn+=1/14;}
    }
    startReplay(){this.queuedKick=null;this.phase='replay';this.stageTime=0;this.replayView=this.replayFrames[0];}
    sampleReplay(position){
      const i=Math.floor(position),a=this.replayFrames[i],b=this.replayFrames[i+1]||a,f=position-i;
      this.replayView={controlled:a.controlled,ball:{...a.ball},players:a.players.map(p=>({...p})),goalImpact:a.goalImpact&&{...a.goalImpact}};
      if(a.goalImpact&&b.goalImpact)this.replayView.goalImpact.age=pick(a.goalImpact.age,b.goalImpact.age,f);
      const lerpPosition=(p,q)=>{p.x=pick(p.x,q.x,f);p.z=pick(p.z,q.z,f);};
      lerpPosition(this.replayView.ball,b.ball);this.replayView.ball.y=pick(a.ball.y,b.ball.y,f);
      for(const p of this.replayView.players){const q=b.players[p.id];lerpPosition(p,q);p.heading+=f*Math.atan2(Math.sin(q.heading-p.heading),Math.cos(q.heading-p.heading));p.stride+=f*Math.atan2(Math.sin(q.stride-p.stride),Math.cos(q.stride-p.stride));if(p.anim===q.anim)p.animTime=pick(p.animTime,q.animTime,f);}
    }
    newHalf(){this.half=2;this.clock=2700;this.added=0;this.addedPosted=false;this.resetFormation();this.setRestart('kickoff',1,0,0);}
    finishMatch(){this.phase='fulltime';this.emit('end','终场');}
    afterGoal(){this.replayView=null;this.replayFrames=[];if(this.mode!=='match')this.practiceRestart();else this.setRestart('kickoff',1-this.scoring,0,0);}

    update(dt,input={}){
      dt=clip(dt,0,.1);this.stageTime+=dt;this.elapsed+=dt;this.input={x:input.x||0,z:input.z||0,sprint:!!input.sprint,jockey:!!input.jockey,press:!!input.press};
      if((this.phase==='goal'||this.phase==='replay')&&this.mode==='match')this.clock+=dt*6;
      if(this.phase==='goal'){this.netBall(dt);if(this.stageTime>2.6)this.startReplay();return;}
      if(this.phase==='replay'){const i=Math.floor(this.stageTime*11);if(i>=this.replayFrames.length)this.afterGoal();else this.sampleReplay(Math.min(this.stageTime*11,this.replayFrames.length-1));return;}
      if(this.phase==='attempt'){if(this.stageTime>1.2)this.practiceRestart();return;}
      if(this.phase==='halftime'||this.phase==='fulltime')return;
      if(this.mode==='match'){
        this.clock+=dt*6;
        if(!this.addedPosted && this.phase==='restart' && this.stageTime>1.5)this.added=Math.min(120,this.added+dt*1.5);
        if(this.clock>=this.half*2700 && !this.addedPosted){this.addedPosted=true;this.added=Math.ceil(this.added/60)*60;if(this.added)this.emit('added','补时 '+this.added/60+' 分钟');}
        if(this.clock>=this.half*2700+this.added && this.restart?.type!=='penalty' && this.kickData?.restartType!=='penalty'){
          if(this.half===1){this.phase='halftime';this.applySubs(0,true);this.applySubs(1,true);this.emit('half','中场休息');}else this.finishMatch();return;}}
      if(this.phase==='restart'){
        this.recordIn-=dt;if(this.recordIn<=0&&this.replayFrames.length<20){this.capture();this.recordIn=.1;}
        if(this.restart.team===1&&this.stageTime>1.35)this.startRestart(['free','penalty'].includes(this.restart.type)&&Math.abs(this.ball.x)>24?'shoot':this.restart.type==='corner'?'highPass':'pass');
        return;}
      this.recordIn-=dt;if(this.recordIn<=0){this.capture();this.recordIn=1/14;}
      this.lock-=dt;this.sprintBurst-=dt;this.ownerTime+=dt;
      if(this.advantage){this.advantage.left-=dt;const carrying=this.players[this.ball.owner];
        if(carrying&&carrying.team!==this.advantage.team){const a=this.advantage;this.setRestart('free',a.team,a.x,a.z);return;}
        if(this.advantage.left<=0)this.advantage=null;}
      this.manualSwitch=Math.max(0,(this.manualSwitch||0)-dt);
      this.switchCooldown=Math.max(0,this.switchCooldown-dt);
      this.tackleWindow=Math.max(0,this.tackleWindow-dt);
      const b=this.ball,defending=this.players[b.owner]?.team===1||this.kickData?.team===1;
      if((defending||this.rebound)&&!this.manualSwitch&&!this.switchCooldown){
        const next=this.switchTarget();
        const predicted={x:b.x+clip(b.vx*.33,-7,7),z:b.z+clip(b.vz*.33,-7,7)};
        if(next&&(this.selected.keeper||!this.selected.active||distance(this.selected,predicted)>distance(next,predicted)+4.5)){
          this.chooseControl(next);this.switchCooldown=.55;this.tackleWindow=0;
        }
      }
      this.playPlayers(dt);
      if(this.phase==='live')for(let i=0;i<this.players.length;i++)for(let j=i+1;j<this.players.length;j++){
        const a=this.players[i],b=this.players[j];if(!a.active||!b.active)continue;
        const dx=b.x-a.x,dz=b.z-a.z,d=len(dx,dz);if(d>0&&d<.64){const step=(.64-d)*Math.min(.4,dt*12)/d;
          if(a.id!==this.controlled){a.x=clip(a.x-dx*step,-LEN+.2,LEN-.2);a.z=clip(a.z-dz*step,-WID+.2,WID-.2);}
          if(b.id!==this.controlled){b.x=clip(b.x+dx*step,-LEN+.2,LEN-.2);b.z=clip(b.z+dz*step,-WID+.2,WID-.2);}}
      }
      if(this.phase!=='live')return;
      const owner=this.players[this.ball.owner];if(owner){this.syncBall(owner);this.possession[owner.team]+=dt;
        const b=this.ball;
        if(Math.abs(b.z)>WID+R)this.setRestart('throw',1-owner.team,b.x,Math.sign(b.z)*WID);
        else if(Math.abs(b.x)>LEN+R){const t=this.attackDir(0)===Math.sign(b.x)?0:1;
          if(Math.abs(b.z)<GOAL-R)this.goal(t);else this.setRestart(owner.team===t?'goalKick':'corner',1-owner.team,b.x,b.z);}
      }
      else this.freeBall(dt);
      if(this.mode!=='match'&&this.phase==='live'){this.practiceTime-=dt;
        if(this.rebound)this.practiceTime=Math.min(this.practiceTime,.85);if(this.practiceTime<=0||this.players[this.ball.owner]?.team===1)this.endPracticeAttempt('本轮结束');}
    }
  }
  WC.Sim=Sim;
})(window);
