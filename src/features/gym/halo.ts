import * as THREE from "three";

// Three soft travelling rings. The alpha envelope starts and ends at zero,
// so each new wave appears gradually rather than flashing on at the centre.
export function makeSelectionHalo(tint?: string) {
  const c = new THREE.Color(tint ?? "#38e09e");
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, animated: { value: 1 }, tint: { value: new THREE.Vector3(tint ? c.r : 0.22, tint ? c.g : 0.88, tint ? c.b : 0.62) }, maxAlpha: { value: tint ? 0.38 : 0.32 } },
    vertexShader: `varying vec2 haloUv;
      void main() { haloUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 haloUv; uniform float time; uniform float animated; uniform vec3 tint; uniform float maxAlpha;
      void main() {
        float distance = length((haloUv - 0.5) * 2.0);
        float alpha = 0.0;
        for (int i = 0; i < 3; i++) {
          float phase = animated > 0.5 ? fract(time / 4.8 + float(i) / 3.0) : 0.25 + float(i) * 0.25;
          float radius = mix(0.48, 0.94, phase);
          float edge = (distance - radius) / 0.024;
          float softEdge = (distance - radius) / 0.062;
          float envelope = sin(phase * 3.14159265) * (1.0 - phase);
          alpha += (exp(-edge * edge) * 0.28 + exp(-softEdge * softEdge) * 0.065) * envelope;
        }
        gl_FragColor = vec4(tint, min(alpha, maxAlpha));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: tint ? THREE.NormalBlending : THREE.AdditiveBlending
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.06;
  return mesh;
}
