import { useEffect, useRef } from "react";
import { Renderer, Program, Mesh, Triangle } from "ogl"; // tiny WebGL lib that powers the wisps (same lib as Aurora.jsx - no three.js)
import { hexToRgb01 } from "../utils/color";
import "./Wisps.css"; // plain global stylesheet (NOT a CSS module)

// --
// Wisps - the drifting side-streak WebGL effect anchored under the hero graph.
//
// This started life as a "LaserFlow" effect that drew three things in one
// fragment shader: a laser BEAM, drifting volumetric FOG, and these side WISPS.
// The site's tuning collapsed the beam to a point (which in turn zeroed the fog,
// since the fog was masked by beam luminance), so on screen only the wisps ever
// rendered. All the beam/fog/mouse-tilt machinery has since been stripped out;
// what remains is just the wisp math and the compositing it flows through (intro
// fade, edge fade, dither).
// --

// ogl's Triangle geometry supplies `position` as a vec2 (a single fullscreen
// triangle in clip space), so this is a vec2 - the old three.js build used vec3.
const VERT = `
precision highp float;
attribute vec2 position;
void main(){
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;
precision mediump int;

uniform vec3 iResolution;
uniform float uWispDensity;
uniform float uFlowTime;
uniform float uOffsetX;   // shifts the wisp field horizontally
uniform float uOffsetY;   // shifts the wisp field vertically
uniform float uScale;     // uniform zoom: >1 renders the wisp field bigger
uniform float uWSpeed;
uniform float uWIntensity;
uniform vec3 uColor;
uniform float uFade;

#define EPS 1e-6
#define FLARE_HEIGHT 16.0
#define FLARE_AMOUNT 8.0
#define FLARE_EXP 2.0
#define TOP_FADE_START 0.1
#define TOP_FADE_EXP 1.0
#define R_V 225.0
#define W_BASE_X 1.5
#define W_LAYER_GAP 0.25
#define W_LANES 10
#define W_SIDE_DECAY 0.5
#define W_HALF 0.01
#define W_AA 0.15
#define W_CELL 20.0
#define W_SEG_MIN 0.01
#define W_SEG_MAX 0.55
#define W_CURVE_AMOUNT 15.0
#define W_CURVE_RANGE (FLARE_HEIGHT - 3.0)
#define W_BOTTOM_EXP 10.0
#define EDGE_X0 0.22
#define EDGE_X1 0.995
#define EDGE_X_GAMMA 1.25
#define EDGE_LUMA_T0 0.0
#define EDGE_LUMA_T1 2.0
#define DITHER_STRENGTH 1.0

    // sRGB-ish tone curve, per-pixel hash, wisp-segment gate, flare falloff.
    float g(float x){return x<=0.00031308?12.92*x:1.055*pow(x,1.0/2.4)-0.055;}
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+34.123);return fract(p.x*p.y);}
    float rGate(float x,float l){float a=smoothstep(0.0,W_AA,x),b=1.0-smoothstep(l,l+W_AA,x);return max(0.0,a*b);}
    float flareY(float y){float t=clamp(1.0-(clamp(y,0.0,FLARE_HEIGHT)/max(FLARE_HEIGHT,EPS)),0.0,1.0);return pow(t,FLARE_EXP);}

    float vWisps(vec2 uv,float topF){
    float y=uv.y,yf=(y+uFlowTime*uWSpeed)/W_CELL;
    float dRaw=clamp(uWispDensity,0.0,2.0),d=dRaw<=0.0?1.0:dRaw;
    float lanesF=floor(float(W_LANES)*min(d,1.0)+0.5);
    int lanes=int(max(1.0,lanesF));
    float sp=min(d,1.0),ep=max(d-1.0,0.0);
    float fm=flareY(max(y,0.0)),rm=clamp(1.0-(y/max(W_CURVE_RANGE,EPS)),0.0,1.0),cm=fm*rm;
    const float G=0.05; float xS=1.0+(FLARE_AMOUNT*W_CURVE_AMOUNT*G)*cm;
    float sPix=clamp(y/R_V,0.0,1.0),bGain=pow(1.0-sPix,W_BOTTOM_EXP),sum=0.0;
    for(int s=0;s<2;++s){
        float sgn=s==0?-1.0:1.0;
        for(int i=0;i<W_LANES;++i){
            if(i>=lanes) break;
            float off=W_BASE_X+float(i)*W_LAYER_GAP,xc=sgn*(off*xS);
            float dx=abs(uv.x-xc),lat=1.0-smoothstep(W_HALF,W_HALF+W_AA,dx),amp=exp(-off*W_SIDE_DECAY);
            float seed=h21(vec2(off,sgn*17.0)),yf2=yf+seed*7.0,ci=floor(yf2),fy=fract(yf2);
            float seg=mix(W_SEG_MIN,W_SEG_MAX,h21(vec2(ci,off*2.3)));
            float spR=h21(vec2(ci,off+sgn*31.0)),seg1=rGate(fy,seg)*step(spR,sp);
            if(ep>0.0){float spR2=h21(vec2(ci*3.1+7.0,off*5.3+sgn*13.0)); float f2=fract(fy+0.5); seg1+=rGate(f2,seg*0.9)*step(spR2,ep);}
            sum+=amp*lat*seg1;
        }
    }
    float span=smoothstep(-3.0,0.0,y)*(1.0-smoothstep(R_V-6.0,R_V,y));
    return uWIntensity*sum*topF*bGain*span;
}

void mainImage(out vec4 fc,in vec2 frag){
    vec2 C=iResolution.xy*.5; float invW=1.0/max(C.x,1.0);
    // Pixels > wisp-field units. Dividing by uScale shrinks the unit range the
    // canvas covers, so the same field paints across more pixels = bigger wisps.
    // The offset below is derived from the same sc, so the field's base stays put.
    vec2 sc=(512.0/iResolution.xy)*.4/max(uScale,0.001);
    vec2 uv=(frag-C)*sc,off=vec2(uOffsetX*iResolution.x*sc.x,uOffsetY*iResolution.y*sc.y);
    vec2 uvc = uv - off;
    float yPix=uvc.y;
    // Vertical fade the wisps flow through (was shared with the beam's top fade).
    float sPix=clamp(yPix/R_V,0.0,1.0),topA=pow(1.0-smoothstep(TOP_FADE_START,1.0,sPix),TOP_FADE_EXP);
    float w=vWisps(vec2(uvc.x,yPix),topA);
    float dith=(h21(frag)-0.5)*(DITHER_STRENGTH/255.0);
    float tone=g(w);
    vec3 col=tone*uColor+dith;
    float alpha=clamp(g(w*0.6)+dith*0.6,0.0,1.0);
    // Horizontal edge fade, lifted where the wisps are bright so they don't clip.
    float nxE=abs((frag.x-C.x)*invW),xF=pow(clamp(1.0-smoothstep(EDGE_X0,EDGE_X1,nxE),0.0,1.0),EDGE_X_GAMMA);
    float scene=max(0.0,w)*0.5,hi=smoothstep(EDGE_LUMA_T0,EDGE_LUMA_T1,scene);
    float eM=mix(xF,1.0,hi);
    col*=eM; alpha*=eM;
    col*=uFade; alpha*=uFade;
    fc=vec4(col,alpha);
}

void main(){
  vec4 fc;
  mainImage(fc, gl_FragCoord.xy);
  gl_FragColor = fc;
}
`;

// Props trimmed to what the wisps actually use. `horizontalOffset` /
// `verticalOffset` position the wisp field within the canvas.
const Wisps = ({
  className,
  style,
  wispDensity = 1,
  dpr, // device-pixel-ratio override (else auto from screen)
  horizontalOffset = 0.1,
  verticalOffset = 100,
  wispScale = 1, // uniform zoom on the whole field (1 = original size)
  wispSpeed = 15.0,
  wispIntensity = 5.0,
  color = "#FF79C6",
}) => {
  // WebGL objects and fast-changing per-frame scratch values live in refs, not
  // state - none of them should trigger a React re-render; the loop mutates them
  // directly ~60×/sec. React only manages the one wrapper <div>.
  const mountRef = useRef(null); // the container <div> we attach the canvas to
  const rendererRef = useRef(null); // the ogl Renderer instance
  const uniformsRef = useRef(null); // the shader-uniforms object (shared with 2nd effect)
  const hasFadedRef = useRef(false); // true once the initial fade-in has completed
  const baseDprRef = useRef(1); // the "ideal" pixel ratio for this device
  const currentDprRef = useRef(1); // the ACTIVE ratio (adaptively lowered under load)
  const lastSizeRef = useRef({ width: 0, height: 0, dpr: 0 }); // last size we set (skip redundant resizes)
  const fpsSamplesRef = useRef([]); // recent frame-rate samples, for the adaptive-quality check
  const lastFpsCheckRef = useRef(performance.now());
  const emaDtRef = useRef(16.7); // smoothed frame time (exponential moving average)
  const pausedRef = useRef(false); // true when tab hidden / context lost
  const inViewRef = useRef(true); // true when the element is on-screen

  // MAIN SETUP EFFECT: builds the ogl WebGL scene and starts the render loop.
  // Runs once after mount (deps [dpr]); its cleanup tears everything down.
  useEffect(() => {
    const mount = mountRef.current;
    // Pixel ratio: the `dpr` prop if given, else the screen's, capped at 1.5. This is
    // a heavy full-screen fragment shader (a ~20-iteration loop per pixel), so pixel
    // count dominates its cost - and because the wisps are a soft, diffuse glow, 1.5×
    // is visually indistinguishable from 2× while doing ~44% less fragment work on
    // retina displays. The adaptive-quality loop can still drop it further under load.
    baseDprRef.current = Math.min(dpr ?? (window.devicePixelRatio || 1), 1.5);
    currentDprRef.current = baseDprRef.current;
    // alpha:true makes the canvas transparent so the page shows through; the rest
    // of the flags disable features we don't need (depth, stencil, antialias) for speed.
    // premultipliedAlpha:false + the straight-alpha SRC_ALPHA/ONE_MINUS_SRC_ALPHA
    // blend (set on the Program below) reproduce three's old NormalBlending output.
    const renderer = new Renderer({
      dpr: currentDprRef.current,
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    rendererRef.current = renderer;
    const gl = renderer.gl; // the raw WebGL context ogl owns
    gl.clearColor(0, 0, 0, 0); // transparent clear (alpha 0)
    const canvas = gl.canvas;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    mount.appendChild(canvas);

    // The classic "fullscreen shader" setup: ONE big triangle that covers the whole
    // clip-space square, so the fragment shader runs for every pixel. There's no real
    // 3D scene and no camera - just a canvas for the shader to paint. ogl's Triangle
    // is exactly that fullscreen triangle; we drop its uv (the shader uses gl_FragCoord).
    const geometry = new Triangle(gl);
    if (geometry.attributes.uv) delete geometry.attributes.uv;

    // UNIFORMS: the bridge from JS > GPU. The loop updates uFlowTime/uFade every
    // frame; the second useEffect updates the tuning ones when props change. vec3s
    // are plain [x,y,z] arrays in ogl (three used Vector3 objects).
    const uniforms = {
      iResolution: { value: [1, 1, 1] },
      uWispDensity: { value: wispDensity },
      uFlowTime: { value: 0 },
      uOffsetX: { value: horizontalOffset },
      uOffsetY: { value: verticalOffset },
      uScale: { value: wispScale },
      uWSpeed: { value: wispSpeed },
      uWIntensity: { value: wispIntensity },
      uColor: { value: [1, 1, 1] },
      uFade: { value: hasFadedRef.current ? 1 : 0 },
    };
    uniformsRef.current = uniforms;

    // Program = ogl's compiled GLSL (our VERT/FRAG verbatim). transparent enables
    // alpha blending; depthTest/depthWrite off + no cullFace so the fullscreen
    // triangle always draws.
    const program = new Program(gl, {
      vertex: VERT,
      fragment: FRAG,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      cullFace: false,
    });

    const mesh = new Mesh(gl, { geometry, program });

    const startTime = performance.now(); // baseline for elapsed flow time (was THREE.Clock)
    let prevTime = 0; // last frame's elapsed time (for dt)
    let fade = hasFadedRef.current ? 1 : 0; // 0>1 intro fade progress

    // Resize handler: reads the container's size, tells the renderer + iResolution.
    const setSizeNow = (force = false) => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      const pr = currentDprRef.current;
      const last = lastSizeRef.current;
      if (
        !force &&
        last.width > 1 &&
        last.height > 1 &&
        Math.abs(w - last.width) <= 0.5 &&
        Math.abs(h - last.height) <= 0.5 &&
        Math.abs(pr - last.dpr) <= 0.01
      )
        return;
      lastSizeRef.current = { width: w, height: h, dpr: pr };
      renderer.dpr = pr;
      renderer.setSize(w, h); // sizes the drawing buffer to w*pr × h*pr
      // ogl.setSize writes px dimensions onto canvas.style; re-assert 100% so the
      // canvas stays fluid inside its container (matches the old three behavior).
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      uniforms.iResolution.value[0] = w * pr;
      uniforms.iResolution.value[1] = h * pr;
      uniforms.iResolution.value[2] = pr;
      if (!pausedRef.current) renderer.render({ scene: mesh });
    };

    // Throttle resizes to one per animation frame.
    let resizeRaf = 0;
    const scheduleResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => setSizeNow());
    };

    // If mount has no size yet (layout not done), keep retrying until we get real
    // dimensions - this is the main cause of "never appears". Capped at ~1s.
    let initAttempts = 0;
    const tryInit = () => {
      if (mount.clientWidth > 0 && mount.clientHeight > 0) {
        setSizeNow(true);
      } else if (initAttempts < 60) {
        initAttempts++;
        requestAnimationFrame(tryInit);
      }
    };
    tryInit();

    const ro = new ResizeObserver(scheduleResize);
    ro.observe(mount);

    // inViewRef must start false and only become true once the IO confirms
    // visibility (see full version's note on the off-screen race).
    inViewRef.current = false;
    const io = new IntersectionObserver(
      (entries) => {
        const isVisible = entries[0]?.isIntersecting ?? false;
        inViewRef.current = isVisible;
        if (isVisible && lastSizeRef.current.width <= 1) setSizeNow(true);
      },
      { root: null, threshold: 0 },
    );
    io.observe(mount);
    const ioFallback = setTimeout(() => {
      if (!inViewRef.current) inViewRef.current = true;
    }, 200);
    const onVis = () => {
      pausedRef.current = document.hidden;
    };
    document.addEventListener("visibilitychange", onVis, { passive: true });

    // REDUCED MOTION. Every other canvas on the site honours this setting
    // (NodeCanvas, Aurora, AsciiHalo, PricingGraph, ProductsGears); Wisps was
    // the lone holdout, which is exactly why the hero sat at ~12 FPS under
    // `reduce` while every other section recovered to 60 - 2026-09-19 audit
    // §4.2. A user who asked their OS for less motion was still getting a
    // full-rate WebGL animation in the first thing they see.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // WebGL contexts can be "lost" (GPU reset, tab backgrounded). Pause on loss and
    // resume + resize on restore so the wisps recover instead of freezing.
    const onCtxLost = (e) => {
      e.preventDefault();
      pausedRef.current = true;
    };
    const onCtxRestored = () => {
      pausedRef.current = false;
      scheduleResize();
    };
    canvas.addEventListener("webglcontextlost", onCtxLost, false);
    canvas.addEventListener("webglcontextrestored", onCtxRestored, false);

    let raf = 0;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    let lastDprChangeRef = 0;

    // ADAPTIVE QUALITY: every ~750ms, check average FPS and lower/raise the pixel
    // ratio to keep the wisps smooth on weak GPUs. 2s cooldown stops oscillation.
    const adjustDprIfNeeded = (now) => {
      const elapsed = now - lastFpsCheckRef.current;
      if (elapsed < 750) return;
      const samples = fpsSamplesRef.current;
      if (samples.length === 0) {
        lastFpsCheckRef.current = now;
        return;
      }
      const avgFps = samples.reduce((a, b) => a + b, 0) / samples.length;
      let next = currentDprRef.current;
      const base = baseDprRef.current;
      if (avgFps < 50) next = clamp(currentDprRef.current * 0.85, 0.6, base);
      else if (avgFps > 58 && currentDprRef.current < base)
        next = clamp(currentDprRef.current * 1.1, 0.6, base);
      if (
        Math.abs(next - currentDprRef.current) > 0.01 &&
        now - lastDprChangeRef > 2000
      ) {
        currentDprRef.current = next;
        lastDprChangeRef = now;
        setSizeNow();
      }
      fpsSamplesRef.current = [];
      lastFpsCheckRef.current = now;
    };

    // THE RENDER LOOP. Re-schedules itself ~60×/sec; early-returns when paused or
    // off-screen. Advances the flow clock, ramps the one-time intro fade, draws.
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (pausedRef.current || !inViewRef.current) return;
      const t = (performance.now() - startTime) / 1000; // elapsed seconds (was clock.getElapsedTime)
      const dt = Math.max(0, t - prevTime);
      prevTime = t;
      const dtMs = dt * 1000;
      emaDtRef.current = emaDtRef.current * 0.9 + dtMs * 0.1;
      fpsSamplesRef.current.push(1000 / Math.max(1, emaDtRef.current));
      const cdt = Math.min(0.033, Math.max(0.001, dt)); // clamped dt (guards tab-switch gaps)
      uniforms.uFlowTime.value += cdt; // advance the wisp flow
      // One-time intro fade-in: ramp uFade 0>1 over ~1s, then latch it.
      if (!hasFadedRef.current) {
        fade = Math.min(1, fade + cdt / 1.0);
        uniforms.uFade.value = fade;
        if (fade >= 1) hasFadedRef.current = true;
      }
      // Under `reduce`: latch the intro fade to full so the frozen image is the
      // finished glow rather than the first 16ms of a 1s ramp, draw that single
      // frame, then cancel the frame we just scheduled and hold it. No adaptive
      // -quality pass either - with the loop stopped there is no cost left to
      // tune. Same shape as Aurora.jsx's reduced-motion branch.
      if (reducedMotion.matches) {
        uniforms.uFade.value = 1;
        hasFadedRef.current = true;
        renderer.render({ scene: mesh });
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      renderer.render({ scene: mesh });
      adjustDprIfNeeded(performance.now());
    };
    animate();

    // Live setting: if the user turns reduced motion OFF mid-session, resume.
    // The `!raf` guard is what stops a second loop stacking on a running one.
    const onMotionChange = () => {
      if (!raf) animate();
    };
    reducedMotion.addEventListener("change", onMotionChange);

    // CLEANUP: cancel the loop, clear timers, disconnect observers, remove
    // listeners, and DISPOSE the GPU resources (WebGL memory isn't GC'd).
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(ioFallback);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reducedMotion.removeEventListener("change", onMotionChange);
      canvas.removeEventListener("webglcontextlost", onCtxLost);
      canvas.removeEventListener("webglcontextrestored", onCtxRestored);
      // Free GPU resources (WebGL memory isn't GC'd). ogl objects expose remove();
      // then explicitly drop the context (browsers cap how many can exist at once).
      geometry.remove?.();
      program.remove?.();
      if (mount.contains(canvas)) mount.removeChild(canvas);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // deps [dpr] only: rebuilding the WebGL context is expensive, so tuning props
    // are handled cheaply by the SECOND effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dpr]);

  // PROP-SYNC EFFECT: poke changed tuning props straight into the live uniforms,
  // updating the running shader WITHOUT rebuilding the renderer.
  useEffect(() => {
    const uniforms = uniformsRef.current;
    if (!uniforms) return;
    uniforms.uWispDensity.value = wispDensity;
    uniforms.uOffsetX.value = horizontalOffset;
    uniforms.uOffsetY.value = verticalOffset;
    uniforms.uScale.value = wispScale;
    uniforms.uWSpeed.value = wispSpeed;
    uniforms.uWIntensity.value = wispIntensity;
    const { r, g, b } = hexToRgb01(color || "#FFFFFF");
    uniforms.uColor.value[0] = r;
    uniforms.uColor.value[1] = g;
    uniforms.uColor.value[2] = b;
  }, [
    wispDensity,
    horizontalOffset,
    verticalOffset,
    wispScale,
    wispSpeed,
    wispIntensity,
    color,
  ]);

  // The ONLY React-rendered element: an empty wrapper <div> the effect appends the
  // WebGL <canvas> into.
  return (
    <div
      ref={mountRef}
      className={`wisps-container ${className || ""}`}
      style={style}
    />
  );
};

export default Wisps;
