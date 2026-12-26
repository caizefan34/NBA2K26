import * as T from "three";
import {seatCulling} from "./seat-cull.js";
import {drawMark} from "./crest.js";
import {vec,TAU,canvas,texture} from "./graphics.js";
import {randomStream,clamp} from "./clubs.js";

// The lower bowl is viewed almost at eye level by the sideline camera. Build
// anatomical seat poses rather than repeating a standing silhouette. Store a
// second pose in the same topology so all the animation can run on the GPU.
const skin=2,cloth=1,hair=3,contrast=4,denim=5;
function seated(kind,detail){
  const uv=[],position=[],standing=[],palette=[],color=[],faces=[];
  const rng=randomStream(131+kind*987);
  const front=detail===2,mid=detail>0;
  const rings=front?10:mid?7:5;
  const v=vec;
  const rise=.33;
  const up=a=>a.clone().add(v(0,rise,-.055));
  const lean=[.13,.04,.012,.17,.06,.095,.012,.04,.01,.15,.08,.02,.18,.078][kind];
  const hip=v(0,.465,0),neck=v(0,1.045,lean);
  const shoulder=neck.clone().add(v(0,-.054,-.021));
  const press=kind>=12;
  const female=[2,5,7,10].includes(kind),big=[1,4,8,11].includes(kind);
  const w=big?1.09:female?.865:.99;
  const tshirt=[1,3,5,9].includes(kind),hood=[0,4,6,11].includes(kind);
  const baseColor=new T.Color();
  // The same rest coordinates are shaded in front of and behind the apron.
  // A dark underside and an upper edge light keep rows readable in the dark.
  function part(a,b,profiles,style,n=rings,a2=up(a),b2=up(b)){
    const axes=(a,b)=>{
      const y=b.clone().sub(a).normalize();
      const z=v(Math.abs(y.z)>.98?1:0,0,Math.abs(y.z)>.98?0:1);
      const x=v().crossVectors(y,z).normalize();
      return [x,y,v().crossVectors(x,y)];
    };
    const [X,Y,Z]=axes(a,b),[U,,V]=axes(a2,b2);
    for(let j=0;j<profiles.length;j++){
      const [t,rx,rz=rx,shade=1,dz=0]=profiles[j];
      const c=a.clone().lerp(b,t).addScaledVector(Z,dz);
      const d=a2.clone().lerp(b2,t).addScaledVector(V,dz);
      for(let i=0;i<n;i++){
        const A=TAU*i/n,s=Math.sin(A),q=Math.cos(A);
        const off=c.clone().addScaledVector(X,rx*s).addScaledVector(Z,rz*q);
        const alt=d.clone().addScaledVector(U,rx*s).addScaledVector(V,rz*q);
        const k=position.length/3;
        position.push(...off.toArray());standing.push(...alt.toArray());
        const mat=typeof style==="function"?style(q,s,t,j):style;
        const normal=X.clone().multiplyScalar(s).addScaledVector(Z,q)
          .addScaledVector(Y,j===0?-.47:j===profiles.length-1?.72:0).normalize();
        const key=.42+.6*Math.max(0,normal.x*.39+normal.z*.39+normal.y*.78)
          +.55*Math.max(0,-normal.x*.91+normal.y*.56+normal.z*.44);
        const ao=.53+.55*clamp((off.y-.28)*1.25);
        const light=key*ao*shade*(.89+.21*rng());
        baseColor.set(typeof mat==="string"?mat:"#ffffff").multiplyScalar(light).toArray(color,k*3);
        palette.push(typeof mat==="number"?mat:0);
        if(front){
          // Project the emblem across the front of the shirt only.
          if(style===shirt&&q>-.12)uv.push(.5+s*1.06,.5+(t-.695)*3.21);
          else uv.push(-3,-3);
        }
        if(j){
          const l=i===n-1?k+1-n:k+1;
          faces.push(k-n,l-n,l,k-n,l,k);
        }
      }
    }
  }
  function limb(a,b,ra,rb,style,a2,b2,segs=mid?6:4){
    part(a,b,[[0,ra,ra,.71],[.36,ra*1.045],[1,rb,rb,.91]],style,segs,a2,b2);
  }
  function oval(at,width,height,depth,style,alt=up(at),n=6){
    const from=v(0,-height,0),to=v(0,height,0);
    part(at.clone().add(from),at.clone().add(to),
      [[0,.006,.005,.66],[.3,width,depth],[.71,width*.988,depth],[1,.006,.006,1.2]],
      style,n,alt.clone().add(from),alt.clone().add(to));
  }
  const bottom=hip.clone().add(v(0,-.078,-.04));
  const stripes=kind===5||kind===7||kind===9;
  const shirt=(q,s,t,j)=>{
    if(hood&&q>.8&&Math.abs(s)<.12)return denim;
    if(kind===6&&t>.1&&t<.91&&q>.67)return contrast;
    if(stripes&&j===3&&q>.38)return contrast;
    return cloth;
  };
  const broad=.211*w;
  part(bottom,neck,mid?[
    [0,.167*w,.134,.78],[.19,.183*w,.16,.72],[.44,.169*w,.133,1],
    [.62,.199*w,.151,.91],[.80,.211*w,.145,1.08],
    [.903,broad,.126,.95],[1,.078,.082,.87]
  ]:[[0,.17*w,.149,.62],[.45,.176*w,.152],[.87,broad,.135],[1,.064,.07]],shirt);
  if(front||mid&&kind%2===0){
    if(hood)oval(neck.clone().add(v(0,-.028,-.069)),.164,.073,.12,cloth);
    if(front){
      // A clipped pass or number panel on the shirt.
      if(kind%2===1)oval(neck.clone().add(v(.071,-.129,.124)),.029,.023,.009,contrast);
      if(kind===0||kind===4)for(const s of [-1,1]){
        part(neck.clone().add(v(s*.051,-.177,.126)),neck.clone().add(v(s*.037,-.008,.066)),[[0,.006],[1,.006]],contrast,4);
      }
    }
  }
  const swivel=(kind%3-1)*.032;
  const head=neck.clone().add(v(swivel, .158, .016));
  if(mid)part(neck.clone().add(v(0,-.017,0)),head,[[0,.068,.06,.69],[1,.064,.056,.6]],skin,6);
  const jaw=head.clone().add(v(0,-.112,.04));
  const crown=head.clone().add(v(0,.135,-.006));
  const longHair=kind===2||kind===7||kind===10;
  const cap=kind===1||kind===8||press;
  const hairline=kind===3?.96:kind===11?.68:.74;
  const headColor=(q,s,t)=>{
    if(cap&&t>.624)return cloth;
    if((q<.34&&t>.29&&kind!==3)||t>=hairline)return hair;
    if(q<.12&&longHair)return hair;
    if((kind===8||kind===4)&&t<.31)return hair;
    return skin;
  };
  const hs=kind===3?.093:kind===5?.11:.104;
  part(jaw,crown,mid?[
    [0,.036,.046,.82],[.12,.068,.071,.83],[.32,hs*.881,.094,1.11],
    [.48,hs*.91,.098,.75],[.635,hs*.99,.105,1.18],[.799,hs,.096],
    [.944,.071,.074,1.24],[1,.001,.002,1.45]
  ]:[[0,.038,.042],[.29,.09,.098],[.63,hs,.101,1.14],[.82,.093,.099],[1,.001,.001]],headColor,front?10:mid?8:5);
  if(cap&&mid)oval(head.clone().add(v(0,.052,.07)),.099,.015,.11,cloth);
  if(longHair&&mid)oval(head.clone().add(v(.028,-.088,-.069)),.123,.197,.076,hair);
  if(front){
    const nose=head.clone().add(v(0,-.021,.116));
    oval(nose,.018,.031,.018,skin);
    for(const s of [-1,1]){
      oval(head.clone().add(v(s*.039,.006,.104)),.022,.006,.007,hair);
      if(!longHair)oval(head.clone().add(v(s*.093,-.02,.004)),.019,.031,.02,skin);
    }
    oval(head.clone().add(v(0,-.061,.1)),.024,.0045,.008,"#501e1a");
  }
  if(press){
    const a=v(.015,1.18,.281+lean),b=v(.012,kind===12?1.27:1.184,(kind===12?.771:.635)+lean);
    oval(a,.159,.121,.09,"#111721");
    part(a,b,[[0,.097],[.24,.098],[.25,.077],[.62,.084],[.72,.094],[.97,.091],[1,.078],[1,.001]],
      (q,s,t,j)=>j===7?"#253451":j===6?"#0d1018":j===3||j===4||kind===13&&j<3?"#d5d4c8":"#141622",10);
    oval(a.clone().add(v(.074,.086,0)),.054,.043,.055,"#0b0f17");
    if(front){
      oval(b,.059,.058,.013,"#223559");
      oval(b.clone().add(v(.016,.022,.017)),.018,.01,.005,"#6789a8");
      if(kind===12)limb(v(.019,.051,.671),v(.019,1.166,.616),.017,.018,"#1a1922");
    }
  }
  for(const s of [-1,1]){
    const left=s<0,stretch=kind===9||kind===2&&left||kind===3&&!left;
    const start=shoulder.clone().add(v(s*(broad-.014),-.007,0));
    let elbow=v(s*(.236+rng()*.034),.682,.11+lean);
    let palm=v(s*.144,.603,.397);
    if(kind===1||kind===4){
      palm=v(-s*.119,.773+(.012*s),.231+lean);elbow.z+=.045;
    }
    if(stretch||kind===7){
      elbow.z+=.13;elbow.y+=.061;
      palm=v(s*(kind===7?.037:.09),stretch?1.041:.962,.28+lean);
    }
    if(kind===6||kind===10){
      elbow.y+=.021;palm.y+=.029;palm.x*=.25;
    }
    if(kind===8&&left){palm.set(-.111,1.108,.241);elbow.z+=.1}
    if(press){elbow.set(s*.162,.828,.401);palm.set(s*.096,1.157,lean+(left?.411:.531))}
    const high=kind%4!==1||left;
    const e2=high?v(s*(.34+rng()*.103),1.52,.135+lean):up(elbow);
    const h2=high?v(s*(.236+rng()*.326),1.756+rng()*.13,.18+lean):up(palm);
    if(mid)part(start,elbow,[[0,.043,.054],[.14,.08],[.57,.074],[.682,.069],[1,.051]],
       (q,s,t)=>t>.63&&tshirt?skin:cloth,front?7:5,up(start),e2);
    else limb(start,elbow,.08,.054,cloth,up(start),e2);
    limb(elbow,palm,.058,.037,tshirt||kind===2?skin:cloth, e2,h2);
    if(mid)oval(palm,.048,.057,.064,skin,h2,5);
    const upper=hip.clone().add(v(s*.097,.034,0));
    const knee=v(s*(female?.085:.156),.471,.386);
    const kneeUp=v(s*.139,.461,.18);
    if(mid){
      limb(upper,knee,.105,.084,denim,up(upper),kneeUp);
      const ankle=v(s*.144,.064,.358-s*.044);
      limb(knee,ankle,.083,.055,denim,kneeUp,ankle);
      if(front){
        const shoe=ankle.clone().add(v(0,-.001,.071));
        oval(shoe,.075,.064,.14,kind%3===0?contrast:denim,shoe);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [k,array,n] of [["position",position,3],["cheer",standing,3],["color",color,3],["thread",palette,1]]){
    g.setAttribute(k,new T.Float32BufferAttribute(array,n));
  }
  if(front)g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);return g;
}

const brown=["#25191a","#372019","#120e0d","#ac7041","#16141b","#41271e","#5b3927","#1c1312"];
const pants=["#222936","#28334d","#353d50","#704c32","#6d7d8d","#2e3746","#181821","#191b20"];
export function grandstand(root,people,quality,house,team,away){
  const rng=randomStream(17263);
  const crowd=new T.Group(),farSide=new T.Group();root.add(crowd,farSide);
  const t={value:0},noise={value:0},support={value:1};
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.reaction=noise;shader.uniforms.seconds=t;shader.uniforms.support=support;
    shader.vertexShader=`
      attribute vec3 cheer,topTint,skinTint,hairTint,pantsTint;
      attribute vec3 variation;
      attribute float thread;
      uniform float reaction,seconds,support;
    `+shader.vertexShader
      .replace("#include <color_vertex>",`
        vec3 channel=thread<.5? vec3(1.):thread<1.5?topTint:thread<2.5?skinTint:
          thread<3.5?hairTint:thread<4.5?vec3(.812,.787,.76):pantsTint;
        vColor.rgb=color*channel*variation.y;
      `)
      .replace("#include <begin_vertex>",`
        float u=seconds*1.72+variation.x;
        float x=max(0.,sin(u));
        float response=variation.z*support;
        float f=(response<0.?-.13*response:response)*smoothstep(.04,.43,reaction)*(1.-smoothstep(.76,.96,reaction));
        vec3 transformed=mix(position,cheer,f);
        float bend=smoothstep(.64,1.23,position.y);
        transformed.x+=bend*(.025*sin(u+.87)+f*.063*sin(u*4.));
        transformed.y+=bend*(.009*x+f*.054*sin(5.*u));
        transformed.z+=bend*.046*cos(u*.47);
      `);
  };
  material.customProgramCacheKey=()=>"seated-supporters";
  // Reuse a single two-team texture for the lower bowl and warm-up tops.
  // The back rows use a cheaper, untextured shader.
  const ball={value:new T.Vector2()};
  const front=quality?material.clone():null;
  if(front){
    front.map=texture(canvas(512,256,c=>{
      for(const [i,club] of [team,away].entries()){
        c.save();c.shadowColor="#ffffffb3";c.shadowBlur=9;
        drawMark(c,club.id,i*256+128,128,221,221);c.restore();
      }
    }));
    front.customProgramCacheKey=()=>"courtside-shirt";
    front.onBeforeCompile=shader=>{
      material.onBeforeCompile(shader);
      shader.uniforms.watch=ball;
      shader.vertexShader=`
        attribute float clubIndex;
        varying vec4 badge;
        uniform vec2 watch;
      `+shader.vertexShader.replace("#include <project_vertex>",`
        badge=vec4(uv,clubIndex,variation.y*color.r);
        vec2 bearing=watch-instanceMatrix[3].xz;
        float heading=atan(dot(bearing,instanceMatrix[0].xz),dot(bearing,instanceMatrix[2].xz));
        float swivel=clamp(heading,-.71,.71)*smoothstep(.487,1.141,position.y);
        if(clubIndex<0.)swivel=clamp(heading,-1.09,1.09)*smoothstep(.49,1.15,position.y);
        transformed.xz=mat2(cos(swivel),-sin(swivel),sin(swivel),cos(swivel))*transformed.xz;
        #include <project_vertex>
      `);
      shader.fragmentShader="varying vec4 badge;\n"+shader.fragmentShader
        .replace("#include <map_fragment>","")
        .replace("#include <color_fragment>",`
          #include <color_fragment>
          if(badge.z>0. && min(badge.x,badge.y)>0. && max(badge.x,badge.y)<1.){
            vec4 logo=texture2D(map,vec2((badge.z-1.+badge.x)*.5,badge.y));
            diffuseColor.rgb=mix(diffuseColor.rgb,logo.rgb*badge.w,logo.a);
          }
        `);
    };
  }
  const culler=seatCulling();
  const groups=new Map();
  for(const person of people){
    const kind=person.press?(person.phase<2.7?13:12):person.reserve?[0,1,3,4,6,8,11][Math.floor(rng()*7)]:Math.floor(rng()*12);
    const level=person.seat.y<.98&&quality>0?2:person.seat.y<(quality===2?3.42:2.34)?1:0;
    const id=level*16+kind+(person.rear?64:0);
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(person);
  }
  const dummy=new T.Object3D(),temp=new T.Color();
  for(const [id,group] of groups){
    const geo=seated(id%16,Math.floor(id%64/16)),n=group.length;
    const near=!!geo.attributes.uv;
    const rows=new T.InstancedMesh(geo,near?front:material,n);
    if(near)geo.setAttribute("clubIndex",new T.InstancedBufferAttribute(new Float32Array(n),1));
    const tex=["topTint","skinTint","hairTint","pantsTint","variation"];
    for(const k of tex)geo.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(3*n),3));
    group.forEach(({seat,ry,top,face,height,phase,fan,reserve,press,visitor},i)=>{
      const spill=house+(1-house)*.68*Math.exp(-seat.y*.98);
      const exposure=(.13+.54*Math.exp(-seat.y*.51))*(.58+.57*rng())*(reserve?.89:press?1:spill);
      dummy.position.copy(seat);
      dummy.rotation.set(0,ry+(rng()-.5)*.43+(ry===0?-seat.x*.024:Math.sign(ry)*seat.z*.036),0,"YXZ");
      dummy.scale.set(.91+rng()*.14,height,.95+rng()*.15);dummy.updateMatrix();rows.setMatrixAt(i,dummy.matrix);
      const colors=[top,face,brown[Math.floor(rng()*brown.length)],pants[Math.floor(rng()*pants.length)]];
      colors.forEach((v,j)=>temp.set(v).toArray(geo.attributes[tex[j]].array,i*3));
      // Negative weights are visiting supporters and the road bench.
      const road=visitor||(!reserve&&!press&&!fan&&phase<.55);
      if(near)geo.attributes.clubIndex.setX(i,press?-1:road?2:fan&&(reserve||phase<4.58)?1:0);
      geo.attributes.variation.setXYZ(i,phase,exposure,press?0:road?-.97:fan?1:.03+rng()*.16);
    });
    // Keep the upper decks out of the sub-resolution floor reflection.
    rows.computeBoundingSphere();
    if(id%64<32||quality===1){
      rows.layers.set(1);
      // Reflected seats may be visible in the mirror even when they fall
      // outside the main lens. Never compact that layer from this view.
      culler.add(rows,id>=64);
    }
    (id>=64?farSide:crowd).add(rows);
  }
  return (m,showFar,camera)=>{
    culler.update(camera,showFar);
    farSide.visible=showFar;t.value=m.elapsed;noise.value=m.led;
    ball.value.set(m.ball.x,m.ball.z);
    const side=m.scoredBy??m.lastScore?.team;
    support.value=side===(m.cfg.homeSide??0)?1:-1;
  };
}
