// node src/render.js <worker> <nworkers> [fps] [maxSeconds]
const { chromium } = require('playwright'); const path = require('path'); const { spawn } = require('child_process'); const fs = require('fs');
const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'timing.json')));
(async () => {
  const w = +process.argv[2], n = +process.argv[3], fps = +(process.argv[4] || 30), maxS = +(process.argv[5] || T._total);
  const total = Math.ceil(Math.min(T._total, maxS) * fps), per = Math.ceil(total / n), f0 = w * per, f1 = Math.min(total, f0 + per);
  fs.mkdirSync('build', { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '1', `build/seg_${w}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const b = await chromium.launch({ args: ['--disable-gpu-vsync'] }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + path.resolve(__dirname, 'index.html')); await p.evaluate(() => window.ready);
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    await p.evaluate(t => renderFrame(t), f / fps);
    const buf = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 300 === 0) console.log(`w${w} ${f - f0}/${f1 - f0} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close();
  console.log(`w${w} done ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})();
