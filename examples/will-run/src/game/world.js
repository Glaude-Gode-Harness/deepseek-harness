/* Will Run: original country-club residential world. All geometry and textures are local. */
(function(global){
  'use strict';
  const T=global.THREE,TAU=Math.PI*2;
  const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  class WillRunCountryClubWorld {
    constructor(renderer){
      this.renderer=renderer;this.scene=renderer.scene;this.length=464;this.roadHalfWidth=5.6;this.targetX=6.4;
      this.textures=[];this.root=new T.Group();this.root.name='Country club luxury homes';this.scene.add(this.root);
      this.geo={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,10),cone:new T.ConeGeometry(1,1,7),sphere:new T.SphereGeometry(1,12,8),plane:new T.PlaneGeometry(1,1),roof:this.hipRoof()};
      const stucco=this.stuccoTexture();
      this.mats={
        solid:new T.MeshStandardMaterial({color:0xffffff,roughness:.86,metalness:.02,map:stucco,bumpMap:stucco,bumpScale:.018,envMapIntensity:.28}),
        leaf:new T.MeshStandardMaterial({color:0xffffff,roughness:.92,side:T.DoubleSide,envMapIntensity:.06}),
        glass:new T.MeshStandardMaterial({color:0xffffff,roughness:.1,metalness:.58,envMapIntensity:1.35}),
        glow:new T.MeshBasicMaterial({color:0xffffff}),
        water:new T.MeshStandardMaterial({color:0x537e79,roughness:.12,metalness:.35,envMapIntensity:.9}),
        cream:new T.MeshStandardMaterial({color:0xe3d8bd,roughness:.93,envMapIntensity:.15})
      };
      this.records={box:[],cyl:[],sphere:[],cone:[],roof:[],leaf:[],glass:[],glow:[]};this.dummy=new T.Object3D();
      this.setupLighting();this.makeRoad();this.makeSky();this.makeNeighborhood();this.flushInstances();
      this.nextRoot=this.root.clone(true);this.nextRoot.name='Next country-club homes';this.nextRoot.position.z=-this.length;this.scene.add(this.nextRoot);
      this.shadowsReady=false;
    }
    hipRoof(){
      const v=[-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,.5,-.28,1,0,.28,1,0];
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex([0,4,5,0,5,1,1,5,2,2,5,4,2,4,3,3,4,0,0,1,2,0,2,3]);g.computeVertexNormals();return g;
    }
    surfaceTexture(width,height,draw,repeatX=1,repeatY=1){
      const c=document.createElement('canvas');c.width=width;c.height=height;const a=c.getContext('2d');draw(a,width,height);
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeatX,repeatY);
      t.anisotropy=Math.min(8,this.renderer.renderer.capabilities.getMaxAnisotropy());this.textures.push(t);return t;
    }
    stuccoTexture(){
      return this.surfaceTexture(128,128,(a,w,h)=>{
        const d=a.createImageData(w,h);let seed=7919;
        for(let i=0;i<d.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=236+(seed>>>29);d.data[i]=n;d.data[i+1]=n-1;d.data[i+2]=n-3;d.data[i+3]=255;}
        a.putImageData(d,0,0);
      },2,2);
    }
    mesh(geo,mat,parent,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
    box(parent,mat,x,y,z,sx,sy,sz){return this.mesh(this.geo.box,mat,parent,x,y,z,sx,sy,sz);}
    instance(kind,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0){this.records[kind].push({x,y,z,sx,sy,sz,color,rx,ry,rz});}
    sign(parent,text,x,y,z,w,h,ry=0){
      const c=document.createElement('canvas');c.width=768;c.height=192;const a=c.getContext('2d');
      a.fillStyle='#3b4b3d';a.fillRect(0,0,768,192);a.strokeStyle='#d8c79e';a.lineWidth=5;a.strokeRect(9,9,750,174);
      a.fillStyle='#f3ead6';a.font='500 56px Georgia,serif';a.textAlign='center';a.textBaseline='middle';a.fillText(text,384,100,730);
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;this.textures.push(t);
      const o=this.mesh(this.geo.plane,new T.MeshStandardMaterial({map:t,roughness:.85,side:T.DoubleSide}),parent,x,y,z,w,h);o.rotation.y=ry;return o;
    }
    setupLighting(){
      for(const o of [...this.scene.children])if(o.isLight)this.scene.remove(o);
      this.scene.background=new T.Color(0xc4d4d5);this.scene.fog=new T.FogExp2(0xdccfb4,.0031);
      this.renderer.camera.far=520;this.renderer.camera.updateProjectionMatrix();
      this.renderer.renderer.setClearColor(0xc4d4d5,1);this.renderer.renderer.toneMappingExposure=1.04;
      this.scene.add(new T.HemisphereLight(0xe3eef1,0x6d6a43,2.02));
      // Low warm sun from the left-rear gives long soft shadows and a golden-hour rim.
      this.sun=new T.DirectionalLight(0xffd9a3,3.45);this.sun.position.set(-27,23,17);this.sun.target.position.set(0,0,-9);this.scene.add(this.sun,this.sun.target);
      this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:110});this.sun.shadow.bias=-.00012;this.sun.shadow.normalBias=.03;this.sun.shadow.camera.updateProjectionMatrix();
      this.renderer.renderer.shadowMap.enabled=true;this.renderer.renderer.shadowMap.type=T.PCFSoftShadowMap;
      const fill=new T.DirectionalLight(0xbcd7e6,.62);fill.position.set(32,15,-58);this.scene.add(fill);
      const bounce=new T.DirectionalLight(0xffe7c4,.22);bounce.position.set(0,4,40);this.scene.add(bounce);
    }
    asphaltTexture(){
      return this.surfaceTexture(512,512,(a,w,h)=>{
        const d=a.createImageData(w,h);let seed=17231;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          seed=(seed*1664525+1013904223)>>>0;
          const grain=(seed>>>27);
          // Slightly darker wheel tracks and a faint aggregate sparkle.
          const band=Math.exp(-Math.pow((x-w*.27)/(w*.075),2))+Math.exp(-Math.pow((x-w*.73)/(w*.075),2));
          const v=Math.max(0,Math.round(63+grain*.55-band*5+((seed>>>20)&15)*.12));
          const i=(y*w+x)*4;d.data[i]=v+2;d.data[i+1]=v+2;d.data[i+2]=v+1;d.data[i+3]=255;
        }
        a.putImageData(d,0,0);
        // Fine tar seams and worn cracks break up the tiling.
        a.strokeStyle='rgba(24,24,22,.36)';a.lineWidth=1.4;let s=99;
        for(let k=0;k<7;k++){
          s=(s*1664525+1013904223)>>>0;let px=20+((s>>>8)%472),py=(s>>>16)%470;
          a.beginPath();a.moveTo(px,py);
          for(let j=0;j<6;j++){s=(s*1664525+1013904223)>>>0;px+=((s>>>10)%16)-7;py+=8+((s>>>16)%11);a.lineTo(px,py);}
          a.stroke();
        }
      },1,44);
    }
    grassTexture(){
      return this.surfaceTexture(256,256,(a,w,h)=>{
        const d=a.createImageData(w,h);let seed=4513;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          seed=(seed*1664525+1013904223)>>>0;
          const n=(seed>>>26);
          const blade=Math.sin((x*.55)+(y*.19)+(seed>>>22)*.02)*3;
          const i=(y*w+x)*4;
          d.data[i]=84+n+blade;d.data[i+1]=104+n+blade;d.data[i+2]=62+n*.5;d.data[i+3]=255;
        }
        a.putImageData(d,0,0);
        a.strokeStyle='rgba(168,186,104,.26)';a.lineWidth=1;let s=17;
        for(let k=0;k<420;k++){s=(s*1664525+1013904223)>>>0;const x=(s>>>8)%256,y=(s>>>16)%256;a.beginPath();a.moveTo(x,y);a.lineTo(x+((s>>>24)&3)-1,y-2-((s>>>28)&2));a.stroke();}
      },28,70);
    }
    sidewalkTexture(){
      return this.surfaceTexture(256,256,(a,w,h)=>{
        a.fillStyle='#c9c3b2';a.fillRect(0,0,w,h);
        const d=a.getImageData(0,0,w,h);let seed=881;
        for(let i=0;i<d.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=((seed>>>27)-8);d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n-2;}
        a.putImageData(d,0,0);
        a.strokeStyle='rgba(92,86,72,.34)';a.lineWidth=2;
        for(let x=0;x<=w;x+=64){a.beginPath();a.moveTo(x,0);a.lineTo(x,h);a.stroke();}
        for(let y=0;y<=h;y+=128){a.beginPath();a.moveTo(0,y);a.lineTo(w,y);a.stroke();}
      },2,110);
    }
    makeRoad(){
      const asphalt=this.asphaltTexture();
      const roadMat=new T.MeshStandardMaterial({color:0xffffff,map:asphalt,bumpMap:asphalt,bumpScale:.022,roughness:.9,metalness:.03,envMapIntensity:.32});
      this.road=this.box(this.scene,roadMat,0,-.062,-205,11.2,.12,500);this.road.receiveShadow=true;
      this.ground=this.box(this.scene,new T.MeshStandardMaterial({color:0xffffff,map:this.grassTexture(),roughness:.98,envMapIntensity:.08}),0,-.21,-205,240,.2,500);this.ground.receiveShadow=true;
      const walk=new T.MeshStandardMaterial({color:0xffffff,map:this.sidewalkTexture(),roughness:.93,envMapIntensity:.18}),curb=new T.MeshStandardMaterial({color:0xd6d0be,roughness:.9});
      for(const side of [-1,1]){
        const sidewalk=this.box(this.scene,walk,side*6.55,.045,-205,1.65,.18,500);sidewalk.receiveShadow=true;
        this.box(this.scene,curb,side*5.65,.09,-205,.23,.27,500);
        this.box(this.scene,new T.MeshStandardMaterial({color:0x627f4d,roughness:1}),side*8.6,-.04,-205,2.5,.13,500).receiveShadow=true;
      }
      this.dashes=new T.InstancedMesh(this.geo.box,new T.MeshBasicMaterial({color:0xd3cda5}),70);this.dashes.instanceMatrix.setUsage(T.DynamicDrawUsage);this.dashes.frustumCulled=false;this.scene.add(this.dashes);
    }
    makeSky(){
      const c=document.createElement('canvas');c.width=1024;c.height=512;const a=c.getContext('2d');
      const g=a.createLinearGradient(0,0,0,512);
      g.addColorStop(0,'#3f78ad');g.addColorStop(.3,'#6d9fc0');g.addColorStop(.55,'#b7cfd3');g.addColorStop(.72,'#efd8b4');g.addColorStop(.9,'#f2c995');g.addColorStop(1,'#d7ad82');
      a.fillStyle=g;a.fillRect(0,0,1024,512);
      // Warm solar haze near the horizon.
      const sun=a.createRadialGradient(240,142,4,240,142,250);
      sun.addColorStop(0,'rgba(255,247,224,.95)');sun.addColorStop(.2,'rgba(255,227,176,.46)');sun.addColorStop(.55,'rgba(255,215,164,.12)');sun.addColorStop(1,'rgba(255,215,164,0)');
      a.fillStyle=sun;a.fillRect(0,0,1024,512);
      // Layered soft clouds: broad cumulus above, thin streaks near the horizon.
      for(let i=0;i<42;i++){
        const x=hash(i*3.1+1)*1080-28,y=34+hash(i*5.3+2)*235,w=80+hash(i*7.7+3)*250,h=14+hash(i*11.3+4)*38;
        const alpha=.05+hash(i*13.1+5)*.17;
        a.save();a.translate(x,y);a.scale(1,h/w);
        const cg=a.createRadialGradient(0,0,0,0,0,w);
        cg.addColorStop(0,`rgba(255,251,241,${alpha})`);cg.addColorStop(.45,`rgba(255,247,233,${alpha*.62})`);cg.addColorStop(1,'rgba(255,247,233,0)');
        a.fillStyle=cg;a.beginPath();a.arc(0,0,w,0,Math.PI*2);a.fill();a.restore();
      }
      for(let i=0;i<12;i++){
        const x=hash(i*17.3+3)*1024,y=250+hash(i*19.1+7)*60,w=160+hash(i*23.7+9)*260,h=6+hash(i*29.3+11)*9;
        a.save();a.translate(x,y);a.scale(1,h/w);const cg=a.createRadialGradient(0,0,0,0,0,w);
        cg.addColorStop(0,'rgba(255,246,224,.18)');cg.addColorStop(1,'rgba(255,246,224,0)');a.fillStyle=cg;a.beginPath();a.arc(0,0,w,0,Math.PI*2);a.fill();a.restore();
      }
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;this.textures.push(t);
      const sky=this.mesh(this.geo.plane,new T.MeshBasicMaterial({map:t,fog:false,depthWrite:false,toneMapped:false}),this.scene,0,128,-430,1460,560);sky.renderOrder=-5;
      const pos=[],ind=[];for(let i=0;i<=32;i++){const x=-430+i*28,h=15+hash(i*9)*28;pos.push(x,-3,-398,x,h,-398);if(i<32){const n=i*2;ind.push(n,n+1,n+2,n+1,n+3,n+2);}}
      const mountain=new T.BufferGeometry();mountain.setAttribute('position',new T.Float32BufferAttribute(pos,3));mountain.setIndex(ind);this.scene.add(new T.Mesh(mountain,new T.MeshBasicMaterial({color:0xa8bab1,side:T.DoubleSide,fog:false})));
      this.mesh(this.geo.sphere,new T.MeshBasicMaterial({color:0xfff0ce,fog:false,toneMapped:false}),this.scene,-148,86,-390,6.6,6.6,6.6);
      const sunGlow=new T.Sprite(new T.SpriteMaterial({map:this.renderer.glowTexture(),color:0xffe2ad,transparent:true,opacity:.62,depthWrite:false,fog:false,toneMapped:false}));
      sunGlow.position.set(-148,86,-389);sunGlow.scale.set(74,74,1);this.scene.add(sunGlow);
    }
    palm(x,z,seed,scale=1){
      const h=(6.7+hash(seed)*2)*scale;
      this.instance('cyl',x,h/2,z,.15*scale,h,.15*scale,0x83745b,0,0,.025);
      for(let k=0;k<7;k++)this.instance('cyl',x,1.1+k*.55,z,.17*scale,.055,.17*scale,k%2?0x97846a:0x76654d);
      for(let k=0;k<8;k++)this.instance('leaf',x,h,z,1.05*scale,1.1*scale,1.1*scale,k%2?0x4e7151:0x3e6348,0,k*TAU/8,0);
      this.instance('sphere',x,h-.05,z,.38,.35,.38,0x425c3d);
    }
    tree(x,z,seed,scale=1){
      const h=(3.8+hash(seed)*1.4)*scale;
      this.instance('cyl',x,h*.4,z,.19*scale,h*.8,.19*scale,0x7b715c);
      for(let j=0;j<4;j++){const a=j*TAU/4;this.instance('sphere',x+Math.cos(a)*.85*scale,h+((j%2)*.35),z+Math.sin(a)*.8*scale,(1.6+hash(seed+j)*.5)*scale,1.6*scale,1.8*scale,j%2?0x4c7047:0x567d4b);}
    }
    hedge(x,z,w,d){this.instance('box',x,.52,z,w,.93,d,0x456642);for(let j=0;j<Math.ceil(d/2);j++)this.instance('sphere',x,.94,z-d/2+j*2+.8,w*.53,.30,1.1,0x52764a);}
    lamp(x,z){
      this.instance('cyl',x,1.72,z,.055,3.4,.055,0x323d37);
      this.instance('box',x,3.54,z,.44,.42,.44,0x444b3e);
      this.instance('glow',x,3.53,z,.30,.25,.31,0xf3dfac);
      this.instance('cone',x,3.86,z,.36,.22,.36,0x354137,0,Math.PI/4);
    }
    house(side,z,id){
      const style=((id%3)+3)%3,seed=id*37+(side>0?61:19),cx=side*(20+hash(seed)*1.5),ry=-side*Math.PI/2;
      const cos=Math.cos(ry),sin=Math.sin(ry);
      const h=(kind,x,y,d,w,hh,dd,color,rot=0)=>this.instance(kind,cx+x*cos+d*sin,y,z-x*sin+d*cos,w,hh,dd,color,0,ry+rot,0);
      const stucco=[0xe4d5b6,0xded7c5,0xcbbda3][style],trim=0xf0e6d3,stone=style===1?0xa39b85:0xb29b79,roof=style===2?0x6c6358:0x9a6651;
      const front=4.6;
      // Low retaining walls, generous lawns and real paver drives establish the lot scale.
      this.instance('box',side*15,.025,z,16,.09,26,0x7c965c);
      this.instance('box',side*11.4,.062,z+side*4.4,11.6,.12,7.2,0xb6aa91);
      for(let k=0;k<14;k++)this.instance('box',side*11.4,.128,z+side*4.4-3.4+k*.5,11.4,.012,.017,0x9b907b);
      for(let k=0;k<12;k++)this.instance('box',side*(5.9+k*.92),.128,z+side*4.4,.018,.012,7.1,0x9c917e);
      this.instance('box',side*12.5,.53,z-13,10.9,1,.28,0xcfc2a8);
      this.instance('box',side*12.5,1.07,z-13,11.1,.12,.43,0xe0d6bf);
      this.hedge(side*10.4,z-6.8,1.0,7);
      this.instance('box',side*7.8,.42,z-1.65,.66,.82,.66,stone);
      this.instance('box',side*7.8,.89,z-1.65,.75,.13,.75,trim);
      // Three original luxury-home families: Mediterranean, desert modern and stone villa.
      if(style===1){
        h('box',-1,1.9,0,14,3.8,9,stucco);h('box',-3.8,5.0,-1.2,7.8,2.6,6.2,trim);
        h('box',-1,3.91,0,14.6,.22,9.6,0x8c897b);h('box',-3.8,6.42,-1.2,8.2,.23,6.7,0xc0b49c);
        h('glass',-4.2,2.0,4.56,5.6,2.6,.07,0x607779);h('glass',-4.0,5.0,1.94,5.2,1.9,.08,0x748785);
        h('box',-4.0,4.0,3.1,6,.16,2.6,stone);h('glass',-4.0,4.56,4.36,6,1.0,.06,0x879b91);
        for(let k=0;k<6;k++)h('box',-6.6+k*.95,4.55,4.4,.045,1.05,.08,0x4f5b55);
        for(let k=0;k<9;k++)h('box',1.1+k*.18,2,4.72,.06,3.6,.14,0x8f7755);
      }else{
        h('box',-1.7,3.05,-.25,9.8,6.1,8.7,stucco);h('roof',-1.7,6.16,-.25,10.7,1.65,9.5,roof);
        h('box',-6.0,1.8,1.4,5.8,3.6,7.5,style===2?stone:stucco);h('roof',-6.0,3.65,1.4,6.5,1.15,8.2,roof);
        h('box',-1.8,3.12,4.18,10.0,.24,.38,trim);
        for(const x of [-4.5,-1.6,1.3]){h('glass',x,4.58,4.13,1.65,1.9,.08,0x5a7474);h('box',x,5.62,4.22,1.9,.18,.28,trim);h('box',x,3.56,4.23,2.0,.16,.32,trim);}
        h('box',-1.6,2.9,5.3,4.7,.28,2.3,trim);h('roof',-1.6,3.05,5.3,5.2,.95,2.8,roof);
        for(const x of [-3.55,.35]){h('cyl',x,1.44,6.15,.18,2.75,.18,trim);h('box',x,.2,6.15,.52,.3,.52,stone);}
      }
      // Large three-panel garage, recessed entrance and window frames add depth.
      h('box',5.1,1.8,1.05,7.1,3.6,8.2,stucco);
      if(style===1){h('box',5.1,3.75,1.05,7.6,.3,8.7,0xb7aa94);}
      else h('roof',5.1,3.65,1.05,7.8,1.25,8.9,roof);
      h('box',5.1,1.55,5.2,5.8,2.75,.12,0x6b6b61);
      for(let k=0;k<7;k++)h('box',5.1,.34+k*.38,5.28,5.78,.025,.03,0x99998a);
      for(const x of [3.25,5.1,6.95])h('glass',x,2.51,5.3,1.5,.36,.035,0x3c5257);
      h('box',2.08,1.85,5.0,.35,3.7,.44,stone);h('box',8.13,1.85,5.0,.35,3.7,.44,stone);
      h('box',-1.55,1.38,front+.04,1.3,2.7,.10,0x554c3c);h('glass',-1.55,1.54,front+.11,.36,1.3,.04,0x8a9d92);
      h('box',-1.55,.13,5.5,2.45,.22,2.0,trim);
      for(const x of [-5.8,-3.7]){h('glass',x,1.75,5.2,1.35,1.75,.07,0x627d77);h('box',x,1.75,5.26,.055,1.77,.035,trim);h('box',x,1.76,5.26,1.37,.05,.035,trim);}
      // Street-facing side windows avoid blank walls when approaching a home.
      for(const d of [-2.2,.2,2.6])for(const x of [-8.95,8.68])h('glass',x,1.8,d,.055,1.5,1.35,0x5d7976);
      this.palm(side*9.0,z-10.2,seed,.86);this.tree(side*25,z+9,seed+4,.95);
      for(let k=0;k<4;k++)this.instance('sphere',side*(10.2+k*.7),.45,z-11.8,.44,.43,.44,k%2?0x7d8e55:0x52734b);
      if(id%4===0)this.parkedCar(side*12.0,z+side*4.5,side,id);
      if(side<0){this.instance('cyl',-6.45,.48,z,.045,.95,.045,0x3d4740);this.instance('box',-6.45,1.02,z,.45,.27,.55,0x3c5146);}
    }
    parkedCar(x,z,side,seed){
      const ry=-side*Math.PI/2,c=Math.cos(ry),s=Math.sin(ry),paint=seed%2?0xe2e2d6:0x495d66;
      const p=(kind,a,b,d,w,h,l,color,rx=0,rz=0)=>this.instance(kind,x+a*c+d*s,b,z-a*s+d*c,w,h,l,color,rx,ry,rz);
      p('box',0,.48,0,1.75,.54,3.65,paint);p('glass',0,.96,.08,1.45,.43,1.73,0x354f58);p('box',0,1.20,.08,1.48,.11,1.76,paint);
      for(const side of [-1,1])for(const d of [-1.13,1.13])p('cyl',side*.84,.31,d,.29,.14,.29,0x242823,0,Math.PI/2);
      for(const side of [-1,1])p('glow',side*.56,.51,-1.84,.4,.13,.025,0xd9ddc9);
    }
    golfCourse(z){
      this.instance('box',-40,-.055,z,62,.11,74,0x7d9658);
      for(let k=0;k<7;k++)this.instance('box',-38,.009,z-30+k*9,50,.012,4.4,k%2?0x8ea76b:0x7b965a);
      this.instance('sphere',-38,-.10,z-14,13,.48,10,0x729153);
      this.instance('sphere',-51,-.09,z+17,15,.7,13,0x7c965d);
      this.instance('sphere',-25,.03,z-7,6,.1,4.2,0xd8c7a1);
      this.instance('sphere',-23,.07,z-8,4.4,.1,2.4,0x758f54);
      this.instance('cyl',-34,1.5,z-18,.035,2.9,.035,0xf6f0d4);
      this.instance('box',-33.55,2.75,z-18,.9,.5,.035,0xc4a16a);
      for(let k=0;k<5;k++)this.tree(-57+k*8,z-30,101+k,1.1);
      for(let k=0;k<3;k++)this.palm(-14-k*4,z+24-k*3,233+k,.9);
      const pond=this.mesh(this.geo.cyl,this.mats.water,this.root,-28,.035,z+17,10.0,.035,8.5);pond.receiveShadow=true;
      this.instance('sphere',-28,-.08,z+17,10.8,.14,9.3,0xc4bda0);
      for(let k=0;k<12;k++){const a=k*TAU/12;this.instance('sphere',-28+Math.cos(a)*10.3,.14,z+17+Math.sin(a)*8.8,.52,.3,.36,0xbdb39a);}
      // A low green boundary gives views through to the fairway.
      for(let k=0;k<5;k++){this.instance('cyl',-8.0,.58,z-25+k*12,.065,1.1,.065,0x53624a);this.instance('box',-8,.72,z-19+k*12,.07,.07,12,0x657656);}
    }
    clubhouse(){
      const z=-141,x=-43;
      this.instance('box',x,2.8,z,23,5.6,20,0xe1d4b9);this.instance('roof',x,5.65,z,25,2.6,22,0x8c6650);
      this.instance('box',x+11.8,2.8,z,2.2,5.6,22,0xd7c6a4);
      for(let k=0;k<7;k++){const zz=z-9+k*3;this.instance('cyl',x+13.7,2.4,zz,.24,4.8,.24,0xede3ca);this.instance('glass',x+11.7,2.5,zz,.06,3.0,1.8,0x637d7d);}
      this.instance('box',x+13.6,5.1,z,4.2,.30,22.8,0xe3d7bf);this.instance('roof',x+13.6,5.25,z,4.7,1.15,23.4,0x946c55);
      this.instance('box',x+18,.03,z,9,.10,22,0xc7baa0);
      this.sign(this.root,'COUNTRY CLUB',x+15.74,4.52,z,14,1.2,Math.PI/2);
      for(const dz of [-13,13])this.palm(x+19,z+dz,77+dz,1.15);
    }
    makeNeighborhood(){
      for(let j=-1;j<15;j++){
        const z=-(24+29*j);
        for(const side of [-1,1]){
          if(!(side<0&&(j===3||j===4||j===5)))this.house(side,z,j);
          this.lamp(side*7.5,z+11.8);
          for(let k=0;k<6;k++)this.instance('box',side*6.5,.14,z-13+k*5,1.6,.014,.025,0xafa994);
        }
      }
      this.golfCourse(-127);this.clubhouse();
      // Monument signs and low stone pillars mark a quiet private residential road.
      for(const side of [-1,1]){
        this.instance('box',side*10.2,1.15,4.6,1.2,2.3,1.2,0xb6a588);this.instance('box',side*10.2,2.36,4.6,1.42,.16,1.42,0xe2d8c0);
        this.instance('sphere',side*10.2,2.64,4.6,.28,.28,.28,0xc7b78c);
      }
      this.sign(this.root,'COUNTRY CLUB ESTATES',-12.4,1.62,2.9,5.0,1.25,.15);
    }
    getInteractiveTargets(distance){
      // One economic ID per actual lot, including after a 464 m scenery wrap.
      // Front-pane positions use the same house/car transforms as the geometry.
      const rows=[],first=Math.max(0,Math.floor(((Number(distance)||0)-24)/29)-2);
      const names=['AVERY REED','MORGAN PINE','JORDAN VALE','CASEY BROOK'];
      for(let n=first;n<first+16;n++){
        const j=((n+1)%16)-1,z=24+29*n,id=n*100,premium=n%4===3;
        rows.push({id,kind:'mailbox',x:6.4,y:1.1,z,radius:.45,halfSize:{x:.30,y:.19,z:.23},cashBase:25,cashBonus:50,label:'Delivery'});
        rows.push({id:id+1,kind:'campaign-sign',x:n%2?-7.9:7.9,y:premium?1.55:1.30,z:z+8.5,radius:premium?1.05:.75,halfSize:{x:premium?1.05:.78,y:premium?.62:.49,z:.055},cashBase:premium?500:100,cashBonus:premium?1000:200,label:premium?'Large campaign sign':'Campaign sign',premium,candidate:names[(n+Math.floor(n/4))%names.length]});
        for(const side of [-1,1]){
          if(side<0&&(j===3||j===4||j===5))continue;
          const cx=side*(20+hash(j*37+(side>0?61:19))*1.5),slot=side<0?20:30;
          for(let k=0;k<2;k++)rows.push({id:id+slot+k,kind:'house-window',x:cx-side*5.2,y:1.75,z:z+side*(k?3.7:5.8),radius:.875,halfSize:{x:.055,y:.875,z:.675},cashBase:-1000,cashBonus:-1000,label:'House window',paneWidth:1.35,paneHeight:1.75,rotationY:-side*Math.PI/2,side});
          if(j%4===0){
            const carSlot=side<0?40:50,carZ=z-side*4.5;
            rows.push({id:id+carSlot,kind:'car-window',x:side*11.055,y:.96,z:carZ,radius:.725,halfSize:{x:.045,y:.215,z:.725},cashBase:-250,cashBonus:-250,label:'Car window',paneWidth:1.45,paneHeight:.43,rotationY:-side*Math.PI/2,side});
            rows.push({id:id+carSlot+1,kind:'car-window',x:side*11.92,y:.96,z:carZ-.725,radius:.865,halfSize:{x:.865,y:.215,z:.045},cashBase:-250,cashBonus:-250,label:'Car window',paneWidth:1.73,paneHeight:.43,rotationY:0,side});
          }
        }
      }
      return rows;
    }
    flushInstances(){
      for(const [kind,rows] of Object.entries(this.records)){
        if(!rows.length)continue;const geometry=kind==='leaf'?this.renderer.geo.frond:kind==='glass'||kind==='glow'?this.geo.box:this.geo[kind];
        const material=kind==='leaf'?this.mats.leaf:kind==='glass'?this.mats.glass:kind==='glow'?this.mats.glow:this.mats.solid;
        const mesh=new T.InstancedMesh(geometry,material,rows.length);mesh.name='Country club '+kind;
        rows.forEach((r,i)=>{this.dummy.position.set(r.x,r.y,r.z);this.dummy.rotation.set(r.rx,r.ry,r.rz);this.dummy.scale.set(r.sx,r.sy,r.sz);this.dummy.updateMatrix();mesh.setMatrixAt(i,this.dummy.matrix);mesh.setColorAt(i,new T.Color(r.color));});
        mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=kind!=='glass'&&kind!=='glow';mesh.receiveShadow=kind!=='glow';this.root.add(mesh);
      }
    }
    update(state,time){
      const d=Number(state.distance)||0,offset=((d%this.length)+this.length)%this.length;
      this.root.position.z=offset;this.nextRoot.position.z=offset-this.length;
      for(let i=0;i<70;i++){this.dummy.position.set(0,.012,32-i*7.2+d%7.2);this.dummy.rotation.set(0,0,0);this.dummy.scale.set(.095,.016,2.3);this.dummy.updateMatrix();this.dashes.setMatrixAt(i,this.dummy.matrix);}this.dashes.instanceMatrix.needsUpdate=true;
      if(!this.shadowsReady&&this.renderer.bike&&this.renderer.rider){for(const g of [this.renderer.bike,this.renderer.rider.group])g.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true;}});this.shadowsReady=true;}
      this.road.material.map.offset.y=d/500;
    }
    dispose(){for(const t of this.textures)t.dispose();}
  }
  global.WillRunCountryClubWorld=WillRunCountryClubWorld;
})(window);
