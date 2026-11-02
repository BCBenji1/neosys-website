/**
 * DemoModal.jsx - Request Demo popup
 * --
 * Props: open {bool}, onClose {fn}
 *
 * EDIT CONTENT
 * > FORM FIELDS:     <form> block below - add/remove <FieldRow>s
 * > SUBMIT ENDPOINT: handleSubmit() - replace the fetch URL
 * > HEADING / COPY:  Search 'Book your demo' below
 * > SUCCESS MESSAGE: Search 'successState' below
 *
 * EDIT HEARTBEAT
 * > Module colors:   MODULE_COLORS in HeartbeatCanvas
 * > BPM range:       BPM_MIN / BPM_MAX in HeartbeatCanvas
 * > Strike timing:   STRIKE_MS + lifetime envelope in drawStrike()
 * > Bolt jaggedness: `amp` + QRS wave amplitudes in makeBolt()
 */

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  cloneElement,
} from "react";
import emailjs from "@emailjs/browser";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { useScrollLock } from "../hooks/useScrollLock";
import { hexWithAlpha } from "../utils/color";
import { MODULE_ACCENTS } from "./productsData";
import { EMAILJS } from "../config/emailjs";
import Chevron from "./Chevron";
import styles from "./DemoModal.module.css";

// --
// HeartbeatCanvas - vertical ECG "data pulse" in the accent strip
// --
//
// Concept: the strip is the heartbeat of the platform. Each pulse is a discrete
// lightning-like energy strike that travels DOWN the central axis toward one of
// the three module labels (MEDIA / JOBS / FINANCE), painted in that module's
// brand color. A strike quickly fades in, briefly peaks at its head, then
// smoothly fades out - like data being routed into the selected product area.
//
// Pulse frequency is driven by form completion (fillRatio): a slow, calm idle
// heartbeat when empty, accelerating smoothly to an energetic-but-controlled
// rhythm as the form fills.

// Module accent colors - derived from productsData MODULE_ACCENTS (the single
// source of truth), so the heartbeat always matches the Products section.
const MODULE_COLORS = [
  { hex: MODULE_ACCENTS.media, label: "MEDIA" },
  { hex: MODULE_ACCENTS.jobs, label: "JOBS" },
  { hex: MODULE_ACCENTS.finance, label: "FINANCE" },
];

// Beats-per-minute at 0% fill > 100% fill. Drives spawn interval.
//   empty   ≈ 26 bpm  > ~1 pulse / 2.3s   (calm idle)
//   full    ≈ 96 bpm  > ~1 pulse / 0.6s   (energetic, still controlled)
const BPM_MIN = 26;
const BPM_MAX = 96;

// Lifespan of one strike, ms. Long enough for the highlight to travel the full
// span top>label and fade out cleanly, short enough to still read as discrete.
const STRIKE_MS = 1500;

// -- Easing --
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;
const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function HeartbeatCanvas({ fillRatio, onActiveChange }) {
  const canvasRef = useRef(null);
  // Stable refs so the RAF closure always reads the latest values
  const fillRef = useRef(fillRatio);
  const rafRef = useRef(null);
  const stateRef = useRef(null);
  const onActiveRef = useRef(onActiveChange);

  useEffect(() => {
    fillRef.current = fillRatio;
  }, [fillRatio]);
  useEffect(() => {
    onActiveRef.current = onActiveChange;
  }, [onActiveChange]);

  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // Pause the loop while the tab is hidden (same idea as Wisps' onVis);
    // lastT resets on resume so dt doesn't jump.
    let docHidden = document.hidden;
    const onVis = () => {
      docHidden = document.hidden;
      if (!docHidden && stateRef.current) stateRef.current.lastT = null;
    };
    document.addEventListener("visibilitychange", onVis, { passive: true });

    // -- Pre-blurred emitted-light sprites --
    // drawStrike §3a wants a huge Gaussian-blurred disc travelling with the
    // head. Running ctx.filter blur + a fresh gradient every frame is by far
    // the most expensive op in this loop, so bake one blurred disc per module
    // colour (at the current emit radius) and drawImage it each frame.
    // Cleared on resize because the bake depends on the emit radius.
    const haloSprites = new Map();
    function haloSprite(hex, emitR) {
      let s = haloSprites.get(hex);
      if (!s) {
        const pad = Math.ceil(emitR * 1.6);
        s = document.createElement("canvas");
        s.width = s.height = pad * 2;
        const sc = s.getContext("2d");
        sc.filter = `blur(${Math.round(emitR * 0.45)}px)`;
        const g = sc.createRadialGradient(pad, pad, 0, pad, pad, emitR * 0.55);
        g.addColorStop(0, hexWithAlpha(hex, 1));
        g.addColorStop(1, hexWithAlpha(hex, 0));
        sc.fillStyle = g;
        sc.beginPath();
        sc.arc(pad, pad, emitR * 0.55, 0, Math.PI * 2);
        sc.fill();
        haloSprites.set(hex, s);
      }
      return s;
    }

    // -- Sizing (handles HiDPI) --
    let W = 0,
      H = 0,
      cx = 0,
      dpr = 1;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.offsetWidth || 220;
      H = canvas.offsetHeight || 400;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W / 2;
      haloSprites.clear();
    }
    resize();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro && ro.observe(canvas);

    // -- Geometry --
    // Each strike is a heartbeat trace on a STRAIGHT diagonal baseline from the
    // center axis to the target module's label. The QRS-like spikes are a
    // perpendicular displacement off that baseline, confined to a central band,
    // so the lead-in and lead-out - including the line approaching the label -
    // are perfectly straight. The bolt is drawn dim; a bright highlight band
    // travels down it, so the energy reads as propagating toward the module.

    const TOP_PAD = 104; // below the wordmark + top-right quote
    const BOTTOM_PAD = 64; // above the module-label row
    const labelRowY = () => H - 16;

    function moduleX(i) {
      const spacing = W / (MODULE_COLORS.length + 1);
      return spacing * (i + 1);
    }

    // Build a full-length ECG-style heartbeat trace, exactly like a hospital
    // monitor: a STRAIGHT vertical baseline down the CENTER axis with a TRAIN of
    // QRS complexes (multiple beats) running down a wide central band - so the
    // line is full of ups and downs like a live waveform, not a single spike.
    // Only short leads at the very top and bottom stay dead-straight. The module
    // is identified by the trace COLOR and by lighting up its label, not by
    // bending the line. Heavily randomized so no two traces match.
    //
    // Returns { points: [{x,y,d}], len }.
    function makeBolt(seed) {
      let s = seed >>> 0;
      const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;

      const yTop = TOP_PAD;
      const yEnd = labelRowY() - 14;
      const span = yEnd - yTop;

      const amp = 30 + rnd() * 40; // base R-peak height (px): bigger

      // -- Active band: short straight leads top & bottom, waveform in between --
      const bandStart = 0.1 + rnd() * 0.05; // straight lead-in  (~10–15%)
      const bandEnd = 0.86 + rnd() * 0.05; // straight lead-out (~86–91%)
      const bandSpan = bandEnd - bandStart;

      // -- Build a train of beats inside the band --
      // Each beat is one P-Q-R-S-T complex compressed into the first part of its
      // slot, followed by a flat ISOELECTRIC GAP - that resting gap between beats
      // is what makes it read like a real human pulse rather than a packed wave.
      // Hospital bedside monitors sweep at 25 mm/s showing a ~5–6 s window, so
      // at a normal 60–100 BPM only ~5–6 complexes are on screen at once - each
      // mostly flat baseline with a brief QRS. Scaled to this short strip, 4–6
      // beats gives that same calm, well-spaced human cadence.
      const beatCount = 4 + Math.floor(rnd() * 3); // 4–6 beats
      const beats = [];
      for (let b = 0; b < beatCount; b++) {
        const flip = rnd() < 0.5 ? 1 : -1;
        const jit = (v, lo = 0.5, hi = 1.5) => v * (lo + rnd() * (hi - lo));
        // Per-beat size multiplier: wide range so some beats spike big and
        // others stay small - that contrast is what reads as a live rhythm.
        const scale = 0.4 + Math.pow(rnd(), 0.7) * 1.5; // ~0.4–1.9, skewed tall
        // PQRST lives in [0, 0.6] of the slot; [0.6, 1] is the flat rest gap.
        beats.push([
          [0.0, 0.0],
          [0.09, (rnd() < 0.2 ? 0 : jit(0.16)) * flip * scale], // P (sometimes flat)
          [0.16, 0.0],
          [0.23, -jit(0.26) * flip * scale], // Q dip
          [0.29, jit(1.0, 0.6, 1.6) * flip * scale], // R spike (big range)
          [0.35, -jit(0.48) * flip * scale], // S dip
          [0.42, 0.0],
          [0.5, (rnd() < 0.22 ? 0 : jit(0.24)) * flip * scale], // T (sometimes flat)
          [0.6, 0.0],
          [1.0, 0.0], // isoelectric gap
        ]);
      }

      // Sample beat b at local position u (0..1) via linear interpolation.
      const sampleBeat = (beat, u) => {
        for (let k = 1; k < beat.length; k++) {
          if (u <= beat[k][0]) {
            const [u0, a0] = beat[k - 1];
            const [u1, a1] = beat[k];
            const f = (u - u0) / (u1 - u0 || 1e-3);
            return a0 + (a1 - a0) * f;
          }
        }
        return 0;
      };

      // Sample the whole train at band-position p (0..1).
      const sampleTrain = (p) => {
        const x = p * beatCount; // which beat + local position
        const bi = Math.min(beatCount - 1, Math.floor(x));
        return sampleBeat(beats[bi], x - bi);
      };

      // Dense sampling so the R spikes stay sharp across the whole train.
      // Soft displacement ceiling: lets the biggest R spikes span almost the
      // full strip while leaving ~10% clear margin on each side.
      const maxDisp = cx * 0.9;
      const softClamp = (d) => maxDisp * Math.tanh(d / maxDisp);

      const segs = 260;
      const points = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const by = yTop + span * f;
        let disp = 0;
        if (f > bandStart && f < bandEnd) {
          const p = (f - bandStart) / bandSpan;
          // Taper the very edges of the band to 0 so it eases out of / into the
          // straight leads instead of cutting off mid-spike.
          const edge = Math.min(1, p / 0.06, (1 - p) / 0.06);
          // A little high-frequency baseline tremor between beats, like a real
          // monitor's signal noise.
          const tremor = (rnd() - 0.5) * amp * 0.05;
          disp = softClamp((sampleTrain(p) * amp + tremor) * edge);
        }
        points.push({ x: cx + disp, y: by }); // baseline is the center axis
      }

      // Cumulative arc length (drives the traveling highlight).
      let len = 0;
      points[0].d = 0;
      for (let i = 1; i < points.length; i++) {
        len += Math.hypot(
          points[i].x - points[i - 1].x,
          points[i].y - points[i - 1].y,
        );
        points[i].d = len;
      }

      return { points, len };
    }

    const CENTER_SLOT = (MODULE_COLORS.length - 1) / 2; // middle slot index

    // The first heartbeat after the modal opens ALWAYS targets MEDIA, so the
    // strip opens on the same module every time; later beats pick at random.
    const FIRST_MODULE = 0; // index into MODULE_COLORS > MEDIA

    // Slot assignment with `idx` in the center slot and the other modules
    // filling the remaining slots (keeping their relative order). Shared by the
    // initial state and setActive().
    function orderFor(idx) {
      const center = Math.round(CENTER_SLOT);
      const others = MODULE_COLORS.map((_, i) => i).filter((i) => i !== idx);
      const order = new Array(MODULE_COLORS.length);
      let oi = 0;
      for (let slot = 0; slot < order.length; slot++) {
        order[slot] = slot === center ? idx : others[oi++];
      }
      return order;
    }

    const initialOrder = orderFor(FIRST_MODULE);
    stateRef.current = {
      strikes: [],
      nextBeat: 0,
      lastT: null,
      flash: MODULE_COLORS.map(() => 0), // per-label glow envelope 0..1
      // order[slot] = which module index currently targets that slot.
      // slotOf[moduleIdx] = animated slot position (float, eased toward target).
      // The active module always targets CENTER_SLOT, so the picked module
      // swaps into the middle (under the heartbeat) and the others slide out.
      // Starts with MEDIA already centered so the first (forced) beat lands on
      // it with no label shuffle.
      order: initialOrder,
      slotOf: MODULE_COLORS.map((_, i) => initialOrder.indexOf(i)),
      activeIdx: FIRST_MODULE,
      firstBeat: true,
      // Cinematic atmosphere:
      //   pulse  - swells to 1 on each heartbeat, decays smoothly (the "breath")
      //   pulseColor - the colour of the current heartbeat, for the ambient glow
      pulse: 0,
      pulseColor: MODULE_COLORS[FIRST_MODULE].hex,
    };

    // Rebuild slot assignment so `idx` occupies the center slot. Only the
    // TARGET changes here; slotOf eases toward it in the frame loop.
    function setActive(idx) {
      const st = stateRef.current;
      if (st.activeIdx === idx) return;
      st.order = orderFor(idx);
      st.activeIdx = idx;
      // Tell the parent which module is active now (fires only on change),
      // so UI outside the canvas (e.g. the submit button) can match its colour.
      if (onActiveRef.current) onActiveRef.current(idx);
    }

    function spawnStrike(now, interval) {
      // First beat of a fresh open is pinned to MEDIA; every later beat rolls.
      const idx = stateRef.current.firstBeat
        ? FIRST_MODULE
        : Math.floor(Math.random() * MODULE_COLORS.length);
      stateRef.current.firstBeat = false;
      const prev = stateRef.current.activeIdx;
      setActive(idx); // pull the picked module into the center, swap others out
      // When the chosen module changes, fast-decay the previous module's flash
      // so the old glow doesn't linger under the new pick.
      if (prev !== idx)
        stateRef.current.flash[prev] = Math.min(
          stateRef.current.flash[prev],
          0.25,
        );
      // Strike lifetime scales with the spawn interval: when the form fills and
      // pulses come quickly, each strike fades out before the next is chosen, so
      // an old fading strike never overlaps the newly-chosen module. Clamped so
      // the slow idle heartbeat still gets a long, calm fade.
      const life = Math.max(700, Math.min(STRIKE_MS, interval * 0.92));
      // Kick the ambient breath: the chamber swells with each heartbeat.
      stateRef.current.pulse = 1;
      stateRef.current.pulseColor = MODULE_COLORS[idx].hex;
      const seed =
        (Math.floor(now) ^
          (idx * 0x9e3779b1) ^
          (Math.random() * 0xffffffff)) >>>
        0;
      stateRef.current.strikes.push({
        born: now,
        life,
        module: MODULE_COLORS[idx],
        moduleIdx: idx,
        bolt: makeBolt(seed),
      });
    }

    // -- Draw one strike --
    // The whole bolt is visible (faint ambient glow). A bright HIGHLIGHT window
    // travels along the bolt's arc-length from top > label, so the energy reads
    // as propagating down the strike rather than the strike just appearing.
    function drawStrike(strike, now) {
      const t = (now - strike.born) / (strike.life || STRIKE_MS); // 0..1 lifetime
      if (t >= 1) return false;

      const { points, len } = strike.bolt;
      const hex = strike.module.hex;

      // Overall fade: quick in > hold > smooth out (keeps it from popping).
      let env;
      if (t < 0.14) env = easeOutCubic(t / 0.14);
      else if (t < 0.3) env = 1;
      else env = 1 - easeInCubic((t - 0.3) / 0.7);
      if (env <= 0.01) return true;

      // Highlight head position along the bolt, in arc-length units.
      // Travels the full length over the first ~62% of life, eased.
      const travel = easeInOut(Math.min(1, t / 0.62));
      const headD = travel * len;
      const window = len * 0.34; // length of the bright traveling band
      const tailD = headD - window;

      // -- 1. Ambient bolt (whole shape, dim) --
      const tracePath = (pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      };

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      tracePath(points);
      ctx.strokeStyle = hexWithAlpha(hex, env * 0.1);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = hexWithAlpha(hex, env * 0.22);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // -- 2. Traveling highlight band --
      // A bright window travels along the bolt. Drawing each segment separately
      // with round caps creates little dots at every vertex; instead we stroke
      // the in-window portion as CONTINUOUS sub-paths (round joins, one stroke
      // each) so corners connect cleanly with no dot artifacts. Brightness is
      // stepped across a few sub-bands to keep the head>tail falloff.
      const BANDS = 5;
      const drawHighlightLayer = (color, width, mul) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        // Split the window into BANDS slices, brightest at the head.
        for (let s = 0; s < BANDS; s++) {
          const loFrac = s / BANDS,
            hiFrac = (s + 1) / BANDS;
          const loD = tailD + window * loFrac;
          const hiD = tailD + window * hiFrac;
          const into = (loFrac + hiFrac) / 2; // 0 (tail) > 1 (head)
          const a = Math.pow(into, 1.6) * env * mul;
          if (a <= 0.01) continue;
          ctx.globalAlpha = a;

          // Trace one continuous path over all points whose distance lies in
          // [loD, hiD]; round joins bridge the corners, no per-segment caps.
          // Include one point of slack on each side so neighbouring bands
          // overlap and their boundary caps land on the line (no seam dots).
          let started = false;
          for (let i = 0; i < points.length; i++) {
            const d = points[i].d;
            const prevIn =
              i > 0 && points[i - 1].d >= loD && points[i - 1].d <= hiD;
            const nextIn =
              i < points.length - 1 &&
              points[i + 1].d >= loD &&
              points[i + 1].d <= hiD;
            const include = (d >= loD && d <= hiD) || prevIn || nextIn;
            if (include) {
              if (!started) {
                ctx.beginPath();
                ctx.moveTo(points[i].x, points[i].y);
                started = true;
              } else ctx.lineTo(points[i].x, points[i].y);
            } else if (started) {
              ctx.stroke();
              started = false;
            }
          }
          if (started) ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      drawHighlightLayer(hex, 6, 0.45); // glow
      drawHighlightLayer(hex, 3, 0.75); // colored core
      drawHighlightLayer("#ffffff", 1.2, 0.9); // white-hot center

      // -- 3. Glowing head where the energy currently is --
      // Find the point nearest headD to place the bright tip.
      let head = points[points.length - 1];
      for (let i = 1; i < points.length; i++) {
        if (points[i].d >= headD) {
          const p0 = points[i - 1],
            p1 = points[i];
          const f = (headD - p0.d) / Math.max(1e-3, p1.d - p0.d);
          head = { x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f };
          break;
        }
      }

      // -- 3a. EMITTED LIGHT - a large, very soft halo that travels WITH the
      //   head, so the chamber subtly brightens around the moving pulse, as if
      //   the trace itself is glowing.
      //   Banding fix: a radial-gradient in 8-bit canvas quantizes its falloff
      //   into visible steps - worst in blue/teal on a near-black bg. Instead a
      //   small SMOOTH disc gets a heavy Gaussian BLUR (baked once per colour
      //   in haloSprite - see above), which computes a continuous falloff with
      //   no colour stops to band, in every hue. globalAlpha carries the
      //   per-frame envelope since the sprite is baked at full alpha.
      const emitR = Math.min(W, H) * 0.95;
      const emitA = env * 0.05; // <- subtlety dial (very low)
      const sprite = haloSprite(hex, emitR);
      ctx.save();
      ctx.globalAlpha = emitA;
      ctx.drawImage(
        sprite,
        head.x - sprite.width / 2,
        head.y - sprite.height / 2,
      );
      ctx.restore();

      const headR = 3 + 2.4 * env;
      const g = ctx.createRadialGradient(
        head.x,
        head.y,
        0,
        head.x,
        head.y,
        headR * 4,
      );
      g.addColorStop(0, hexWithAlpha(hex, env));
      g.addColorStop(1, hexWithAlpha(hex, 0));
      ctx.beginPath();
      ctx.arc(head.x, head.y, headR * 4, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
      ctx.fillStyle = hexWithAlpha("#ffffff", env * 0.9);
      ctx.fill();

      // -- 4. Charge the target label as the highlight lands --
      if (travel > 0.8) {
        const f = (travel - 0.8) / 0.2;
        stateRef.current.flash[strike.moduleIdx] = Math.max(
          stateRef.current.flash[strike.moduleIdx],
          f * env,
        );
      }
      return true;
    }

    // -- Module labels (bottom of canvas) --
    // Labels live in SLOTS, not fixed positions. The active module animates into
    // the center slot (where the heartbeat lands) and lights up in full color;
    // the other two ease out to the side slots and read greyed-out / recessed.
    function drawLabels(now) {
      const st = stateRef.current;
      const flash = st.flash;
      MODULE_COLORS.forEach((mod, i) => {
        const slot = st.slotOf[i]; // animated float slot position
        const x = moduleX(slot);
        const y = labelRowY();
        const lit = flash[i]; // 0..1 incoming-strike glow
        const active = i === st.activeIdx; // currently in the center
        // Inactive modules sink into the dark floor; the active one is pushed to
        // full brightness with a glow so it reads as lit and sitting ON TOP.
        const baseAlpha = active ? 1 : 0.22;
        const alpha = Math.min(1, baseAlpha + 0.0 * lit);
        const GREY = "#6b6b60";
        const col = active ? mod.hex : GREY;

        // DM Sans, matching the modal's CSS. Canvas gets no fallback chain of
        // its own, so naming a font the page never loads (as "Space Mono" did)
        // silently drops these labels to the OS default.
        ctx.font = '700 9.5px "DM Sans", sans-serif';
        ctx.textAlign = "center";
        ctx.letterSpacing = "0.5px";

        if (active) {
          // Glow halo behind the active label (additive). TUNE HERE:
          //   haloR base (20)      > glow size in px at rest
          //   haloR ×lit (+8)      > how much bigger it gets on each beat
          //   alpha base (0.14)    > resting glow brightness  ← main subtlety dial
          //   alpha ×lit (+0.22)   > extra brightness flash when a strike lands
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const haloR = 20 + 8 * lit;
          const halo = ctx.createRadialGradient(x, y - 3, 0, x, y - 3, haloR);
          halo.addColorStop(0, hexWithAlpha(mod.hex, 0.14 + 0.22 * lit));
          halo.addColorStop(1, hexWithAlpha(mod.hex, 0));
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y - 3, haloR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Dot above the active label - glows with the incoming strike.
          const dotR = 2.6 + 2.2 * lit;
          if (lit > 0.02) {
            const g = ctx.createRadialGradient(
              x,
              y - 12,
              0,
              x,
              y - 12,
              dotR * 4,
            );
            g.addColorStop(0, hexWithAlpha(mod.hex, lit * 0.9));
            g.addColorStop(1, hexWithAlpha(mod.hex, 0));
            ctx.beginPath();
            ctx.arc(x, y - 12, dotR * 4, 0, Math.PI * 2);
            ctx.fillStyle = g;
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(x, y - 12, dotR, 0, Math.PI * 2);
          ctx.fillStyle = hexWithAlpha(mod.hex, 0.75 + 0.25 * lit);
          ctx.fill();

          // Bright label text in the module's own colour, drawn twice (glow
          // underlay + crisp top) so it reads hot and coloured against the floor.
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = hexWithAlpha(mod.hex, 0.55);
          ctx.fillText(mod.label, x, y);
          ctx.restore();
          ctx.fillStyle = hexWithAlpha(mod.hex, 1);
          ctx.fillText(mod.label, x, y);
        } else {
          ctx.fillStyle = hexWithAlpha(col, alpha);
          ctx.fillText(mod.label, x, y);
        }
      });
    }

    // -- Ambient atmosphere (drawn behind the strikes) --
    // Just a very faint vertical "spine" of light that brightens with each beat.
    // There is NO static central bloom - all the glow comes from the halo that
    // travels down with the strike head (see drawStrike §3a), so nothing sits
    // static in the middle to band.
    function drawAmbient(now) {
      const st = stateRef.current;
      const breath = easeOutCubic(st.pulse); // 0..1, 0 = fully gone
      if (breath <= 0.001) return; // nothing lingers between beats

      const yTop = TOP_PAD;
      const yEnd = labelRowY() - 14;

      // Spine of light - a 1px line (no radial gradient, so it can't band).
      const grad = ctx.createLinearGradient(cx, yTop, cx, yEnd);
      const spineA = 0.04 * breath;
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.5, hexWithAlpha("#ffffff", spineA));
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, yTop);
      ctx.lineTo(cx, yEnd);
      ctx.stroke();
    }

    // -- Frame loop --
    function draw(now) {
      rafRef.current = requestAnimationFrame(draw);
      if (docHidden) return;
      const state = stateRef.current;
      const fill = Math.max(0, Math.min(1, fillRef.current));

      const dt = state.lastT == null ? 16 : Math.min(now - state.lastT, 64);
      state.lastT = now;

      // BPM > spawn interval. Smooth (eased) ramp so frequency never jumps.
      const bpm = BPM_MIN + (BPM_MAX - BPM_MIN) * easeInOut(fill);
      const interval = 60000 / bpm;

      if (!reduceMotion && now >= state.nextBeat) {
        spawnStrike(now, interval);
        state.nextBeat = now + interval;
      }

      // Decay label flashes
      for (let i = 0; i < state.flash.length; i++) {
        state.flash[i] = Math.max(0, state.flash[i] - dt / 420);
      }

      // Decay the ambient breath quickly so it fully vanishes between beats -
      // even at the fastest (full-form) rhythm - leaving the strip dark until
      // the next pulse. Scaled to the spawn interval: always clears before the
      // next beat, so each pulse reads as a discrete, impactful press.
      const decayMs = Math.min(560, interval * 0.65);
      state.pulse = Math.max(0, state.pulse - dt / decayMs);

      // Ease each module's slot position toward its target slot (from `order`),
      // so a newly-picked module glides into the center while the others slide
      // out to the sides instead of teleporting.
      const target = new Array(MODULE_COLORS.length);
      state.order.forEach((modIdx, slot) => {
        target[modIdx] = slot;
      });
      const k = 1 - Math.pow(0.0015, dt / 1000); // frame-rate-independent smoothing
      for (let i = 0; i < state.slotOf.length; i++) {
        state.slotOf[i] += (target[i] - state.slotOf[i]) * k;
      }

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter"; // additive glow

      drawAmbient(now);
      state.strikes = state.strikes.filter((s) => drawStrike(s, now));

      ctx.globalCompositeOperation = "source-over";
      drawLabels(now);
    }

    // Static render for reduced-motion: ambient spine + labels, no strikes.
    if (reduceMotion) {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      stateRef.current.pulse = 0.35; // gentle resting glow
      drawAmbient(performance.now());
      ctx.globalCompositeOperation = "source-over";
      drawLabels(performance.now());
    } else {
      rafRef.current = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(rafRef.current);
      document.removeEventListener("visibilitychange", onVis);
      ro && ro.disconnect();
    };
  }, [reduceMotion]); // reads fillRef reactively inside the RAF loop; re-runs only if the motion preference flips

  return (
    <canvas
      ref={canvasRef}
      className={styles.heartbeatCanvas}
      aria-hidden="true"
    />
  );
}

// -- Validation: country > international dialing code --
// Maps a country name (and common aliases / ISO codes) to its E.164 dialing
// code. Used to check that a phone number's prefix matches the chosen country.
// Focused on the GCC/MENA region NEOSYS serves, plus common international ones.
const COUNTRY_DIAL_CODES = [
  { code: "971", names: ["uae", "united arab emirates", "emirates", "ae"] },
  { code: "966", names: ["saudi arabia", "saudi", "ksa", "sa"] },
  { code: "973", names: ["bahrain", "bh"] },
  { code: "974", names: ["qatar", "qa"] },
  { code: "965", names: ["kuwait", "kw"] },
  { code: "968", names: ["oman", "om"] },
  { code: "962", names: ["jordan", "jo"] },
  { code: "961", names: ["lebanon", "lb"] },
  { code: "20", names: ["egypt", "eg"] },
  { code: "212", names: ["morocco", "ma"] },
  { code: "216", names: ["tunisia", "tn"] },
  { code: "90", names: ["turkey", "türkiye", "turkiye", "tr"] },
  {
    code: "1",
    names: [
      "usa",
      "us",
      "united states",
      "united states of america",
      "canada",
      "ca",
    ],
  },
  {
    code: "44",
    names: [
      "uk",
      "united kingdom",
      "great britain",
      "britain",
      "gb",
      "england",
    ],
  },
  { code: "91", names: ["india", "in"] },
  { code: "92", names: ["pakistan", "pk"] },
  { code: "61", names: ["australia", "au"] },
  { code: "49", names: ["germany", "de"] },
  { code: "33", names: ["france", "fr"] },
  { code: "34", names: ["spain", "es"] },
  { code: "39", names: ["italy", "it"] },
  { code: "31", names: ["netherlands", "holland", "nl"] },
  { code: "353", names: ["ireland", "ie"] },
  { code: "65", names: ["singapore", "sg"] },
  { code: "60", names: ["malaysia", "my"] },
  { code: "63", names: ["philippines", "ph"] },
];

// Resolve a free-text country field to its dial code, or null if unknown.
function dialCodeFor(country) {
  const q = (country || "").trim().toLowerCase();
  if (!q) return null;
  const hit = COUNTRY_DIAL_CODES.find((c) => c.names.includes(q));
  return hit ? hit.code : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns an error string for a field, or '' if valid. `form` gives context
// (e.g. phone validation needs the country). Empty optional fields are valid.
function validateField(name, value, form) {
  const v = (value || "").trim();
  switch (name) {
    case "name":
      return v ? "" : "Please enter your name.";
    case "agency":
      return v ? "" : "Please enter your agency or company.";
    case "email":
      if (!v) return "Please enter your work email.";
      if (!EMAIL_RE.test(v)) return "Enter a valid email address.";
      return "";
    case "country":
      return v ? "" : "Please enter your country.";
    case "phone": {
      if (!v) return ""; // optional
      const digits = v.replace(/[^\d]/g, "");
      if (!/^\+/.test(v)) return "Include the country code, e.g. +971…";
      if (digits.length < 7 || digits.length > 15)
        return "Enter a valid phone number.";
      const dial = dialCodeFor(form.country);
      if (dial && !digits.startsWith(dial)) {
        return `Number should start with +${dial} for ${form.country.trim()}.`;
      }
      return "";
    }
    default:
      return "";
  }
}

// --
// FieldRow helper
// --

// FieldRow - control + floating label + inline error for one field.
//
// The label is rendered AFTER the control on purpose: the floating-label CSS
// keys off `.input:focus ~ .fieldLabel` / `:not(:placeholder-shown)`, and the
// general sibling combinator only looks FORWARD. Visually it still reads as a
// label above the field - it's absolutely positioned (DemoModal.module.css).
// `htmlFor` ties it to the control's id so clicking it focuses the field.
// `floatUp` forces the raised state for controls with no placeholder to key
// off - i.e. the <select>.
//
// The error is WIRED to the control rather than merely sitting next to it:
// cloneElement injects `aria-describedby` so a failed submit announces the
// reason along with the field instead of a bare "invalid", and role="alert"
// makes it speak the moment it appears rather than only when the field is next
// focused. This is the site's only conversion path, so it is worth the
// ceremony. Ids come from the call site's own `htmlFor`/`id` pair rather than
// useId: the floating label already needs a stable id to point `for` at, so
// deriving the error id from it keeps one source of truth per field.
function FieldRow({ label, error, children, htmlFor, floatUp }) {
  const errorId = `${htmlFor}-error`;
  return (
    <div className={styles.fieldRow}>
      {cloneElement(children, {
        // Only point at the error node when one is actually rendered - a
        // dangling aria-describedby is read as an empty description.
        "aria-describedby": error ? errorId : undefined,
      })}
      <label
        className={`${styles.fieldLabel} ${floatUp ? styles.fieldLabelUp : ""}`}
        htmlFor={htmlFor}
      >
        {label}
      </label>
      {/* role="alert" so the reason is announced the moment it appears, not
          only when the field is next focused. */}
      {error ? (
        <span className={styles.fieldError} id={errorId} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

// --
// DemoModal - main component
// --

// "How did you hear about us?" options - marketing attribution tracking
const HEAR_ABOUT_OPTIONS = [
  "Google / search engine",
  "LinkedIn",
  "Referral from another agency",
  "Industry event or conference",
  "Advertising",
  "Existing NEOSYS user",
  "Other",
];

export default function DemoModal({ open, onClose, intent = "demo" }) {
  const [phase, setPhase] = useState("closed");
  const [successState, setSuccessState] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [form, setForm] = useState({
    name: "",
    agency: "",
    email: "",
    phone: "",
    country: "",
    hearAbout: "",
    message: "",
  });
  const [touched, setTouched] = useState({}); // fields the user has interacted with
  const [errors, setErrors] = useState({}); // field name > error string
  // Which module the heartbeat is currently on - mirrored from HeartbeatCanvas
  // so the submit button can match its colour once the form is valid.
  // Starts at MEDIA to match the canvas's forced first beat.
  const [activeModuleIdx, setActiveModuleIdx] = useState(0);

  const closeRef = useRef();
  const firstRef = useRef();
  // The <form>, so a failed submit can find the first errored control inside it.
  const formRef = useRef(null);
  const timerRef = useRef();
  const modalRef = useRef();
  // Whether the modal has EVER been opened. Without it, the first run of the
  // lifecycle effect (open=false on mount) takes the closing branch and holds
  // phase at "closing" for 380ms - long enough for the invisible overlay to
  // swallow every click on the freshly loaded page. Same guard ExploreModal
  // uses (Products.jsx).
  const wasOpenRef = useRef(false);

  // -- Spam defences --
  // This form POSTs straight to EmailJS from the browser with a public key, so
  // there is no server of ours in the path to filter anything. Both checks
  // below are client-side and therefore defeatable by a targeted attacker -
  // they are not meant to stop one. They stop the overwhelming majority of
  // what actually hits a public contact form, which is undirected bots that
  // fill every input they find and submit instantly. 2026-09-19 audit §7.
  //
  // (1) HONEYPOT: a field a human never sees and never fills. Anything in it
  //     came from something reading the DOM rather than the page.
  const honeypotRef = useRef(null);
  // (2) TIME-TO-SUBMIT: stamped when the modal opens. A script submits in
  //     tens of milliseconds; a person cannot.
  //
  //     1.5s, not the 3s that is the usual folklore number, and the reason is
  //     a false positive that would cost a real sale. These are CONTROLLED
  //     React inputs, so the crude bot - the one that assigns .value directly
  //     and clicks submit - never updates React state at all and is already
  //     stopped dead by validateAll(). What is left for this check to catch is
  //     a script that dispatches real input events, and that still lands well
  //     under a second. Meanwhile a human using browser autofill can plausibly
  //     have the whole form populated and submitted inside three seconds, and
  //     silently binning that person's enquiry is a far worse outcome than
  //     letting one scripted submission through. If spam does get past this,
  //     the answer is a server-side check or a captcha, not a longer timer.
  const openedAtRef = useRef(0);
  const MIN_FILL_MS = 1500;

  // Copy variants - Contact Sales reuses the same flow with sales framing,
  // so there is exactly ONE form pipeline to maintain.
  const isSales = intent === "sales";
  const copy = isSales
    ? {
        eyebrow: "CONTACT SALES",
        heading: (
          <>
            Talk to our
            <br />
            sales team.
          </>
        ),
        sub:
          "Tell us about your agency and a NEOSYS account executive will " +
          "reach out with tailored pricing and a rollout plan.",
        submit: "CONTACT SALES",
        placeholder:
          "Team size, number of offices, modules you need, timeline...",
      }
    : {
        eyebrow: "REQUEST A DEMO",
        heading: (
          <>
            Book your
            <br />
            demo session.
          </>
        ),
        sub:
          "A NEOSYS specialist will walk you through the platform " +
          "and answer questions specific to your agency.",
        submit: "REQUEST DEMO",
        placeholder:
          "Team size, modules you're most interested in, current software...",
      };

  // -- Fill ratio: 0.0 – 1.0 based on how many fields have content --
  // Weights: required fields count more than optional ones
  const fillRatio = useMemo(() => {
    const weights = {
      name: 1.0, // required
      agency: 1.0, // required
      email: 1.0, // required
      phone: 0.5, // optional
      country: 0.7, // semi-required
      hearAbout: 0.5, // optional - attribution
      message: 0.5, // optional
    };
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    const filled = Object.entries(form).reduce(
      (acc, [key, val]) => acc + (val.trim().length > 0 ? weights[key] : 0),
      0,
    );
    return filled / total;
  }, [form]);

  // -- Whole-form validity: true only when every required field passes and the
  // phone (if given) matches the country. Drives the submit button's "alive"
  // state (pulsating + active-module colour).
  const isValid = useMemo(() => {
    return ["name", "agency", "email", "country", "phone"].every(
      (k) => validateField(k, form[k], form) === "",
    );
  }, [form]);

  const activeColor = MODULE_COLORS[activeModuleIdx]?.hex || "#ff6428";

  // Beat interval (ms) at the current fill - same curve the HeartbeatCanvas uses,
  // so the submit button "breathes" in time with the heartbeat's tempo.
  const beatMs = useMemo(() => {
    const bpm =
      BPM_MIN +
      (BPM_MAX - BPM_MIN) * easeInOut(Math.max(0, Math.min(1, fillRatio)));
    return Math.round(60000 / bpm);
  }, [fillRatio]);

  // -- Lifecycle --
  useEffect(() => {
    clearTimeout(timerRef.current);
    if (open) {
      wasOpenRef.current = true;
      setSuccessState(false);
      setSubmitError("");
      setForm({
        name: "",
        agency: "",
        email: "",
        phone: "",
        country: "",
        hearAbout: "",
        message: "",
      });
      setTouched({});
      setErrors({});
      setPhase("opening");
      // Start the clock for the time-to-submit check (see the refs above).
      // Stamped on every open, not on mount, so closing and reopening the
      // modal gives the next person a fresh three seconds rather than an
      // already-expired one.
      openedAtRef.current = Date.now();
      if (honeypotRef.current) honeypotRef.current.value = "";
      timerRef.current = setTimeout(() => setPhase("open"), 20);
    } else {
      if (!wasOpenRef.current) return; // initial mount - never opened, stay closed
      setPhase("closing");
      timerRef.current = setTimeout(() => setPhase("closed"), 380);
    }
    return () => clearTimeout(timerRef.current);
  }, [open]);

  // Page-scroll lock. Keyed to `phase`, not `open`, so the page stays locked
  // through the 380ms exit animation - and reference-counted, so ExploreModal
  // handing off to this modal can't unlock the page out from under it.
  useScrollLock(phase !== "closed");

  // Focus in on open, and BACK OUT to wherever it came from on close.
  //
  // The return leg used to be missing: closing the modal left focus on <body>,
  // so a keyboard or screen-reader user who opened the form from the footer CTA
  // was returned to the very top of a ten-screen document and had to travel the
  // whole page again. Any of half a dozen buttons can open this modal, so the
  // opener is captured at open time rather than assumed.
  //
  // Guarded on `isConnected`: the trigger may have unmounted while the modal was
  // up (the Explore modal hands off to this one and closes itself), and focusing
  // a detached node silently sends focus to <body> - the exact thing this is
  // here to prevent. Falling through to no call leaves focus where it is.
  const returnFocusRef = useRef(null);
  useEffect(() => {
    if (phase === "open") {
      returnFocusRef.current = document.activeElement;
      firstRef.current?.focus();
    } else if (phase === "closed") {
      const back = returnFocusRef.current;
      returnFocusRef.current = null;
      if (back?.isConnected) back.focus?.();
    }
  }, [phase]);

  useEffect(() => {
    if (!open) return;
    const h = (e) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      // Focus trap - keep Tab cycling inside the dialog
      if (e.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  // -- Field updates --
  const onChange = useCallback((e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      // Re-validate already-touched fields live so an error clears as the user
      // fixes it. Changing country also re-checks the phone (dial-code match).
      setErrors((prevErr) => {
        const ne = { ...prevErr };
        setTouched((t) => {
          if (t[name]) ne[name] = validateField(name, value, next);
          if (name === "country" && t.phone)
            ne.phone = validateField("phone", next.phone, next);
          return t;
        });
        return ne;
      });
      return next;
    });
  }, []);

  const onBlur = useCallback((e) => {
    const { name } = e.target;
    setTouched((t) => ({ ...t, [name]: true }));
    setForm((f) => {
      setErrors((prevErr) => ({
        ...prevErr,
        [name]: validateField(name, f[name], f),
      }));
      return f;
    });
  }, []);

  // Validate every field; returns the errors object.
  const validateAll = useCallback(() => {
    const next = {};
    ["name", "agency", "email", "country", "phone"].forEach((k) => {
      const err = validateField(k, form[k], form);
      if (err) next[k] = err;
    });
    return next;
  }, [form]);

  // -- Submit --
  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      // Validate everything; block submit and surface errors if any field fails.
      const found = validateAll();
      if (Object.keys(found).length > 0) {
        setErrors(found);
        setTouched({
          name: true,
          agency: true,
          email: true,
          country: true,
          phone: true,
        });
        // Send the caret to the first field that failed. Without this, focus
        // stays on the submit button: sighted users can see the red rows, but a
        // screen-reader or keyboard user is told the form was rejected and left
        // at the BOTTOM of it, with nothing indicating where. On a phone the
        // offending field is usually scrolled off-screen entirely, so this also
        // scrolls it into view for everyone.
        //
        // Deferred a frame because the error rows do not exist until the state
        // above has rendered, and `.inputError` is what identifies them.
        requestAnimationFrame(() => {
          formRef.current
            ?.querySelector(`.${styles.inputError}`)
            ?.focus({ preventScroll: false });
        });
        return;
      }
      // Spam gates. Both fail CLOSED-but-quiet: the submission is dropped and
      // the success screen is shown anyway. Telling a bot it was caught only
      // teaches whoever wrote it what to change, and on a false positive a
      // human sees the normal confirmation rather than an accusation.
      // Note this runs AFTER validateAll(), so a submission that reaches here
      // already has a valid name, agency, email, country and phone.
      const tooFast = Date.now() - openedAtRef.current < MIN_FILL_MS;
      const potFilled = !!honeypotRef.current?.value;
      if (tooFast || potFilled) {
        setSuccessState(true);
        return;
      }

      setSubmitting(true);
      setSubmitError("");
      // Blanks render as an em-dash in the email so optional gaps don't look broken.
      const dash = (v) => (v && v.trim() ? v.trim() : "-");
      // Template variable names must match the EmailJS template (see config/emailjs.js).
      const params = {
        name: dash(form.name),
        agency: dash(form.agency),
        email: dash(form.email),
        phone: dash(form.phone),
        country: dash(form.country),
        hear_about: dash(form.hearAbout),
        message: dash(form.message),
        intent_label: isSales ? "Sales enquiry" : "Demo request",
      };
      try {
        await emailjs.send(EMAILJS.SERVICE_ID, EMAILJS.TEMPLATE_ID, params, {
          publicKey: EMAILJS.PUBLIC_KEY,
        });
        setSuccessState(true);
      } catch (err) {
        // EmailJS rejects with { status, text }; surface a friendly retry message.
        setSubmitError(
          "Something went wrong sending your request. Please try again, or email us directly.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [form, validateAll, isSales],
  );

  if (phase === "closed") return null;

  const isOpen = phase === "open" || phase === "opening";

  return (
    <div
      className={`${styles.overlay} ${isOpen ? styles.overlayVisible : ""}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={modalRef}
        className={`${styles.modal} ${isOpen ? styles.modalVisible : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={isSales ? "Contact sales" : "Request a demo"}
      >
        {/* -- Left accent strip -- */}
        <div className={styles.accentStrip} aria-hidden="true">
          <div className={styles.accentGrid} />

          {/* NEOSYS wordmark */}
          <div className={styles.accentLogo}>NEOSYS</div>

          {/* Heartbeat canvas - fills the strip, sits behind text layers.
              Once the request is sent, force fill to 0 so the heartbeat eases
              back down to its calm idle BPM (the "request received" rest state). */}
          <HeartbeatCanvas
            fillRatio={successState ? 0 : fillRatio}
            onActiveChange={setActiveModuleIdx}
          />

          {/* Backdrop veil - flat dim that LIFTS as the form fills. Strong haze
              when empty (chamber dormant) > faint residual when full (awake).
              TUNE: 0.78 empty baseline, minus up to 0.62 as it fills (~0.16 floor). */}
          <div
            className={styles.accentVeil}
            style={{
              "--neosys-demo-veil-opacity": (0.78 - 0.62 * fillRatio).toFixed(
                3,
              ),
            }}
          />

          {/* Quote - original: bottom, italic, over the canvas */}
          <div className={styles.accentBottom}>
            <div className={styles.accentQuote}>
              <p>
                "The only platform built
                <br />
                for the way agencies
                <br />
                actually work."
              </p>
            </div>
          </div>
        </div>

        {/* -- Right form panel -- */}
        <div className={styles.formPanel}>
          <div className={styles.formHeader}>
            <span className={styles.eyebrow}>{copy.eyebrow}</span>
            <h2 className={styles.heading}>{copy.heading}</h2>
            <p className={styles.subheading}>{copy.sub}</p>
          </div>

          <button
            ref={closeRef}
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              width="16"
              height="16" aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {successState ? (
            <div className={styles.success}>
              <div className={styles.successIcon} aria-hidden="true">
                <span className={styles.successIconRing} />
                <span className={styles.successIconRing} />
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  width="30"
                  height="30" aria-hidden="true"
                >
                  <polyline
                    className={styles.successCheck}
                    points="20 6 9 17 4 12"
                  />
                </svg>
              </div>
              <span className={styles.successEyebrow}>REQUEST SENT</span>
              <h3 className={styles.successHeading}>Request received.</h3>
              <p className={styles.successCopy}>
                {isSales
                  ? "Our sales team will reach out within one business day with tailored pricing for your agency."
                  : "Our team will reach out within one business day to schedule your session. Check your inbox for a confirmation."}
              </p>
              <button className={styles.successClose} onClick={onClose}>
                CLOSE
              </button>
            </div>
          ) : (
            <form
              className={styles.form}
              onSubmit={handleSubmit}
              noValidate
              ref={formRef}
            >
              {/* Honeypot. Every attribute here is doing a job:
                    • the wrapper is positioned off-canvas rather than
                      display:none - a bot worth anything skips hidden inputs,
                      but this one is "visible" to the DOM;
                    • aria-hidden + tabIndex -1 keep it away from screen
                      readers and the tab order, so no human ever lands on it;
                    • autoComplete="off" stops the browser helpfully filling it
                      for a real person, which would silently bin their
                      enquiry;
                    • the name is plausible enough that a bot wants to fill it.
                  Do NOT rename this to something obviously fake. */}
              <div className={styles.honeypot} aria-hidden="true">
                <label htmlFor="df-company-url">Company website</label>
                <input
                  ref={honeypotRef}
                  id="df-company-url"
                  name="company_url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <div className={styles.fieldGrid}>
                <FieldRow
                  label="Full name"
                  htmlFor="df-name"
                  error={touched.name && errors.name}
                >
                  <input
                    ref={firstRef}
                    name="name"
                    id="df-name"
                    type="text"
                    placeholder="Jane Smith"
                    value={form.name}
                    onChange={onChange}
                    onBlur={onBlur}
                    aria-invalid={!!(touched.name && errors.name)}
                    className={`${styles.input} ${touched.name && errors.name ? styles.inputError : ""}`}
                    required
                    autoComplete="name"
                  />
                </FieldRow>

                <FieldRow
                  label="Agency / Company"
                  htmlFor="df-agency"
                  error={touched.agency && errors.agency}
                >
                  <input
                    name="agency"
                    id="df-agency"
                    type="text"
                    placeholder="Advertising Agency"
                    value={form.agency}
                    onChange={onChange}
                    onBlur={onBlur}
                    aria-invalid={!!(touched.agency && errors.agency)}
                    className={`${styles.input} ${touched.agency && errors.agency ? styles.inputError : ""}`}
                    required
                    autoComplete="organization"
                  />
                </FieldRow>

                <FieldRow
                  label="Work email"
                  htmlFor="df-email"
                  error={touched.email && errors.email}
                >
                  <input
                    name="email"
                    id="df-email"
                    type="email"
                    placeholder="jane@agency.com"
                    value={form.email}
                    onChange={onChange}
                    onBlur={onBlur}
                    aria-invalid={!!(touched.email && errors.email)}
                    className={`${styles.input} ${touched.email && errors.email ? styles.inputError : ""}`}
                    required
                    autoComplete="email"
                  />
                </FieldRow>

                <FieldRow
                  label="Phone (optional)"
                  htmlFor="df-phone"
                  error={touched.phone && errors.phone}
                >
                  <input
                    name="phone"
                    id="df-phone"
                    type="tel"
                    placeholder="+971 50 000 0000"
                    value={form.phone}
                    onChange={onChange}
                    onBlur={onBlur}
                    aria-invalid={!!(touched.phone && errors.phone)}
                    className={`${styles.input} ${touched.phone && errors.phone ? styles.inputError : ""}`}
                    autoComplete="tel"
                  />
                </FieldRow>

                <FieldRow
                  label="Country / Region"
                  htmlFor="df-country"
                  error={touched.country && errors.country}
                >
                  <input
                    name="country"
                    id="df-country"
                    type="text"
                    placeholder="UAE"
                    value={form.country}
                    onChange={onChange}
                    onBlur={onBlur}
                    aria-invalid={!!(touched.country && errors.country)}
                    className={`${styles.input} ${touched.country && errors.country ? styles.inputError : ""}`}
                    autoComplete="country-name"
                  />
                </FieldRow>
              </div>

              <FieldRow
                label="How did you hear about us?"
                htmlFor="df-hearAbout"
                floatUp
              >
                <select
                  name="hearAbout"
                  id="df-hearAbout"
                  value={form.hearAbout}
                  onChange={onChange}
                  className={`${styles.input} ${styles.select} ${form.hearAbout ? "" : styles.selectEmpty}`}
                >
                  <option value="">Select an option…</option>
                  {HEAR_ABOUT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </FieldRow>

              <FieldRow
                label="Tell us about your agency (optional)"
                htmlFor="df-message"
              >
                <textarea
                  name="message"
                  id="df-message"
                  placeholder={copy.placeholder}
                  value={form.message}
                  onChange={onChange}
                  className={`${styles.input} ${styles.textarea}`}
                  rows={3}
                />
              </FieldRow>

              {submitError ? (
                <p className={styles.submitError} role="alert">
                  {submitError}
                </p>
              ) : null}

              <button
                type="submit"
                className={`${styles.submitBtn} ${isValid && !submitting ? styles.submitBtnLive : ""}`}
                disabled={submitting}
                aria-busy={submitting}
                style={
                  isValid
                    ? {
                        "--neosys-color-heartbeat-active": activeColor,
                        "--neosys-duration-heartbeat": `${beatMs}ms`,
                      }
                    : undefined
                }
              >
                {submitting ? (
                  <span className={styles.spinner} aria-label="Sending…" />
                ) : (
                  <>
                    {copy.submit}
                    <Chevron />
                  </>
                )}
              </button>

              <p className={styles.disclaimer}>
                No commitment required. We'll never share your details.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
