// Offline, decorative WebView entry point. Native owns all input and navigation.
import * as THREE from "three";
import {
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
  sampleHanziPositions,
} from "../lib/litho-particle-core";

type SceneState = { progress: number; travel: number; active: boolean };
const bridge = window as Window & {
  __mandarioLithoSetState?: (state: SceneState) => void;
  ReactNativeWebView?: { postMessage: (message: string) => void };
};

function report(type: "ready" | "failed") {
  bridge.ReactNativeWebView?.postMessage(JSON.stringify({ type }));
}

const unit = (n: number) => Math.min(1, Math.max(0, n));
const power3InOut = (t: number) => t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;

// The landing page's GSAP timeline: descend, drift left, then recenter.
function placeCloud(position: THREE.Vector3, travel: number) {
  const t = travel * 2;
  const stop = 0.55;
  if (t <= 1) {
    position.set(0, (2.2 - 3.1 * power3InOut(t)) * stop, 0);
  } else if (t <= 1.35) {
    const left = 1 - (1 - (t - 1) / 0.35) ** 3;
    position.set(-4.8 * left * stop, -0.9 * stop, 0);
  } else {
    const back = power3InOut((t - 1.35) / 0.65);
    position.set(-4.8 * (1 - back) * stop, (-0.9 + 0.6 * back) * stop, 0);
  }
}

function start() {
  const host = document.getElementById("mandario-litho-root");
  if (!host) throw new Error("Missing particle canvas host");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  const uniforms = {
    uOpacity: { value: 0.65 },
    uProgress: { value: 0 },
    uIntro: { value: 1 },
    uTime: { value: 0 },
    uCursor: { value: new THREE.Vector2(-10, -10) },
    uColorA: { value: new THREE.Color("#d9b892") },
    uColorD: { value: new THREE.Color("#c47a52") },
  };

  function points(first: Float32Array, second?: Float32Array, third?: Float32Array) {
    const count = first.length / 3;
    const normals = new Float32Array(first.length);
    const scales = new Float32Array(count);
    const normal = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      normal.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize().toArray(normals, i * 3);
      scales[i] = second ? 0.25 + Math.random() * 0.75 : Math.random() * 1.6;
    }
    const geometry = new THREE.BufferGeometry();
    const base = new THREE.BufferAttribute(first, 3);
    geometry.setAttribute("position", base);
    geometry.setAttribute("position2", second ? new THREE.BufferAttribute(second, 3) : base);
    geometry.setAttribute("position3", third ? new THREE.BufferAttribute(third, 3) : base);
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("scale", new THREE.BufferAttribute(scales, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: second ? uniforms : { ...uniforms, uProgress: { value: 0 } },
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    const layer = new THREE.Points(geometry, material);
    scene.add(layer);
    return layer;
  }

  function glyph(character: string, size: number) {
    const positions = sampleHanziPositions(character, 2400, size);
    if (!positions.some(Boolean)) throw new Error("Unable to sample glyph");
    return positions;
  }

  const dustPositions = new Float32Array(220 * 3);
  for (let i = 0; i < dustPositions.length; i++) dustPositions[i] = (Math.random() - 0.5) * 20;
  const dust = points(dustPositions);
  const cloud = points(glyph("汉", 8.2), glyph("学", 8.4), glyph("通", 8));
  const renderer = new THREE.WebGLRenderer({
    alpha: true, antialias: false, powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  renderer.debug.onShaderError = () => { throw new Error("Unable to compile particle shaders"); };

  let active = true;
  let disposed = false;
  let ready = false;
  let needsResize = true;
  let frame: number | null = null;
  let lastDraw: number | null = null;
  let elapsed = 0;
  let startProgress = 0, targetProgress = 0;
  let startTravel = 0, targetTravel = 0, travel = 0;
  let scrubStart = 0;

  function pause() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastDraw = null;
  }

  function syncPlayback() {
    if (!active || document.hidden || disposed) pause();
    else if (frame === null) frame = requestAnimationFrame(draw);
  }

  function resize() {
    needsResize = true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    pause();
    delete bridge.__mandarioLithoSetState;
    window.removeEventListener("pagehide", dispose);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", syncPlayback);
    canvas.removeEventListener("webglcontextlost", fail);
    for (const layer of [cloud, dust]) {
      layer.geometry.dispose();
      layer.material.dispose();
    }
    renderer.dispose();
    canvas.remove();
  }

  function fail() {
    if (disposed) return;
    dispose();
    report("failed");
  }

  function draw(now: number) {
    if (disposed || !active || document.hidden) return pause();
    frame = requestAnimationFrame(draw);
    if (lastDraw !== null && now - lastDraw < 1000 / 30 - 1) return;
    if (lastDraw !== null) elapsed += Math.min((now - lastDraw) / 1000, 0.1);
    lastDraw = now;
    try {
      if (needsResize) {
        const width = Math.max(1, window.innerWidth);
        const height = Math.max(1, window.innerHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        cloud.scale.setScalar(Math.min(1, camera.aspect / 1.25, height / 720));
        // One physical pixel per CSS pixel, like the mobile web renderer.
        renderer.setSize(width, height);
        needsResize = false;
      }

      // Match ScrollTrigger's 0.8s expo scrub without a second animation ticker.
      const t = unit((elapsed - scrubStart) / 0.8);
      const remaining = (1 - t) * 2 ** (-10 * t) + t * (1 - t) ** 6;
      uniforms.uProgress.value = targetProgress + (startProgress - targetProgress) * remaining;
      travel = targetTravel + (startTravel - targetTravel) * remaining;
      uniforms.uTime.value = elapsed;
      camera.position.z = 12 + 12 * (1 - unit(elapsed / 1.8)) ** 4;
      dust.rotation.x = dust.rotation.y = Math.PI * 1.5 * travel;
      placeCloud(cloud.position, travel);
      cloud.rotation.y = Math.sin(elapsed * 0.5) * 0.14;
      cloud.rotation.z = Math.sin(-elapsed * 0.45) * 0.1;
      renderer.render(scene, camera);
      if (!ready) {
        if (renderer.getContext().isContextLost()) return fail();
        ready = true;
        report("ready");
      }
    } catch {
      fail();
    }
  }

  bridge.__mandarioLithoSetState = (state) => {
    if (!state || !Number.isFinite(state.progress) || !Number.isFinite(state.travel) ||
        typeof state.active !== "boolean") return;
    if (state.progress !== targetProgress || state.travel !== targetTravel) {
      startProgress = uniforms.uProgress.value;
      startTravel = travel;
      targetProgress = unit(state.progress);
      targetTravel = unit(state.travel);
      scrubStart = elapsed;
    }
    active = state.active;
    syncPlayback();
  };
  canvas.addEventListener("webglcontextlost", fail);
  document.addEventListener("visibilitychange", syncPlayback);
  window.addEventListener("resize", resize);
  window.addEventListener("pagehide", dispose);
  host.appendChild(canvas);
  syncPlayback();
}

try {
  start();
} catch {
  report("failed");
}
