const canvas = document.getElementById("portraitCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const wrap = document.getElementById("canvasWrap");
const input = document.getElementById("imageInput");
const loading = document.getElementById("canvasLoading");
const hint = document.getElementById("canvasHint");
const imageLabel = document.getElementById("imageLabel");
const resetButton = document.getElementById("resetButton");

const CHARACTERS = "@%#*+=-:. ";

const state = {
  image: new Image(),
  particles: [],
  width: 0,
  height: 0,

  mouse: {
    x: -9999,
    y: -9999,
    active: false
  },

  lastTime: 0,
  ready: false,
  animationFrame: null
};


// LOAD IMAGE

function loadPortrait(src, label = "CUSTOM_PORTRAIT") {

  loading.classList.remove("done");
  state.ready = false;

  const img = new Image();

  img.onload = () => {

    state.image = img;

    imageLabel.textContent =
      label.toUpperCase().slice(0, 25);

    buildPortrait();
  };

  img.onerror = () => {

    loading.classList.add("done");

    alert("Could not load that image. Please try another photo.");
  };

  img.src = src;
}


// CREATE ASCII PORTRAIT

function buildPortrait() {

  const rect = wrap.getBoundingClientRect();

  const dpr = Math.min(
    window.devicePixelRatio || 1,
    2
  );

  state.width = Math.max(
    320,
    Math.floor(rect.width * dpr)
  );

  state.height = Math.max(
    280,
    Math.floor(rect.height * dpr)
  );

  canvas.width = state.width;
  canvas.height = state.height;

  const off = document.createElement("canvas");

  const offCtx = off.getContext("2d", {
    willReadFrequently: true
  });

  off.width = state.width;
  off.height = state.height;

  offCtx.fillStyle = "#08090d";

  offCtx.fillRect(
    0,
    0,
    off.width,
    off.height
  );


  // IMAGE CROPPING

  const scale = Math.max(
    off.width / state.image.width,
    off.height / state.image.height
  );

  const sw = off.width / scale;
  const sh = off.height / scale;

  const sx = (state.image.width - sw) / 2;
  const sy = (state.image.height - sh) / 2;

  offCtx.drawImage(
    state.image,
    sx, sy,
    sw, sh,
    0, 0,
    off.width,
    off.height
  );


  // PIXEL ANALYSIS

  const pixels = offCtx.getImageData(
    0,
    0,
    off.width,
    off.height
  ).data;

  const fontSize = Math.max(
    7,
    Math.round(state.width / 105)
  );

  const cellW = fontSize * 0.66;
  const cellH = fontSize * 0.92;

  const cols = Math.floor(state.width / cellW);
  const rows = Math.floor(state.height / cellH);

  const stepX = state.width / cols;
  const stepY = state.height / rows;

  const next = [];


  // GENERATE CHARACTERS

  for (let row = 0; row < rows; row++) {

    for (let col = 0; col < cols; col++) {

      const x = Math.floor(
        (col + 0.5) * stepX
      );

      const y = Math.floor(
        (row + 0.5) * stepY
      );

      const idx = (
        y * state.width + x
      ) * 4;

      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const lum = (
        0.2126 * r +
        0.7152 * g +
        0.0722 * b
      ) / 255;

      const charIndex = Math.min(
        CHARACTERS.length - 1,
        Math.floor(
          (1 - lum) *
          (CHARACTERS.length - 1)
        )
      );

      const colorBoost = 0.55 + (1 - lum) * 0.5;

      next.push({

        ox: (col + 0.5) * stepX,
        oy: (row + 0.5) * stepY,

        x: (col + 0.5) * stepX,
        y: (row + 0.5) * stepY,

        vx: 0,
        vy: 0,

        char: CHARACTERS[charIndex],

        color: `rgb(
          ${Math.min(255, Math.round(r * colorBoost))},
          ${Math.min(255, Math.round(g * colorBoost))},
          ${Math.min(255, Math.round(b * colorBoost))}
        )`,

        size: fontSize,

        alpha: 0.35 + (1 - lum) * 0.65

      });

    }
  }


  state.particles = next;
  state.ready = true;

  loading.classList.add("done");

  hint.style.opacity = "1";

  if (!state.animationFrame) {
    animate();
  }
}


// ANIMATION ENGINE

function animate(time = 0) {

  state.animationFrame = requestAnimationFrame(animate);

  const dt = Math.min(
    (time - (state.lastTime || time)) / 16.67,
    2
  );

  state.lastTime = time;

  ctx.fillStyle = "#08090d";

  ctx.fillRect(
    0,
    0,
    state.width,
    state.height
  );

  if (!state.ready) return;


  const mx = state.mouse.x;
  const my = state.mouse.y;

  const radius =
    Math.min(state.width, state.height) * 0.19;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";


  // PARTICLE MOVEMENT

  for (const p of state.particles) {

    const dx = p.x - mx;
    const dy = p.y - my;

    const dist = Math.sqrt(
      dx * dx + dy * dy
    );

    let fx = 0;
    let fy = 0;


    // CURSOR INTERACTION

    if (
      state.mouse.active &&
      dist < radius
    ) {

      const force = 1 - dist / radius;

      const angle = Math.atan2(dy, dx);

      const push = force * 3.8;

      fx +=
        Math.cos(angle) * push +
        Math.sin(time * 0.008 + p.ox * 0.02) *
        force * 1.5;

      fy +=
        Math.sin(angle) * push +
        Math.cos(time * 0.008 + p.oy * 0.02) *
        force * 1.5;

    }


    // RETURN TO ORIGINAL POSITION

    fx += (p.ox - p.x) * 0.035;
    fy += (p.oy - p.y) * 0.035;

    p.vx = (p.vx + fx * dt) * 0.78;
    p.vy = (p.vy + fy * dt) * 0.78;

    p.x += p.vx * dt;
    p.y += p.vy * dt;


    // DRAW ASCII CHARACTERS

    const speed = Math.min(
      1,
      Math.hypot(p.vx, p.vy) / 7
    );

    ctx.globalAlpha = Math.min(
      1,
      p.alpha + speed * 0.25
    );

    ctx.fillStyle = p.color;

    ctx.font = `${p.size}px "DM Mono", monospace`;

    ctx.fillText(
      p.char,
      p.x,
      p.y
    );

  }

  ctx.globalAlpha = 1;
}


// MOUSE MOVEMENT

function pointerMove(event) {

  const rect = canvas.getBoundingClientRect();

  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  state.mouse.x =
    (event.clientX - rect.left) * scaleX;

  state.mouse.y =
    (event.clientY - rect.top) * scaleY;

  state.mouse.active = true;

  hint.style.opacity = "0";
}


wrap.addEventListener(
  "pointermove",
  pointerMove
);


wrap.addEventListener(
  "pointerleave",
  () => {

    state.mouse.active = false;

    hint.style.opacity = "1";

  }
);


// TOUCH SUPPORT

wrap.addEventListener(
  "touchmove",
  (event) => {

    const touch = event.touches[0];

    if (!touch) return;

    pointerMove(touch);

  },
  { passive: true }
);


wrap.addEventListener(
  "touchend",
  () => {

    state.mouse.active = false;

  },
  { passive: true }
);


// UPLOAD NEW IMAGE

input.addEventListener(
  "change",
  (event) => {

    const file =
      event.target.files &&
      event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {

      alert("Please choose an image file.");

      return;
    }

    const url = URL.createObjectURL(file);

    loadPortrait(url, file.name);

  }
);


// RESET PORTRAIT

resetButton.addEventListener(
  "click",
  () => {

    loadPortrait(
      "portrait.webp",
      "PORTRAIT_001.WEBP"
    );

  }
);


// RESPONSIVE CANVAS

window.addEventListener(
  "resize",
  () => {

    if (
      state.image &&
      state.image.complete &&
      state.image.naturalWidth
    ) {

      buildPortrait();

    }

  }
);


// INTRO TRANSITION

window.addEventListener(
  "load",
  () => {

    setTimeout(() => {

      document
        .getElementById("site")
        .classList.add("ready");

      document
        .getElementById("intro")
        .classList.add("hide");

      setTimeout(() => {

        loadPortrait(
          "portrait.webp",
          "PORTRAIT_001.WEBP"
        );

      }, 350);

    }, 1550);

  }
);
