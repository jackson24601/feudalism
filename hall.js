(() => {
  const HASH = "#great-hall";
  const stage = document.querySelector(".game");
  const manor = document.getElementById("manor");
  const hall = document.getElementById("hall");
  const exit = document.getElementById("hall-exit");
  const kingdom = document.getElementById("kingdom");
  const fiefNote = document.getElementById("fief-note");
  if (!stage || !manor || !hall || !exit || !kingdom || !fiefNote) return;

  const image = hall.querySelector(".hall__image");
  const canvas = hall.querySelector(".hall__fire");
  const advisors = [...hall.querySelectorAll(".advisor")];
  const bubble = document.getElementById("hall-advice");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let open = false;
  let cameFromMap = false;
  let speaker = null;

  // The hall covers the map instead of being a separate page. Leaving game.html
  // would discard the resources, tasks, work timers, and cleared trees.
  function sync() {
    const next = location.hash === HASH;
    if (next === open) return;
    open = next;
    hall.classList.toggle("is-open", open);
    stage.inert = open;
    window.manorMap?.setPaused(open);
    (open ? exit : manor).focus({ preventScroll: true });
    const ready = Boolean(window.manorVillage?.fiefReady?.());
    kingdom.hidden = !(open && ready);
    fiefNote.hidden = true;
    if (open && ready) window.manorVillage.acknowledge();
    if (open) fire.start();
    else quiet();
  }

  function speak(advisor) {
    speaker = advisor;
    bubble.textContent = window.manorVillage?.counsel
      ? window.manorVillage.counsel(advisor.dataset.advisor)
      : "";
    bubble.classList.add("is-shown");
    placeBubble();
  }

  function quiet() {
    speaker = null;
    bubble.classList.remove("is-shown");
  }

  // The bubble sits outside the scene, whose edges fade out on tall screens.
  function placeBubble() {
    if (!speaker) return;
    const margin = 12;
    const seat = speaker.getBoundingClientRect();
    const head = seat.left + seat.width / 2;
    const width = bubble.offsetWidth;
    const left = Math.max(
      margin,
      Math.min(head - width / 2, hall.clientWidth - width - margin),
    );
    const top = Math.max(margin, seat.top - bubble.offsetHeight - 16);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.style.setProperty("--tail", `${head - left}px`);
  }

  function leave() {
    if (!open) return;
    if (cameFromMap) {
      history.back();
    } else {
      history.replaceState(null, "", location.pathname + location.search);
      sync();
    }
  }

  const VERTEX = `
    attribute vec2 aPos;
    varying vec2 vPos;
    void main() {
      vPos = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  // Bends the painted flames upward and adds taller ones over them. Everything
  // fades to transparent before the canvas edge so it joins the picture unseen.
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D uImage;
    uniform vec4 uRegion;
    uniform float uTime;
    varying vec2 vPos;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float fbm(vec2 p) {
      return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 2.9) * 0.15;
    }

    void main() {
      vec2 p = vPos;
      float t = mod(uTime, 600.0);
      float side = abs(p.x - 0.5) * 2.0;
      float edge = smoothstep(1.0, 0.72, side) * smoothstep(1.0, 0.82, p.y) * smoothstep(0.08, 0.24, p.y);

      float lift = smoothstep(0.22, 0.6, p.y);
      vec2 bend = vec2(
        noise(vec2(p.x * 5.0, p.y * 3.5 - t * 2.1)) - 0.5,
        noise(vec2(p.x * 6.0 + 9.0, p.y * 3.0 - t * 2.6)) - 0.5
      ) * vec2(0.13, 0.2) * lift * edge * smoothstep(0.62, 0.3, side + p.y * 0.35);
      vec2 at = p + bend;
      vec3 color = texture2D(uImage, uRegion.xy + vec2(at.x, 1.0 - at.y) * uRegion.zw).rgb;

      float rise = (p.y - 0.2) / 0.72;
      float n = fbm(vec2(p.x * 8.5, p.y * 3.8 - t * 2.5));
      float lick = noise(vec2(p.x * 9.0, t * 1.3));
      float body = 1.0 - pow(side / mix(0.7, 0.42, clamp(rise, 0.0, 1.0)), 2.0);
      float heat = body * 0.75 + n * 1.25 - rise * (1.12 - lick * 0.45) - 0.5;
      heat = clamp(heat, 0.0, 1.0) * smoothstep(-0.02, 0.16, rise);
      vec3 flame = mix(vec3(0.75, 0.13, 0.01), vec3(1.0, 0.5, 0.05), smoothstep(0.08, 0.4, heat));
      flame = mix(flame, vec3(1.0, 0.88, 0.42), smoothstep(0.42, 0.85, heat));
      color = mix(color, flame, smoothstep(0.02, 0.32, heat) * 0.82);

      vec2 grid = vec2(p.x * 13.0 + sin(p.y * 9.0 + t) * 0.35, p.y * 7.0 - t * 2.2);
      vec2 cell = floor(grid);
      vec2 spot = fract(grid) - vec2(0.3 + 0.4 * hash(cell), 0.5);
      float spark = step(0.86, hash(cell + 3.7)) * smoothstep(0.11, 0.0, length(spot * vec2(1.0, 0.8)));
      color += vec3(1.0, 0.6, 0.2) * spark * smoothstep(0.3, 0.5, p.y);

      color *= 1.0 + 0.1 * (noise(vec2(t * 5.0, 1.0)) - 0.5);
      gl_FragColor = vec4(color * edge, edge);
    }
  `;

  const fire = (() => {
    let gl = null;
    let uniforms = null;
    let failed = false;
    let loadedSrc = "";
    let frame = 0;

    function setUp() {
      gl = canvas.getContext("webgl", { depth: false, stencil: false });
      if (!gl) throw new Error("WebGL is unavailable");
      const program = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX],
        [gl.FRAGMENT_SHADER, FRAGMENT],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || "Fire shader failed to link");
      }
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const position = gl.getAttribLocation(program, "aPos");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ]) {
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      }
      uniforms = {
        region: gl.getUniformLocation(program, "uRegion"),
        time: gl.getUniformLocation(program, "uTime"),
      };
    }

    function fit() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform4f(
        uniforms.region,
        canvas.offsetLeft / image.clientWidth,
        canvas.offsetTop / image.clientHeight,
        canvas.clientWidth / image.clientWidth,
        canvas.clientHeight / image.clientHeight,
      );
    }

    function draw(now) {
      if (!open || failed || reduceMotion.matches) {
        canvas.hidden = true;
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(draw);
      if (!image.complete || !image.naturalWidth) return;
      canvas.hidden = false;
      try {
        if (!gl) setUp();
        if (loadedSrc !== image.currentSrc) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
          loadedSrc = image.currentSrc;
        }
        fit();
        gl.uniform1f(uniforms.time, now / 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } catch (error) {
        // The painted fire is still there without the animation.
        failed = true;
        console.error(error);
      }
    }

    return {
      start() {
        if (!frame) frame = requestAnimationFrame(draw);
      },
    };
  })();

  function showFief() {
    fiefNote.hidden = false;
  }

  function hideFief() {
    fiefNote.hidden = true;
  }

  manor.addEventListener("click", () => {
    location.hash = HASH;
  });
  exit.addEventListener("click", leave);
  for (const advisor of advisors) {
    advisor.addEventListener("pointerenter", () => speak(advisor));
    advisor.addEventListener("focus", () => speak(advisor));
    advisor.addEventListener("click", () => speak(advisor));
    advisor.addEventListener("blur", quiet);
    // Lifting a finger also counts as leaving, which would hide the advice at once.
    advisor.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "touch") quiet();
    });
  }
  const fief = kingdom.querySelector(".kingdom__fief");
  fief.addEventListener("pointerenter", showFief);
  fief.addEventListener("focus", showFief);
  fief.addEventListener("pointerleave", hideFief);
  fief.addEventListener("blur", hideFief);
  fief.addEventListener("click", (event) => {
    event.stopPropagation();
    showFief();
  });
  kingdom.addEventListener("click", (event) => {
    if (!event.target.closest(".kingdom__fief")) hideFief();
  });

  hall.addEventListener("click", (event) => {
    if (!event.target.closest(".advisor")) quiet();
    if (event.target.closest(".kingdom__fief")) showFief();
  });
  window.addEventListener("resize", placeBubble);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") leave();
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === HASH) cameFromMap = true;
    sync();
  });
  reduceMotion.addEventListener("change", () => {
    if (open) fire.start();
  });

  sync();
})();
