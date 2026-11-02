// --
// Aurora.jsx - a WebGL "northern lights" backdrop rendered on a full-container
// canvas. It uses `ogl` (a tiny WebGL library) to run two GPU shader programs
// that paint an animated aurora gradient.
//
// For a React learner, the important shape here is: React owns a single <div>,
// and inside a useEffect we hand that div over to a NON-React imperative library
// (ogl) that creates its own <canvas> and animation loop. React basically steps
// out of the way and just provides the mount point + lifecycle (setup/teardown).
// The two big backtick strings below (VERT/FRAG) are GLSL - code that runs on the
// GPU, not JavaScript. You don't need to read the GLSL to follow the React parts.
// --

import { Renderer, Program, Mesh, Color, Triangle } from 'ogl'
import { useEffect, useRef } from 'react'

import './Aurora.css' // plain global stylesheet (not a CSS module) for .aurora-container

// VERT = the VERTEX shader (GLSL source as a template-literal string). Its job is
// trivial here: it just places the corners of a full-screen triangle. All the
// visual work happens in the fragment shader below.
const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`

// FRAG = the FRAGMENT (pixel) shader. It runs once PER PIXEL on the GPU and
// decides that pixel's colour. Conceptually it:
//   1. builds a horizontal colour ramp across the three `uColorStops`,
//   2. uses simplex noise (snoise) driven by uTime to make a wavy "curtain" edge,
//   3. fades the aurora in above that edge (smoothstep) and outputs colour+alpha.
// `uniform`s are inputs we set from JavaScript each frame (uTime, uAmplitude…).
// The COLOR_RAMP macro just linearly interpolates (mix) between adjacent stops.
// You can treat this whole block as a black box configured by the uniforms.
const FRAG = `#version 300 es
precision highp float;

uniform float uTime;
uniform float uAmplitude;
uniform float uNoiseFreq;
uniform vec3 uColorStops[3];
uniform vec2 uResolution;
uniform float uBlend;

out vec4 fragColor;

vec3 permute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

float snoise(vec2 v){
  const vec4 C = vec4(
      0.211324865405187, 0.366025403784439,
      -0.577350269189626, 0.024390243902439
  );
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);

  vec3 p = permute(
      permute(i.y + vec3(0.0, i1.y, 1.0))
    + i.x + vec3(0.0, i1.x, 1.0)
  );

  vec3 m = max(
      0.5 - vec3(
          dot(x0, x0),
          dot(x12.xy, x12.xy),
          dot(x12.zw, x12.zw)
      ),
      0.0
  );
  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);

  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

struct ColorStop {
  vec3 color;
  float position;
};

#define COLOR_RAMP(colors, factor, finalColor) {              \\
  int index = 0;                                            \\
  for (int i = 0; i < 2; i++) {                               \\
     ColorStop currentColor = colors[i];                    \\
     bool isInBetween = currentColor.position <= factor;    \\
     index = int(mix(float(index), float(i), float(isInBetween))); \\
  }                                                         \\
  ColorStop currentColor = colors[index];                   \\
  ColorStop nextColor = colors[index + 1];                  \\
  float range = nextColor.position - currentColor.position; \\
  float lerpFactor = (factor - currentColor.position) / range; \\
  finalColor = mix(currentColor.color, nextColor.color, lerpFactor); \\
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  ColorStop colors[3];
  colors[0] = ColorStop(uColorStops[0], 0.0);
  colors[1] = ColorStop(uColorStops[1], 0.5);
  colors[2] = ColorStop(uColorStops[2], 1.0);

  vec3 rampColor;
  COLOR_RAMP(colors, uv.x, rampColor);

  float height = snoise(vec2(uv.x * uNoiseFreq + uTime * 0.1, uTime * 0.25)) * 0.5 * uAmplitude;
  height = exp(height);
  height = (uv.y * 2.0 - height + 0.2);
  float intensity = 0.6 * height;

  float midPoint = 0.20;
  float auroraAlpha = smoothstep(midPoint - uBlend * 0.5, midPoint + uBlend * 0.5, intensity);

  vec3 auroraColor = intensity * rampColor;

  fragColor = vec4(auroraColor * auroraAlpha, auroraAlpha);
}
`

export default function Aurora(props) {
  // Destructure props WITH DEFAULTS: if the parent doesn't pass `amplitude`, it
  // defaults to 1.0, etc. These defaults are used for the initial GPU setup.
  const { colorStops = ['#5227FF', '#7cff67', '#5227FF'], amplitude = 1.0, blend = 0.5, noiseFreq = 2.0 } = props

  // propsRef holds the LATEST props in a ref. WHY: the animation loop below is
  // created once inside useEffect and captures variables from that one render. If
  // it read `props` directly it'd be frozen at the first render's values forever.
  // By stashing props in a ref and updating ref.current every render, the loop can
  // always read the freshest props (propsRef.current) WITHOUT us re-creating the
  // whole WebGL context every time a prop changes. This next line runs on every
  // render, keeping the ref current.
  const propsRef = useRef(props)
  propsRef.current = props

  // A ref for the container <div> so the effect can attach the WebGL canvas to it.
  const containerRef = useRef(null)

  // The big setup effect. Everything WebGL happens here (after mount), and the
  // returned cleanup tears it all down. See the dependency array at the very
  // bottom for when it re-runs.
  useEffect(() => {
    const ctn = containerRef.current
    if (!ctn) return // container not mounted yet > bail

    // Create the ogl renderer (which owns a WebGL context + a <canvas>).
    // alpha/premultipliedAlpha let the canvas be see-through so page content shows
    // behind the aurora; antialias smooths edges.
    const renderer = new Renderer({
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    })
    const gl = renderer.gl // the raw WebGL context
    gl.clearColor(0, 0, 0, 0) // clear to fully transparent each frame
    gl.enable(gl.BLEND) // turn on alpha blending
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) // premultiplied-alpha blend mode
    gl.canvas.style.backgroundColor = 'transparent'

    // Declared with `let` (not const) and assigned later - the resize handler
    // below closes over it, and it isn't created until after we know the size.
    let program

    // Keeps the drawing buffer + shader resolution uniform matched to the
    // container's current pixel size. Called on mount and whenever the container
    // resizes (see ResizeObserver below).
    function resize() {
      if (!ctn) return
      const width = ctn.offsetWidth
      const height = ctn.offsetHeight
      renderer.setSize(width, height)
      // Only update the shader's resolution uniform once the program exists.
      if (program) {
        program.uniforms.uResolution.value = [width, height]
      }
    }
    // Observe the container, not just the window - the container can resize
    // without a window resize (CSS hot-reload, layout shifts above it).
    // ResizeObserver is a browser API that fires our `resize` whenever the
    // element's box changes size.
    const ro = new ResizeObserver(resize)
    ro.observe(ctn)

    // A single full-screen triangle is the cheapest way to cover the viewport for
    // a fragment shader. We delete its uv attribute because this shader computes
    // its own coordinates from gl_FragCoord instead.
    const geometry = new Triangle(gl)
    if (geometry.attributes.uv) {
      delete geometry.attributes.uv
    }

    // Convert each hex colour stop into an [r,g,b] float triple the shader wants.
    // .map() transforms the array of hex strings > array of number triples.
    const colorStopsArray = colorStops.map((hex) => {
      const c = new Color(hex)
      return [c.r, c.g, c.b]
    })

    // Build the shader Program: combine vertex+fragment source and declare the
    // `uniforms` (JS>GPU inputs). We seed them with the initial prop values; the
    // animation loop will overwrite them each frame.
    program = new Program(gl, {
      vertex: VERT,
      fragment: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAmplitude: { value: amplitude },
        uColorStops: { value: colorStopsArray },
        uResolution: { value: [ctn.offsetWidth, ctn.offsetHeight] },
        uBlend: { value: blend },
        uNoiseFreq: { value: noiseFreq },
      },
    })

    // A Mesh binds geometry + program together into something drawable, then we
    // physically insert the WebGL <canvas> into our React-owned container div.
    const mesh = new Mesh(gl, { geometry, program })
    ctn.appendChild(gl.canvas)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    // animateId holds the current requestAnimationFrame id (0 = not looping). It's
    // a plain closure variable, not a ref, because it only lives inside this effect.
    let animateId = 0
    let inView = true // whether the container is currently on-screen

    // -- The render loop --
    // `update` is called ~60×/sec by requestAnimationFrame with a timestamp `t`.
    // FIRST LINE re-schedules itself immediately, so it keeps looping until
    // something calls cancelAnimationFrame(animateId).
    const update = (t) => {
      animateId = requestAnimationFrame(update)
      // Read the freshest props from the ref (see propsRef note above). `time`
      // defaults to a value derived from the frame timestamp if not supplied.
      const { time = t * 0.01, speed = 1.0 } = propsRef.current
      // Push the current values into the GPU uniforms for THIS frame. `??` is the
      // NULLISH COALESCING operator: use propsRef value unless it's null/undefined,
      // in which case fall back to the initial default. (Differs from `||` in that
      // 0 is kept, not treated as "missing".)
      program.uniforms.uTime.value = time * speed * 0.1
      program.uniforms.uAmplitude.value = propsRef.current.amplitude ?? 1.0
      program.uniforms.uBlend.value = propsRef.current.blend ?? blend
      program.uniforms.uNoiseFreq.value = propsRef.current.noiseFreq ?? noiseFreq
      const stops = propsRef.current.colorStops ?? colorStops
      program.uniforms.uColorStops.value = stops.map((hex) => {
        const c = new Color(hex)
        return [c.r, c.g, c.b]
      })
      // Actually draw the frame to the canvas.
      renderer.render({ scene: mesh })
      // Reduced motion: draw one frame so the backdrop exists, then hold still.
      // We cancel our own just-scheduled next frame, freezing on this image.
      if (reducedMotion.matches) {
        cancelAnimationFrame(animateId)
        animateId = 0
      }
    }

    // start(): begin the loop, but only if it isn't already running (the `!animateId`
    // guard prevents stacking multiple parallel loops).
    const start = () => {
      if (!animateId) animateId = requestAnimationFrame(update)
    }
    // stop(): cancel the pending frame and mark the loop as stopped.
    const stop = () => {
      cancelAnimationFrame(animateId)
      animateId = 0
    }

    // Pause rendering when the aurora scrolls off-screen (saves GPU/battery), and
    // resume when it comes back. `([entry]) =>` DESTRUCTURES the first entry out of
    // the observer's array argument.
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      if (inView) start()
      else stop()
    })
    io.observe(ctn)

    // If the user turns reduced-motion OFF while the section is visible, restart
    // the loop so animation resumes.
    const onMotionChange = () => {
      if (inView) start()
    }
    reducedMotion.addEventListener('change', onMotionChange)

    // Kick things off: size correctly, then start the loop.
    resize()
    start()

    // CLEANUP: runs on unmount (or before the effect re-runs). Tear down EVERYTHING
    // we created so we don't leak a WebGL context, observers, or listeners.
    return () => {
      stop() // stop the rAF loop
      io.disconnect()
      reducedMotion.removeEventListener('change', onMotionChange)
      ro.disconnect()
      // Remove the canvas from the DOM only if it's still our child.
      if (ctn && gl.canvas.parentNode === ctn) {
        ctn.removeChild(gl.canvas)
      }
      // Explicitly free the GPU context (browsers allow only a limited number).
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    // The eslint-disable line silences the exhaustive-deps warning: this effect
    // intentionally depends only on [amplitude] (re-init the whole context when the
    // amplitude prop changes); all OTHER live prop changes are handled cheaply via
    // propsRef inside the loop rather than by tearing down and rebuilding WebGL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amplitude])

  // The ONLY thing React renders is this empty container div; ogl fills it with a
  // canvas imperatively inside the effect above. className is a plain global class.
  return <div ref={containerRef} className="aurora-container" />
}
