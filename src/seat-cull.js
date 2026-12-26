import * as T from "three";

// An InstancedMesh can cover all four sides of a bowl. Its bounding sphere
// overlaps every broadcast shot, even when most seats are behind the camera.
// Keep the immutable order and exact kit / skin / reaction per seat. Only
// upload a changed range if the set of visible spectators actually changed.
export function seatBatch(rows){
  const n=rows.count;
  const attributes=[rows.instanceMatrix,...Object.values(rows.geometry.attributes)
    .filter(a=>a.isInstancedBufferAttribute)];
  const sources=attributes.map(a=>a.setUsage(T.DynamicDrawUsage).array.slice());
  const seats=new Int32Array(n);
  for(let i=0;i<n;i++)seats[i]=i;
  const sphere=new T.Sphere(new T.Vector3(),1.55);
  rows.frustumCulled=false;
  return frustum=>{
    const pos=sources[0];
    let first=n,last=-1,next=0;
    for(let i=0;i<n;i++){
      sphere.center.set(pos[i*16+12],pos[i*16+13]+.97,pos[i*16+14]);
      if(frustum&&!frustum.intersectsSphere(sphere))continue;
      if(seats[next]!==i){
        if(last<0)first=next;
        last=next;seats[next]=i;
      }
      next++;
    }
    rows.count=next;rows.visible=next>0;
    if(last<0)return;
    for(let k=0;k<attributes.length;k++){
      const attr=attributes[k],w=attr.itemSize,dst=attr.array,src=sources[k];
      for(let i=first;i<=last;i++){
        const from=seats[i]*w,to=i*w;
        for(let j=0;j<w;j++)dst[to+j]=src[from+j];
      }
      attr.addUpdateRange(first*w,(last+1-first)*w);
      attr.needsUpdate=true;
    }
  };
}

export function seatCulling(){
  const matrix=new T.Matrix4(),frustum=new T.Frustum();
  const tiers=[[],[]];
  return {
    add(rows,rear){tiers[Number(rear)].push(seatBatch(rows))},
    update(camera,rear){
      if(camera)frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(let i=0;i<=(rear?1:0);i++)for(const update of tiers[i])update(camera?frustum:null);
    }
  };
}
