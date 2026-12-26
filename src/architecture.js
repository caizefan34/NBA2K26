import * as T from "three";
import {PI,vec,texture,canvas,flat,standard} from "./graphics.js";
import {banners,garden,archLights} from "./rafters.js";
import {randomStream} from "./clubs.js";

const dark="#10131d",black="#070a10",brushed="#697687";
export function fixtures(parent){
  const batches=new Map();
  function place(kind,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,gain=1){
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind).push({color,x,y,z,w,h,d,rx,ry,rz,gain});
  }
  return {
    panel:(color,...x)=>place("solid",color,...x),
    bulb:(color,...x)=>place("hot",color,...x),
    tube:(color,...x)=>place("tube",color,...x),
    finish(){
      const dummy=new T.Object3D(),ink=new T.Color();
      for(const [kind,items] of batches){
        const geo=kind==="tube"?new T.CylinderGeometry(1,1,1,9):new T.BoxGeometry(1,1,1);
        const mat=kind==="hot"?flat("#fff"):standard("#fff",{roughness:.68});
        const mesh=new T.InstancedMesh(geo,mat,items.length);
        items.forEach(({color,x,y,z,w,h,d,rx,ry,rz,gain},i)=>{
          dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,"YXZ");dummy.scale.set(w,h,d);dummy.updateMatrix();
          mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,ink.set(color).multiplyScalar(gain));
        });
        mesh.computeBoundingSphere();parent.add(mesh);
      }
    }
  };
}

// Roof trusses, upper suites and lights have actual world positions. The small
// halos are additive, depth-tested camera sprites on the light modules.
export function architecture(root,team,night,quality){
  const rand=randomStream(75+team.index);
  const trim=night?"#37def1":team.trim;
  const roof=new T.Group(),upper=new T.Group();root.add(roof,upper);
  const rig=fixtures(roof),suite=fixtures(upper);
  const lights=[];
  rig.panel(black,78,.51,59,0,17.8,0);
  const white=night?"#cdf7ff":"#fff6e4";
  if(team.id==="NYK")garden(roof,rig);
  else archLights(roof,team);
  banners(upper,team);
  if(team.id!=="NYK")for(let i=-6;i<=6;i++){
    const x=i*4.7;
    for(const h of [15.53,16.57])rig.panel("#303848",x,h,-2,.18,.18,39);
    for(let j=-8;j<=7;j++)
      rig.panel("#434958",x,16,(j+.5)*2.4,.108,.11,2.6,(-1)**j*.4);
  }
  for(const side of [-1,1]){
    const z=side*10.2;
    rig.panel("#29313c",0,13,z,45,.61,.59);
    for(let i=-5;i<5;i++){
      const x=(i+.5)*3.86;
      rig.panel("#515c69",x,14.62,z,.092,3.32,.087);
      rig.panel("#141c2b",x,12.74,z,2.66,.66,.41,.68*side);
      for(let row=0;row<2;row++)for(let k=0;k<6;k++){
        rig.bulb(white,x-.98+.397*k,12.48+row*.209,z-side*(.118+row*.176),
          .279,.19,.12,side*.71,0,0,2+rand()*1.5);
      }
      lights.push([x,12.48,z-side*.32]);
    }
    for(let i=0;i<8;i++){
      rig.panel(dark,side*13.56,11.69+i*.179,-10.76+i*.043,.77,.163,.425,-.055*i,side*-.7);
    }
    for(const j of [-1,1]){
      const x=side*18.7;
      rig.panel("#364154",x,14.47,j*3.16,.114,3.42,.12);
      rig.panel("#171c27",x,12.81,j*3.16,.56,.53,3.9,0,0,-side*.49);
      for(let k=0;k<11;k++){
        rig.bulb(white,x-side*.294,12.65,j*3.16-1.64+k*.326,.17,.22,.238,0,0,-side*.48,2.46);
      }
      lights.push([x-side*.36,12.55,j*3.16]);
    }
  }
  // Double-height hospitality boxes, behind the second tier.
  for(const rot of [0,1,-1,2]){
    const angle=-rot*PI/2,side=Math.abs(rot)===1;
    const length=side?46:61;
    if(team.id==="LAC"&&rot===1)continue;
    const deck=(col,u,y,z,w,h,d,lit=false)=>{
      const x=side?rot*(32.84-z):u;
      const depth=side?u*rot:(rot===2?-1:1)*(-23.09+z);
      (lit?suite.bulb:suite.panel)(col,x,y,depth,w,h,d,0,angle);
    };
    deck("#0e1423",0,12,-.87,length,7.2,.54);
    for(const h of [9.23,11.46,13.71]){
      deck("#202b3e",0,h,.03,length,.41,.42);
      deck(h===11.46?trim:"#4d6181",0,h-.072,.263,length,.061,.04,true);
      for(let x=-length/2+1.48;x<length/2;x+=2.91){
        deck("#111c30",x,h+1.09,.04,.142,1.93,.19);
        deck(rand()<.36?"#403a31":"#283449",x-1.45,h+.94,-.28,2.66,1.34,.11,true);
        deck(rand()<.3?"#faf1d6":"#aec1d3",x-1.45,h+1.62,-.04,1.8,.082,.042,true);
        if(quality)for(let n=0;n<3;n++){
          const k=x-2.47+n*.83;
          deck("#101620",k,h+.48,-.084,.39,.68+rand()*.44,.08);
        }
      }
    }
  }
  rig.finish();suite.finish();
  if(quality>0){
    const bloom=texture(canvas(96,96,c=>{
      const g=c.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,"#ffffff");g.addColorStop(.19,"#c5ddff8c");
      g.addColorStop(.45,"#a0cbff36");g.addColorStop(1,"#96bdff00");
      c.fillStyle=g;c.fillRect(0,0,96,96);
    }));
    const material=new T.SpriteMaterial({map:bloom,blending:T.AdditiveBlending,depthWrite:false,opacity:.68});
    for(const at of lights){
      const obj=new T.Sprite(material);obj.position.set(...at);obj.scale.set(6.3,2.84,1);
      roof.add(obj);
    }
  }
  return camera=>{roof.visible=camera.position.y<11.9};
}

export function courtside(root,people,team,quality){
  const kit=fixtures(root),rand=randomStream(151);
  const skin=["#d49871","#9e674d","#674037","#cb945f","#f3c3a3"];
  const tops=["#373e50","#534340","#1e283d","#919097","#344958","#1d2737","#121922"];
  for(const side of [-1,1]){
    for(const sign of [-1,1]){
      const y=.016;
      for(let i=0;i<(quality?5:3);i++){
        const z=sign*(1.8+i*1.116+rand()*.27);
        const x=side*(16.22+.36*rand());
        people.push({seat:vec(x,y,z),ry:-side*PI/2-side*z*.079,top:tops[i],
          face:skin[(i+1)%5],height:.827+.16*rand(),phase:rand()*PI*2,fan:false,press:true});
        kit.panel(black,x,0.164,z,.518,.316,.484);
        if(i%2===1)kit.panel("#292c36",x+.159*side,.156,z+.367,.43,.31,.25);
      }
      // Bank of camera cases and a wheeled utility cart against the wall.
      kit.panel("#1f2735",16.93*side,.313,sign*2.22,1.22,.6,.84);
      kit.panel("#070b10",16.92*side,.626,sign*2.22,1.23,.058,.86);
      for(let k=-1;k<=1;k++)kit.panel(brushed,16.314*side,.314,sign*2.22+.331*k,.018,.621,.036);
    }
    for(let j=0;j<5;j++){
      const x=side*(5.73+1.57*j),z=-8.819;
      kit.tube("#f4f4f1",x,.81,z,.045,.195,.045);
      kit.tube(team.color,x,.84,z,.046,.083,.046);
      kit.tube("#fa6231",x,.934,z,.027,.051,.027);
    }
    for(const x of [14.24*side,15.02*side]){
      kit.tube("#ed591d",x,.502,-8.95,.293,.594,.293);
      kit.tube("#e8eaed",x,.816,-8.95,.313,.089,.313);
      kit.tube("#e8eaed",x,.416,-8.95,.295,.074,.295);
      kit.panel(black,x,.159,-8.94,.64,.3,.64);
    }
  }
  for(let i=-3;i<=3;i++){
    const x=i*1.11;
    people.push({seat:vec(x,.035,-9.43),ry:0,top:i%2===0?"#303a51":"#eae7e2",
      face:skin[(i+5)%5],height:1.15,phase:rand()*6,fan:false,reserve:true});
    kit.panel("#131622",x,1.165,-8.83,.492,.277,.062,-.11);
    kit.panel("#282f3c",x,1.05,-8.864,.075,.116,.058);
    kit.bulb("#d4e7fa",x,1.182,-8.79,.045,.034,.016);
    kit.tube("#e2e8e8",x+.27,1.097,-8.63,.044,.17,.044);
    kit.tube(team.color,x+.27,1.11,-8.63,.045,.063,.045);
  }
  kit.finish();
}

// Low profile seat backs and dim aisle lighting show up behind the animated
// audience. Merge repeated pieces into one instanced batch per grandstand.
export function seating(parent,color,quality){
  const parts=fixtures(parent);
  return {
    chair(x,y,z,front=false){
      if(!quality&&!front)return;
      parts.panel(color,x,y+.729,z-.223,.506,.575,.116,-.112,0,0,.56);
      if(front||y<.97)parts.panel(color,x,y+.414,z-.04,.53,.116,.484);
    },
    aisle(y,z,span,upper){
      if(!quality)return;
      const width=span*.5-.51;
      for(let i=-4;i<=4;i++){
        const x=i*7-1.2;
        if(Math.abs(x)>width)continue;
        parts.panel("#303749",x,y-.119,z+.485,.763,.252,.375);
        parts.panel("#484f5d",x,y-.231,z+.68,.746,.031,.018);
        parts.bulb(upper?"#747a83":"#928671",x-.22,y-.124,z+.68,.16,.044,.008);
        if(y>.38){
          parts.panel("#53585f",x+.347,y+.381,z,.038,.781,.039);
          parts.panel("#575d62",x+.347,y+.736,z,.048,.048,1.053,.491);
        }
      }
    },
    finish:parts.finish
  };
}
