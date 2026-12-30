/* Will Run — genuine perspective 3D renderer. THREE r160.
   Simulation uses +Z forward. The visible world maps it to Three -Z,
   with the travelled distance subtracted to keep coordinates local. */
(function (global) {
  'use strict';
  const T = global.THREE;
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const rad = Math.PI / 180;
  const hash = n => { const x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };
  const smooth = v => { const x=clamp(v,0,1); return x*x*(3-2*x); };

  class WillRunRenderer {
    constructor(canvas) {
      if (!T || !T.WebGLRenderer) throw new Error('The 3D engine could not load.');
      this.canvas=canvas; this.w=1024; this.h=576; this.dpr=1;
      this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
      this.renderer.setClearColor(0x100e22,1);
      this.renderer.outputColorSpace=T.SRGBColorSpace;
      this.renderer.toneMapping=T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure=1.28;
      this.scene=new T.Scene(); this.scene.background=new T.Color(0x100e22);
      // A tiny procedural equirectangular sky drives PBR reflections on glass,
      // car paint, chrome and the bike without loading any external HDRI.
      this.envTexture=this.makeEnvironmentMap();this.scene.environment=this.envTexture;
      this.scene.fog=new T.FogExp2(0x17152c,.0105);
      this.camera=new T.PerspectiveCamera(61,16/9,.045,340);
      this.camera.rotation.order='YXZ';
      this.scene.add(new T.HemisphereLight(0xbcb1ff,0x3b2942,2.15));
      const moon=new T.DirectionalLight(0xd5dcff,2.0); moon.position.set(-25,40,5); this.scene.add(moon);
      const rim=new T.DirectionalLight(0xad5fff,1.65); rim.position.set(10,6,-20); this.scene.add(rim);
      this.geo={
        box:new T.BoxGeometry(1,1,1),
        cyl:new T.CylinderGeometry(1,1,1,8),
        cone:new T.ConeGeometry(1,1,7),
        sphere:new T.SphereGeometry(1,12,8),
        tire:new T.TorusGeometry(.335,.061,8,36),
        rim:new T.TorusGeometry(.258,.019,6,32),
        ring:new T.TorusGeometry(.82,.021,5,56),
        outerRing:new T.TorusGeometry(.95,.010,4,56),
        paper:new T.CylinderGeometry(.066,.066,.31,10),
        targetPlane:new T.PlaneGeometry(1,1),
        frond:this.makeFrond()
      };
      this.mat={
        black:new T.MeshStandardMaterial({color:0x11141b,roughness:.46,metalness:.46,envMapIntensity:.9}),
        rubber:new T.MeshStandardMaterial({color:0x0a0b10,roughness:.91,envMapIntensity:.25}),
        metal:new T.MeshStandardMaterial({color:0x8995aa,metalness:.86,roughness:.26,envMapIntensity:1.25}),
        gold:new T.MeshStandardMaterial({color:0xd5a94e,metalness:.78,roughness:.3,envMapIntensity:1.3}),
        violet:new T.MeshStandardMaterial({color:0xa044ee,metalness:.4,roughness:.36,emissive:0x4c096c,emissiveIntensity:.34,envMapIntensity:.8}),
        glow:new T.MeshBasicMaterial({color:0xb866ff}),
        white:new T.MeshStandardMaterial({color:0xf1edf5,roughness:.82,envMapIntensity:.3}),
        sleeve:new T.MeshStandardMaterial({color:0x191a25,roughness:.9,envMapIntensity:.3}),
        steel:new T.MeshStandardMaterial({color:0x55516b,metalness:.62,roughness:.38,envMapIntensity:1}),
        road:new T.MeshStandardMaterial({color:0x181c2a,metalness:.35,roughness:.55,envMapIntensity:.5}),
        batch:new T.MeshStandardMaterial({color:0xffffff,roughness:.78,metalness:.08,envMapIntensity:.35}),
        emissive:new T.MeshBasicMaterial({color:0xffffff}),
        leaf:new T.MeshStandardMaterial({color:0xffffff,roughness:.92,side:T.DoubleSide,envMapIntensity:.08})
      };
      this.matrix=new T.Matrix4(); this.dummy=new T.Object3D(); this.vector=new T.Vector3();
      this.batchRecords={box:[],cyl:[],cone:[],glow:[],frond:[],sphere:[]};
      this.batches={}; this.environment=new T.Group(); this.scene.add(this.environment);
      this.targetMeshes=new Map(); this.papers=new Map(); this.hitEffects=new Map(); this.labelTextures=new Map(); this.cashTextures=new Map();
      this.lastEnvironmentCell=null;
      if(global.WillRunCountryClubWorld)this.world=new global.WillRunCountryClubWorld(this);
      else if(global.WillRunVegasWorld)this.world=new global.WillRunVegasWorld(this);
      else{this.makeStreet();this.makeSky();}
      this.makeBike();
      this.rider=new global.WillRunRider(this);
      this.externalBlend=0;this.cameraMode='first-person';this.needsAnimation=false;this.lastCameraStamp=null;
      this.actorBounds=new T.Box3();this.bikeBounds=new T.Box3();
      this.cameraSubject=new T.Vector3();this.chaseLook=new T.Vector3();
      this.chaseBack=new T.Vector3(-.32,.28,.91).normalize();
      this.chaseRight=new T.Vector3().crossVectors(new T.Vector3(0,1,0),this.chaseBack).normalize();
      this.chaseUp=new T.Vector3().crossVectors(this.chaseBack,this.chaseRight).normalize();
      this.cameraCorners=Array.from({length:8},()=>new T.Vector3());
      this.contextLost=false;
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.contextLost=true;});
      canvas.addEventListener('webglcontextrestored',()=>{this.contextLost=false;});
      this.resize(canvas.clientWidth||1024,canvas.clientHeight||576,Math.min(global.devicePixelRatio||1,2));
    }

    makeEnvironmentMap(){
      const c=document.createElement('canvas');c.width=512;c.height=256;const a=c.getContext('2d');
      const g=a.createLinearGradient(0,0,0,256);
      g.addColorStop(0,'#3d76aa');g.addColorStop(.32,'#8fb5c8');g.addColorStop(.5,'#f6ddb7');g.addColorStop(.56,'#8c8a70');g.addColorStop(1,'#2f3129');
      a.fillStyle=g;a.fillRect(0,0,512,256);
      const sun=a.createRadialGradient(118,64,2,118,64,96);
      sun.addColorStop(0,'rgba(255,247,221,1)');sun.addColorStop(.22,'rgba(255,229,177,.55)');sun.addColorStop(.6,'rgba(255,220,166,.12)');sun.addColorStop(1,'rgba(255,220,166,0)');
      a.fillStyle=sun;a.fillRect(0,0,512,256);
      // A soft horizon cloud bank gives the reflections some contrast.
      a.fillStyle='rgba(255,247,232,.25)';
      for(let i=0;i<14;i++){const x=i*42-10,y=88+Math.sin(i*1.7)*9,w=54+((i*17)%30),h=10+((i*11)%8);a.beginPath();a.ellipse(x,y,w,h,0,0,Math.PI*2);a.fill();}
      const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;return t;
    }

    makeFrond() {
      const points=[],normals=[],indices=[];
      for(let k=0;k<=6;k++) {
        const t=k/6,y=.38*Math.sin(t*Math.PI)-.45*t*t,z=-t*2.7;
        const half=.25*Math.sin(t*Math.PI)*(.8+.2*t);
        points.push(-half,y,z,half,y,z); normals.push(0,1,0,0,1,0);
        if(k<6){const a=k*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();return g;
    }

    mesh(geometry,material,parent,x,y,z,sx=1,sy=1,sz=1) {
      const m=new T.Mesh(geometry,material); m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
    }

    box(parent,material,x,y,z,sx,sy,sz) {return this.mesh(this.geo.box,material,parent,x,y,z,sx,sy,sz);}

    tube(parent,material,a,b,r=.025) {
      const start=new T.Vector3(...a),end=new T.Vector3(...b);
      const m=new T.Mesh(this.geo.cyl,material); parent.add(m);this.positionTube(m,start,end,r);return m;
    }

    positionTube(mesh,a,b,r) {
      mesh.position.copy(a).add(b).multiplyScalar(.5);
      const delta=new T.Vector3().subVectors(b,a);mesh.scale.set(r,Math.max(delta.length(),.001),r);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
    }

    instance(kind,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0) {
      this.batchRecords[kind].push({x,y,z,sx,sy,sz,color,rx,ry,rz});
    }

    flushInstances() {
      for(const [kind,items] of Object.entries(this.batchRecords)) {
        let mesh=this.batches[kind];
        if(!mesh) {
          const geom=kind==='glow'?this.geo.box:this.geo[kind];
          const mat=kind==='glow'?this.mat.emissive:kind==='frond'?this.mat.leaf:this.mat.batch;
          mesh=new T.InstancedMesh(geom,mat,2400);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
          this.environment.add(mesh);this.batches[kind]=mesh;
        }
        mesh.count=items.length;
        items.forEach((r,i)=>{
          this.dummy.position.set(r.x,r.y,r.z);this.dummy.rotation.set(r.rx,r.ry,r.rz);this.dummy.scale.set(r.sx,r.sy,r.sz);this.dummy.updateMatrix();
          mesh.setMatrixAt(i,this.dummy.matrix);mesh.setColorAt(i,new T.Color(r.color));
        });
        mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    }

    makeStreet() {
      this.box(this.scene,this.mat.road,0,-.10,-135,10,.2,300);
      const ground=new T.MeshStandardMaterial({color:0x211d2b,roughness:1});
      this.box(this.scene,ground,0,-.23,-135,140,.2,300);
      const sidewalk=new T.MeshStandardMaterial({color:0x595364,roughness:.88});
      const curb=new T.MeshStandardMaterial({color:0x777080,roughness:.8});
      for(const side of [-1,1]) {
        this.box(this.scene,sidewalk,side*6.2,.055,-135,2.35,.17,300);
        this.box(this.scene,curb,side*5.06,.12,-135,.16,.24,300);
        this.box(this.scene,this.mat.violet,side*5.17,.205,-135,.035,.018,300);
        this.box(this.scene,new T.MeshBasicMaterial({color:0x888391}),side*4.6,.013,-135,.08,.018,300);
      }
      this.roadDashes=new T.InstancedMesh(this.geo.box,new T.MeshBasicMaterial({color:0xb3aebe}),40);
      this.roadDashes.instanceMatrix.setUsage(T.DynamicDrawUsage);this.roadDashes.frustumCulled=false;this.scene.add(this.roadDashes);
      this.lightWash=new T.Mesh(new T.PlaneGeometry(5,13),new T.MeshBasicMaterial({map:this.glowTexture(),color:0xc9b7ff,transparent:true,opacity:.13,depthWrite:false}));
      this.lightWash.rotation.x=-Math.PI/2;this.lightWash.position.set(0,.025,-6);this.scene.add(this.lightWash);
    }

    glowTexture() {
      if(this._glowTexture)return this._glowTexture;
      const c=document.createElement('canvas');c.width=c.height=128;const a=c.getContext('2d');
      const g=a.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.32)');g.addColorStop(1,'rgba(255,255,255,0)');
      a.fillStyle=g;a.fillRect(0,0,128,128);this._glowTexture=new T.CanvasTexture(c);return this._glowTexture;
    }

    makeSky() {
      const moon=this.mesh(this.geo.sphere,new T.MeshBasicMaterial({color:0xc9c4e9}),this.scene,-65,65,-235,6.5,6.5,6.5);
      this.moon=moon;
      const glow=new T.Sprite(new T.SpriteMaterial({map:this.glowTexture(),color:0x9180cd,transparent:true,opacity:.3,depthWrite:false}));glow.position.copy(moon.position);glow.scale.set(32,32,1);this.scene.add(glow);
      const positions=[];for(let i=0;i<130;i++){const theta=hash(i*4)*Math.PI*2,rr=230;positions.push(Math.cos(theta)*rr,32+hash(i*7+5)*140,Math.sin(theta)*rr);}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      this.scene.add(new T.Points(geo,new T.PointsMaterial({color:0xaca0cf,size:.38,sizeAttenuation:true,transparent:true,opacity:.75,fog:false})));
      const skyline=new T.Group();for(let i=0;i<23;i++) {
        const x=(i-11)*9,hh=13+hash(i)*30;
        this.box(skyline,new T.MeshStandardMaterial({color:i%2?0x302843:0x24243a,roughness:.9}),x,hh/2,-265,5+hash(i+1)*3,hh,6);
        this.box(skyline,this.mat.violet,x,hh,-265,5.3,.08,6.2);
      }this.scene.add(skyline);
      const spire=this.tube(this.scene,this.mat.metal,[0,0,-245],[0,42,-245],.3);this.mesh(this.geo.sphere,this.mat.violet,this.scene,0,29,-245,3,.6,3);
    }

    updateEnvironment(distance) {
      const cell=Math.floor(distance/29)-1;
      this.environment.position.z=distance-cell*29;
      if(cell!==this.lastEnvironmentCell) {
        this.lastEnvironmentCell=cell;
        for(const key of Object.keys(this.batchRecords))this.batchRecords[key]=[];
        for(let j=0;j<11;j++) {
          const id=cell+j,z=-(j*29+12);
          for(const side of [-1,1])this.makeBlock(side,z,id);
        }
        this.flushInstances();
      }
      for(let i=0;i<40;i++) {
        this.dummy.position.set(0,.018,11-(i*8)+distance%8);this.dummy.rotation.set(0,0,0);this.dummy.scale.set(.13,.02,3.6);this.dummy.updateMatrix();this.roadDashes.setMatrixAt(i,this.dummy.matrix);
      }
      this.roadDashes.instanceMatrix.needsUpdate=true;
    }

    makeBlock(side,z,id) {
      const seed=id*13+(side>0?81:4),h=3.2+Math.floor(hash(seed)*3)*1.7;
      const x=side*11.8,front=side*7.35;
      const color=[0x454054,0x504751,0x393d50,0x5a5363][Math.floor(hash(seed+3)*4)];
      this.instance('box',x,h/2,z,8.5,h,16,color);
      this.instance('box',x,h+.14,z,9,.28,16.6,0x777080);
      this.instance('glow',front-side*.02,h-.3,z,.035,.05,16.2,0x994cce);
      this.instance('box',side*7.5,.22,z,1,.34,18,0x343745);
      // Street-facing window planes, with inset frames and separate mullions.
      for(let row=0;row<(h>5?2:1);row++)for(let k=0;k<4;k++) {
        const yy=1.55+row*2.2,zz=z-5.8+k*3.1;
        this.instance('box',front-side*.025,yy,zz,.09,1.65,2.3,0x191c2c);
        const lit=hash(seed+k*7+row*3)>.28;
        this.instance('glow',front-side*.08,yy,zz,.026,1.45,2.1,lit?(k%3===0?0x9f80af:0xa59a98):0x303450);
        this.instance('box',front-side*.105,yy,zz,.034,1.49,.045,0x2c293b);
      }
      // A doorway, porch canopy, steps and driveway give the houses depth.
      this.instance('box',front-side*.18,.92,z+7.3,.25,1.85,1.4,0x202334);
      this.instance('glow',front-side*.33,1.2,z+7.3,.02,.04,.75,0xbe71ec);
      this.instance('box',front-side*.65,2.23,z+7.1,1.55,.16,2.5,0x82768d);
      this.instance('box',side*7.0,.19,z+7.3,1.2,.2,2,0x8d8294);
      this.instance('box',side*9.5,.015,z+11.5,8,.025,4,0x444050);
      // Sidewalk seams and planted strips.
      for(let k=0;k<7;k++)this.instance('box',side*6.2,.15,z-14+k*4,2.25,.012,.025,0x3a3545);
      this.instance('box',side*7.02,.22,z-4,.28,.25,12,0x393c3b);
      this.palm(side*6.65,z-6,seed);
      this.lamp(side*5.75,z+5);
      if(hash(seed+5)>.35)this.parkedCar(side*8.6,z+11.3,side,seed);
      // A low garden wall between homes, kept outside the rideable road.
      this.instance('box',side*9.3,.55,z-13.6,4,.9,.25,0x5c5067);
    }

    palm(x,z,seed) {
      const height=6.7+hash(seed)*1.5;
      this.instance('cyl',x,height/2,z,.13,height,.13,0x64554f,0,0,(hash(seed+2)-.5)*.045);
      for(let k=0;k<7;k++)this.instance('cyl',x,.8+k*.48,z,.145,.045,.145,k%2?0x9873ad:0x877776);
      for(let k=0;k<7;k++)this.instance('frond',x,height,z,1+hash(seed+k)*.15,1,1, k%2?0x424d52:0x34474a,0,k*Math.PI*2/7,0);
      this.instance('sphere',x,height,z,.4,.4,.4,0x303c41);
    }

    lamp(x,z) {
      this.instance('cyl',x,2.9,z,.065,5.8,.065,0x727181);
      this.instance('box',x-Math.sign(x)*.5,5.78,z,1.05,.07,.09,0x858193);
      this.instance('glow',x-Math.sign(x)*.9,5.73,z,.46,.055,.22,0xd0b8e8);
      this.instance('glow',Math.sign(x)*4.3,.021,z,.3,.015,3.5,0x33223e);
    }

    parkedCar(x,z,side,seed) {
      const color=hash(seed)>.5?0x282b38:0x736b80;
      this.instance('box',x,.48,z,1.8,.6,3.6,color);
      this.instance('box',x,.97,z-.1,1.5,.55,1.7,0x1e2438);
      this.instance('box',x,1.26,z-.1,1.5,.07,1.6,color);
      for(const ss of [-1,1])for(const zz of [-1.1,1.1])this.instance('cyl',x+ss*.85,.36,z+zz,.3,.16,.3,0x10121b,0,0,Math.PI/2);
      this.instance('glow',x,.45,z+1.82,1.4,.1,.02,0x965084);
    }

    makeWheel(parent,x,y,z) {
      const wheel=new T.Group();wheel.position.set(x,y,z);parent.add(wheel);
      const tire=this.mesh(this.geo.tire,this.mat.rubber,wheel,0,0,0);tire.rotation.y=Math.PI/2;
      const rim=this.mesh(this.geo.rim,this.mat.metal,wheel,0,0,0);rim.rotation.y=Math.PI/2;
      const hub=this.mesh(this.geo.cyl,this.mat.violet,wheel,0,0,0,.07,.19,.07);hub.rotation.z=Math.PI/2;
      const points=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2;points.push(0,0,0,0,Math.cos(a)*.258,Math.sin(a)*.258);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      wheel.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x737b91})));
      return wheel;
    }

    makeBike() {
      this.bike=new T.Group();this.scene.add(this.bike);
      this.frame=new T.Group();this.frame.position.set(0,-.34,-.30);this.bike.add(this.frame);
      this.rearWheel=this.makeWheel(this.frame,0,.34,.30);
      const frame=this.frame;
      for(const side of [-1,1]) {
        this.tube(frame,this.mat.metal,[side*.1,.36,.3],[side*.12,.54,-.65],.035);
        this.tube(frame,this.mat.black,[side*.13,.58,-.65],[side*.12,1.01,-.9],.035);
        this.tube(frame,this.mat.black,[side*.12,.99,-.85],[side*.13,.84,.0],.04);
        this.tube(frame,this.mat.violet,[side*.135,.53,-.63],[side*.13,.88,-.22],.018);
      }
      const battery=this.box(frame,this.mat.black,0,.68,-.48,.31,.66,.46);battery.rotation.x=-.28;
      this.box(frame,this.mat.violet,.165,.72,-.47,.018,.4,.06).rotation.x=-.28;
      this.box(frame,this.mat.violet,-.165,.72,-.47,.018,.4,.06).rotation.x=-.28;
      const seat=this.box(frame,this.mat.rubber,0,.99,.12,.27,.11,.58);seat.rotation.x=.06;
      this.box(frame,this.mat.glow,0,.93,.43,.16,.035,.025);
      // Fork and bars share one actual steering pivot. Positive input steers right.
      this.bars=new T.Group();this.bars.position.set(0,1.06,-.92);frame.add(this.bars);
      this.frontWheel=this.makeWheel(this.bars,0,-.72,-.37);
      for(const side of [-1,1]) {
        this.tube(this.bars,this.mat.gold,[side*.115,-.12,-.08],[side*.115,-.56,-.29],.043);
        this.tube(this.bars,this.mat.metal,[side*.115,-.46,-.24],[side*.115,-.73,-.37],.028);
      }
      this.box(this.bars,this.mat.black,0,-.1,-.055,.32,.13,.18);
      this.tube(this.bars,this.mat.metal,[-.12,.03,.015],[.12,.03,.015],.033);
      const barPoints=[[-.45,.18,.17],[-.27,.15,.10],[-.15,.075,.035],[.15,.075,.035],[.27,.15,.10],[.45,.18,.17]];
      for(let i=0;i<barPoints.length-1;i++)this.tube(this.bars,this.mat.metal,barPoints[i],barPoints[i+1],.025);
      this.grips=[];this.handGroups=[];this.arms=[];
      for(const side of [-1,1]) {
        this.tube(this.bars,this.mat.violet,[side*.34,.18,.17],[side*.51,.18,.17],.036);
        this.tube(this.bars,this.mat.black,[side*.32,.12,.11],[side*.47,.12,.05],.014);
        this.tube(this.bars,this.mat.metal,[side*.32,.12,.11],[side*.46,.08,.08],.008);
        this.box(this.bars,this.mat.black,side*.28,.12,.12,.065,.09,.065);
        const hand=new T.Group();hand.position.set(side*.425,.205,.20);this.bars.add(hand);
        this.mesh(this.geo.sphere,this.mat.rubber,hand,0,0,0,.092,.068,.10);
        this.box(hand,this.mat.sleeve,0,.035,.035,.14,.055,.115).rotation.x=.2;
        this.box(hand,this.mat.glow,side*.01,.066,.035,.021,.004,.066).rotation.z=-.4;
        this.tube(hand,this.mat.rubber,[side*.04,-.015,-.03],[side*.07,-.04,-.09],.022);
        this.handGroups.push(hand);
        const arm=this.tube(frame,this.mat.sleeve,[side*.3,.85,.44],[side*.425,1.2,-.72],.075);this.arms.push(arm);
      }
      this.dashCanvas=document.createElement('canvas');this.dashCanvas.width=256;this.dashCanvas.height=128;
      this.dashTexture=new T.CanvasTexture(this.dashCanvas);this.dashTexture.colorSpace=T.SRGBColorSpace;
      this.dashTexture.minFilter=T.LinearFilter;
      this.box(this.bars,this.mat.black,0,.145,.1,.27,.145,.06).rotation.x=-.3;
      const dash=new T.Mesh(new T.PlaneGeometry(.235,.112),new T.MeshBasicMaterial({map:this.dashTexture}));dash.position.set(0,.147,.135);dash.rotation.x=-.3;this.bars.add(dash);this.dashLast='';
      const lamp=this.box(this.bars,this.mat.glow,0,-.17,-.16,.16,.07,.035);
      // Front mudguard follows the fork, giving the wheel steer a visible silhouette.
      this.box(this.bars,this.mat.black,0,-.28,-.32,.13,.028,.40).rotation.x=-.18;
      this.box(this.bars,this.mat.violet,0,-.25,-.36,.045,.008,.15).rotation.x=-.18;
      const shadow=new T.Mesh(new T.PlaneGeometry(1.3,2.7),new T.MeshBasicMaterial({map:this.glowTexture(),color:0x02020a,transparent:true,opacity:.65,depthWrite:false}));
      shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;this.scene.add(shadow);this.bikeShadow=shadow;
    }

    drawDash(state) {
      const mph=Math.round((Number(state.speed)||0)*2.236936),label=mph+'|'+(!!state.sweetSpot);
      if(label===this.dashLast)return;this.dashLast=label;
      const a=this.dashCanvas.getContext('2d');a.fillStyle='#100d20';a.fillRect(0,0,256,128);
      a.fillStyle='#bd7aff';a.font='500 22px sans-serif';a.textAlign='left';a.fillText('WILL RUN',15,26);
      a.font='500 62px sans-serif';a.fillStyle='#f4edff';a.fillText(String(mph).padStart(2,'0'),15,89);
      a.font='500 18px sans-serif';a.fillStyle='#aa9ebc';a.fillText('MPH',114,84);
      for(let i=0;i<8;i++){a.fillStyle=state.sweetSpot?'#90f0ce':'#a457e4';a.fillRect(16+i*28,107,21,8);}
      this.dashTexture.needsUpdate=true;
    }

    updateCameraBlend(state,timestamp) {
      const pitch=clamp(Number(state.pitch)||0,0,110),tricks=state.riderTricks||{};
      const showRider=!!tricks.standing||(Number(tricks.standBlend)||0)>.04||(Number(tricks.trickBlend)||0)>.04;
      const target=state.hero?1:(showRider?1:smooth((pitch-6)/18));
      const now=Number(timestamp)||0;
      const dt=this.lastCameraStamp===null?1/60:clamp((now-this.lastCameraStamp)/1000,0,.08);
      this.lastCameraStamp=now;
      this.externalBlend+=(target-this.externalBlend)*(1-Math.exp(-9*dt));
      if(Math.abs(target-this.externalBlend)<.001)this.externalBlend=target;
      this.needsAnimation=Math.abs(target-this.externalBlend)>.001;
      this.cameraMode=state.hero?'hero':(this.externalBlend<.02?'first-person':this.externalBlend>.98?'chase':'transition');
      this.wheeliePullback=this.externalBlend;
    }

    setCamera(state) {
      const b=this.externalBlend,heading=Number(state.heading)||0;
      if(state.hero){
        // Menu hero shot: three-quarter rear view with the rider framed between
        // the start menu (left) and the local leaderboard card (right).
        const aspect=this.w/this.h,portrait=aspect<0.95;
        const heroFov=portrait?66:(aspect<1.35?54:46);
        if(Math.abs(this.camera.fov-heroFov)>.001){this.camera.fov=heroFov;this.camera.updateProjectionMatrix();}
        const laneX=Number(state.laneX)||0;
        this.camera.position.set(laneX-(portrait?1.05:1.8),portrait?1.62:1.58,portrait?4.3:4.0);
        this.camera.lookAt(new T.Vector3(laneX-(portrait?0.28:0.3),1.03,-2.9));
        this.camera.updateMatrixWorld(true);
        this.actorScreenRect=null;
        return;
      }
      const firstFov=this.w/this.h<1.4?70:61,externalFov=this.w/this.h<1.4?58:54;
      const fov=firstFov+(externalFov-firstFov)*b;
      if(Math.abs(this.camera.fov-fov)>.001){this.camera.fov=fov;this.camera.updateProjectionMatrix();}
      this.bikeBounds.setFromObject(this.bike);
      this.actorBounds.copy(this.bikeBounds).union(this.rider.bounds);
      this.actorBounds.getCenter(this.cameraSubject);
      this.chaseLook.copy(this.cameraSubject).add(new T.Vector3(0,.14,-.34));
      const tan=Math.tan(externalFov*rad/2),aspect=this.w/this.h;
      const min=this.actorBounds.min,max=this.actorBounds.max;
      let distance=3.80,index=0;
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]) {
        const corner=this.cameraCorners[index++].set(x,y,z).sub(this.chaseLook);
        const back=corner.dot(this.chaseBack);
        distance=Math.max(distance,Math.abs(corner.dot(this.chaseRight))/(tan*aspect*.78)+back,Math.abs(corner.dot(this.chaseUp))/(tan*.58)+back);
      }
      this.chaseDistance=distance+.18;
      const externalPosition=this.chaseLook.clone().addScaledVector(this.chaseBack,this.chaseDistance);
      const firstPosition=new T.Vector3((Number(state.laneX)||0)-Math.sin(heading)*.12,1.62,.38);
      const firstQuaternion=new T.Quaternion().setFromEuler(new T.Euler(-.115,-heading*.78,0,'YXZ'));
      const lookMatrix=new T.Matrix4().lookAt(externalPosition,this.chaseLook,new T.Vector3(0,1,0));
      const externalQuaternion=new T.Quaternion().setFromRotationMatrix(lookMatrix);
      this.camera.position.copy(firstPosition).lerp(externalPosition,b);
      this.camera.quaternion.copy(firstQuaternion).slerp(externalQuaternion,b);
      this.camera.updateMatrixWorld(true);
      const screen={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        const p=new T.Vector3(x,y,z).project(this.camera),sx=(p.x*.5+.5)*this.w,sy=(-p.y*.5+.5)*this.h;
        screen.left=Math.min(screen.left,sx);screen.right=Math.max(screen.right,sx);screen.top=Math.min(screen.top,sy);screen.bottom=Math.max(screen.bottom,sy);
      }
      this.actorScreenRect=screen;
    }

    labelTexture(text,color) {
      const key=text+'|'+color;if(this.labelTextures.has(key))return this.labelTextures.get(key);
      const c=document.createElement('canvas');c.width=512;c.height=96;const a=c.getContext('2d');
      a.fillStyle='rgba(14,10,28,.9)';a.beginPath();a.roundRect(6,6,500,84,18);a.fill();
      a.fillStyle=color;a.font='500 47px sans-serif';a.textAlign='center';a.textBaseline='middle';a.fillText(text,256,50,464);
      const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;this.labelTextures.set(key,texture);return texture;
    }

    cashTexture(kind,data={}) {
      const key=kind+'|'+(data.candidate||'')+'|'+(data.premium?'large':'')+'|'+(data.cashDelta||0);
      if(this.cashTextures.has(key))return this.cashTextures.get(key);
      const c=document.createElement('canvas');c.width=768;c.height=kind==='glass'?768:384;const a=c.getContext('2d');
      if(kind==='sign'){
        a.fillStyle=data.premium?'#234c42':'#244c5b';a.fillRect(0,0,768,384);
        a.fillStyle='#f6e9ca';a.fillRect(17,17,734,350);a.fillStyle=data.premium?'#234c42':'#244c5b';a.fillRect(29,29,710,326);
        a.fillStyle='#f8f1da';a.textAlign='center';a.font='900 140px Arial,sans-serif';a.fillText('VOTE',384,168);
        a.font='700 57px Arial,sans-serif';a.fillText(data.candidate||'AVERY REED',384,250,680);
        a.fillStyle='#d9c07a';a.fillRect(200,274,368,5);a.font='500 37px Arial,sans-serif';a.fillText('LOCAL COUNCIL',384,328);
      }else if(kind==='glass'){
        a.fillStyle='#162a2d';a.fillRect(0,0,768,768);
        a.fillStyle='rgba(113,174,176,.20)';a.beginPath();a.moveTo(0,70);a.lineTo(620,0);a.lineTo(90,768);a.lineTo(0,768);a.fill();
        const cx=375,cy=382;a.lineWidth=5;a.strokeStyle='#b4e6df';
        for(let k=0;k<11;k++){
          const angle=k*Math.PI*2/11,dx=Math.cos(angle),dy=Math.sin(angle),end=520;
          a.beginPath();a.moveTo(cx,cy);a.lineTo(cx+dx*130+Math.sin(k*7)*24,cy+dy*130);a.lineTo(cx+dx*280,cy+dy*270+Math.cos(k*9)*32);a.lineTo(cx+dx*end,cy+dy*end);a.stroke();
          a.lineWidth=2;a.beginPath();a.moveTo(cx+dx*230,cy+dy*230);a.lineTo(cx+dx*335-dy*100,cy+dy*335+dx*100);a.stroke();a.lineWidth=5;
        }
        a.fillStyle='#081113';a.beginPath();for(let k=0;k<13;k++){const r=k%2?73:115,angle=k*Math.PI*2/13,x=cx+Math.cos(angle)*r,y=cy+Math.sin(angle)*r;k?a.lineTo(x,y):a.moveTo(x,y);}a.closePath();a.fill();a.strokeStyle='#d4e6db';a.lineWidth=4;a.stroke();
      }else{
        a.save();a.translate(384,190);a.rotate(-.07);
        const burst=(rx,ry,fill,stroke)=>{a.beginPath();for(let k=0;k<28;k++){const ang=k*Math.PI/14,r=k%2?.67:1,x=Math.cos(ang)*rx*r,y=Math.sin(ang)*ry*r;k?a.lineTo(x,y):a.moveTo(x,y);}a.closePath();a.fillStyle=fill;a.fill();a.strokeStyle=stroke;a.lineWidth=13;a.lineJoin='round';a.stroke();};
        burst(369,176,'#ff8c32','#192329');burst(340,153,'#ffe873','#192329');
        a.textAlign='center';a.textBaseline='middle';a.font='italic 900 110px Arial,sans-serif';a.lineWidth=16;a.strokeStyle='#172329';a.strokeText('KAPOW!',0,-25);a.fillStyle='#fff9dc';a.fillText('KAPOW!',0,-25);
        const amount='−$'+Math.abs(data.cashDelta||250).toLocaleString('en-US');a.font='900 64px Arial,sans-serif';a.lineWidth=7;a.strokeStyle='#fff3cb';a.strokeText(amount,0,76);a.fillStyle='#ac2e22';a.fillText(amount,0,76);a.restore();
      }
      const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;this.cashTextures.set(key,texture);return texture;
    }

    makeTarget(target) {
      const group=new T.Group();group.name=target.kind+' '+target.id;this.scene.add(group);
      const kind=target.kind||'mailbox',glass=kind.endsWith('window'),ownedMaterials=[];
      let damage=null,panel=null;
      if(kind==='mailbox'){
        this.mesh(this.geo.cyl,this.mat.steel,group,0,-.57,0,.055,1.1,.055);
        this.box(group,this.mat.steel,0,0,0,.58,.35,.44);
        this.box(group,this.mat.black,0,-.02,.231,.44,.12,.025);
        this.box(group,this.mat.white,0,.105,.238,.49,.028,.02);
        this.box(group,this.mat.gold,.31,.15,0,.025,.19,.1);
      }else if(kind==='campaign-sign'){
        const w=target.halfSize.x*2,h=target.halfSize.y*2;
        for(const x of [-w*.32,w*.32])this.box(group,this.mat.steel,x,-target.y/2,0,.035,target.y,.035);
        this.box(group,this.mat.white,0,0,-.006,w+.035,h+.035,.07);
        const mat=new T.MeshStandardMaterial({map:this.cashTexture('sign',target),roughness:.9,side:T.DoubleSide});ownedMaterials.push(mat);
        panel=new T.Mesh(this.geo.targetPlane,mat);panel.scale.set(w,h,1);panel.position.z=.038;group.add(panel);
      }else if(glass){
        const mat=new T.MeshBasicMaterial({map:this.cashTexture('glass'),side:T.DoubleSide,transparent:true,opacity:.97,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});ownedMaterials.push(mat);
        damage=new T.Mesh(this.geo.targetPlane,mat);damage.name='Cracked '+kind;damage.scale.set(target.paneWidth||1.35,target.paneHeight||1.75,1);damage.rotation.y=target.rotationY||0;
        if(Math.abs(Math.sin(target.rotationY||0))>.5)damage.position.x=-(target.side||1)*.085;else damage.position.z=.065;
        damage.visible=false;damage.renderOrder=2;group.add(damage);
      }
      const ring=new T.Mesh(this.geo.ring,new T.MeshBasicMaterial({color:0xf1cc75,transparent:true,opacity:.7,depthTest:false,depthWrite:false}));ring.renderOrder=5;group.add(ring);
      const outer=new T.Mesh(this.geo.outerRing,new T.MeshBasicMaterial({color:0xfff3bf,transparent:true,opacity:.85,depthTest:false,depthWrite:false}));outer.renderOrder=5;group.add(outer);
      const label=new T.Sprite(new T.SpriteMaterial({map:this.labelTexture('','#fff3c5'),transparent:true,depthTest:false,depthWrite:false}));label.renderOrder=6;group.add(label);
      ownedMaterials.push(ring.material,outer.material,label.material);
      return {group,ring,outer,label,damage,panel,kind,glass,ownedMaterials,status:'',id:target.id};
    }

    updateTargets(state,time) {
      if(state.hero){for(const item of this.targetMeshes.values())item.group.visible=false;return;}
      const ids=new Set(),list=state.deliveries?.targets||[],distance=Number(state.distance)||0;
      const focal=this.h/(2*Math.tan(this.camera.fov*rad/2));
      for(const target of list) {
        if(target.z-distance < -8 || target.z-distance>190)continue;
        ids.add(target.id);let item=this.targetMeshes.get(target.id);if(!item){item=this.makeTarget(target);this.targetMeshes.set(target.id,item);}
        item.group.position.set(target.x,target.y,-(target.z-distance));
        const projected=this.projectTarget(target,state),depth=projected?.depth||1,selected=!!target.selected&&!target.hit;
        const amount=target.cashBase<0?target.cashBase:state.sweetSpot?target.cashBonus:target.cashBase;
        const money=(amount<0?'−$':'+$')+Math.abs(Number(amount)||25).toLocaleString('en-US');
        const labelText=target.hit?(item.glass?'BROKEN':'PAID'):money+' · '+(item.glass?'GLASS':item.kind==='campaign-sign'?'SIGN':'PAPER');
        const status=labelText+'|'+(selected?'aim':'');
        const color=item.glass?0xff8269:target.hit?0x9bf2cf:selected?0xffe7a8:0xd5d9b8;
        item.ring.material.color.setHex(color);item.outer.material.color.setHex(item.glass?0xffa28b:0xffedab);
        item.ring.material.opacity=target.hit?.45:selected?.9:.5;
        item.ring.quaternion.copy(this.camera.quaternion);item.outer.quaternion.copy(this.camera.quaternion);
        const scale=item.glass?Math.max(.35,Math.min(1.1,Number(target.radius)||.8)/.82):Math.max(.7,8*depth/focal/.82);
        item.ring.scale.setScalar(scale);item.outer.scale.setScalar(scale);
        item.ring.visible=item.glass?selected:!!(target.ready||target.hit&&depth<24);
        item.outer.visible=selected;
        item.label.visible=selected||!!(!item.glass&&target.hit&&depth<18);
        if(item.damage)item.damage.visible=!!target.hit;
        if(item.panel)item.panel.rotation.z=target.hit?-.12:0;
        if(status!==item.status){item.status=status;item.label.material.map=this.labelTexture(labelText,item.glass?'#ffc3a9':target.hit?'#b0ffe1':'#fff1be');item.label.material.needsUpdate=true;}
        const labelHeight=Math.max(.38,21*depth/focal);item.label.scale.set(labelHeight*5.33,labelHeight,1);
        const offset=.82*scale+labelHeight*.8;
        const top=projected?projected.y-(offset+labelHeight*.5)*focal/depth:100;
        item.label.position.set(0,top<(this.w<520?92:78)?-offset:offset,0);
        if(item.label.visible&&this.externalBlend>.5&&this.actorScreenRect){
          const center=new T.Vector3(target.x,target.y+item.label.position.y,-(target.z-distance));
          const labelDepth=-center.clone().applyMatrix4(this.camera.matrixWorldInverse).z;center.project(this.camera);
          const sx=(center.x*.5+.5)*this.w,sy=(-center.y*.5+.5)*this.h,hh=labelHeight*focal/Math.max(.1,labelDepth)*.5,hw=hh*5.33,a=this.actorScreenRect;
          if(sx+hw>a.left-8&&sx-hw<a.right+8&&sy+hh>a.top-8&&sy-hh<a.bottom+8)item.label.visible=false;
        }
        item.group.visible=depth>.5;
      }
      for(const [id,item] of this.targetMeshes)if(!ids.has(id)){this.scene.remove(item.group);item.ownedMaterials.forEach(m=>m.dispose());this.targetMeshes.delete(id);}
    }

    makePaper() {
      const group=new T.Group();this.scene.add(group);
      const paper=this.mesh(this.geo.paper,this.mat.white,group,0,0,0);paper.rotation.z=Math.PI/2;
      this.box(group,this.mat.black,0,0,.065,.24,.015,.006);
      this.box(group,this.mat.violet,0,.04,.05,.065,.011,.015);
      const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',new T.Float32BufferAttribute(new Array(6).fill(0),3));
      const trail=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xd8c4f7,transparent:true,opacity:.65}));this.scene.add(trail);return {group,trail};
    }

    updatePapers(state) {
      const ids=new Set(),distance=Number(state.distance)||0;
      for(const p of state.deliveries?.projectiles||[]) {
        ids.add(p.id);let item=this.papers.get(p.id);if(!item){item=this.makePaper();this.papers.set(p.id,item);}
        item.group.position.set(p.x,p.y,-(p.z-distance));item.group.rotation.set(p.age*6,p.age*2,p.age*11);
        const a=item.trail.geometry.attributes.position;a.setXYZ(0,p.x,p.y,-(p.z-distance));a.setXYZ(1,p.x-p.vx*.025,p.y-p.vy*.025,-(p.z-p.vz*.025-distance));a.needsUpdate=true;item.trail.geometry.computeBoundingSphere();
      }
      for(const [id,item] of this.papers)if(!ids.has(id)){this.scene.remove(item.group,item.trail);item.trail.geometry.dispose();item.trail.material.dispose();this.papers.delete(id);}
    }

    updateEffects(state) {
      const ids=new Set(),distance=Number(state.distance)||0,focal=this.h/(2*Math.tan(this.camera.fov*rad/2));
      for(const e of state.deliveries?.effects||[]) {
        if(e.type!=='hit'&&e.type!=='glass')continue;ids.add(e.id);
        let item=this.hitEffects.get(e.id);
        if(!item) {
          const group=new T.Group();this.scene.add(group);const glass=e.type==='glass';
          const material=new T.MeshBasicMaterial({color:glass?0xffca69:0x92ffd2,transparent:true,opacity:1,depthTest:false,depthWrite:false});
          const ring=new T.Mesh(this.geo.ring,material);ring.renderOrder=7;group.add(ring);
          const cash=Number(e.cashDelta)||Number(e.points)||0,amount=(cash<0?'−$':'+$')+Math.abs(cash).toLocaleString('en-US');
          const label=new T.Sprite(new T.SpriteMaterial({map:glass?this.cashTexture('kapow',{cashDelta:cash}):this.labelTexture(amount,'#b1ffe2'),transparent:true,depthTest:false,depthWrite:false}));label.name=glass?'KAPOW! '+amount:amount;label.renderOrder=8;group.add(label);
          const shards=[];
          if(glass)for(let k=0;k<11;k++){
            const shard=new T.Mesh(this.geo.cone,new T.MeshBasicMaterial({color:k%2?0xd6f1ed:0x76b9c0,transparent:true,opacity:.95,side:T.DoubleSide}));
            shard.scale.set(.055+hash(k+7)*.075,.12+hash(k+13)*.10,.023);shard.rotation.set(k*.71,k*1.1,k*.44);group.add(shard);shards.push(shard);
          }
          item={group,ring,label,glass,shards};this.hitEffects.set(e.id,item);
        }
        const p=clamp(e.age/e.duration,0,1);item.group.position.set(e.x,e.y,-(e.z-distance));item.ring.quaternion.copy(this.camera.quaternion);item.ring.scale.setScalar(.8+p*1.7);item.ring.material.opacity=(1-p)*.8;
        const anchor=new T.Vector3(e.x,e.y+(item.glass?.85:1.1)+e.age*.8,-(e.z-distance));
        const depth=Math.max(.6,-anchor.clone().applyMatrix4(this.camera.matrixWorldInverse).z);anchor.project(this.camera);
        const pxHeight=item.glass?(this.w<520?91:112):35,pxWidth=item.glass?pxHeight*2:Math.min(185,this.w*.4);
        const edgeX=1-pxWidth/this.w-.05,edgeY=1-pxHeight/this.h-.18;
        anchor.x=clamp(anchor.x,-edgeX,edgeX);anchor.y=clamp(anchor.y,-edgeY,edgeY);anchor.unproject(this.camera);item.label.position.copy(anchor).sub(item.group.position);
        const pop=item.glass?1+.12*Math.sin(Math.min(1,p*3)*Math.PI):1;
        item.label.scale.set(pxWidth*depth/focal*pop,pxHeight*depth/focal*pop,1);item.label.material.opacity=1-Math.pow(p,3);
        item.shards.forEach((shard,k)=>{const a=k*Math.PI*2/11,v=1.4+hash(k+5)*2.6;shard.position.set(Math.cos(a)*e.age*v,Math.sin(a)*e.age*v-3.2*e.age*e.age,.12+Math.sin(k*1.8)*e.age*2);shard.rotation.x+=.09;shard.rotation.y+=.12;shard.material.opacity=1-p;});
      }
      for(const [id,item] of this.hitEffects)if(!ids.has(id)){this.scene.remove(item.group);item.ring.material.dispose();item.label.material.dispose();item.shards.forEach(s=>s.material.dispose());this.hitEffects.delete(id);}
    }

    resize(width,height,dpr) {
      this.w=Math.max(200,Number(width)||1024);this.h=Math.max(200,Number(height)||576);this.dpr=clamp(Number(dpr)||1,1,2);
      this.renderer.setPixelRatio(this.dpr);this.renderer.setSize(this.w,this.h,false);this.canvas.style.width=this.w+'px';this.canvas.style.height=this.h+'px';
      this.camera.aspect=this.w/this.h;this.camera.updateProjectionMatrix();
    }

    projectTarget(target,state) {
      if(!target)return null;state=state||{};
      const point=new T.Vector3(target.x,target.y,-(target.z-(Number(state.distance)||0)));
      const cameraPoint=point.clone().applyMatrix4(this.camera.matrixWorldInverse);const depth=-cameraPoint.z;
      if(!Number.isFinite(depth)||depth<=.15)return null;
      point.project(this.camera);const x=(point.x*.5+.5)*this.w,y=(-point.y*.5+.5)*this.h;
      const focal=this.h/(2*Math.tan(this.camera.fov*rad/2));const radius=clamp(focal*(Number(target.radius)||.82)/depth,9,72)+(target.selected&&!target.hit?3:0);
      let bounds=null;
      if(target.halfSize){
        bounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};const h=target.halfSize;
        for(const dx of [-h.x,h.x])for(const dy of [-h.y,h.y])for(const dz of [-h.z,h.z]){
          const v=new T.Vector3(target.x+dx,target.y+dy,-(target.z+dz-(Number(state.distance)||0))).project(this.camera);
          const sx=(v.x*.5+.5)*this.w,sy=(-v.y*.5+.5)*this.h;
          bounds.left=Math.min(bounds.left,sx);bounds.right=Math.max(bounds.right,sx);bounds.top=Math.min(bounds.top,sy);bounds.bottom=Math.max(bounds.bottom,sy);
        }
      }
      return {id:target.id,x,y,radius,depth,bounds,visible:depth<190&&x+radius>=0&&x-radius<=this.w&&y+radius>=0&&y-radius<=this.h};
    }

    hitTestTarget(x,y,state) {
      let best=null,nearest=Infinity;
      for(const target of state?.deliveries?.targets||[]) {
        if(target.hit)continue;const p=this.projectTarget(target,state);if(!p||!p.visible)continue;
        const dd=Math.hypot(x-p.x,y-p.y),b=p.bounds,pad=target.kind?.endsWith('window')?7:15;
        const inside=b?x>=b.left-pad&&x<=b.right+pad&&y>=b.top-pad&&y<=b.bottom+pad:dd<=p.radius+18;
        if(inside&&dd<nearest){best=target.id;nearest=dd;}
      }
      return best;
    }

    getThrowOrigin(state) {
      const pitch=clamp(Number(state.pitch)||0,0,110),heading=Number(state.heading)||0,lean=Number(state.lean)||0;
      const point=new T.Vector3(-.425,1.265,-.72).add(this.frame.position);
      point.applyEuler(new T.Euler(pitch*rad,-heading,-lean*rad,'YXZ'));
      point.add(new T.Vector3(Number(state.laneX)||0,.34,.30));
      return {x:point.x,y:point.y,z:(Number(state.distance)||0)-point.z};
    }

    render(state,timestamp) {
      if(this.contextLost)return;
      const distance=Number(state.distance)||0,pitch=clamp(Number(state.pitch)||0,0,110),heading=Number(state.heading)||0,lean=Number(state.lean)||0;
      this.updateCameraBlend(state,timestamp);
      if(this.world)this.world.update(state,(Number(timestamp)||0)*.001);else this.updateEnvironment(distance);
      this.bike.position.set(Number(state.laneX)||0,.34,.30);this.bike.rotation.set(pitch*rad,-heading,-lean*rad,'YXZ');
      this.bars.rotation.y=0;
      this.frontWheel.rotation.x=-distance/.335;this.rearWheel.rotation.x=-distance/.335;
      const age=Number(state.throwAge),throwAmount=age>=0&&age<.38?Math.sin(age/.38*Math.PI):0;
      this.handGroups[0].position.set(-.425-throwAmount*.24,.205+throwAmount*.14,.20-throwAmount*.26);
      this.handGroups[1].position.set(.425,.205,.20);
      this.handGroups[0].rotation.set(0,0,0);this.handGroups[1].rotation.set(0,0,0);
      this.bike.updateMatrixWorld(true);this.rider.update(state,this.externalBlend);
      this.bars.updateMatrix();
      for(let i=0;i<2;i++) {
        const side=i===0?-1:1,hand=this.handGroups[i].position.clone().applyMatrix4(this.bars.matrix);
        this.positionTube(this.arms[i],new T.Vector3(side*.3,.8,.42),hand,.072);
        this.arms[i].visible=this.externalBlend<.45;
      }
      this.bike.updateMatrixWorld(true);this.setCamera(state);
      this.bikeShadow.position.set(Number(state.laneX)||0,.016,-.43);this.bikeShadow.rotation.z=heading;
      if(this.lightWash){this.lightWash.position.x=Number(state.laneX)||0;this.lightWash.rotation.z=-heading;}
      this.drawDash(state);this.updateTargets(state,(Number(timestamp)||0)*.001);this.updatePapers(state);this.updateEffects(state);
      if(this.labelTextures.size>64) {
        const active=new Set();for(const item of this.targetMeshes.values())active.add(item.label.material.map);for(const item of this.hitEffects.values())active.add(item.label.material.map);
        for(const [key,texture] of this.labelTextures)if(!active.has(texture)){this.labelTextures.delete(key);texture.dispose();if(this.labelTextures.size<=48)break;}
      }
      this.renderer.render(this.scene,this.camera);
    }

    dispose() {
      if(this.world&&this.world.dispose)this.world.dispose();
      if(this.envTexture)this.envTexture.dispose();
      const geometries=new Set(),materials=new Set();this.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.labelTextures.forEach(t=>t.dispose());this.cashTextures.forEach(t=>t.dispose());if(this._glowTexture)this._glowTexture.dispose();this.dashTexture.dispose();this.renderer.dispose();
    }
  }
  global.WillRunRenderer=WillRunRenderer;
})(window);
