/* Will Run: assisted paper flight, swept target collision and signed cash events. */
(function (root) {
  'use strict';
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const DEFAULTS = Object.freeze({
    firstTargetZ: 24,
    targetSpacing: 29,
    targetX: 5.9,
    targetY: 1.1,
    targetRadius: 0.82,
    paperRadius: 0.08,
    minAimAhead: 4,
    maxAimAhead: 30,
    maxAimDistance: 32,
    cooldown: 0.45,
    gravity: 9.8,
    flightLife: 2.2,
    basePoints: 25,
    bonusPoints: 50,
    sweetMin: 60,
    sweetMax: 70,
    integrationStep: 1 / 120
  });

  class WillRunDeliveries {
    constructor(options) {
      this.options = Object.assign({}, DEFAULTS, options || {});
      this.state = {};
      this.reset();
    }

    reset() {
      Object.assign(this.state, { time: 0, cooldown: 0, shots: 0, hits: 0, misses: 0, deliveryPoints: 0,
        cashEarned: 0, cashLost: 0, netCash: 0, mailboxesHit: 0, signsHit: 0, windowsBroken: 0 });
      this.projectiles = [];
      this.effects = [];
      this.targets = new Map();
      this.hitTargets = new Set();
      this.nextProjectileId = 1;
      this.nextEffectId = 1;
      this.aimTargetId = null;
      this._distance = 0;
      this._ensureTargets(0);
      return this.state;
    }

    _rider(rider) {
      rider = rider || {};
      return {
        distance: Math.max(0, finite(rider.distance, 0)),
        laneX: finite(rider.laneX, 0),
        speed: Math.max(0, finite(rider.speed, 0)),
        pitch: clamp(finite(rider.pitch, 0), 0, 120),
        crashed: !!rider.crashed
      };
    }

    setTargetProvider(provider) {
      this.options.targetProvider = typeof provider === 'function' ? provider : null;
      this.targets.clear();this._ensureTargets(this._distance);return this;
    }

    setAimTarget(id) {
      this.aimTargetId = id !== null && id !== undefined && Number.isInteger(Number(id)) ? Number(id) : null;
      return this.aimTargetId;
    }

    _targetRecord(source) {
      if (!source || source.id === null || source.id === undefined || !Number.isInteger(Number(source.id))) return null;
      if (![source.x,source.y,source.z].every(v=>Number.isFinite(Number(v)))) return null;
      const kinds=['mailbox','campaign-sign','car-window','house-window'];
      const kind=kinds.includes(source.kind)?source.kind:'mailbox',id=Number(source.id);
      const fixed=kind==='car-window'?-250:kind==='house-window'?-1000:null;
      const fallback=kind==='campaign-sign'?100:this.options.basePoints;
      const cashBase=fixed===null?clamp(Math.round(finite(source.cashBase,fallback)),1,1000):fixed;
      const bonusFallback=kind==='mailbox'?this.options.bonusPoints:cashBase*2;
      const cashBonus=cashBase>0?clamp(Math.round(finite(source.cashBonus,bonusFallback)),cashBase,1000):cashBase;
      const h=source.halfSize;
      const halfSize=h&&typeof h==='object'?{x:Math.max(0,finite(h.x,.04)),y:Math.max(0,finite(h.y,.04)),z:Math.max(0,finite(h.z,.04))}:null;
      const radius=Math.max(.01,finite(source.radius,halfSize?Math.max(halfSize.x,halfSize.y,halfSize.z):this.options.targetRadius));
      // Keep visual metadata while separating mutable hit state from provider data.
      return Object.assign({},source,{id,kind,x:Number(source.x),y:Number(source.y),z:Number(source.z),
        halfSize,radius,cashBase,cashBonus,label:String(source.label||kind.replace(/-/g,' ')),
        hit:this.hitTargets.has(id)});
    }

    _ensureTargets(distance) {
      const o = this.options;this._distance=distance;
      let records;
      if(typeof o.targetProvider==='function')records=o.targetProvider(distance)||[];
      else {
        const start=Math.max(0,Math.floor((distance-o.firstTargetZ)/o.targetSpacing)-2);records=[];
        for(let id=start;id<start+14;id++)records.push({id,kind:'mailbox',x:o.targetX,y:o.targetY,
          z:o.firstTargetZ+id*o.targetSpacing,radius:o.targetRadius,cashBase:o.basePoints,cashBonus:o.bonusPoints,label:'Mailbox'});
      }
      for(const source of records){
        const record=this._targetRecord(source);if(!record)continue;
        const target=this.targets.get(record.id);
        if(target)Object.assign(target,record);else this.targets.set(record.id,record);
      }
      // Active projectiles live at most 2.2 seconds. Keep a generous trailing
      // margin so a target can still be struck after the rider passes it.
      for (const [id, target] of this.targets) if (target.z < distance - 100) this.targets.delete(id);
    }

    _ready(target, rider) {
      if (!target || target.hit || rider.crashed) return false;
      const ahead = target.z - rider.distance;
      return ahead >= this.options.minAimAhead && ahead <= this.options.maxAimAhead
        && Math.hypot(target.x - rider.laneX, ahead) <= this.options.maxAimDistance;
    }

    _selectedTarget(rider) {
      const aimed=this.targets.get(this.aimTargetId);
      if(this._ready(aimed,rider))return aimed;
      return Array.from(this.targets.values()).sort((a,b)=>a.z-b.z||a.id-b.id)
        .find(t=>t.cashBase>=0&&this._ready(t,rider));
    }

    targetSnapshot(rider) {
      const r = this._rider(rider);
      this._ensureTargets(r.distance);
      const list = Array.from(this.targets.values())
        .filter(t => t.z >= r.distance - 12 && t.z <= r.distance + 360)
        .sort((a, b) => a.z - b.z);
      const nearest = this._selectedTarget(r);
      return list.map(t => ({
        ...t,halfSize:t.halfSize?{...t.halfSize}:null,
        hit: t.hit, ready: this._ready(t, r), selected: !!nearest && nearest.id === t.id,
        relativeZ: t.z - r.distance
      }));
    }

    throwPaper(rider, targetId, origin) {
      const r = this._rider(rider), o = this.options;
      if (r.crashed) return { launched: false, reason: 'crashed', events: [] };
      if (this.state.cooldown > 1e-8) return { launched: false, reason: 'cooldown', events: [] };
      this._ensureTargets(r.distance);
      let target;
      if (targetId !== undefined && targetId !== null) {
        const id = Number(targetId);
        target = Number.isInteger(id) ? this.targets.get(id) : null;
      } else {
        target = this._selectedTarget(r);
      }
      const assisted = this._ready(target, r);
      const launch=origin||{};
      const x=finite(launch.x,r.laneX-0.38), y=finite(launch.y,1.3+r.pitch*0.004), z=finite(launch.z,r.distance+0.75);
      let vx, vy, vz;
      if (assisted) {
        const distance = Math.hypot(target.x-x, target.z-z);
        const flightTime = clamp(0.46 + distance * 0.011, 0.5, 0.84);
        vx = (target.x-x) / flightTime;
        vz = (target.z-z) / flightTime;
        vy = (target.y-y + 0.5*o.gravity*flightTime*flightTime) / flightTime;
      } else {
        // The unassisted toss still travels visibly. It has limited range,
        // so pressing Throw too early or after passing a mailbox can miss.
        vx = 6.1;
        vy = 2.9;
        vz = 15 + Math.min(r.speed,14)*0.18;
      }
      const bonus = r.pitch >= o.sweetMin && r.pitch <= o.sweetMax;
      const projectile = {
        id: this.nextProjectileId++, x, y, z, prevX: x, prevY: y, prevZ: z,
        vx, vy, vz, age: 0, life: o.flightLife, assisted,
        targetId: assisted ? target.id : null,
        launchPitch: r.pitch, points: target ? (bonus&&target.cashBase>0?target.cashBonus:target.cashBase) : 0,
        bonus, alive: true
      };
      this.projectiles.push(projectile);
      this.state.shots++;
      this.state.cooldown = o.cooldown;
      return { launched: true, reason: assisted ? 'aimed' : 'free-throw', projectile,
        events: [{ type: 'paper-thrown', projectileId: projectile.id, targetId: projectile.targetId, assisted }] };
    }

    _segmentHit(p, nx, ny, nz, target) {
      if(target.halfSize){
        let enter=0,exit=1;
        for(const [axis,end] of [['x',nx],['y',ny],['z',nz]]){
          const extent=target.halfSize[axis]+this.options.paperRadius,start=p[axis],delta=end-start;
          const low=target[axis]-extent,high=target[axis]+extent;
          if(Math.abs(delta)<1e-12){if(start<low||start>high)return null;continue;}
          let a=(low-start)/delta,b=(high-start)/delta;if(a>b)[a,b]=[b,a];
          enter=Math.max(enter,a);exit=Math.min(exit,b);if(enter>exit)return null;
        }
        return enter>=0&&enter<=1?enter:null;
      }
      const dx=nx-p.x,dy=ny-p.y,dz=nz-p.z;
      const fx=p.x-target.x,fy=p.y-target.y,fz=p.z-target.z;
      const radius=target.radius+this.options.paperRadius;
      const a=dx*dx+dy*dy+dz*dz;
      const cc=fx*fx+fy*fy+fz*fz-radius*radius;
      if (cc<=0) return 0;
      if (a<1e-12) return null;
      const b=2*(fx*dx+fy*dy+fz*dz);
      const disc=b*b-4*a*cc;
      if(disc<0) return null;
      const t=(-b-Math.sqrt(disc))/(2*a);
      return t>=0&&t<=1 ? t : null;
    }

    update(dt, rider) {
      const duration=clamp(finite(dt,0),0,0.25), events=[];
      const r=this._rider(rider);
      this._ensureTargets(r.distance);
      let remaining=duration;
      while(remaining>1e-10) {
        const h=Math.min(remaining,this.options.integrationStep);
        this._integrate(h,events);
        remaining-=h;
      }
      return { state:this.state,events };
    }

    _integrate(dt, events) {
      const o=this.options;
      this.state.time+=dt;
      this.state.cooldown=Math.max(0,this.state.cooldown-dt);
      for(const effect of this.effects)effect.age+=dt;
      this.effects=this.effects.filter(e=>e.age<e.duration);
      for(const paper of this.projectiles) {
        if(!paper.alive)continue;
        paper.prevX=paper.x;paper.prevY=paper.y;paper.prevZ=paper.z;
        const nx=paper.x+paper.vx*dt;
        const ny=paper.y+paper.vy*dt-0.5*o.gravity*dt*dt;
        const nz=paper.z+paper.vz*dt;
        let struck=null, fraction=Infinity;
        for(const target of this.targets.values()) {
          if(target.hit)continue;
          const t=this._segmentHit(paper,nx,ny,nz,target);
          if(t!==null&&t<fraction){struck=target;fraction=t;}
        }
        paper.age+=dt;
        paper.vy-=o.gravity*dt;
        if(struck) {
          paper.x+=(nx-paper.x)*fraction;
          paper.y+=(ny-paper.y)*fraction;
          paper.z+=(nz-paper.z)*fraction;
          struck.hit=true;this.hitTargets.add(struck.id);paper.alive=false;
          // The physical collision decides the cash, even if a different target was aimed at.
          const glass=struck.kind==='car-window'||struck.kind==='house-window';
          const cashDelta=paper.bonus&&struck.cashBase>0?struck.cashBonus:struck.cashBase;
          const bonus=paper.bonus&&cashDelta>struck.cashBase;
          paper.points=paper.cashDelta=cashDelta;
          this.state.hits++;this.state.deliveryPoints+=cashDelta;this.state.netCash+=cashDelta;
          if(cashDelta>=0)this.state.cashEarned+=cashDelta;else this.state.cashLost-=cashDelta;
          if(glass)this.state.windowsBroken++;else if(struck.kind==='campaign-sign')this.state.signsHit++;else this.state.mailboxesHit++;
          this.effects.push({id:this.nextEffectId++,type:glass?'glass':'hit',kind:struck.kind,targetId:struck.id,
            label:struck.label,x:struck.x,y:struck.y,z:struck.z,age:0,duration:glass?1.15:.9,cashDelta,points:cashDelta});
          events.push({type:'delivery-hit',kind:struck.kind,label:struck.label,targetId:struck.id,projectileId:paper.id,
            cashDelta,points:cashDelta,bonus,x:struck.x,y:struck.y,z:struck.z});
        } else {
          paper.x=nx;paper.y=ny;paper.z=nz;
          if(paper.y<=0.05||paper.age>=paper.life) {
            paper.alive=false;this.state.misses++;
            this.effects.push({id:this.nextEffectId++,type:'miss',x:paper.x,y:Math.max(0.03,paper.y),z:paper.z,age:0,duration:0.45,points:0});
            events.push({type:'delivery-miss',projectileId:paper.id});
          }
        }
      }
      this.projectiles=this.projectiles.filter(p=>p.alive);
    }
  }
  WillRunDeliveries.defaults=DEFAULTS;
  root.WillRunDeliveries=WillRunDeliveries;
  if(typeof module!=='undefined'&&module.exports)module.exports=WillRunDeliveries;
})(typeof window!=='undefined'?window:globalThis);
