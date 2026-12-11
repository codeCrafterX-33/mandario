"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { optionalParticleRenderer } from "@/lib/optional-particle-renderer";

const motionPreference = "(prefers-reduced-motion: reduce)";
function subscribeMotion(notify: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener("change", notify);
  return () => preference.removeEventListener("change", notify);
}
const readMotion = () => window.matchMedia(motionPreference).matches;
const serverMotion = () => true;

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 position2;
  attribute vec3 position3;
  attribute float scale;

  uniform float uProgress;
  uniform float uIntro;
  uniform float uTime;
  uniform vec2 uCursor;
  uniform vec3 uColorA;
  uniform vec3 uColorD;

  varying float vScale;
  varying float vZ;
  varying float vVawe;
  varying vec3 vColor;

  void main() {
    float progress = uProgress * 1.999;
    float f = fract(progress);

    vec3 posA = mix(position, position2, step(1.0, progress));
    vec3 posB = mix(position2, position3, step(1.0, progress));
    vec3 mixed = mix(posA, posB, smoothstep(0.01, 0.99, f));

    float vawe = sin(smoothstep(0.1, 0.95, f) * 3.14159265);
    vawe = vawe * vawe * vawe;

    vec3 pos = mixed * (1.0 + vawe * 4.0);
    vec4 world = modelMatrix * vec4(pos, 1.0);
    world.xyz += normalize(normal) * vawe * 5.0 * scale;

    float sf = scale * 2.0 - 1.0;
    float off = scale * 10.0;
    float intensity = (0.04 + vawe * 0.16) * sf;
    world.x += sin(uTime * scale + off) * intensity;
    world.y += cos(uTime * scale + off) * intensity;

    vec2 diff = world.xy - uCursor;
    float near = 1.0 - smoothstep(0.0, 3.8, length(diff));
    world.xyz += normalize(vec3(diff, 1.0)) * near * (0.45 + vawe);

    float size = clamp(5.5 * scale, 2.0, 5.5);
    gl_PointSize = 1.4 * (size + (sin(uTime * 4.0 + off) * 0.5 + 0.5) * 1.6 * sf - 1.2 * vawe * sf) + near * 10.0;

    float colorMix = clamp(sin(world.x * 0.45 + world.y * 0.35 + uTime * 0.6) * 0.5 + 0.5, 0.0, 1.0);
    vColor = mix(uColorD, uColorA, colorMix);
    vScale = scale;
    vZ = world.z;
    vVawe = vawe;

    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIntro;
  uniform float uOpacity;

  varying float vScale;
  varying float vZ;
  varying float vVawe;
  varying vec3 vColor;

  void main() {
    float strength = smoothstep(0.68, 0.82, 1.0 - 2.0 * distance(gl_PointCoord, vec2(0.5)));
    if (strength <= 0.001) discard;

    float a = vScale * uIntro * uOpacity;
    a *= (1.0 - smoothstep(1.0, -3.0, vZ) * 0.8) * (1.0 - vVawe * 0.3);

    gl_FragColor = vec4(vColor * strength, a);
  }
`;

function sampleHanziPositions(char: string, count: number, worldSize: number): Float32Array {
  const size = 256;
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext("2d");

  const out = new Float32Array(count * 3);
  if (!ctx) return out;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(size * 0.78)}px "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
  ctx.fillText(char, size / 2, size / 2 + 6);

  const { data } = ctx.getImageData(0, 0, size, size);
  const candidates: number[] = [];
  const weights: number[] = [];
  let minX = size;
  let maxX = 0;
  let minY = size;
  let maxY = 0;

  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const idx = y * size + x;
      const lum = data[idx * 4];
      if (lum > 40) {
        const isEdge =
          data[(idx - 1) * 4] <= 40 ||
          data[(idx + 1) * 4] <= 40 ||
          data[(idx - size) * 4] <= 40 ||
          data[(idx + size) * 4] <= 40;
        candidates.push(idx);
        weights.push(isEdge ? 4.0 : 1.0);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (candidates.length === 0) return out;

  const cdf = new Float64Array(candidates.length);
  let totalWeight = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    totalWeight += weights[i];
    cdf[i] = totalWeight;
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const scale = worldSize / span;

  for (let n = 0; n < count; n += 1) {
    const target = Math.random() * totalWeight;
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const idx = candidates[lo];
    const px = (idx % size) + (Math.random() - 0.5);
    const py = Math.floor(idx / size) + (Math.random() - 0.5);
    out[n * 3] = (px - cx) * scale;
    out[n * 3 + 1] = -(py - cy) * scale;
    out[n * 3 + 2] = (Math.random() - 0.5) * 0.45;
  }

  return out;
}

type LithoParticleCanvasProps = {
  rootRef: React.RefObject<HTMLDivElement | null>;
  chars?: [string, string, string];
  scrollMode?: "landing" | "catalog";
};

export function LithoParticleCanvas({
  rootRef,
  chars = ["汉", "学", "通"],
  scrollMode = "landing",
}: LithoParticleCanvasProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [char1, char2, char3] = chars;
  const prefersReducedMotion = useSyncExternalStore(subscribeMotion, readMotion, serverMotion);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    document.body.classList.add("litho-active");
    const staticCleanup = () => { document.body.classList.remove("litho-active"); };

    const width = window.innerWidth;
    const height = window.innerHeight;
    const isMobile = width <= 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.5);
    const particleCount = isMobile ? 2400 : 10000;

    const renderer = optionalParticleRenderer(prefersReducedMotion, () => new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: "low-power",
    }));
    if (!renderer) return staticCleanup;
    gsap.registerPlugin(ScrollTrigger);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.domElement.className = "litho-canvas";
    host.appendChild(renderer.domElement);
    host.dataset.animated = "true";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 200);
    camera.position.set(0, 0, prefersReducedMotion ? 12 : 24);

    const sharedUniforms = {
      uOpacity: { value: isMobile ? 0.65 : 0.95 },
      uProgress: { value: 0 },
      uIntro: { value: 1 },
      uTime: { value: 0 },
      uCursor: { value: new THREE.Vector2(-10, -10) },
      uColorA: { value: new THREE.Color("#d9b892") },
      uColorD: { value: new THREE.Color("#c47a52") },
    };

    // Raycast plane (only queried on pointermove, not every frame)
    const raycaster = new THREE.Raycaster();
    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitPlane.position.z = 1;
    scene.add(hitPlane);

    // Lightweight background dust (220 points)
    const dustCount = 220;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    const dustNormal = new Float32Array(dustCount * 3);
    const dustScale = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i += 1) {
      dustPos[i * 3] = (Math.random() - 0.5) * 20;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 20;
      const nv = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).normalize();
      dustNormal[i * 3] = nv.x;
      dustNormal[i * 3 + 1] = nv.y;
      dustNormal[i * 3 + 2] = nv.z;
      dustScale[i] = Math.random() * 1.6;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("position2", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("position3", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("normal", new THREE.BufferAttribute(dustNormal, 3));
    dustGeo.setAttribute("scale", new THREE.BufferAttribute(dustScale, 1));

    const dustMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: { ...sharedUniforms, uProgress: { value: 0 } },
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Sample Mandarin characters instantly on a 256x256 canvas (<10ms)
    const pos1 = sampleHanziPositions(char1, particleCount, 8.2);
    for (let n = particleCount - 1; n >= 1; n -= 1) {
      const i = Math.floor(Math.random() * n);
      for (let k = 0; k < 3; k += 1) {
        const tmp = pos1[n * 3 + k];
        pos1[n * 3 + k] = pos1[i * 3 + k];
        pos1[i * 3 + k] = tmp;
      }
    }
    const pos2 = sampleHanziPositions(char2, particleCount, 8.4);
    const pos3 = sampleHanziPositions(char3, particleCount, 8.0);

    const normals = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i += 1) {
      const nv = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).normalize();
      normals[i * 3] = nv.x;
      normals[i * 3 + 1] = nv.y;
      normals[i * 3 + 2] = nv.z;
      scales[i] = 0.25 + Math.random() * 0.75;
    }

    const cloudGeo = new THREE.BufferGeometry();
    cloudGeo.setAttribute("position", new THREE.BufferAttribute(pos1, 3));
    cloudGeo.setAttribute("position2", new THREE.BufferAttribute(pos2, 3));
    cloudGeo.setAttribute("position3", new THREE.BufferAttribute(pos3, 3));
    cloudGeo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    cloudGeo.setAttribute("scale", new THREE.BufferAttribute(scales, 1));

    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });

    const cloud = new THREE.Points(cloudGeo, cloudMat);
    const stopScale = isMobile ? 0.55 : 1;
    cloud.position.set(0, 2.2 * stopScale, 0);
    scene.add(cloud);

    const pointerNdc = new THREE.Vector2(0, 0);
    const rayHit = new THREE.Vector3(-10, -10, 1);

    const onPointerMove = (e: PointerEvent) => {
      if (isMobile) return;
      pointerNdc.x = (2 * e.clientX) / window.innerWidth - 1;
      pointerNdc.y = (-2 * e.clientY) / window.innerHeight + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(hitPlane);
      if (hits[0]) {
        rayHit.copy(hits[0].point);
      }
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.5);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // Throttled render loop (~40fps cap) + pauses when tab is hidden
    let rafId = 0;
    let cancelled = false;
    let lastRenderTime = 0;
    const minFrameMs = isMobile ? 1000 / 30 - 1 : 25;
    const clock = new THREE.Clock();

    const animate = (now: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden || now - lastRenderTime < minFrameMs) {
        return;
      }
      lastRenderTime = now;

      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;
      sharedUniforms.uTime.value = elapsed;

      camera.position.x += (pointerNdc.x * 2.5 - camera.position.x) * Math.min(dt * 4, 1);
      camera.position.y += (pointerNdc.y * 2.5 - camera.position.y) * Math.min(dt * 4, 1);
      camera.lookAt(0, 0, 0);

      sharedUniforms.uCursor.value.x +=
        (rayHit.x - sharedUniforms.uCursor.value.x) * Math.min(dt * 5, 1);
      sharedUniforms.uCursor.value.y +=
        (rayHit.y - sharedUniforms.uCursor.value.y) * Math.min(dt * 5, 1);

      cloud.rotation.y = Math.sin(elapsed * 0.5) * 0.14;
      cloud.rotation.z = Math.sin(-elapsed * 0.45) * 0.1;
      const fitScale = Math.min(1, camera.aspect / 1.25, window.innerHeight / 720);
      cloud.scale.setScalar(fitScale);

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    // GSAP entrance & scroll morphing (track only local tweens/triggers)
    const ownedAnimations: Array<gsap.core.Tween | gsap.core.Timeline> = [];

    if (!prefersReducedMotion) {
      ownedAnimations.push(gsap.to(camera.position, { z: 12, duration: 1.8, ease: "power3.out" }));
    }

    ownedAnimations.push(
      gsap.to(dustPoints.rotation, {
        x: Math.PI * 1.5,
        y: Math.PI * 1.5,
        ease: "none",
        scrollTrigger: {
          trigger: rootRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: prefersReducedMotion ? false : 0.8,
        },
      }),
    );

    if (scrollMode === "landing") {
      const sectionH = window.innerHeight * (isMobile ? 1.3 : 1.5);
      ownedAnimations.push(
        gsap.to(sharedUniforms.uProgress, {
          value: 1,
          ease: "none",
          scrollTrigger: {
            trigger: "#content",
            scrub: prefersReducedMotion ? false : 0.8,
            start: "top top",
            end: `+=${sectionH * 2}`,
          },
        }),
      );

      const pathTl = gsap.timeline({
        scrollTrigger: {
          trigger: "#content",
          scrub: prefersReducedMotion ? false : 0.8,
          start: "top top",
          end: `+=${(sectionH * 2 * 7) / 6}`,
        },
      });
      pathTl
        .to(cloud.position, {
          x: 0,
          y: -0.9 * stopScale,
          z: 0,
          duration: 1,
          ease: "power3.inOut",
        })
        .to(cloud.position, {
          x: prefersReducedMotion ? 0 : -4.8 * stopScale,
          duration: 0.35,
          ease: "power2.out",
        })
        .to(cloud.position, {
          x: 0,
          y: -0.3 * stopScale,
          z: 0,
          duration: 0.65,
          ease: "power3.inOut",
        });
      ownedAnimations.push(pathTl);
    } else {
      ownedAnimations.push(
        gsap.to(sharedUniforms.uProgress, {
          value: 1,
          ease: "none",
          scrollTrigger: {
            trigger: rootRef.current,
            scrub: prefersReducedMotion ? false : 0.8,
            start: "top top",
            end: "bottom bottom",
          },
        }),
      );

      ownedAnimations.push(
        gsap.to(cloud.position, {
          x: 3.2 * stopScale,
          y: 0.4 * stopScale,
          z: 0,
          ease: "power2.out",
          scrollTrigger: {
            trigger: rootRef.current,
            scrub: prefersReducedMotion ? false : 0.8,
            start: "top top",
            end: `+=${height}`,
          },
        }),
      );

      ownedAnimations.push(
        gsap.to(sharedUniforms.uOpacity, {
          value: isMobile ? 0.25 : 0.35,
          ease: "none",
          scrollTrigger: {
            trigger: rootRef.current,
            scrub: prefersReducedMotion ? false : 0.8,
            start: "top top",
            end: `+=${height}`,
          },
        }),
      );
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      delete host.dataset.animated;
      staticCleanup();
      ownedAnimations.forEach((anim) => {
        anim.scrollTrigger?.kill();
        anim.kill();
      });
      hitPlane.geometry.dispose();
      hitPlane.material.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [char1, char2, char3, rootRef, scrollMode, prefersReducedMotion]);

  return <div ref={canvasHostRef} className="litho-particles" aria-hidden="true">
    <span className="litho-static-character" lang="zh-CN">{char1}</span>
  </div>;
}
