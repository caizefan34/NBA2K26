import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {seatBatch,seatCulling} from "../src/seat-cull.js";

function seats(n=128){
 const geo=new T.BoxGeometry(),mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),n);
 const kit=new T.InstancedBufferAttribute(new Float32Array(3*n),3);
 const club=new T.InstancedBufferAttribute(new Float32Array(n),1);
 geo.setAttribute("topTint",kit);geo.setAttribute("clubIndex",club);
 for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2;
   mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(18*Math.cos(a),0,18*Math.sin(a)));
   kit.setXYZ(i,i,i%4,-i);club.setX(i,i%3);
 }
 return mesh;
}
test("Turning and reversing a camera preserves each seat's matrix, badge, tint and order",()=>{
 const rows=seats(),updates=seatBatch(rows),attributes=rows.geometry.attributes;
 const src=rows.instanceMatrix.array.slice();
 const n=rows.count,cam=new T.PerspectiveCamera(44,16/9,.15,73);
 const f=new T.Frustum(),pv=new T.Matrix4(),pt=new T.Vector3();
 for(let k=0;k<=154;k++){
   const angle=Math.sin(k*.043)*Math.PI;
   cam.position.set(0,4,0);cam.lookAt(Math.cos(angle)*18,1,Math.sin(angle)*18);
   cam.updateMatrixWorld();
   f.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   updates(f);const version=rows.instanceMatrix.version;
   updates(f);assert.equal(rows.instanceMatrix.version,version);
   assert.ok(rows.count>1&&rows.count<n/2);
   const seen=new Set();
   for(let j=0;j<rows.count;j++){
     const i=attributes.topTint.getX(j);
     assert.equal(attributes.clubIndex.getX(j),i%3);
     assert.equal(attributes.topTint.getZ(j),-i);
     assert.deepEqual(rows.instanceMatrix.array.subarray(j*16,(j+1)*16),src.subarray(i*16,(i+1)*16));
     assert.ok(!seen.has(i));seen.add(i);
   }
   for(let i=0;i<n;i++)for(const y of [.06,1.15,2.04]){
      pt.set(src[i*16+12],y,src[i*16+14]);
      if(f.containsPoint(pt))assert.ok(seen.has(i),"no popping into view");
   }
 }
 updates(null);assert.equal(rows.count,n);assert.deepEqual(rows.instanceMatrix.array,src);
});
test("No seats in a narrow shot and a cut back to a wide stadium view",()=>{
 const rows=seats(),c=seatCulling();c.add(rows,true);
 const cam=new T.PerspectiveCamera(45,1,.1,8);
 cam.updateMatrixWorld();c.update(cam,true);
 assert.equal(rows.count,0);assert.equal(rows.visible,false);
 c.update(null,false);assert.equal(rows.count,0);
 c.update(null,true);assert.equal(rows.count,128);assert.equal(rows.visible,true);
});
