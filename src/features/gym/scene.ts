import * as THREE from "three";
import { coachPosition, type GymMachine, type GymRoom } from "./demo";
import { makeGymModels } from "./models";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { STILL_COACH, type CoachFrame } from "./horseFrames";

export type SceneState = { selectedId: string | null; focusId: string | null; motion: boolean; showCoach: boolean; coachFrame: CoachFrame };

export function createGymScene(host: HTMLDivElement, labels: Map<string, HTMLButtonElement>, onSelect: (id: string) => void, onUnavailable: () => void, MACHINES: readonly GymMachine[], roomSize: GymRoom) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  const scene = new THREE.Scene();
  const { room, machines, selection, coach, animateCoach, onCoachReady, disposeCoach } = makeGymModels(MACHINES, roomSize);
  scene.add(room);
  const compact = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  // Image-based lighting from a procedural studio room gives metals real reflections.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
  scene.environment = envMap; scene.environmentIntensity = 0.55;
  renderer.domElement.setAttribute("aria-label", "可点选器械的三维场馆；也可使用下方器械按钮");
  renderer.domElement.setAttribute("role", "img");
  host.prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight("#f4fbff", "#5c6e64", 1.15));
  const fill = new THREE.DirectionalLight("#cfe6ff", 0.7); fill.position.set(12, 6, -6); scene.add(fill);
  const sun = new THREE.DirectionalLight("#fff1dc", 2.6); sun.position.set(-3, Math.max(roomSize.width, roomSize.depth), 10); sun.castShadow = true;
  sun.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048); sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.camera.left = -roomSize.width; sun.shadow.camera.right = roomSize.width;
  sun.shadow.camera.top = roomSize.depth; sun.shadow.camera.bottom = -roomSize.depth; sun.shadow.camera.far = 160; sun.shadow.normalBias = 0.04; scene.add(sun);
  const camera = new THREE.OrthographicCamera(-10, 10, 8, -8, 0.1, 250);
  const fullPosition = new THREE.Vector3(12, 13, 18).multiplyScalar(Math.max(roomSize.width, roomSize.depth) / 14), fullTarget = new THREE.Vector3(0, 0.65, 0);
  camera.position.copy(fullPosition);
  const currentTarget = fullTarget.clone(), targetPosition = fullPosition.clone(), targetLook = fullTarget.clone();
  const fromPosition = camera.position.clone(), fromLook = currentTarget.clone();
  let fromZoom = 1, targetZoom = 1, cameraStart: number | null = null, cameraPending = false;
  let state: SceneState = { selectedId: null, focusId: null, motion: false, showCoach: true, coachFrame: STILL_COACH };
  let disposed = false, lastFrame = 0, labelsDirty = true, animationTime = 0, appearance = 1;
  let viewport = { width: 1, height: 1 }, span = 10;
  const projection = new THREE.Vector3();
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();

  function render(time: number) {
    if (disposed) return;
    // A slow halo and coach poses do not require a 60fps render loop.
    if (lastFrame && time - lastFrame < 1000 / 30) return;
    const dt = lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 1 / 60;
    lastFrame = time;
    if (cameraStart === null) cameraStart = time;
    const progress = state.motion && cameraPending ? Math.min((time - cameraStart) / 820, 1) : 1;
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(fromPosition, targetPosition, eased); currentTarget.lerpVectors(fromLook, targetLook, eased);
    camera.zoom = fromZoom + (targetZoom - fromZoom) * eased;
    camera.updateProjectionMatrix(); camera.lookAt(currentTarget);
    if (state.motion) animationTime += dt;
    selection.material.uniforms.time.value = animationTime;
    selection.material.uniforms.animated.value = state.motion ? 1 : 0;
    if (coach.visible) {
      animateCoach(state.coachFrame);
      appearance = state.motion ? Math.min(appearance + dt / 0.5, 1) : 1;
      coach.scale.setScalar(0.9 + 0.1 * (1 - Math.pow(1 - appearance, 3)));
    }
    renderer.render(scene, camera);
    const { width, height } = viewport;
    if (cameraPending || labelsDirty) MACHINES.forEach(machine => {
      const label = labels.get(machine.id); if (!label) return;
      projection.set(machine.x, state.focusId ? Math.max(machine.size.height + 0.36, 2.45) : machine.size.height + 0.36, machine.z).project(camera);
      const x = (projection.x + 1) * width / 2, y = (1 - projection.y) * height / 2;
      label.style.left = `${Math.max(60, Math.min(width - 60, x))}px`;
      label.style.top = `${Math.max(22, Math.min(height - 20, y))}px`;
      label.hidden = Boolean(state.focusId && state.focusId !== machine.id) || projection.z > 1;
    });
    labelsDirty = false;
    cameraPending = progress < 1;
    host.dataset.focus = state.focusId || "all";
    host.dataset.moving = String(cameraPending);
    host.dataset.halo = state.motion ? "pulsing" : "static";
    host.dataset.coachMove = state.coachFrame.clip;
    host.dataset.coachFrame = String(state.coachFrame.index);
    if (!cameraPending && !(state.motion && selection.visible)) { renderer.setAnimationLoop(null); lastFrame = 0; }
  }
  function wake() { if (!disposed && !document.hidden) renderer.setAnimationLoop(render); }
  onCoachReady(wake);
  function startCamera() {
    fromPosition.copy(camera.position); fromLook.copy(currentTarget); fromZoom = camera.zoom;
    cameraPending = camera.position.distanceTo(targetPosition) > 0.002 || currentTarget.distanceTo(targetLook) > 0.002 || Math.abs(camera.zoom - targetZoom) > 0.002;
    cameraStart = null; labelsDirty = true; wake();
  }
  function fitZoom() {
    const focused = MACHINES.find(machine => machine.id === state.focusId);
    const aspect = viewport.width / viewport.height;
    targetZoom = focused ? span / Math.max(4.4, (focused.size.width + 1.8) / aspect) : 1;
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect(); if (!width || !height) return;
    viewport = { width, height };
    renderer.setSize(width, height);
    const aspect = width / height; span = Math.max(roomSize.width * 0.30 + roomSize.depth * 0.45 + 3, (roomSize.width * 0.84 + roomSize.depth * 0.56 + 1.2) / aspect);
    camera.left = -span * aspect / 2; camera.right = span * aspect / 2; camera.top = span / 2; camera.bottom = -span / 2;
    camera.updateProjectionMatrix(); fitZoom(); startCamera();
  }
  function update(next: SceneState) {
    const changedSelection = state.selectedId !== next.selectedId;
    const changedCamera = state.focusId !== next.focusId || state.motion !== next.motion;
    state = next;
    const selected = MACHINES.find(m => m.id === state.selectedId);
    selection.visible = Boolean(selected); coach.visible = Boolean(selected && state.showCoach);
    if (selected) {
      selection.position.set(selected.x, 0.055, selected.z);
      selection.scale.setScalar(Math.hypot(selected.size.width, selected.size.depth) / 2 + 0.6);
      coach.position.set(...coachPosition(selected));
    }
    if (changedSelection) appearance = 0;
    const focused = MACHINES.find(m => m.id === state.focusId);
    if (focused) {
      const [cx, , cz] = coachPosition(focused);
      targetLook.set(focused.x * 0.7 + cx * 0.3, 1, focused.z * 0.7 + cz * 0.3);
      targetPosition.copy(targetLook).add(new THREE.Vector3(6, 6.5, 10));
    } else { targetPosition.copy(fullPosition); targetLook.copy(fullTarget); targetZoom = 1; }
    fitZoom(); labelsDirty = true;
    if (changedCamera) startCamera(); else wake();
  }
  function pick(event: PointerEvent) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(machines, true)[0]; if (!hit) return;
    let object: THREE.Object3D | null = hit.object;
    while (object && !object.userData.machineId) object = object.parent;
    if (object) onSelect(object.userData.machineId as string);
  }
  let hovered: THREE.Object3D | null = null, hoverFrame = 0, hoverEvent: PointerEvent | null = null;
  function setHighlight(group: THREE.Object3D | null, on: boolean) {
    group?.traverse(o => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) if (m instanceof THREE.MeshStandardMaterial) {
      m.emissive.setHex(on ? 0x1fae74 : (m.userData.baseEmissive ?? 0)); m.emissiveIntensity = on ? 0.28 : 1;
    } });
  }
  function hover(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    hoverEvent = event; if (hoverFrame) return;
    hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0; const e = hoverEvent; if (!e || disposed) return;
      const bounds = renderer.domElement.getBoundingClientRect();
      pointer.set((e.clientX - bounds.left) / bounds.width * 2 - 1, -((e.clientY - bounds.top) / bounds.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      let object: THREE.Object3D | null = raycaster.intersectObjects(machines, true)[0]?.object ?? null;
      while (object && !object.userData.machineId) object = object.parent;
      if (object === hovered) return;
      setHighlight(hovered, false); hovered = object; setHighlight(hovered, true);
      renderer.domElement.style.cursor = hovered ? "pointer" : "default";
      host.dataset.hover = hovered ? String(hovered.userData.machineId) : "";
      labelsDirty = true; wake();
    });
  }
  function leave() { if (!hovered) return; setHighlight(hovered, false); hovered = null; host.dataset.hover = ""; wake(); }
  function lost(event: Event) { event.preventDefault(); renderer.setAnimationLoop(null); onUnavailable(); }
  function visibility() { if (document.hidden) renderer.setAnimationLoop(null); else wake(); }
  renderer.domElement.addEventListener("pointerup", pick);
  renderer.domElement.addEventListener("pointermove", hover);
  renderer.domElement.addEventListener("pointerleave", leave);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", visibility);
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  return {
    update,
    dispose() {
      disposed = true; disposeCoach(); observer.disconnect(); renderer.setAnimationLoop(null);
      if (hoverFrame) cancelAnimationFrame(hoverFrame);
      renderer.domElement.removeEventListener("pointermove", hover); renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.removeEventListener("pointerup", pick); renderer.domElement.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", visibility);
      const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        }
      });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); sun.shadow.map?.dispose(); envMap.dispose();
      for (const m of materials) for (const t of [(m as THREE.MeshStandardMaterial).map]) if (t && t.image instanceof HTMLCanvasElement) t.dispose();
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    }
  };
}
