import * as THREE from "three";
import { MACHINES, type MachineKind } from "./demo";
import { makeGymModels } from "./models";

export type SceneState = { selectedId: MachineKind | null; focusId: MachineKind | null; motion: boolean; showCoach: boolean };

export function createGymScene(host: HTMLDivElement, labels: Map<MachineKind, HTMLButtonElement>, onSelect: (id: MachineKind) => void, onUnavailable: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  const scene = new THREE.Scene();
  const { room, machines, selection, coach } = makeGymModels();
  scene.add(room);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-label", "可点选器械的三维场馆；也可使用下方器械按钮");
  renderer.domElement.setAttribute("role", "img");
  host.prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight("#ffffff", "#82998a", 2.7));
  const sun = new THREE.DirectionalLight("#fffcf2", 3.1); sun.position.set(-3, 14, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12; sun.shadow.normalBias = 0.04; scene.add(sun);
  const camera = new THREE.OrthographicCamera(-10, 10, 8, -8, 0.1, 100);
  const fullPosition = new THREE.Vector3(15, 17, 21), fullTarget = new THREE.Vector3(0, 0.65, 0);
  camera.position.copy(fullPosition);
  const currentTarget = fullTarget.clone(), targetPosition = fullPosition.clone(), targetLook = fullTarget.clone();
  let targetZoom = 1, state: SceneState = { selectedId: null, focusId: null, motion: false, showCoach: true };
  let disposed = false, lastFrame = 0;
  const projection = new THREE.Vector3();
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();

  function render(time: number) {
    if (disposed) return;
    const dt = lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 1 / 60;
    lastFrame = time;
    const amount = state.motion ? 1 - Math.exp(-dt * 10) : 1;
    camera.position.lerp(targetPosition, amount); currentTarget.lerp(targetLook, amount);
    camera.zoom += (targetZoom - camera.zoom) * amount; camera.updateProjectionMatrix(); camera.lookAt(currentTarget);
    renderer.render(scene, camera);
    const { width, height } = host.getBoundingClientRect();
    MACHINES.forEach(machine => {
      const label = labels.get(machine.id); if (!label) return;
      const tall = ["squat", "smith", "lat", "cable"].includes(machine.id);
      projection.set(machine.x, tall ? 3.3 : 1.75, machine.z).project(camera);
      const x = (projection.x + 1) * width / 2, y = (1 - projection.y) * height / 2;
      label.style.left = `${Math.max(60, Math.min(width - 60, x))}px`;
      label.style.top = `${Math.max(22, Math.min(height - 20, y))}px`;
      label.hidden = Boolean(state.focusId && state.focusId !== machine.id) || projection.z > 1;
    });
    host.dataset.focus = state.focusId || "all";
    if (camera.position.distanceTo(targetPosition) < 0.002 && currentTarget.distanceTo(targetLook) < 0.002 && Math.abs(camera.zoom - targetZoom) < 0.002) {
      renderer.setAnimationLoop(null); lastFrame = 0; host.dataset.moving = "false";
    }
  }
  function wake() { if (!disposed && !document.hidden) { host.dataset.moving = "true"; renderer.setAnimationLoop(render); } }
  function resize() {
    const { width, height } = host.getBoundingClientRect(); if (!width || !height) return;
    renderer.setSize(width, height);
    const aspect = width / height, span = Math.max(12.5, 19 / aspect);
    camera.left = -span * aspect / 2; camera.right = span * aspect / 2; camera.top = span / 2; camera.bottom = -span / 2;
    camera.updateProjectionMatrix(); wake();
  }
  function update(next: SceneState) {
    state = next;
    const selected = MACHINES.find(m => m.id === state.selectedId);
    selection.visible = Boolean(selected); coach.visible = Boolean(selected && state.showCoach);
    if (selected) { selection.position.set(selected.x, 0.12, selected.z); coach.position.set(selected.x + 1.2, 0.08, selected.z + 0.8); }
    const focused = MACHINES.find(m => m.id === state.focusId);
    if (focused) {
      targetLook.set(focused.x, 1.1, focused.z);
      targetPosition.copy(targetLook).add(new THREE.Vector3(9, 10, 13)); targetZoom = 1.9;
    } else { targetPosition.copy(fullPosition); targetLook.copy(fullTarget); targetZoom = 1; }
    wake();
  }
  function pick(event: PointerEvent) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(machines, true)[0]; if (!hit) return;
    let object: THREE.Object3D | null = hit.object;
    while (object && !object.userData.machineId) object = object.parent;
    if (object) onSelect(object.userData.machineId as MachineKind);
  }
  function lost(event: Event) { event.preventDefault(); renderer.setAnimationLoop(null); onUnavailable(); }
  function visibility() { if (document.hidden) renderer.setAnimationLoop(null); else wake(); }
  renderer.domElement.addEventListener("pointerup", pick);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", visibility);
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  return {
    update,
    dispose() {
      disposed = true; observer.disconnect(); renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener("pointerup", pick); renderer.domElement.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", visibility);
      const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        }
      });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); sun.shadow.map?.dispose();
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    }
  };
}
