import * as THREE from "three";

// Three soft travelling rings. The alpha envelope starts and ends at zero,
// so each new wave appears gradually rather than flashing on at the centre.
export function makeSelectionHalo() {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, animated: { value: 1 } },
    vertexShader: `varying vec2 haloUv;
      void main() { haloUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 haloUv; uniform float time; uniform float animated;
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
        gl_FragColor = vec4(0.30, 0.77, 0.57, min(alpha, 0.24));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.055;
  return mesh;
}
