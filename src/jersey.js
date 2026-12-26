import * as T from "three";
import {loft,canvas,texture,standard,mark2d,displayFont,TAU} from "./graphics.js";
import {wordmark,jerseyDetails} from "./club-kit.js";
import {art,drawMark} from "./crest.js";
import {clamp,randomStream,mix} from "./clubs.js";

const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const gaussian=(t,k)=>Math.exp(-(t*t)*k);

// Profile follows the chest and waist, with the tank top under the deltoid.
// Strain lines converge under the arms and fold over the tucked waistband.
export function singlet(hi){
  const curve=[
    [0,.166,.129],[.034,.182,.139],[.061,.185,.14],[.085,.204,.157],
    [.106,.207,.156],[.143,.195,.148],[.19,.182,.14],[.247,.192,.143],
    [.295,.212,.143],[.35,.229,.148],[.404,.24,.155,.005],
    [.448,.245,.159,.012],[.483,.241,.154,.01],[.522,.227,.14,.003],
    [.551,.217,.128,.001],[.58,.216,.115],[.597,.187,.105],
    [.616,.154,.096],[.624,.111,.089],[.629,.089,.083],[.631,.068,.064]
  ];
  const sections=[];
  for(let i=0;i<curve.length-1;i++){
    const divisions=hi?3: i>2&&i<10?2:1;
    for(let k=0;k<divisions;k++){
      const t=k/divisions;
      sections.push([0,1,2,3].map(j=>mix(curve[i][j]||0,curve[i+1][j]||0,t)));
    }
  }
  sections.push(curve.at(-1));
  const geo=loft(sections,hi?92:44,(p,x,z,v)=>{
    const a=Math.atan2(x,z);
    const front=clamp(z*1.28);
    const away=Math.abs(x);
    const fold=smooth((v-.061)/.09)*(1-smooth((v-.41)/.32));
    const seam=gaussian(v-.827,37)*Math.pow(away,3.68);
    const diagonal=Math.sin(v*42+3.7*x+2.05*Math.sin(a*3.1+v*6.31));
    const belt=Math.sin(v*92+5.7*x-1.7*Math.sin(a*4.1));
    const vertical=Math.cos(a*15+v*7+1.44*Math.sin(4*a-v*3.07));
    const warp=fold*(.0049*diagonal+.0022*belt+.00436*vertical)
      +.0052*gaussian(v-.64,8)*away*Math.sin(a*21-6.6*v);
    p.x*=1-.191*seam;
    p.x+=x*warp;p.z+=z*warp;
    p.y+=fold*(.0052*Math.sin(6*a)+.004*Math.sin(4*a));
    p.z-=.007*front*gaussian(x,34)*gaussian(v-.731,22);
    // Curve the opening down through the chest while keeping a narrow binding.
    const cut=smooth((v-.754)/.206);
    p.y-=cut*(.082*front*gaussian(p.x,82)+.005*(1-front));
    p.y+=.011*gaussian(v-.936,116)*away*away;
    p.z+=cut*.013*front;
  });
  return geo;
}

function lettering(c,name,width,height,color,outline){
  c.save();
  c.font=displayFont(height);c.textAlign="center";c.textBaseline="middle";c.lineJoin="round";
  const gap=2,letters=name.split("");
  const widths=letters.map(ch=>c.measureText(ch).width+gap);
  const total=widths.reduce((x,y)=>x+y,0);
  c.scale(Math.min(1,width/total),1);
  let x=-total/2;
  for(let i=0;i<letters.length;i++){
    const offset=x+widths[i]/2;
    const factor=offset/(total/2);
    c.save();c.translate(offset,14*factor*factor);c.rotate(.23*factor);
    c.lineWidth=3;c.strokeStyle=outline;c.fillStyle=color;
    c.strokeText(letters[i],0,0);c.fillText(letters[i],0,0);
    c.restore();x+=widths[i];
  }
  c.restore();
}

function weave(c,seed,hi){
  const r=randomStream(seed);
  for(let j=0;j<39;j++){
    const x=r()*1024,y=270+r()*294,h=33+r()*99;
    c.save();c.translate(x,y);c.rotate((r()-.5)*1.32);
    const w=10+r()*20;
    const grad=c.createLinearGradient(-w,0,w,0);
    grad.addColorStop(0,"#0000");grad.addColorStop(.33,"#0c102427");
    grad.addColorStop(.55,"#fff4e616");grad.addColorStop(1,"#fff0");
    c.fillStyle=grad;c.beginPath();c.moveTo(-w,0);c.lineTo(0,-h);
    c.lineTo(w,0);c.lineTo(0,h);c.fill();c.restore();
  }
  for(let i=0;i<=1024;i+=256){
    const w=i%512===0?52:88;
    const g=c.createLinearGradient(i-w,0,i+w,0);
    g.addColorStop(0,"#0b0f2100");g.addColorStop(.5,i%512===0?"#0d163014":"#080d2041");g.addColorStop(1,"#0b0f2100");
    c.fillStyle=g;c.fillRect(i-w,0,2*w,512);
  }
  if(!hi)return;
  const patch=canvas(16,16,t=>{
    for(const x of [4,12]){
      const y=x===4?4:12;
      t.fillStyle="#06102149";t.beginPath();t.ellipse(x,y,2.37,2.79,0,0,TAU);t.fill();
      t.fillStyle="#fffbec42";t.fillRect(x-1,y+3,3,1.4);
    }
    t.fillStyle="#00000012";for(let i=0;i<16;i+=4)t.fillRect(i,0,1,16);
  });
  c.save();c.scale(.45,.45);c.fillStyle=c.createPattern(patch,"repeat");c.fillRect(0,0,2276,1140);c.restore();
}
export function jerseyMap(p,team,dress,hi,display=false){
  const {kit:paint,trim,accent:fg,colored:home}=dress;
  const secondary=dress.gold?"#fff":home?fg:team.trim,ink="#12192c";
  const w=hi?2048:768,h=w/2;
  return texture(canvas(w,h,c=>{
    c.scale(w/1024,h/512);c.fillStyle=paint;c.fillRect(0,0,1024,512);
    const style=team.index%4;
    // A small family of original weaves carries the same club colours as the court.
    c.save();c.globalAlpha=.074;c.fillStyle=home?"#07091e":team.color;
    if(style===0){
      for(let j=0;j<1024;j+=31)c.fillRect(j,0,1.72,512);
    }else if(style===1){
      for(let i=-512;i<1536;i+=68){
        c.beginPath();c.moveTo(i,0);c.lineTo(i+40,0);c.lineTo(i-102,399);c.fill();
      }
    }else if(style===2){
      for(let i=-3;i<24;i++){
        c.beginPath();c.moveTo(i*53,512);c.lineTo(i*53+38,512);
        c.lineTo(i*53+131,279);c.fill();
      }
    }else for(let y=350;y<512;y+=11)c.fillRect(0,y,1024,3.5);
    c.restore();
    jerseyDetails(c,team,dress);
    for(const x of [256,768]){
      const ribbon=(half,bend,color)=>{
        c.fillStyle=color;c.beginPath();c.moveTo(x-half,512);c.lineTo(x+half,512);
        c.lineTo(x+half+bend,164);c.quadraticCurveTo(x+72,108,x+107,38);
        c.lineTo(x-107,38);c.quadraticCurveTo(x-72,108,x-half-bend,164);c.closePath();c.fill();
      };
      if(display){
        c.fillStyle=trim;c.fillRect(x-27,178,54,334);
        c.fillStyle=secondary;c.fillRect(x-20,182,40,330);
        c.fillStyle=paint;c.fillRect(x-16,182,32,330);
        if(style%2===1){c.fillStyle=trim;c.fillRect(x-6,182,12,330)}
        continue;
      }
      ribbon(23,19,trim);ribbon(18,17,secondary);ribbon(14,13,paint);
      if(style%2===1)ribbon(6,5,trim);
      // Binding along each arm opening.
      for(const s of [-1,1]){
        c.beginPath();c.moveTo(x+s*78,9);c.quadraticCurveTo(x+s*73,61,x+s*41,153);
        c.strokeStyle=trim;c.lineWidth=11;c.stroke();
        c.strokeStyle=secondary;c.lineWidth=2.6;c.stroke();
      }
    }
    for(const x of [0,512,1024]){
      const front=x===512;
      c.save();c.translate(x,0);c.textBaseline="middle";c.textAlign="center";c.lineJoin="round";
      // Seal the entire shoulder first, then lay a stitched neckband.
      c.fillStyle=paint;c.fillRect(-184,0,368,47);
      const rib=(depth,fill)=>{
        if(display)return;
        c.fillStyle=fill;c.beginPath();c.moveTo(-108,0);
        c.quadraticCurveTo(-77,depth*.89,0,depth);c.quadraticCurveTo(77,depth*.89,108,0);
        c.closePath();c.fill();
      };
      rib(front?32:25,trim);rib(front?23:17,secondary);rib(front?16:12,paint);
      c.font=displayFont(front?161:210);
      // The flat-cut display pattern is narrower than the torso atlas.
      // Compensate before printing so circular crests remain round.
      c.save();
      if(display){c.translate(0,front?4:6);c.scale(front?1.28:1.38,1)}
      const arc=display&&!front?(ctx,name)=>{
        ctx.save();ctx.scale(1.42,1);
        lettering(ctx,name,176,36,fg,home&&!dress.gold?"#08132b":"#fff");
        ctx.restore();
      }:lettering;
      wordmark(c,p,team,dress,front,arc);c.restore();
      if(front){
        mark2d(c,101,84,15,fg,paint);
        if(!drawMark(c,team.id,-98,84,39,34)){
          c.save();c.translate(-122,67);c.scale(.49,.49);
          c.fillStyle=fg;c.fill(new Path2D(art[team.id]),"evenodd");c.restore();
        }
        c.fillStyle="#111620";c.fillRect(106,396,64,31);
        c.fillStyle="#f3ecdd";c.fillRect(109,399,58,25);
        c.fillStyle=ink;c.font=displayFont(12);c.fillText("CL  /  27",138,413);
      }else{
        drawMark(c,"NBA",0,display?49:56,display?15:19,display?30:37);
      }
      c.restore();
    }
    weave(c,p.sculpt*129+123,hi);
  }),hi?8:4);
}

export function jersey(p,team,dress,hi){
  const material=standard("#fff",{map:jerseyMap(p,team,dress,hi),roughness:.83});
  const fabric=material.userData.fabric=new T.Vector4();
  material.onBeforeCompile=shader=>{
    // Keep both openings attached. Let the cloth between them lag the
    // turn and fold along the waist as the player leans into a cut.
    shader.uniforms.fabric={value:fabric};
    shader.vertexShader=`
      uniform vec4 fabric;
      float gatherBand(float y){
        return smoothstep(.013,.127,y)*(1.-smoothstep(.19,.432,y));
      }
      vec2 wrinkle(vec3 p){
        float band=gatherBand(p.y);
        float wave=56.*p.y+21.*p.x+8.*p.z+1.63*fabric.x;
        float air=clamp(abs(fabric.x)+.63*abs(fabric.y)+.35*abs(fabric.z),0.,1.);
        float ripple=sin(wave)+.41*sin(wave*1.46+23.*p.z-1.88*fabric.z);
        return vec2(band*air*.0059*ripple,band*air*.181*cos(wave));
      }
    `+shader.vertexShader
      .replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
        objectNormal.y-=wrinkle(position).y;
        objectNormal=normalize(objectNormal);
      `)
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        float drag=gatherBand(position.y);
        transformed.xz+=position.xz*(wrinkle(position).x*5.4);
        transformed.xz-=drag*vec2(.0099*fabric.y,.013*fabric.z);
        transformed.xz+=drag*vec2(-position.z,position.x)*.142*fabric.x;
      `);
    shader.fragmentShader="uniform vec4 fabric;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec2 uvT=vMapUv;
      float collar=smoothstep(.951,1.,uvT.y);
      float shadow=1.-smoothstep(.055,.262,uvT.y);
      float shoulder=1.-smoothstep(.015,.117,abs(fract(uvT.x*2.)-.5));
      diffuseColor.rgb*=1.-.26*collar-.19*shadow-.19*shoulder*smoothstep(.4,.75,uvT.y);
      float wet=smoothstep(.42,1.,uvT.y)*(.79+.21*cos(uvT.x*52.+uvT.y*13.));
      diffuseColor.rgb*=1.-.103*wet*fabric.w;
    `);
  };
  material.customProgramCacheKey=()=>"textile-v3";
  return material;
}
