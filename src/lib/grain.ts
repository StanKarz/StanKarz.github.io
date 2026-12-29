/**
 * Prints a tone map as fine dots, using Atkinson dithering.
 *
 * It runs in the browser because a dither only looks clean when every dot covers a whole number of
 * screen pixels. A ready-made picture gets resized to fit the window, which smears the dots into bands.
 */

/** Fewest dots across the print. Screens with twice as many pixels, or more, get bigger dots. */
const MIN_COLUMNS = 1000;
/** Random wobble in the threshold, so flat areas don't settle into a pattern. */
const JITTER = 0.24;
/** Tones below this (of 255) stay bare, which keeps compression noise out of the sky. */
const BARE = 5;
/** The top row of the tone map is empty sky. Anything brighter there means the pixels aren't ours. */
const SKY_LIMIT = 32;
const TONE_ASPECT = 1.6;
/** Wait this long after the last size change before printing again, in ms. */
const SETTLE = 150;

/** Mark each dot by its alpha alone; `ink` gives it a colour. */
function dither({ data, width, height }: ImageData): void {
  const stride = width + 4;
  const light = new Float32Array(stride * (height + 2));
  let seed = 3;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = (y * width + x) * 4;
      const i = y * stride + x + 2;
      const tone = data[pixel];
      const value = light[i] + 1 - tone / 255;
      seed = (seed * 16807) % 2147483647;
      const dot = value <= 0.5 + (seed / 2147483647 - 0.5) * JITTER;
      const error = (value - (dot ? 0 : 1)) / 8;
      light[i + 1] += error;
      light[i + 2] += error;
      light[i + stride - 1] += error;
      light[i + stride] += error;
      light[i + stride + 1] += error;
      light[i + 2 * stride] += error;
      data[pixel + 3] = dot && tone >= BARE ? 255 : 0;
    }
  }
}

/** Colour the dots with the canvas's own CSS colour. */
function ink(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = getComputedStyle(canvas).color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/** Privacy settings can make a canvas hand back white or random pixels instead of the picture. */
function isGenuine({ data, width }: ImageData): boolean {
  for (let x = 0; x < width; x++) if (data[x * 4] > SKY_LIMIT) return false;
  return true;
}

function print(canvas: HTMLCanvasElement, tone: HTMLImageElement, cssWidth: number): void {
  const screenWidth = Math.floor(cssWidth * devicePixelRatio);
  const cell = Math.max(1, Math.floor(screenWidth / MIN_COLUMNS));
  const width = Math.floor(screenWidth / cell);
  const height = Math.round(width / TONE_ASPECT);
  if (height < 1) return;

  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${(width * cell) / devicePixelRatio}px`;

  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tone, 0, 0, width, height);
  const dots = ctx.getImageData(0, 0, width, height);
  if (!isGenuine(dots)) throw new Error('This browser does not let pages read a canvas');
  dither(dots);
  ctx.putImageData(dots, 0, 0);
  ink(canvas);
}

/**
 * Fill `canvas` from the tone map at `toneUrl`, then keep up with the window size and the theme.
 * Rejects if the tone map won't load or the browser doesn't allow reading a canvas.
 */
export async function startGrain(canvas: HTMLCanvasElement, toneUrl: string): Promise<void> {
  const tone = new Image();
  tone.src = toneUrl;
  await tone.decode();
  if (!canvas.isConnected) return; // the visitor has already moved on

  const scene = canvas.parentElement!;
  let printed = scene.getBoundingClientRect().width;
  print(canvas, tone, printed);

  let settling: number | undefined;
  const resize = new ResizeObserver(() => {
    clearTimeout(settling);
    settling = window.setTimeout(() => {
      const { width } = scene.getBoundingClientRect();
      if (width === printed) return;
      printed = width;
      print(canvas, tone, width);
    }, SETTLE);
  });
  resize.observe(scene);
  const theme = new MutationObserver(() => ink(canvas));
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });

  document.addEventListener(
    'astro:before-swap',
    () => {
      clearTimeout(settling);
      resize.disconnect();
      theme.disconnect();
    },
    { once: true },
  );
}
