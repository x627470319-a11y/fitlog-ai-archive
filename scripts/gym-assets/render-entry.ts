// Browser entry used by render-gym-assets.mjs to pre-render each equipment asset's
// library thumbnail and 2D top-view icon from the same 3D model the scene uses.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GYM_ASSETS, loadAssetModule } from "../../src/features/gym/assets";
import { createKit, createMaterials } from "../../src/features/gym/models/kit";
import type { MachineKind } from "../../src/features/gym/demo";

declare global { interface Window { renderGymAssets: (kinds?: string[]) => Promise<Record<string, { thumb: string; top: string }>> } }

window.renderGymAssets = async (only?: string[]) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const materials = createMaterials(), kit = createKit(materials);
  const out: Record<string, { thumb: string; top: string }> = {};
  const kinds = (only?.length ? only : Object.keys(GYM_ASSETS)) as MachineKind[];
  for (const kind of kinds) {
    const asset = GYM_ASSETS[kind];
    const mod = await loadAssetModule(kind);
    const built = mod.buildModel(kit, kind);
    const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.75;
    scene.add(built.group);
    built.group.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(new THREE.HemisphereLight("#ffffff", "#9fb3aa", 1.4));
    const sun = new THREE.DirectionalLight("#fff6e8", 2.6); sun.position.set(-2.5, 6, 4); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = sc.bottom = -3; sc.right = sc.top = 3; sc.updateProjectionMatrix(); sun.shadow.radius = 6;
    scene.add(sun);
    const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.22 }));
    shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.receiveShadow = true; scene.add(shadowFloor);
    // Thumbnail: three-quarter view, framed by the bounding box.
    const box = new THREE.Box3().setFromObject(built.group), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    renderer.setSize(360, 300);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    cam.position.copy(centre).add(new THREE.Vector3(3.2, 2.6, 4.6)); cam.lookAt(centre); cam.updateMatrixWorld();
    // Fit the frustum to the projected bounding box so tall and long machines are never cropped.
    const view = cam.matrixWorldInverse; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).applyMatrix4(view); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const aspect = 360 / 300, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let hw = (x1 - x0) / 2 * 1.08, hh = (y1 - y0) / 2 * 1.08;
    if (hw / hh > aspect) hh = hw / aspect; else hw = hh * aspect;
    cam.left = cx - hw; cam.right = cx + hw; cam.top = cy + hh; cam.bottom = cy - hh; cam.updateProjectionMatrix();
    void size;
    renderer.render(scene, cam);
    const thumb = renderer.domElement.toDataURL("image/png");
    // Top icon: straight down, exactly the unrotated footprint, +Z (user side) at the bottom.
    shadowFloor.visible = false;
    const ppm = 96, fw = asset.footprint.w, fd = asset.footprint.d;
    renderer.setSize(Math.round(fw * ppm), Math.round(fd * ppm));
    const top = new THREE.OrthographicCamera(-fw / 2, fw / 2, fd / 2, -fd / 2, 0.1, 50);
    top.position.set(0, 20, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0); top.updateProjectionMatrix();
    sun.position.set(-1.5, 8, 2.5); scene.environmentIntensity = 1.0;
    renderer.render(scene, top);
    out[kind] = { thumb, top: renderer.domElement.toDataURL("image/png") };
    scene.traverse(o => { if (o instanceof THREE.Mesh && o.material instanceof THREE.ShadowMaterial) { o.geometry.dispose(); o.material.dispose(); } });
  }
  kit.dispose(); materials.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose();
  return out;
};
