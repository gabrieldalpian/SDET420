/** Draws the app icons from one SVG. Run: node assets/source/build.mjs (needs Google Chrome) */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = mkdtempSync(path.join(tmpdir(), 'tripsmart-icons-'));
// The "exit ahead" arrow of a guide sign: the main road and the way off it.
const arrow = (color = '#fff') => `
  <g fill="none" stroke="${color}" stroke-width="92">
    <path d="M430 800 V330"/><path d="M430 640 C430 540 480 500 560 470 L690 420"/>
  </g>
  <path fill="${color}" d="M430 190 L550 360 H310 Z"/>
  <path fill="${color}" d="M800 378 L698 518 L636 340 Z"/>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">${body}</svg>`;
const scaled = (s, body) => `<g transform="translate(512 512) scale(${s}) translate(-540 -495)">${body}</g>`;
const sign = `<rect width="1024" height="1024" fill="#00604A"/><rect x="72" y="72" width="880" height="880" rx="150" fill="none" stroke="#fff" stroke-width="26"/>`;
const files = {
  'icon.png': [1024, svg(sign + scaled(0.98, arrow()))],
  'icon-foreground.png': [1024, svg(scaled(0.72, arrow()))],
  'notification-icon.png': [96, svg(scaled(1.25, arrow()))],
  'splash.png': [800, svg(`<rect x="60" y="60" width="904" height="904" rx="160" fill="none" stroke="#fff" stroke-width="28"/>${scaled(0.98, arrow())}`)],
  'favicon.png': [64, svg(`<rect width="1024" height="1024" rx="200" fill="#00604A"/>${scaled(1.2, arrow())}`)],
};
for (const [name, [size, body]] of Object.entries(files)) {
  const page = path.join(tmp, 'p.html');
  writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent}div{width:${size}px;height:${size}px}svg{display:block}</style><div>${body}</div>`);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', `--window-size=${Math.max(size, 600)},${Math.max(size, 600)}`, `--user-data-dir=${tmp}/profile`, `--screenshot=${tmp}/s.png`, `file://${page}`], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${tmp}/s.png`, '-vf', `crop=${size}:${size}:0:0`, path.join(out, name)]);
  console.log(name, size);
}
