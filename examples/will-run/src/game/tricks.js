/* Will Run: standing posture and deliberate single/double arrow trick input.
   keyDown/keyUp use event.code and a monotonic millisecond timestamp.
   update(nowMs, dtSeconds) returns the same state object for the rider renderer. */
(function(root){
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const finite=(n,fallback)=>Number.isFinite(Number(n))?Number(n):fallback;
  const NAMES=Object.freeze({snap:'Snap','knee knocker':'Knee Knocker',switch:'Switch','hand drag':'Hand Drag'});
  const SINGLE={ArrowLeft:'Snap',ArrowRight:'Switch'};
  const DOUBLE={ArrowLeft:'Knee Knocker',ArrowRight:'Hand Drag'};
  const KEYS=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
  class WillRunTricks {
    constructor(options){
      this.options=Object.assign({doubleTapMs:280,timedDuration:1.2,singleTapDuration:.6,blendResponse:12,standResponse:8},options||{});
      this.state={};this.reset();
    }
    reset(){
      this._held=new Set();this._downAt={};this._pending=null;this._action=null;this._now=0;
      Object.assign(this.state,{standing:false,standBlend:0,trickName:'',trickAge:0,trickBlend:0,upHeld:false,leftHeld:false,rightHeld:false,active:false,needsAnimation:false,triggerCount:0});
      return this.state;
    }
    _time(nowMs){this._now=Math.max(this._now,finite(nowMs,this._now));return this._now;}
    _flags(){
      this.state.upHeld=this._held.has('ArrowUp');
      this.state.leftHeld=this._held.has('ArrowLeft');
      this.state.rightHeld=this._held.has('ArrowRight');
    }
    stand(){this.state.standing=true;this.state.needsAnimation=true;return this.state;}
    sit(){
      this.state.standing=false;this.cancelTrick();
      this.state.needsAnimation=this.state.standBlend>.001;
      return this.state;
    }
    cancelTrick(){
      this._pending=null;this._action=null;
      Object.assign(this.state,{trickName:'',trickAge:0,trickBlend:0,active:false});
      this.state.needsAnimation=Math.abs(this.state.standBlend-(this.state.standing?1:0))>.001;
      return this.state;
    }
    releaseInputs(){
      this._held.clear();this._downAt={};this._flags();this.sit();return this.state;
    }
    _activate(name,nowMs,mode,side,duration){
      this._pending=null;
      this._action={name,start:nowMs,mode,side:side||null,expires:nowMs+duration*1000};
      Object.assign(this.state,{trickName:name,trickAge:0,trickBlend:0,active:true,needsAnimation:true,triggerCount:this.state.triggerCount+1});
    }
    trigger(name,nowMs){
      const key=String(name||'').toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
      const canonical=NAMES[key];if(!canonical)return false;
      const now=this._time(nowMs);this.stand();this._activate(canonical,now,'timed',null,this.options.timedDuration);return true;
    }
    _sideDown(side,now){
      if(!this.state.standing||!this._held.has('ArrowUp'))return;
      const p=this._pending;
      if(p&&p.side===side&&p.released&&now-p.at<=this.options.doubleTapMs){
        this._activate(DOUBLE[side],now,'timed',side,this.options.timedDuration);
      }else{
        // Defer the first press so a double tap never flashes the single trick.
        this._pending={side,at:now,due:now+this.options.doubleTapMs,released:false};
        this.state.needsAnimation=true;
      }
    }
    keyDown(code,nowMs,repeat=false){
      if(!KEYS.has(code))return this.state;
      const now=this._time(nowMs),already=this._held.has(code);
      if(repeat||already)return this.state;
      this._held.add(code);this._downAt[code]=now;this._flags();
      if(code==='ArrowDown'){this.sit();return this.state;}
      if(code==='ArrowUp'){
        this.stand();
        const sides=['ArrowLeft','ArrowRight'].filter(side=>this._held.has(side));
        if(sides.length){sides.sort((a,b)=>(this._downAt[b]||0)-(this._downAt[a]||0));this._sideDown(sides[0],now);}
      }else this._sideDown(code,now);
      return this.state;
    }
    keyUp(code,nowMs){
      if(!KEYS.has(code))return this.state;
      this._time(nowMs);this._held.delete(code);this._flags();
      if(code==='ArrowUp')this._pending=null;
      if(this._pending&&this._pending.side===code)this._pending.released=true;
      if(this._action&&this._action.mode==='held'&&(code==='ArrowUp'||this._action.side===code))this._action=null;
      this.state.needsAnimation=true;
      return this.state;
    }
    update(nowMs,dtSeconds){
      const now=this._time(nowMs),dt=clamp(finite(dtSeconds,1/60),0,.1),s=this.state,p=this._pending;
      if(p&&now>=p.due){
        this._pending=null;
        if(s.standing&&this._held.has('ArrowUp')){
          const held=this._held.has(p.side);
          this._activate(SINGLE[p.side],p.due,held?'held':'timed',p.side,this.options.singleTapDuration);
        }
      }
      let action=this._action;
      if(action&&(!s.standing||(action.mode==='held'&&(!this._held.has('ArrowUp')||!this._held.has(action.side)))||(action.mode==='timed'&&now>=action.expires))){this._action=null;action=null;}
      const standTarget=s.standing?1:0,trickTarget=action?1:0;
      s.standBlend+=(standTarget-s.standBlend)*(1-Math.exp(-this.options.standResponse*dt));
      s.trickBlend+=(trickTarget-s.trickBlend)*(1-Math.exp(-this.options.blendResponse*dt));
      if(Math.abs(s.standBlend-standTarget)<.001)s.standBlend=standTarget;
      if(Math.abs(s.trickBlend-trickTarget)<.001)s.trickBlend=trickTarget;
      s.active=!!action;
      if(action)s.trickAge=Math.max(0,(now-action.start)/1000);
      else if(s.trickName)s.trickAge+=dt;
      if(!action&&s.trickBlend===0){s.trickName='';s.trickAge=0;}
      s.needsAnimation=!!this._pending||!!action||s.standBlend!==standTarget||s.trickBlend!==trickTarget;
      this._flags();return s;
    }
  }
  WillRunTricks.names=Object.freeze(Object.values(NAMES));
  root.WillRunTricks=WillRunTricks;
  if(typeof module!=='undefined'&&module.exports)module.exports=WillRunTricks;
})(typeof window!=='undefined'?window:globalThis);
