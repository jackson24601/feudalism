(() => {
  const canvas = document.getElementById("manor-map");
  if (!canvas) return;

  const displayGl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    premultipliedAlpha: false,
  });
  const ctx = displayGl ? null : canvas.getContext("2d", { alpha: false });
  const stage = document.querySelector(".game");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const portraitQuery = window.matchMedia("(max-width: 700px)");

  const state = {
    width: 0,
    height: 0,
    map: null,
    source: null,
    framePixels: null,
    frameImage: null,
    canopyWeight: null,
    waterWeight: null,
    water: null,
    center: null,
    slope: null,
    gl: null,
    riverFirst: 0,
    riverLast: 0,
    frame: 0,
    running: false,
    paused: false,
    portrait: portraitQuery.matches,
    loadId: 0,
    painted: false,
    clearing: null,
    clearings: [],
  };

  const FELL_FADE_MS = 1100;
  const felledTrees = {
    landscape: new Set(window.manorStartClearing?.landscape),
    portrait: new Set(window.manorStartClearing?.portrait),
  };
  const plantedTrees = { landscape: [], portrait: [] };
  let donors = [];

  function mapSrc(portrait) {
    return portrait
      ? "assets/manor-game-map-portrait.jpg"
      : "assets/manor-game-map.jpg";
  }

  function layoutKey(portrait) {
    return portrait ? "portrait" : "landscape";
  }

  function makeCanvas(width, height) {
    const node = document.createElement("canvas");
    node.width = width;
    node.height = height;
    return node;
  }

  function morph(mask, width, height, radius, mode) {
    const tmp = new Uint8Array(mask.length);
    const out = new Uint8Array(mask.length);
    const want = mode === "dilate" ? 1 : 0;

    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      for (let x = 0; x < width; x += 1) {
        let hit = mode === "dilate" ? 0 : 1;
        for (let k = -radius; k <= radius; k += 1) {
          const xx = Math.min(width - 1, Math.max(0, x + k));
          if (mask[row + xx] === want) {
            hit = want;
            break;
          }
        }
        tmp[row + x] = hit;
      }
    }

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let hit = mode === "dilate" ? 0 : 1;
        for (let k = -radius; k <= radius; k += 1) {
          const yy = Math.min(height - 1, Math.max(0, y + k));
          if (tmp[yy * width + x] === want) {
            hit = want;
            break;
          }
        }
        out[y * width + x] = hit;
      }
    }
    return out;
  }

  function growMask(seed, allow, width, height) {
    const out = new Uint8Array(seed.length);
    const queue = new Int32Array(seed.length);
    let head = 0;
    let tail = 0;

    for (let i = 0; i < seed.length; i += 1) {
      if (!seed[i] || !allow[i]) continue;
      out[i] = 1;
      queue[tail] = i;
      tail += 1;
    }

    while (head < tail) {
      const idx = queue[head];
      head += 1;
      const x = idx % width;
      const y = (idx / width) | 0;
      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x + 1 < width ? idx + 1 : -1,
        y > 0 ? idx - width : -1,
        y + 1 < height ? idx + width : -1,
      ];
      for (const next of neighbors) {
        if (next < 0 || out[next] || !allow[next]) continue;
        out[next] = 1;
        queue[tail] = next;
        tail += 1;
      }
    }
    return out;
  }

  function flood(allow, seeds, width, height) {
    const seen = new Uint8Array(allow.length);
    const queue = new Int32Array(allow.length);
    let head = 0;
    let tail = 0;

    for (let s = 0; s < seeds.length; s += 1) {
      const idx = seeds[s];
      if (!allow[idx] || seen[idx]) continue;
      seen[idx] = 1;
      queue[tail] = idx;
      tail += 1;
    }

    while (head < tail) {
      const idx = queue[head];
      head += 1;
      const x = idx % width;
      const y = (idx / width) | 0;
      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x + 1 < width ? idx + 1 : -1,
        y > 0 ? idx - width : -1,
        y + 1 < height ? idx + width : -1,
      ];
      for (const next of neighbors) {
        if (next < 0 || seen[next] || !allow[next]) continue;
        seen[next] = 1;
        queue[tail] = next;
        tail += 1;
      }
    }
    return seen;
  }

  function dropSmall(mask, width, height, minArea) {
    const seen = new Uint8Array(mask.length);
    const kept = new Uint8Array(mask.length);
    const stack = [];

    for (let i = 0; i < mask.length; i += 1) {
      if (!mask[i] || seen[i]) continue;
      const component = [];
      stack.push(i);
      seen[i] = 1;
      while (stack.length) {
        const idx = stack.pop();
        component.push(idx);
        const x = idx % width;
        const y = (idx / width) | 0;
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let ox = -1; ox <= 1; ox += 1) {
            if (!ox && !oy) continue;
            const nx = x + ox;
            const ny = y + oy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const next = ny * width + nx;
            if (mask[next] && !seen[next]) {
              seen[next] = 1;
              stack.push(next);
            }
          }
        }
      }
      if (component.length >= minArea) {
        for (const idx of component) kept[idx] = 1;
      }
    }
    return kept;
  }

  function blurWeight(mask, width, height, radius) {
    const raw = makeCanvas(width, height);
    const rawCtx = raw.getContext("2d");
    const image = rawCtx.createImageData(width, height);
    for (let i = 0, p = 0; i < mask.length; i += 1, p += 4) {
      const value = mask[i] ? 255 : 0;
      image.data[p] = value;
      image.data[p + 1] = value;
      image.data[p + 2] = value;
      image.data[p + 3] = 255;
    }
    rawCtx.putImageData(image, 0, 0);

    const blurred = makeCanvas(width, height);
    const blurCtx = blurred.getContext("2d", { willReadFrequently: true });
    blurCtx.filter = `blur(${radius}px)`;
    blurCtx.drawImage(raw, 0, 0);
    blurCtx.filter = "none";
    const pixels = blurCtx.getImageData(0, 0, width, height).data;
    const weight = new Float32Array(mask.length);
    for (let i = 0, p = 0; i < mask.length; i += 1, p += 4) {
      weight[i] = pixels[p] / 255;
    }
    return weight;
  }

  function traceStream(data, width, height) {
    const count = width * height;
    const br = new Float32Array(count);
    const gb = new Float32Array(count);
    const lum = new Float32Array(count);

    for (let i = 0, p = 0; i < count; i += 1, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      lum[i] = 0.3 * r + 0.59 * g + 0.11 * b;
      gb[i] = g - b;
      br[i] = b - r;
    }

    function peakNear(y, cx, radius) {
      const x0 = Math.max(1, Math.round(cx) - radius);
      const x1 = Math.min(width - 2, Math.round(cx) + radius);
      let bestX = x0;
      let best = -1e9;
      const row = y * width;
      for (let x = x0; x <= x1; x += 1) {
        const i = row + x;
        let score = br[i];
        score += Math.min(36, Math.max(0, lum[i] - 48)) * 0.08;
        score -= Math.min(40, Math.max(0, gb[i] - 18)) * 0.35;
        if (score > best) {
          best = score;
          bestX = x;
        }
      }
      const i = row + bestX;
      return { x: bestX, peak: br[i], gb: gb[i], lum: lum[i] };
    }

    let best = null;
    const y0 = Math.floor(height * 0.42);
    const y1 = Math.floor(height * 0.78);
    const radius = Math.floor(width * 0.18);
    for (let y = y0; y < y1; y += 1) {
      const hit = peakNear(y, width * 0.46, radius);
      if (hit.peak < 16 || hit.gb > 24 || hit.lum < 46) continue;
      const score = hit.peak + hit.lum * 0.04;
      if (!best || score > best.score) best = { score, x: hit.x, y };
    }
    if (!best) {
      return {
        water: new Uint8Array(count),
        center: new Float32Array(height),
        first: 0,
        last: 0,
      };
    }

    const water = new Uint8Array(count);
    const center = new Float32Array(height);
    center.fill(Number.NaN);
    const seedX = best.x;
    const seedY = best.y;
    let first = seedY;
    let last = seedY;

    function paintRow(y, x, peak) {
      const row = y * width;
      let left = x;
      while (
        left > 1 &&
        br[row + left - 1] > 8 &&
        gb[row + left - 1] < 28 &&
        lum[row + left - 1] > 36
      ) {
        left -= 1;
      }
      let right = x;
      while (
        right < width - 2 &&
        br[row + right + 1] > 8 &&
        gb[row + right + 1] < 28 &&
        lum[row + right + 1] > 36
      ) {
        right += 1;
      }
      let maxHalf = peak < 14 ? 5 : peak < 22 ? 11 : 16;
      if (Math.min(width, height) <= 720) maxHalf = Math.min(maxHalf, 14);
      left = Math.max(left, x - maxHalf);
      right = Math.min(right, x + maxHalf);
      if (right - left < 3) {
        left = Math.max(1, x - 3);
        right = Math.min(width - 2, x + 3);
      }
      for (let xx = left; xx <= right; xx += 1) water[row + xx] = 1;
      center[y] = (left + right) / 2;
    }

    paintRow(seedY, seedX, br[seedY * width + seedX]);

    function walk(start, step, reach) {
      let cx = seedX;
      let misses = 0;
      let y = start;
      while (y >= 0 && y < height && misses < 28) {
        const hit = peakNear(y, cx, reach);
        if (hit.peak >= 5 && hit.gb < 34 && hit.lum > 30 && hit.lum < 210) {
          misses = 0;
          cx = hit.x;
          paintRow(y, hit.x, hit.peak);
          if (step < 0) first = y;
          else last = y;
        } else {
          misses += 1;
        }
        y += step;
      }
    }

    walk(seedY - 1, -1, 14);
    walk(seedY + 1, 1, 16);

    for (let y = first; y <= last; y += 1) {
      if (!Number.isNaN(center[y])) continue;
      let y2 = y;
      while (y2 <= last && Number.isNaN(center[y2])) y2 += 1;
      const yStart = y - 1;
      if (yStart >= first && y2 <= last) {
        for (let yy = y; yy < y2; yy += 1) {
          const t = (yy - yStart) / (y2 - yStart);
          const cx = center[yStart] * (1 - t) + center[y2] * t;
          paintRow(yy, Math.round(cx), 12);
        }
      }
    }

    const smooth = center.slice();
    for (let y = first; y <= last; y += 1) {
      const from = Math.max(first, y - 6);
      const to = Math.min(last, y + 6);
      let sum = 0;
      let n = 0;
      for (let yy = from; yy <= to; yy += 1) {
        if (Number.isNaN(center[yy])) continue;
        sum += center[yy];
        n += 1;
      }
      if (n) smooth[y] = sum / n;
    }

    let closed = morph(water, width, height, 1, "dilate");
    closed = morph(closed, width, height, 1, "erode");
    return { water: closed, center: smooth, first, last };
  }

  function buildCanopy(data, water, width, height) {
    const count = width * height;
    const roof = new Uint8Array(count);
    const field = new Uint8Array(count);
    const meadow = new Uint8Array(count);
    const rockSeed = new Uint8Array(count);
    const rockAllow = new Uint8Array(count);
    const foliage = new Uint8Array(count);
    const crown = new Uint8Array(count);
    const dark = new Uint8Array(count);
    const lum = new Float32Array(count);

    for (let i = 0, p = 0; i < count; i += 1, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const light = 0.3 * r + 0.59 * g + 0.11 * b;
      const greenBlue = g - b;
      const blueRed = b - r;
      const redGreen = r - g;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      lum[i] = light;

      roof[i] = redGreen > 1 && r > b + 8 && sat > 24 && light > 46 ? 1 : 0;
      field[i] = greenBlue > 44 && light > 66 && blueRed < -24 ? 1 : 0;
      meadow[i] =
        greenBlue > 41 && light > 84 && blueRed < -28 && redGreen > -11 ? 1 : 0;
      rockSeed[i] =
        sat < 32 &&
        Math.abs(redGreen) < 7 &&
        Math.abs(g - b) < 16 &&
        light > 74 &&
        greenBlue < 32
          ? 1
          : 0;
      rockAllow[i] =
        sat < 48 &&
        redGreen > -7 &&
        light > 48 &&
        greenBlue < 40 &&
        blueRed > -58
          ? 1
          : 0;

      const waterish = blueRed > 10 && greenBlue < 30 && light > 40;
      foliage[i] =
        redGreen <= -5 &&
        g > b + 2 &&
        greenBlue < 46 &&
        light < 120 &&
        light > 22 &&
        blueRed > -46 &&
        !roof[i] &&
        !field[i] &&
        !meadow[i] &&
        !waterish &&
        !water[i]
          ? 1
          : 0;
      crown[i] =
        redGreen <= -6 &&
        g > b + 4 &&
        greenBlue < 42 &&
        light < 104 &&
        light > 26 &&
        blueRed > -36 &&
        !roof[i] &&
        !field[i] &&
        !water[i]
          ? 1
          : 0;
      dark[i] =
        redGreen <= -6 && g > b && light < 58 && light > 14 && !water[i] ? 1 : 0;
    }

    let rock = growMask(rockSeed, rockAllow, width, height);
    rock = morph(rock, width, height, 2, "dilate");

    for (let i = 0; i < count; i += 1) {
      if (rock[i]) {
        foliage[i] = 0;
        crown[i] = 0;
        dark[i] = 0;
      }
    }

    const seeds = [];
    for (let x = 0; x < width; x += 1) {
      if (foliage[x]) seeds.push(x);
      const bottom = (height - 1) * width + x;
      if (foliage[bottom]) seeds.push(bottom);
    }
    for (let y = 0; y < height; y += 1) {
      const left = y * width;
      if (foliage[left]) seeds.push(left);
      const right = left + width - 1;
      if (foliage[right]) seeds.push(right);
    }
    const forest = flood(foliage, seeds, width, height);

    let cand = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      cand[i] = forest[i] || crown[i] ? 1 : 0;
    }
    cand = morph(cand, width, height, 1, "dilate");
    cand = morph(cand, width, height, 1, "erode");
    for (let i = 0; i < count; i += 1) {
      if (roof[i] || field[i] || rock[i] || water[i]) cand[i] = 0;
      if (meadow[i] && lum[i] > 96 && data[i * 4] - data[i * 4 + 1] > -8) {
        cand[i] = 0;
      }
    }

    const near = morph(cand, width, height, 2, "dilate");
    for (let i = 0; i < count; i += 1) {
      if (dark[i] && near[i]) cand[i] = 1;
      if (roof[i] || field[i] || rock[i] || water[i]) cand[i] = 0;
    }

    const kept = dropSmall(cand, width, height, 16);
    const weight = blurWeight(kept, width, height, 1.35);
    for (let i = 0; i < count; i += 1) {
      weight[i] = Math.min(1, weight[i] * 1.15);
      if (water[i]) weight[i] = 0;
      if (rock[i]) weight[i] *= 0.05;
      if (roof[i]) weight[i] = 0;
      if (field[i]) weight[i] *= 0.08;
    }
    return { kept, weight, rock, roof, field };
  }

  function buildLayers(image) {
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const map = makeCanvas(width, height);
    const mapCtx = map.getContext("2d", { willReadFrequently: true });
    mapCtx.drawImage(image, 0, 0);
    const pixels = mapCtx.getImageData(0, 0, width, height);
    const stream = traceStream(pixels.data, width, height);
    const canopy = buildCanopy(pixels.data, stream.water, width, height);
    const waterWeight = blurWeight(stream.water, width, height, 1);
    for (let i = 0; i < waterWeight.length; i += 1) {
      waterWeight[i] = Math.min(1, Math.max(0, waterWeight[i]));
    }

    const slope = new Float32Array(height);
    for (let y = 1; y < height; y += 1) {
      if (
        y >= stream.first &&
        y <= stream.last &&
        !Number.isNaN(stream.center[y]) &&
        !Number.isNaN(stream.center[y - 1])
      ) {
        slope[y] = stream.center[y] - stream.center[y - 1];
      }
    }

    state.width = width;
    state.height = height;
    state.map = map;
    state.mapPixels = pixels;
    state.clearing = null;
    state.clearings = [];
    state.source = pixels.data;
    state.frameImage = mapCtx.createImageData(width, height);
    state.framePixels = state.frameImage.data;
    state.canopyWeight = canopy.weight;
    state.waterWeight = waterWeight;
    state.water = stream.water;
    state.center = stream.center;
    state.slope = slope;
    state.riverFirst = stream.first;
    state.riverLast = stream.last;
    const active = [];
    for (let i = 0; i < canopy.weight.length; i += 1) {
      if (canopy.weight[i] > 0.03 || waterWeight[i] > 0.03) active.push(i);
    }
    state.active = active;
    if (state.gl && state.gl.dispose) state.gl.dispose();
    state.gl = createAnimator(
      width,
      height,
      pixels.data,
      canopy.weight,
      waterWeight,
      slope,
    );
  }

  function readPixels(image) {
    const node = makeCanvas(image.naturalWidth, image.naturalHeight);
    const nodeCtx = node.getContext("2d", { willReadFrequently: true });
    nodeCtx.drawImage(image, 0, 0);
    return nodeCtx.getImageData(0, 0, node.width, node.height).data;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Could not load ${src}`));
      image.src = src;
    });
  }

  // The cleared map is the same scene with grass where the forest stands, and
  // the tree map gives every pixel the number of the tree it belongs to.
  async function loadClearing(loadId, portrait) {
    const base = mapSrc(portrait).replace(".jpg", "");
    const [grass, trees] = await Promise.all([
      loadImage(`${base}-cleared.jpg`),
      loadImage(`${base}-trees.png`),
    ]);
    if (loadId !== state.loadId) return;

    const ids = readPixels(trees);
    const labels = new Uint16Array(ids.length / 4);
    const bounds = [];
    for (let i = 0, p = 0; i < labels.length; i += 1, p += 4) {
      const label = ids[p] * 256 + ids[p + 1];
      if (!label) continue;
      labels[i] = label;
      const x = i % state.width;
      const y = (i / state.width) | 0;
      const box = bounds[label];
      if (!box) {
        bounds[label] = { x0: x, y0: y, x1: x, y1: y };
      } else {
        box.x0 = Math.min(box.x0, x);
        box.x1 = Math.max(box.x1, x);
        box.y1 = y;
      }
    }

    state.clearing = {
      grass: readPixels(grass),
      labels,
      bounds,
      forest: state.source.slice(),
      canopy: state.canopyWeight.slice(),
    };
    for (const id of felledTrees[layoutKey(portrait)]) paintClearing(planClearing(id), 1);
    donors = findDonors();
    for (const tree of plantedTrees[layoutKey(portrait)]) {
      tree.painted = false;
      tree.under = null;
      if (!tree.felled) paintGrown(tree);
    }
    if (!state.running) drawStatic();
  }

  function findDonors() {
    const { labels, bounds } = state.clearing;
    const found = [];
    for (let label = 1; label < bounds.length; label += 1) {
      const box = bounds[label];
      if (!box) continue;
      const width = box.x1 - box.x0 + 1;
      const height = box.y1 - box.y0 + 1;
      if (width < 22 || width > 44 || height < 24 || height > 54) continue;
      let pixels = 0;
      let foreign = 0;
      let leafy = 0;
      let gray = 0;
      let wet = 0;
      const x0 = Math.max(0, box.x0 - 4);
      const y0 = Math.max(0, box.y0 - 4);
      const x1 = Math.min(state.width - 1, box.x1 + 4);
      const y1 = Math.min(state.height - 1, box.y1 + 4);
      const forest = state.clearing.forest;
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const i = y * state.width + x;
          const at = labels[i];
          if (state.water[i]) wet += 1;
          const p = i * 4;
          const r = forest[p];
          const g = forest[p + 1];
          const b = forest[p + 2];
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (sat < 28 && Math.abs(r - g) < 12 && Math.abs(g - b) < 16 && r > 80) gray += 1;
          if (at === label) {
            pixels += 1;
            if (g > r + 1 && g > b && g > 26) leafy += 1;
          } else if (at) foreign += 1;
        }
      }
      if (pixels >= 300 && foreign <= 40 && wet === 0 && gray <= 4 && leafy / pixels >= 0.62) {
        found.push(label - 1);
      }
    }
    return found;
  }

  function grassy(data, i) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    return g > r + 2 && g > b && g > 40 && b < 120;
  }

  function openPixel(i, grass, labels) {
    if (state.water[i]) return false;
    const p = i * 4;
    const delta =
      Math.abs(state.source[p] - grass[p]) +
      Math.abs(state.source[p + 1] - grass[p + 1]) +
      Math.abs(state.source[p + 2] - grass[p + 2]);
    // Standing forest still differs from the cleared map. A felled stump matches it.
    if (labels[i] ? delta > 24 : delta > 30) return false;
    return grassy(state.source, i);
  }

  function groundFits(layout, x, y, half) {
    if (layout !== layoutKey(state.portrait) || !state.clearing) return false;
    const { grass, labels } = state.clearing;
    const x0 = Math.max(0, Math.floor(x - half));
    const y0 = Math.max(0, Math.floor(y - half * 2));
    const x1 = Math.min(state.width - 1, Math.ceil(x + half));
    const y1 = Math.min(state.height - 1, Math.ceil(y + 2));
    let clear = 0;
    let total = 0;
    for (let py = y0; py <= y1; py += 2) {
      for (let px = x0; px <= x1; px += 2) {
        const i = py * state.width + px;
        total += 1;
        if (state.water[i]) return false;
        if (openPixel(i, grass, labels)) clear += 1;
      }
    }
    return total > 0 && clear / total >= 0.78;
  }

  function treeSize(layout) {
    if (layout !== layoutKey(state.portrait) || !state.clearing) return null;
    if (!donors.length) donors = findDonors();
    if (!donors.length) return null;
    const donor = donors[Math.floor(Math.random() * donors.length)];
    const box = state.clearing.bounds[donor + 1];
    if (!box) return null;
    return {
      donor,
      half: Math.max(8, Math.round((box.x1 - box.x0 + 1) / 2)),
    };
  }

  function refreshRegion(x0, y0, width, height) {
    state.map.getContext("2d").putImageData(state.mapPixels, 0, 0, x0, y0, width, height);
    if (state.gl) state.gl.update(x0, y0, width, height);
    const active = [];
    for (let i = 0; i < state.canopyWeight.length; i += 1) {
      if (state.canopyWeight[i] > 0.03 || state.waterWeight[i] > 0.03) active.push(i);
    }
    state.active = active;
    if (!state.running) drawStatic();
  }

  function paintGrown(tree) {
    if (!state.clearing || tree.painted) return;
    const donor = tree.donor;
    const box = state.clearing.bounds[donor + 1];
    if (!box) return;
    const [trunkX, trunkY] = tree.trunk;
    const pad = 3;
    const x0 = Math.max(0, box.x0 - pad);
    const y0 = Math.max(0, box.y0 - pad);
    const x1 = Math.min(state.width - 1, box.x1 + pad);
    const y1 = Math.min(state.height - 1, box.y1 + pad);
    const width = x1 - x0 + 1;
    const height = y1 - y0 + 1;
    const under = new Uint8ClampedArray(width * height * 4);
    const underCanopy = new Float32Array(width * height);
    const { labels, forest, grass, canopy } = state.clearing;

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dx = Math.round(tree.x + (x - trunkX));
        const dy = Math.round(tree.y + (y - trunkY));
        if (dx < 0 || dy < 0 || dx >= state.width || dy >= state.height) continue;
        const src = y * state.width + x;
        const dst = dy * state.width + dx;
        const n = (y - y0) * width + (x - x0);
        const dp = dst * 4;
        under.set(state.source.subarray(dp, dp + 4), n * 4);
        underCanopy[n] = state.canopyWeight[dst];

        const label = labels[src];
        let near = label === donor + 1;
        if (!near) {
          for (let oy = -2; oy <= 2 && !near; oy += 1) {
            for (let ox = -2; ox <= 2; ox += 1) {
              const xx = x + ox;
              const yy = y + oy;
              if (xx < 0 || yy < 0 || xx >= state.width || yy >= state.height) continue;
              if (labels[yy * state.width + xx] === donor + 1) near = true;
            }
          }
        }
        if (!near) continue;
        const sp = src * 4;
        const diff =
          Math.abs(forest[sp] - grass[sp]) +
          Math.abs(forest[sp + 1] - grass[sp + 1]) +
          Math.abs(forest[sp + 2] - grass[sp + 2]);
        let alpha = Math.max(0, Math.min(1, (diff - 12) / 36));
        if (label === donor + 1) alpha = Math.max(alpha, 0.94);
        if (alpha < 0.08) continue;
        for (let c = 0; c < 3; c += 1) {
          state.source[dp + c] = forest[sp + c] * alpha + state.source[dp + c] * (1 - alpha);
        }
        state.canopyWeight[dst] = Math.max(
          state.canopyWeight[dst],
          canopy[src] * alpha,
        );
      }
    }

    tree.under = {
      x0: Math.round(tree.x + (x0 - trunkX)),
      y0: Math.round(tree.y + (y0 - trunkY)),
      width,
      height,
      pixels: under,
      canopy: underCanopy,
    };
    tree.painted = true;
    const rx0 = Math.max(0, tree.under.x0);
    const ry0 = Math.max(0, tree.under.y0);
    const rx1 = Math.min(state.width, tree.under.x0 + width);
    const ry1 = Math.min(state.height, tree.under.y0 + height);
    if (rx1 > rx0 && ry1 > ry0) refreshRegion(rx0, ry0, rx1 - rx0, ry1 - ry0);
  }

  function plantTree(layout, x, y, donorId) {
    if (layout !== layoutKey(state.portrait) || !state.clearing) return null;
    if (!donors.length) donors = findDonors();
    if (!donors.length) return null;
    const donor = donorId ?? donors[Math.floor(Math.random() * donors.length)];
    const box = state.clearing.bounds[donor + 1];
    if (!box) return null;
    const id = 10000 + plantedTrees[layout].length;
    const tree = {
      id,
      x,
      y,
      donor,
      half: Math.max(8, Math.round((box.x1 - box.x0 + 1) / 2)),
      trunk: trunkOf(donor),
      felled: false,
      painted: false,
    };
    plantedTrees[layout].push(tree);
    paintGrown(tree);
    return { id, half: tree.half };
  }

  function trunkOf(donor) {
    const label = donor + 1;
    const box = state.clearing.bounds[label];
    const { labels } = state.clearing;
    const xs = [];
    let y1 = box.y0;
    for (let y = box.y0; y <= box.y1; y += 1) {
      for (let x = box.x0; x <= box.x1; x += 1) {
        if (labels[y * state.width + x] !== label) continue;
        y1 = y;
        if (y > box.y0 + (box.y1 - box.y0) * 0.7) xs.push(x);
      }
    }
    xs.sort((a, b) => a - b);
    return [xs[Math.floor(xs.length / 2)] || Math.round((box.x0 + box.x1) / 2), y1];
  }

  function liftGrown(tree) {
    if (!tree.painted || !tree.under) return;
    const { x0, y0, width, height, pixels, canopy } = tree.under;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const dx = x0 + x;
        const dy = y0 + y;
        if (dx < 0 || dy < 0 || dx >= state.width || dy >= state.height) continue;
        const n = y * width + x;
        const dst = dy * state.width + dx;
        state.source.set(pixels.subarray(n * 4, n * 4 + 4), dst * 4);
        state.canopyWeight[dst] = canopy[n];
      }
    }
    tree.painted = false;
  }

  function grownOver(plan) {
    const x1 = plan.x0 + plan.width;
    const y1 = plan.y0 + plan.height;
    return plantedTrees[layoutKey(state.portrait)].filter((tree) => {
      if (tree.felled || !tree.painted || !tree.under) return false;
      const box = tree.under;
      return box.x0 < x1 && box.x0 + box.width > plan.x0 && box.y0 < y1 && box.y0 + box.height > plan.y0;
    });
  }

  function uprootTree(layout, id) {
    const tree = plantedTrees[layout].find((item) => item.id === id);
    if (!tree || tree.felled) return;
    tree.felled = true;
    if (layout !== layoutKey(state.portrait) || !tree.painted || !tree.under) return;
    const { x0, y0, width, height } = tree.under;
    liftGrown(tree);
    const rx0 = Math.max(0, x0);
    const ry0 = Math.max(0, y0);
    const rx1 = Math.min(state.width, x0 + width);
    const ry1 = Math.min(state.height, y0 + height);
    if (rx1 > rx0 && ry1 > ry0) refreshRegion(rx0, ry0, rx1 - rx0, ry1 - ry0);
  }

  function planClearing(id) {
    const { labels, bounds } = state.clearing;
    const felled = felledTrees[layoutKey(state.portrait)];
    const box = bounds[id + 1];
    if (!box) return null;

    const pad = 6;
    const x0 = Math.max(0, box.x0 - pad);
    const y0 = Math.max(0, box.y0 - pad);
    const width = Math.min(state.width - 1, box.x1 + pad) - x0 + 1;
    const height = Math.min(state.height - 1, box.y1 + pad) - y0 + 1;
    const felledAt = new Uint8Array(width * height);
    const unowned = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const label = labels[(y0 + y) * state.width + x0 + x];
        const i = y * width + x;
        if (!label) unowned[i] = 1;
        else if (felled.has(label - 1)) felledAt[i] = 1;
      }
    }

    // Take the ground shadow around the trunk too, but never a standing neighbour.
    const spread = morph(felledAt, width, height, 3, "dilate");
    const mask = new Float32Array(width * height);
    for (let i = 0; i < mask.length; i += 1) {
      mask[i] = felledAt[i] || (spread[i] && unowned[i]) ? 1 : 0;
    }

    const from = new Float32Array(width * height);
    const to = new Float32Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let sum = 0;
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let ox = -1; ox <= 1; ox += 1) {
            const xx = Math.min(width - 1, Math.max(0, x + ox));
            const yy = Math.min(height - 1, Math.max(0, y + oy));
            sum += mask[yy * width + xx];
          }
        }
        const i = y * width + x;
        from[i] = state.clearing.alpha?.[(y0 + y) * state.width + x0 + x] || 0;
        to[i] = Math.max(from[i], sum / 9);
      }
    }
    return { x0, y0, width, height, from, to };
  }

  function paintClearing(plan, progress) {
    if (!plan) return;
    const clearing = state.clearing;
    clearing.alpha = clearing.alpha || new Float32Array(state.width * state.height);
    const { x0, y0, width, height, from, to } = plan;
    // Lift any grown tree first so the clearing writes the ground underneath it.
    const lifted = grownOver(plan);
    for (const tree of lifted) liftGrown(tree);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const n = y * width + x;
        const i = (y0 + y) * state.width + x0 + x;
        const alpha = Math.max(
          clearing.alpha[i],
          from[n] + (to[n] - from[n]) * progress,
        );
        clearing.alpha[i] = alpha;
        const p = i * 4;
        for (let c = 0; c < 3; c += 1) {
          state.source[p + c] =
            clearing.forest[p + c] * (1 - alpha) + clearing.grass[p + c] * alpha;
        }
        state.canopyWeight[i] = clearing.canopy[i] * (1 - alpha);
      }
    }
    state.map.getContext("2d").putImageData(state.mapPixels, 0, 0, x0, y0, width, height);
    if (state.gl) state.gl.update(x0, y0, width, height);
    for (const tree of lifted) paintGrown(tree);
  }

  function paintClearings(now) {
    if (!state.clearings.length) return;
    state.clearings = state.clearings.filter((plan) => {
      const progress = Math.min(1, Math.max(0, (now - plan.started) / FELL_FADE_MS));
      paintClearing(plan, progress);
      return progress < 1;
    });
  }

  function clearTree(layout, id) {
    if (felledTrees[layout].has(id)) return;
    felledTrees[layout].add(id);
    if (layout !== layoutKey(state.portrait) || !state.clearing) return;
    const plan = planClearing(id);
    if (!plan) return;
    if (state.running) {
      plan.started = performance.now();
      state.clearings.push(plan);
    } else {
      paintClearing(plan, 1);
      if (!document.hidden) drawStatic();
    }
  }

  // Rests the sway and stream while another view covers the map. Trees felled
  // in the meantime are still cleared.
  function setPaused(paused) {
    state.paused = paused;
    if (!document.hidden) start();
  }

  window.manorMap = { clearTree, setPaused, plantTree, uprootTree, groundFits, treeSize };

  function weightTexture(weight) {
    const data = new Uint8Array(weight.length * 4);
    for (let i = 0, p = 0; i < weight.length; i += 1, p += 4) {
      const value = Math.round(Math.min(1, Math.max(0, weight[i])) * 255);
      data[p] = value;
      data[p + 1] = value;
      data[p + 2] = value;
      data[p + 3] = 255;
    }
    return data;
  }

  function makeTexture(gl, width, height, data) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      width,
      height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      data,
    );
    return texture;
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "shader compile failed");
    }
    return shader;
  }

  function createAnimator(width, height, source, canopy, water, slope) {
    const gl = displayGl;
    if (!gl) return null;

    let vertex;
    let fragment;
    try {
      vertex = compile(
        gl,
        gl.VERTEX_SHADER,
        `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
        `,
      );
      fragment = compile(
        gl,
        gl.FRAGMENT_SHADER,
        `
        precision highp float;
        uniform sampler2D uMap;
        uniform sampler2D uCanopy;
        uniform sampler2D uWater;
        uniform sampler2D uSlope;
        uniform float uTime;
        uniform float uMotion;
        uniform vec2 uMapSize;
        uniform vec2 uCanvasSize;
        varying vec2 vUv;

        vec2 mapUv(vec2 px) {
          return vec2(px.x / uMapSize.x, px.y / uMapSize.y);
        }

        void main() {
          vec2 screen = vec2(vUv.x * uCanvasSize.x, (1.0 - vUv.y) * uCanvasSize.y);
          float scale = max(uCanvasSize.x / uMapSize.x, uCanvasSize.y / uMapSize.y);
          vec2 origin = (uCanvasSize - uMapSize * scale) * 0.5;
          vec2 px = (screen - origin) / scale;
          px = clamp(px, vec2(0.5), uMapSize - 0.5);
          vec2 uv = mapUv(px);
          vec3 color = texture2D(uMap, uv).rgb;

          if (uMotion > 0.5) {
            float cw = texture2D(uCanopy, uv).r;
            float ww = texture2D(uWater, uv).r;

            if (cw > 0.03) {
              float swayX =
                sin(uTime * 0.85 + px.y * 0.031 + px.x * 0.012) * 2.8 +
                sin(uTime * 1.35 + px.y * 0.055 + px.x * 0.004 + 0.7) * 1.25 +
                sin(uTime * 0.42 + px.x * 0.018 + 1.3) * 0.7;
              float swayY =
                sin(uTime * 0.7 + px.x * 0.027 + px.y * 0.01) * 1.0 +
                sin(uTime * 1.1 + px.y * 0.02) * 0.42;
              vec3 warped = texture2D(uMap, mapUv(px - vec2(swayX, swayY) * cw)).rgb;
              color = mix(color, warped, cw);
            }

            if (ww > 0.03) {
              float slope = texture2D(uSlope, vec2(0.5, (px.y + 0.5) / uMapSize.y)).r * 4.0 - 2.0;
              float phase = px.y * 0.21 - uTime * 4.8;
              float along = (3.1 * sin(phase) + 1.7 * sin(phase * 0.53 + 1.2)) * ww;
              float across = 1.05 * sin(px.y * 0.11 - uTime * 2.4) * ww;
              vec3 warped = texture2D(
                uMap,
                mapUv(px - vec2(across + slope * along, along))
              ).rgb;
              color = mix(color, warped, ww);

              float sheen = sin(px.y * 0.22 - uTime * 5.4 + sin(px.x * 0.05) * 0.45);
              sheen = max(sheen, 0.0);
              sheen = sheen * sheen * sheen;
              color += vec3(0.16, 0.2, 0.24) * sheen * ww;

              float sheen2 = sin(px.y * 0.14 - uTime * 3.5 + 1.7);
              sheen2 = max(sheen2, 0.0);
              sheen2 = sheen2 * sheen2 * sheen2 * sheen2;
              color += vec3(0.09, 0.12, 0.15) * sheen2 * ww;
            }
          }

          gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
        }
        `,
      );
    } catch (err) {
      return null;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const mapData = new Uint8Array(source);
    const slopeData = new Uint8Array(height * 4);
    for (let y = 0; y < height; y += 1) {
      const encoded = Math.round(((slope[y] + 2) / 4) * 255);
      const p = y * 4;
      slopeData[p] = encoded;
      slopeData[p + 1] = encoded;
      slopeData[p + 2] = encoded;
      slopeData[p + 3] = 255;
    }

    const textures = [
      makeTexture(gl, width, height, mapData),
      makeTexture(gl, width, height, weightTexture(canopy)),
      makeTexture(gl, width, height, weightTexture(water)),
      makeTexture(gl, 1, height, slopeData),
    ];
    const names = ["uMap", "uCanopy", "uWater", "uSlope"];
    for (let i = 0; i < textures.length; i += 1) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, textures[i]);
      gl.uniform1i(gl.getUniformLocation(program, names[i]), i);
    }
    gl.uniform2f(gl.getUniformLocation(program, "uMapSize"), width, height);
    const timeLoc = gl.getUniformLocation(program, "uTime");
    const motionLoc = gl.getUniformLocation(program, "uMotion");
    const canvasLoc = gl.getUniformLocation(program, "uCanvasSize");

    function updateRegion(unit, data, x, y, w, h) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }

    return {
      textures,
      update(x, y, w, h) {
        const pixels = new Uint8Array(w * h * 4);
        const weights = new Float32Array(w * h);
        for (let row = 0; row < h; row += 1) {
          const start = (y + row) * width + x;
          pixels.set(source.subarray(start * 4, (start + w) * 4), row * w * 4);
          weights.set(canopy.subarray(start, start + w), row * w);
        }
        updateRegion(0, pixels, x, y, w, h);
        updateRegion(1, weightTexture(weights), x, y, w, h);
      },
      draw(time, motion) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        for (let i = 0; i < textures.length; i += 1) {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, textures[i]);
          gl.uniform1i(gl.getUniformLocation(program, names[i]), i);
        }
        gl.uniform2f(gl.getUniformLocation(program, "uMapSize"), width, height);
        gl.uniform2f(canvasLoc, canvas.width, canvas.height);
        gl.uniform1f(timeLoc, time);
        gl.uniform1f(motionLoc, motion ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      dispose() {
        for (let i = 0; i < textures.length; i += 1) gl.deleteTexture(textures[i]);
      },
    };
  }

  function sample(src, width, height, sx, sy, out) {
    if (sx < 0) sx = 0;
    else if (sx > width - 1.001) sx = width - 1.001;
    if (sy < 0) sy = 0;
    else if (sy > height - 1.001) sy = height - 1.001;
    const x0 = sx | 0;
    const y0 = sy | 0;
    const x1 = x0 + 1 < width ? x0 + 1 : width - 1;
    const y1 = y0 + 1 < height ? y0 + 1 : height - 1;
    const wx = sx - x0;
    const wy = sy - y0;
    const i00 = (y0 * width + x0) * 4;
    const i10 = (y0 * width + x1) * 4;
    const i01 = (y1 * width + x0) * 4;
    const i11 = (y1 * width + x1) * 4;
    for (let c = 0; c < 3; c += 1) {
      const top = src[i00 + c] * (1 - wx) + src[i10 + c] * wx;
      const bot = src[i01 + c] * (1 - wx) + src[i11 + c] * wx;
      out[c] = top * (1 - wy) + bot * wy;
    }
  }

  function animateFrameCpu(time) {
    const width = state.width;
    const height = state.height;
    const src = state.source;
    const dst = state.framePixels;
    const canopy = state.canopyWeight;
    const water = state.waterWeight;
    const rgb = animateFrameCpu.rgb || new Float32Array(3);
    animateFrameCpu.rgb = rgb;
    dst.set(src);

    const active = state.active;
    for (let n = 0; n < active.length; n += 1) {
      const i = active[n];
      const x = i % width;
      const y = (i / width) | 0;
      const p = i * 4;
      const cw = canopy[i];
      const ww = water[i];
      let r = src[p];
      let g = src[p + 1];
      let b = src[p + 2];

      if (cw > 0.03) {
        const swayX =
          Math.sin(time * 0.85 + y * 0.031 + x * 0.012) * 2.8 +
          Math.sin(time * 1.35 + y * 0.055 + x * 0.004 + 0.7) * 1.25 +
          Math.sin(time * 0.42 + x * 0.018 + 1.3) * 0.7;
        const swayY =
          Math.sin(time * 0.7 + x * 0.027 + y * 0.01) * 1.0 +
          Math.sin(time * 1.1 + y * 0.02) * 0.42;
        sample(src, width, height, x - swayX * cw, y - swayY * cw, rgb);
        r = r * (1 - cw) + rgb[0] * cw;
        g = g * (1 - cw) + rgb[1] * cw;
        b = b * (1 - cw) + rgb[2] * cw;
      }

      if (ww > 0.03) {
        const phase = y * 0.21 - time * 4.6;
        const along =
          (3.1 * Math.sin(phase) + 1.7 * Math.sin(phase * 0.53 + 1.2)) * ww;
        const across = 1.05 * Math.sin(y * 0.11 - time * 2.4) * ww;
        sample(
          src,
          width,
          height,
          x - across - state.slope[y] * along,
          y - along,
          rgb,
        );
        r = r * (1 - ww) + rgb[0] * ww;
        g = g * (1 - ww) + rgb[1] * ww;
        b = b * (1 - ww) + rgb[2] * ww;

        let sheen = Math.sin(y * 0.22 - time * 5.1 + Math.sin(x * 0.05) * 0.45);
        sheen = sheen > 0 ? sheen * sheen * sheen : 0;
        r += sheen * ww * 40;
        g += sheen * ww * 50;
        b += sheen * ww * 60;

        let sheen2 = Math.sin(y * 0.14 - time * 3.3 + 1.7);
        sheen2 = sheen2 > 0 ? sheen2 * sheen2 * sheen2 * sheen2 : 0;
        r += sheen2 * ww * 22;
        g += sheen2 * ww * 30;
        b += sheen2 * ww * 38;
      }

      dst[p] = r < 0 ? 0 : r > 255 ? 255 : r;
      dst[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      dst[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      dst[p + 3] = 255;
    }

    const frame = animateFrameCpu.canvas || makeCanvas(width, height);
    animateFrameCpu.canvas = frame;
    if (frame.width !== width || frame.height !== height) {
      frame.width = width;
      frame.height = height;
    }
    frame.getContext("2d").putImageData(state.frameImage, 0, 0);
    return frame;
  }

  function animateFrame(time) {
    if (state.gl) {
      state.gl.draw(time, true);
      return null;
    }
    return animateFrameCpu(time);
  }

  function viewportSize() {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || stage?.clientWidth || window.innerWidth);
    const cssH = Math.max(1, rect.height || stage?.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return {
      pixelW: Math.max(1, Math.round(cssW * dpr)),
      pixelH: Math.max(1, Math.round(cssH * dpr)),
    };
  }

  function fitCanvas() {
    if (!state.map) return;
    const { pixelW, pixelH } = viewportSize();
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
  }

  function drawCover(target, image) {
    const scale = Math.max(canvas.width / state.width, canvas.height / state.height);
    const dw = state.width * scale;
    const dh = state.height * scale;
    const dx = (canvas.width - dw) / 2;
    const dy = (canvas.height - dh) / 2;
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = "high";
    target.drawImage(image, dx, dy, dw, dh);
  }

  function present(image) {
    if (!ctx) return;
    fitCanvas();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#1d3a22";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawCover(ctx, image);
    state.painted = true;
    stage?.classList.add("is-live");
  }

  function presentGl(time, motion) {
    if (!state.gl) return false;
    fitCanvas();
    state.gl.draw(time, motion);
    state.painted = true;
    stage?.classList.add("is-live");
    return true;
  }

  function drawStatic() {
    if (!state.map) return;
    if (presentGl(0, false)) return;
    present(state.map);
  }

  function render(now) {
    if (!state.source) return;
    if (state.gl) {
      presentGl(now / 1000, true);
      return;
    }
    present(animateFrame(now / 1000));
  }

  function tick(time) {
    if (!state.running) return;
    paintClearings(performance.now());
    render(time);
    state.frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(state.frame);
    if (!state.map) return;
    if (state.paused || reduceMotion.matches) {
      state.running = false;
      drawStatic();
      return;
    }
    state.running = true;
    state.frame = requestAnimationFrame(tick);
  }

  function stop() {
    state.running = false;
    cancelAnimationFrame(state.frame);
  }

  function prepare(image, loadId) {
    if (loadId !== state.loadId) return;
    buildLayers(image);
    // Waits for the felled trees to be cleared, so they are never seen vanishing.
    loadClearing(loadId, state.portrait)
      .catch((error) => console.error(error))
      .then(() => {
        if (loadId === state.loadId && !document.hidden) start();
      });
  }

  function loadMap() {
    const portrait = portraitQuery.matches;
    state.portrait = portrait;
    const loadId = state.loadId + 1;
    state.loadId = loadId;
    const image = new Image();
    image.decoding = "async";
    image.onload = () => prepare(image, loadId);
    image.src = mapSrc(portrait);
  }

  function syncLayout() {
    if (!state.map) return;
    if (portraitQuery.matches !== state.portrait) {
      stop();
      loadMap();
      return;
    }
    if (reduceMotion.matches || !state.running) drawStatic();
    else render(performance.now());
  }

  window.addEventListener("resize", syncLayout);
  if (stage && "ResizeObserver" in window) {
    new ResizeObserver(syncLayout).observe(stage);
  }

  reduceMotion.addEventListener("change", () => {
    if (state.map) start();
  });

  document.addEventListener("visibilitychange", () => {
    if (!state.map) return;
    if (document.hidden) stop();
    else start();
  });

  loadMap();
})();
