import * as T from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {PI,texture,mesh} from "./graphics.js";
import {courtArt} from "./hardwood.js";

// The light array is evaluated where the reflected view intersects the rig.
// Grain breaks the highlights into board-length streaks, including at oblique
// angles. The planar pass supplies moving reflections of people and signs.
const varnish=`
  varying vec3 vWood;
  float unitNoise(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  vec3 glaze(vec3 base){
    vec3 eye=cameraPosition-vWood;
    vec2 p=vWood.xz;
    float y=floor(p.y/.144);
    float board=unitNoise(vec2(floor(p.x*.42+fract(1.812*y)),y));
    float pores=unitNoise(floor(p*vec2(2.21,147.)));
    float variance=.65+.39*board+.13*pores;
    vec2 ceiling=p-eye.xz*(12.8/max(eye.y,1.));
    ceiling.x+=.17*pores+.14*board;
    float perimeter=(1.-smoothstep(9.,16.,abs(p.x)))*(1.-smoothstep(5.95,9.,abs(p.y)));
    vec2 fl=abs(ceiling);
    float dist=abs(mod(fl.x,3.86)-1.93);
    float dy=abs(fl.y-10.2);
    float blend=exp(-.019*dy*dy)*(1.-smoothstep(10.,27.,fl.x));
    float narrow=exp(-3.1*dist*dist);
    float lamps=blend*(.225+.478*narrow);
    lamps+=.77*exp(-9.1*dist*dist-.16*dy*dy)*(1.-smoothstep(13.,22.,fl.x));
    // Distant fascia throws a much wider soft band along the two sidelines.
    lamps+=.26*exp(-.005*(fl.y-22.)*(fl.y-22.))*(.51+.49*narrow);
    float grazing=1.-max(0.,normalize(eye).y);
    vec3 sheen=vec3(.9,.93,1.)*lamps*variance*(.147+.175*grazing);
    float edge=smoothstep(6.6,8.87,abs(p.y))+.93*smoothstep(12.2,17.91,abs(p.x));
    return base*mix(.665,.926,perimeter)+sheen*(1.-.365*edge)+vec3(.013,.017,.025)*grazing;
  }
`;
export function buildFloor(root,team,style,quality){
  const mat=new T.MeshPhongMaterial({map:texture(courtArt(team,style,quality),8),specular:0x161617,shininess:72});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 vWood;\n"+shader.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\nvWood=(modelMatrix*vec4(transformed,1.)).xyz;");
    shader.fragmentShader=varnish+shader.fragmentShader.replace("#include <opaque_fragment>",
      "outgoingLight=glaze(outgoingLight);\n#include <opaque_fragment>");
  };
  const obj=mesh(root,new T.PlaneGeometry(36,18),mat);
  obj.rotation.x=-PI/2;obj.receiveShadow=true;
  if(quality>0){
    const mirror=new Reflector(new T.PlaneGeometry(35.96,17.98),{
      textureWidth:quality===2?1024:528,textureHeight:quality===2?576:300,multisample:0,clipBias:.002,
      shader:{...Reflector.ReflectorShader,fragmentShader:`
        uniform sampler2D tDiffuse;
        varying vec4 vUv;
        void main(){
          vec2 p=vUv.xy/vUv.w;
          vec2 d=vec2(.00117,.00356);
          vec3 result=texture2D(tDiffuse,p).rgb*.28;
          for(int i=1;i<=3;i++){
            vec2 v=vec2(d.x*sin(float(i)*1.7),d.y*float(i));
            result+=(texture2D(tDiffuse,p+v).rgb+texture2D(tDiffuse,p-v).rgb)*.12;
          }
          float intensity=.152+.137*(1.-smoothstep(2.,11.,cameraPosition.y));
          gl_FragColor=vec4(result*1.33,intensity);
          #include <colorspace_fragment>
        }`}
    });
    mirror.rotation.x=-PI/2;mirror.position.y=.004;
    mirror.material.transparent=true;mirror.material.depthWrite=false;
    mirror.renderOrder=-1;root.add(mirror);
  }
  return obj;
}
