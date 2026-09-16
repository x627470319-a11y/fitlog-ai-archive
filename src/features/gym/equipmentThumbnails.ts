import * as THREE from 'three';
import { createEquipmentModel } from './models';
import { MODEL_SIZES, type MachineKind } from './demo';
const cache = new Map<MachineKind, Promise<string>>();
const queue: {kind:MachineKind;resolve:(url:string)=>void;reject:(error:unknown)=>void}[]=[];
let scheduled=false;

// One temporary WebGL context renders all pending catalogue thumbnails, then closes.
// These are views of the real model, so new catalogue artwork cannot drift from it.
function flush() {
  scheduled=false;const jobs=queue.splice(0);
  let renderer:THREE.WebGLRenderer|undefined;
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(320,320);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
    for(const job of jobs) {
      const scene=new THREE.Scene();
      const model=createEquipmentModel({id:job.kind,name:job.kind,kind:job.kind,size:MODEL_SIZES[job.kind],actions:[],note:'',x:0,z:0,rotation:0});
      scene.add(model);scene.add(new THREE.HemisphereLight('#ffffff','#b3c6be',2.6));
      const light=new THREE.DirectionalLight('#fff9ec',3.4);light.position.set(-3,7,5);scene.add(light);
      const size=MODEL_SIZES[job.kind], span=Math.max(size.width,size.height,size.depth)*.85;
      const camera=new THREE.OrthographicCamera(-span,span,span,-span,.1,100);
      const centre=new THREE.Vector3(0,size.height*.5,0);camera.position.copy(centre).add(new THREE.Vector3(4,2.8,5));camera.lookAt(centre);
      try { renderer.render(scene,camera);job.resolve(renderer.domElement.toDataURL('image/png')); }
      catch(error){cache.delete(job.kind);job.reject(error);}
      finally {
        const materials=new Set<THREE.Material>();
        model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
        materials.forEach(m=>m.dispose());
      }
    }
  } catch(error){for(const job of jobs){cache.delete(job.kind);job.reject(error);}}
  finally {renderer?.dispose();renderer?.forceContextLoss();}
}
export function equipmentThumbnail(kind:MachineKind) {
  let promise=cache.get(kind);
  if(!promise){promise=new Promise<string>((resolve,reject)=>queue.push({kind,resolve,reject}));cache.set(kind,promise);}
  if(!scheduled&&queue.length){scheduled=true;window.setTimeout(flush,0);}
  return promise;
}
