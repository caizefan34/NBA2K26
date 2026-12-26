import * as T from "three";

// Resolve the scene before drawing any HTML overlays. World-space masks keep the
// ball and near basket sharp even when the camera is close to the baseline.
const vertexShader=`
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const fragmentShader=`
#include <common>
#include <dithering_pars_fragment>
varying vec2 vUv;
uniform sampler2D beauty;
uniform sampler2D zBuffer;
uniform mat4 unproject;
uniform vec2 texel;
uniform float definition;
uniform float focalPixels;
uniform float lowAngle;
uniform float night;
vec3 fetch(vec2 uv){return texture2D(beauty,uv).rgb;}
float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
vec3 glow(vec2 uv){
  vec3 a=fetch(uv);
  return a*smoothstep(.72,1.26,luma(a));
}
// Integrate small occluders around the contact point in world units. Limit
// the kernel to on-court geometry, keeping the stands, HUD and skydome out.
float contactLight(vec3 world,vec3 dx,vec3 dy,float pixelsPerMetre){
  if(world.y<.018||world.y>4.35||abs(world.z)>7.97||abs(world.x)>15.55)return 1.;
  vec3 n=cross(dx,dy);
  float nn=dot(n,n);
  if(nn<1.e-18 || max(dot(dx,dx),dot(dy,dy))*pixelsPerMetre*pixelsPerMetre>42.)return 1.;
  n*=inversesqrt(nn);
  float radius=clamp(.146*pixelsPerMetre,3.6,34.);
  vec2 v=vec2(.820,.572);
  float weight=0.;
  for(int i=0;i<KERNEL;i++){
    float u=(float(i)+.33)/float(KERNEL);
    v=mat2(-.73737,.67549,-.67549,-.73737)*v;
    vec2 st=vUv+texel*v*(1.31+radius*u*u);
    float d=texture2D(zBuffer,st).r;
    vec4 samplePoint=unproject*vec4(st*2.-1.,d*2.-1.,1.);
    vec3 offset=samplePoint.xyz/samplePoint.w-world;
    float r2=max(dot(offset,offset),1.e-9);
    float w=max(0.,dot(n,offset)*inversesqrt(r2)-.115);
    weight+=w*(1.-smoothstep(.001,.037,r2));
  }
  return 1.-min(.415,weight*(2.45/float(KERNEL)));
}
void main(){
  float d=texture2D(zBuffer,vUv).r;
  vec4 point=unproject*vec4(vUv*2.-1.,d*2.-1.,1.);
  vec3 world=point.xyz/point.w;
  float edge=max(smoothstep(7.91,10.6,abs(world.z)),smoothstep(15.74,18.47,abs(world.x)));
  float row=max(edge,smoothstep(6.,11.,world.y));
  float bokeh=row*mix(1.72,3.64,lowAngle)*clamp(definition,.66,1.84);
  vec3 c=fetch(vUv);
  c*=contactLight(world,dFdx(world),dFdy(world),focalPixels*point.w);
  if(row>.005){
    vec2 delta=bokeh*texel;
    vec3 sum=vec3(0.);
    vec2 v=vec2(0.,1.);
    for(int i=0;i<9;i++){
      v=mat2(-.73737,.67549,-.67549,-.73737)*v;
      sum+=fetch(vUv+v*delta*sqrt((float(i)+1.)*.11111));
    }
    c=mix(c,sum/9.,.91*smoothstep(.0,.46,row));
    c*=mix(vec3(1.),vec3(.61,.68,.78),row);
  }
  vec2 halo=texel*3.6*definition;
  vec3 hot=glow(vUv+vec2(halo.x,0.))+glow(vUv-vec2(halo.x,0.))
          +glow(vUv+vec2(0.,halo.y))+glow(vUv-vec2(0.,halo.y));
  c+=hot*.028;
  vec2 ndc=vUv*2.-1.;
  float vignette=1.-.124*dot(ndc,ndc);
  float lum=luma(c);
  c=mix(vec3(lum),c,1.04);
  // Gradual shoulder on white jerseys and bright LED highlights.
  c=max(c,vec3(.0));
  c=c*1.085*pow(c+.004,vec3(.062))/(1.+max(c-.42,vec3(0.))*.188);
  c*=mix(vec3(1.025,1.005,.982),vec3(.986,.997,1.024),night)*vignette;
  c+=vec3(.0018,.0025,.0043)*(1.-smoothstep(.025,.196,lum));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  #include <dithering_fragment>
}`;

export class Telecast{
  constructor(renderer,quality,arena){
    const hdr=renderer.extensions.has("EXT_color_buffer_float");
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    // RGBA8 is the fallback for devices without renderable float attachments.
    this.buffer=new T.WebGLRenderTarget(size.x,size.y,{
      type:hdr?T.HalfFloatType:T.UnsignedByteType,
      depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType),
      samples:Math.min(quality===2?4:2,renderer.capabilities.maxSamples)
    });
    this.uniforms={
      beauty:{value:this.buffer.texture}, zBuffer:{value:this.buffer.depthTexture},
      unproject:{value:new T.Matrix4()}, texel:{value:new T.Vector2()},
      definition:{value:1}, focalPixels:{value:800}, night:{value:arena==="night"?1:0}, lowAngle:{value:0}
    };
    this.scene=new T.Scene();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      defines:{KERNEL:quality===2?14:8},uniforms:this.uniforms,vertexShader,fragmentShader,dithering:true,depthTest:false,depthWrite:false
    }));
    this.quad.frustumCulled=false;this.scene.add(this.quad);
    this.size=size;
  }
  draw(renderer,scene,camera){
    const u=this.uniforms;
    const {x,y}=renderer.getDrawingBufferSize(this.size);
    this.buffer.setSize(x,y);
    u.texel.value.set(1/x,1/y);
    u.unproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    u.definition.value=y/1080;
    u.focalPixels.value=.5*y*camera.projectionMatrix.elements[5];
    u.lowAngle.value=T.MathUtils.clamp((7.3-camera.position.y)/4.7,0,1);
    renderer.setRenderTarget(this.buffer);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene,this.camera);
  }
  dispose(){
    this.buffer.dispose();this.quad.geometry.dispose();this.quad.material.dispose();
  }
}
