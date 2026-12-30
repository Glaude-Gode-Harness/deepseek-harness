/* Will Run: articulated full rider for the automatic wheelie chase camera. */
(function(global){
  'use strict';
  const T=global.THREE,rad=Math.PI/180;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  class WillRunRider {
    constructor(renderer){
      this.renderer=renderer;
      this.group=new T.Group();this.group.name='Will Run teen courier in PURL beanie and baggy black jeans';renderer.scene.add(this.group);
      this.bounds=new T.Box3();
      this.anchors={hip:new T.Vector3(),helmet:new T.Vector3(),leftFoot:new T.Vector3(),rightFoot:new T.Vector3(),leftHand:new T.Vector3(),rightHand:new T.Vector3(),leftKnee:new T.Vector3(),rightKnee:new T.Vector3(),dragContact:new T.Vector3()};
      this.materials={
        jacket:new T.MeshStandardMaterial({color:0x242a35,roughness:.78,metalness:.04,envMapIntensity:.38}),
        pants:new T.MeshStandardMaterial({color:0x16181e,roughness:.9,envMapIntensity:.22}),
        denimFold:new T.MeshStandardMaterial({color:0x3c4250,roughness:.82,envMapIntensity:.3}),
        denimCuff:new T.MeshStandardMaterial({color:0x555d6e,roughness:.8,envMapIntensity:.32}),
        knit:new T.MeshStandardMaterial({color:0x4b3290,roughness:.88,envMapIntensity:.28}),
        knitRib:new T.MeshStandardMaterial({color:0x8d72d6,roughness:.8,envMapIntensity:.32}),
        patch:new T.MeshStandardMaterial({color:0xf3eee0,roughness:.86,envMapIntensity:.25}),
        accent:new T.MeshStandardMaterial({color:0x8d4fe2,roughness:.44,metalness:.34,emissive:0x2b0d52,emissiveIntensity:.28,envMapIntensity:.8}),
        skin:new T.MeshStandardMaterial({color:0xb27b5e,roughness:.62,envMapIntensity:.25}),
        hair:new T.MeshStandardMaterial({color:0x2a211c,roughness:.88,envMapIntensity:.2})
      };
      this.torso=new T.Group();this.group.add(this.torso);
      // A narrow youthful frame under a loose, untucked black top.
      this.mesh(renderer.geo.sphere,this.materials.jacket,this.torso,0,.365,0,.218,.305,.148);
      this.mesh(renderer.geo.sphere,this.materials.pants,this.group,0,.015,0,.19,.15,.16);
      this.box(this.torso,this.materials.jacket,0,.115,.012,.385,.10,.285);
      this.mesh(renderer.geo.cyl,this.materials.skin,this.torso,0,.685,-.005,.058,.11,.058);
      this.head=new T.Group();this.head.name='Teen rider head';this.head.position.set(0,.845,-.02);this.torso.add(this.head);
      this.mesh(renderer.geo.sphere,this.materials.skin,this.head,0,-.012,0,.145,.174,.153);
      this.mesh(renderer.geo.sphere,this.materials.hair,this.head,0,-.015,.128,.138,.060,.039);
      this.mesh(renderer.geo.sphere,this.materials.skin,this.head,0,-.035,-.155,.022,.031,.027);
      this.box(this.head,this.materials.hair,0,-.105,-.119,.044,.004,.006);
      for(const side of [-1,1]){
        this.mesh(renderer.geo.sphere,this.materials.skin,this.head,side*.144,-.040,.005,.027,.048,.028);
        this.mesh(renderer.geo.sphere,this.materials.hair,this.head,side*.053,.004,-.143,.010,.009,.007);
        this.box(this.head,this.materials.hair,side*.053,.026,-.140,.036,.007,.006);
        this.box(this.group,this.materials.pants,side*.101,.015,.153,.093,.109,.018);
        this.box(this.group,this.materials.denimFold,side*.101,.068,.165,.085,.006,.009);
      }
      this.beanie=new T.Group();this.beanie.name='Full PURL rib-knit beanie';this.head.add(this.beanie);
      this.beanieCrownGeo=new T.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2);
      const crown=this.mesh(this.beanieCrownGeo,this.materials.knit,this.beanie,0,.025,0,.175,.245,.185);crown.name='Soft knitted beanie crown';
      this.mesh(renderer.geo.cyl,this.materials.knit,this.beanie,0,.025,0,.180,.092,.192);
      for(let n=0;n<32;n++){
        const a=n*Math.PI*2/32;
        const rib=this.box(this.beanie,this.materials.knitRib,Math.sin(a)*.181,.025,Math.cos(a)*.193,.006,.076,.006);rib.rotation.y=a;
      }
      const stitches=[];
      for(let n=0;n<24;n++)for(let j=0;j<9;j++){
        const a=n*Math.PI*2/24;
        for(const theta of [.10+j*.16,.10+(j+1)*.16])stitches.push(Math.sin(a)*.176*Math.sin(theta),.025+.246*Math.cos(theta),Math.cos(a)*.186*Math.sin(theta));
      }
      const ribsGeo=new T.BufferGeometry();ribsGeo.setAttribute('position',new T.Float32BufferAttribute(stitches,3));
      const crownRibs=new T.LineSegments(ribsGeo,new T.LineBasicMaterial({color:0x4c4f52}));crownRibs.name='Knit crown ribs';this.beanie.add(crownRibs);
      this.makePurlPatch();
      // A compact courier backpack leaves the jacket and leg silhouette visible.
      this.mesh(renderer.geo.sphere,this.materials.jacket,this.torso,0,.38,.178,.164,.224,.073);
      for(const side of [-1,1])this.box(this.torso,this.materials.accent,side*.136,.40,-.140,.027,.37,.018);
      this.box(this.torso,this.materials.accent,0,.47,.236,.30,.055,.018);
      const boltShape=new T.Shape();
      [[-.025,.11],[-.084,-.018],[-.015,-.018],[-.054,-.115],[.088,.037],[.020,.037],[.067,.11]].forEach((p,i)=>i?boltShape.lineTo(...p):boltShape.moveTo(...p));
      boltShape.closePath();
      this.boltGeo=new T.ExtrudeGeometry(boltShape,{depth:.005,bevelEnabled:false});
      this.bolt=new T.Mesh(this.boltGeo,this.materials.patch);this.bolt.position.set(0,.39,.252);this.bolt.scale.setScalar(.65);this.torso.add(this.bolt);
      this.denimThighGeo=new T.CylinderGeometry(.98,1.08,1,10);
      this.denimShinGeo=new T.CylinderGeometry(1.04,1,1,10);
      this.limbs=[];
      for(const side of [-1,1]){
        const limb={side,upperArm:this.tube(this.materials.jacket,.070),forearm:this.tube(this.materials.jacket,.062),thigh:this.tube(this.materials.pants,.118,this.denimThighGeo),shin:this.tube(this.materials.pants,.104,this.denimShinGeo)};
        limb.thigh.name=limb.shin.name='Baggy black denim '+(side<0?'left':'right')+' leg';
        limb.elbow=this.mesh(renderer.geo.sphere,this.materials.jacket,this.group,0,0,0,.072,.072,.072);
        limb.knee=this.mesh(renderer.geo.sphere,this.materials.pants,this.group,0,0,0,.120,.126,.117);
        limb.shoulder=this.mesh(renderer.geo.sphere,this.materials.jacket,this.group,0,0,0,.084,.084,.084);
        for(const leg of [limb.thigh,limb.shin])this.box(leg,this.materials.denimFold,side*1.015,0,0,.026,.91,.035);
        limb.cuff=this.mesh(renderer.geo.cyl,this.materials.denimCuff,limb.shin,0,.414,0,1.09,.135,1.09);
        this.box(limb.knee,this.materials.denimFold,0,.03,-.98,1.42,.10,.045);
        limb.shoe=new T.Group();this.group.add(limb.shoe);
        this.box(limb.shoe,renderer.mat.rubber,0,.015,-.065,.15,.115,.31);
        this.box(limb.shoe,renderer.mat.white,0,-.046,-.065,.155,.025,.32);
        this.box(limb.shoe,this.materials.patch,side*.078,.015,-.045,.012,.03,.13);
        this.limbs.push(limb);
        // Foot pegs anchor the shoes visibly to the electric bike frame.
        const peg=renderer.mesh(renderer.geo.cyl,renderer.mat.metal,renderer.frame,side*.19,.33,-.28,.028,.20,.028);
        peg.rotation.z=Math.PI/2;
      }
      this.group.visible=false;
      this.update({pitch:0,laneX:0,heading:0,lean:0},0);
    }
    mesh(geo,mat,parent,x,y,z,sx=1,sy=1,sz=1){return this.renderer.mesh(geo,mat,parent,x,y,z,sx,sy,sz);}
    box(parent,mat,x,y,z,sx,sy,sz){return this.renderer.box(parent,mat,x,y,z,sx,sy,sz);}
    tube(mat,r,geometry=this.renderer.geo.cyl){const mesh=new T.Mesh(geometry,mat);mesh.userData.radius=r;this.group.add(mesh);return mesh;}
    makePurlPatch(){
      this.box(this.beanie,this.materials.patch,0,.024,.197,.189,.066,.009);
      // Plain block lettering built from geometry: no image or font downloads.
      const p=[[0,0,0,1],[0,1,.65,1],[.65,1,.65,.55],[.65,.55,0,.55]];
      const letters=[p,[[0,1,0,0],[0,0,.65,0],[.65,0,.65,1]],[...p,[.12,.55,.72,0]],[[0,1,0,0],[0,0,.70,0]]],shapes=[];
      letters.forEach((strokes,i)=>strokes.forEach(([x0,y0,x1,y1])=>{
        const n=new T.Vector2(y1-y0,x0-x1).normalize().multiplyScalar(.065),shape=new T.Shape();
        [[x0+n.x,y0+n.y],[x1+n.x,y1+n.y],[x1-n.x,y1-n.y],[x0-n.x,y0-n.y]].forEach(([x,y],j)=>{x=(x+i*.91-1.72)*.045;y=(y-.5)*.045;j?shape.lineTo(x,y):shape.moveTo(x,y);});
        shape.closePath();shapes.push(shape);
      }));
      const wordmark=new T.Mesh(new T.ShapeGeometry(shapes),this.materials.jacket);wordmark.name='PURL wordmark';wordmark.position.set(0,.024,.203);this.beanie.add(wordmark);
    }
    connect(mesh,a,b){this.renderer.positionTube(mesh,a,b,mesh.userData.radius);}
    bend(a,b,lengthA,lengthB,hint){
      const delta=b.clone().sub(a),d=Math.max(delta.length(),.001),direction=delta.divideScalar(d);
      const reach=Math.min(d,lengthA+lengthB-.001);
      const along=clamp((lengthA*lengthA-lengthB*lengthB+reach*reach)/(2*reach),0,reach);
      const height=Math.sqrt(Math.max(0,lengthA*lengthA-along*along));
      const perpendicular=hint.clone().addScaledVector(direction,-hint.dot(direction));
      if(perpendicular.lengthSq()<.0001)perpendicular.set(1,0,0).addScaledVector(direction,-direction.x);
      perpendicular.normalize();
      return a.clone().addScaledVector(direction,d*(along/reach)).addScaledVector(perpendicular,height);
    }
    update(state,externalBlend){
      const r=this.renderer,pitch=clamp(Number(state.pitch)||0,0,110),wheelie=clamp(pitch/65,0,1);
      const tricks=state.riderTricks||{};
      const stand=clamp(Number.isFinite(Number(tricks.standBlend))?Number(tricks.standBlend):(tricks.standing?1:0),0,1);
      const name=String(tricks.trickName||'').toLowerCase(),mix=clamp(Number(tricks.trickBlend)||0,0,1),age=Math.max(0,Number(tricks.trickAge)||0);
      const snap=name==='snap'?mix*(.82+.18*Math.cos(age*12)*Math.exp(-age*2)):0;
      const knocker=name==='knee knocker'?mix:0,switchStance=name==='switch'?mix:0;
      const throwAge=Number(state.throwAge),throwing=throwAge>=0&&throwAge<.45;
      const handDrag=name==='hand drag'&&!throwing?mix:0;
      this.poseName=mix>.05&&name?String(tricks.trickName):stand>.5?'Standing':'Seated';
      r.bike.updateMatrixWorld(true);
      // Standing extends the legs over the pegs and shifts the hips forward.
      const hipLocal=new T.Vector3(-.21*snap+.07*switchStance,1.08+.28*stand-.07*snap,.14-.30*stand+.035*switchStance);
      this.anchors.hip.copy(r.frame.localToWorld(hipLocal));
      const heading=Number(state.heading)||0,lean=(Number(state.lean)||0)*rad;
      const roadYaw=new T.Quaternion().setFromEuler(new T.Euler(0,-heading,0));
      const rightGrip=r.handGroups[1].getWorldPosition(new T.Vector3());
      // Lower the hips and lean across the bike so the road reach uses the
      // whole body. The planted right grip stays the support for this pose.
      if(handDrag>0){
        const lowHip=new T.Vector3(-.02,0,-.15).applyQuaternion(roadYaw).add(rightGrip);
        lowHip.y=Math.max(.48,rightGrip.y-.98);
        this.anchors.hip.lerp(lowHip,handDrag);
      }
      this.group.position.copy(this.anchors.hip);
      // Counter the pitch while retaining the same yaw and bank as the e-bike.
      const normalRoll=-lean+.23*snap,dragRoll=1.02-lean*.35;
      this.group.rotation.set(0,-heading+.48*switchStance,normalRoll+(dragRoll-normalRoll)*handDrag,'YXZ');
      const torsoPitch=-.45+.53*wheelie-.10*stand;
      this.torso.rotation.set(torsoPitch+(.03-torsoPitch)*handDrag,-.15*snap+.20*switchStance,0);
      this.group.visible=Number(externalBlend)>=.45;
      this.group.updateMatrixWorld(true);
      // The left glove skims a fixed road-height plane. Neither bike pitch
      // nor sideways lean can lift this contact point or push it underground.
      this.handDragContactActive=handDrag>.01;
      this.anchors.dragContact.copy(new T.Vector3(-.98,0,-.32).applyQuaternion(roadYaw).add(rightGrip));
      this.anchors.dragContact.y=.085;
      if(handDrag>0){
        const local=r.bars.worldToLocal(this.anchors.dragContact.clone());
        r.handGroups[0].position.lerp(local,handDrag);
        const palmLocal=r.bars.getWorldQuaternion(new T.Quaternion()).invert().multiply(roadYaw);
        r.handGroups[0].quaternion.slerp(palmLocal,handDrag);
        r.bike.updateMatrixWorld(true);
      }
      const inverseBody=this.group.getWorldQuaternion(new T.Quaternion()).invert();
      const bikeRotation=r.frame.getWorldQuaternion(new T.Quaternion());
      for(let i=0;i<2;i++){
        const limb=this.limbs[i],side=limb.side;
        const handWorld=r.handGroups[i].getWorldPosition(new T.Vector3());
        const footLocal=new T.Vector3(side*.20,.365,-.28);
        if(switchStance>0)footLocal.lerp(new T.Vector3(-side*.22,.41,-.24+side*.16),switchStance);
        if(i===0&&knocker>0)footLocal.lerp(new T.Vector3(-.04,.89,-.08),knocker);
        const footWorld=r.frame.localToWorld(footLocal);
        this.anchors[i?'rightHand':'leftHand'].copy(handWorld);
        this.anchors[i?'rightFoot':'leftFoot'].copy(footWorld);
        const hand=this.group.worldToLocal(handWorld.clone());
        const foot=this.group.worldToLocal(footWorld.clone());
        const shoulder=this.group.worldToLocal(this.torso.localToWorld(new T.Vector3(side*.202,.56,-.012)));
        const elbow=this.bend(shoulder,hand,.32+.035*handDrag,.34+.04*handDrag,new T.Vector3(side*.8,-.6,.2));
        this.connect(limb.upperArm,shoulder,elbow);this.connect(limb.forearm,elbow,hand);
        limb.shoulder.position.copy(shoulder);limb.elbow.position.copy(elbow);
        const hip=new T.Vector3(side*.135,-.025,0);
        const knee=this.bend(hip,foot,.46+.07*stand,.43+.06*stand,new T.Vector3(side*(.12-.20*switchStance),.05,-1));
        if(i===0&&knocker>0)knee.lerp(new T.Vector3(.065,.15,-.30),knocker);
        this.connect(limb.thigh,hip,knee);this.connect(limb.shin,knee,foot);limb.knee.position.copy(knee);
        limb.shoe.position.copy(foot);limb.shoe.quaternion.copy(inverseBody).multiply(bikeRotation);
        if(i===0&&knocker>0)limb.shoe.rotateY(.45*knocker);
      }
      this.group.updateMatrixWorld(true);
      // Keep the existing top-of-head camera anchor for the complete beanie.
      this.anchors.helmet.copy(this.head.localToWorld(new T.Vector3(0,.270,0)));
      this.anchors.leftKnee.copy(this.limbs[0].knee.getWorldPosition(new T.Vector3()));
      this.anchors.rightKnee.copy(this.limbs[1].knee.getWorldPosition(new T.Vector3()));
      // Bounds remain useful to the camera while the first-person body is hidden.
      this.bounds.setFromObject(this.group);
      return this;
    }
    getBounds(){return this.bounds;}
  }
  global.WillRunRider=WillRunRider;
})(window);
