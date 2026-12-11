// Copies the on-device text recognition (Tesseract) into public/ocr so the sleep screenshot analysis
// works offline and without any third-party CDN. Runs before every build (npm run build).
import { cpSync, mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const nm = (p) => new URL(`../node_modules/${p}`, import.meta.url).pathname;
const out = (p) => new URL(`../public/ocr/${p}`, import.meta.url).pathname;
mkdirSync(out('core'), { recursive: true });
mkdirSync(out('lang'), { recursive: true });
cpSync(nm('tesseract.js/dist/worker.min.js'), out('worker.min.js'));
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'])
  if (existsSync(nm(`tesseract.js-core/${f}`))) cpSync(nm(`tesseract.js-core/${f}`), out(`core/${f}`));
// compact integer LSTM model for German (1.3 MB) – reads digits and German/English labels
// stored unpacked: Android's packager unpacks *.gz assets, so a .gz name would not exist in the app
writeFileSync(out('lang/deu.traineddata'), gunzipSync(readFileSync(nm('@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz'))));
if (existsSync(out('lang/deu.traineddata.gz'))) rmSync(out('lang/deu.traineddata.gz'));
console.log('OCR files copied to public/ocr');
