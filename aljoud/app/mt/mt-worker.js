// Translates on this device (lib/data/chat/on_device_web.dart talks to it).
// The words never leave the browser; only the translation files are downloaded,
// once, and kept in Cache Storage.
//
//   {id, cmd: 'have',      files}                -> {id, ok: [path, ..]}
//   {id, cmd: 'fetch',     files, url, headers}  -> {id, got} ... {id, ok: true}
//   {id, cmd: 'translate', files, texts}         -> {id, ok: [text, ..]}
//   anything that fails                          -> {id, error: code}
// files: [{role: 'model'|'shortlist'|'vocab', path, size, sha}], size = packed,
// sha = SHA-256 of the unpacked file. A worker holds the engine of ONE pair; the
// page starts another worker for another pair, so the memory is given back.
'use strict';

const STORE = 'mt-files-v1';
const PIECE = 2 * 1024 * 1024, AT_ONCE = 3, TRIES = 3, WAIT = 60000;

class Stop extends Error {
  constructor(code) { super(code); this.code = code; }
}

const keyOf = (path) => new URL('files/' + path, self.location.href).href;
const pieceKey = (path, from) => keyOf(path) + '.part' + from;

// ---------------------------------------------------------------- files

async function have(files) {
  const store = await caches.open(STORE), found = [];
  for (const f of files) if (await store.match(keyOf(f.path))) found.push(f.path);
  return found;
}

async function unpack(bytes) {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function sha256(buffer) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function keep(store, key, bytes) {
  try {
    await store.put(key, new Response(bytes));
  } catch (e) {
    throw new Stop(e && e.name === 'QuotaExceededError' ? 'space' : 'file');
  }
}

/** One piece, kept by itself: a download that was cut goes on from there. */
async function piece(store, f, from, ask, got) {
  const to = Math.min(from + PIECE, f.size) - 1, key = pieceKey(f.path, from);
  const kept = await store.match(key);
  if (kept) return got(to - from + 1);
  for (let n = 1; ; n++) {
    let seen = 0;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT);
    try {
      const r = await fetch(`${ask.url}?path=${encodeURIComponent(f.path)}&from=${from}&to=${to}`, { headers: ask.headers, signal: stop.signal });
      if (!r.ok) throw new Stop(r.status === 401 || r.status === 403 ? 'signin' : 'server');
      const bytes = new Uint8Array(to - from + 1), reader = r.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (seen + value.length > bytes.length) throw new Stop('file');
        bytes.set(value, seen);
        seen += value.length;
        got(value.length);
      }
      if (seen !== bytes.length) throw new Stop('network');
      return await keep(store, key, bytes);
    } catch (e) {
      got(-seen);
      const code = e instanceof Stop ? e.code : 'network';
      if (n === TRIES || code === 'space' || code === 'signin') throw new Stop(code);
      await new Promise((ok) => setTimeout(ok, 800 * n));
    } finally {
      clearTimeout(timer);
    }
  }
}

async function download(files, ask, say) {
  if (typeof DecompressionStream === 'undefined' || !simd()) throw new Stop('old');
  const store = await caches.open(STORE);
  const all = files.reduce((n, f) => n + f.size, 0);
  let sum = 0, told = 0;
  const got = (n) => {
    sum += n;
    if (sum === all || Math.abs(sum - told) > 200000) say(told = sum);
  };
  for (const f of files) {
    if (await store.match(keyOf(f.path))) {
      got(f.size);
      continue;
    }
    const starts = [];
    for (let at = 0; at < f.size; at += PIECE) starts.push(at);
    const rest = [...starts];
    let failed = null;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      while (rest.length && !failed) {
        try {
          await piece(store, f, rest.shift(), ask, got);
        } catch (e) {
          failed = failed || e;
        }
      }
    }));
    if (failed) throw failed;
    const whole = new Uint8Array(f.size);
    for (const from of starts) whole.set(new Uint8Array(await (await store.match(pieceKey(f.path, from))).arrayBuffer()), from);
    let good = false;
    try {
      good = (await sha256(await unpack(whole))) === f.sha;
    } catch (_) {
      // Not even a packed file.
    }
    if (good) await keep(store, keyOf(f.path), whole);
    for (const from of starts) await store.delete(pieceKey(f.path, from));
    if (!good) throw new Stop('file');
  }
  return true;
}

// ---------------------------------------------------------------- engine

/** The engine needs WebAssembly SIMD (Safari 16.4, Chrome 91). */
function simd() {
  try {
    return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  } catch (_) {
    return false;
  }
}

// The engine asks for these by one name and holds them under another.
const GEMM = {
  int8_prepare_a: 'int8PrepareAFallback',
  int8_prepare_b: 'int8PrepareBFallback',
  int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
  int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
  int8_prepare_bias: 'int8PrepareBiasFallback',
  int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
  int8_select_columns_of_b: 'int8SelectColumnsOfBFallback',
};

async function start(heap) {
  let wasm;
  try {
    const r = await fetch(new URL('bergamot-translator-worker.wasm', self.location.href));
    if (!r.ok) throw new Stop('network');
    wasm = await r.arrayBuffer();
  } catch (_) {
    throw new Stop('network');
  }
  return new Promise((ok, no) => {
    self.Module = {
      // Taken at once: growing step by step copies the memory each time.
      INITIAL_MEMORY: heap,
      print: () => {},
      printErr: () => {},
      onAbort: () => no(new Stop('memory')),
      instantiateWasm: (imports, accept) => {
        const gemm = {};
        for (const k in GEMM) gemm[k] = (...a) => self.Module.asm[GEMM[k]](...a);
        WebAssembly.instantiate(wasm, { ...imports, wasm_gemm: gemm }).then((x) => accept(x.instance), () => no(new Stop('memory')));
        return {};
      },
      onRuntimeInitialized: () => ok(self.Module),
    };
    try {
      self.importScripts('bergamot-translator-worker.js');
    } catch (e) {
      no(new Stop(e instanceof RangeError ? 'memory' : 'network'));
    }
  });
}

const CONFIG = `beam-size: 1
normalize: 1.0
word-penalty: 0
max-length-break: 128
mini-batch-words: 256
workspace: 128
max-length-factor: 2.0
skip-cost: true
cpu-threads: 0
quiet: true
quiet-translation: true
gemm-precision: int8shiftAlphaAll
alignment: soft
`;

let engine = null; // {files, module, service, model}

async function load(files) {
  const store = await caches.open(STORE), raw = [];
  for (const f of files) {
    const kept = await store.match(keyOf(f.path));
    if (!kept) throw new Stop('missing');
    try {
      raw.push(await unpack(await kept.arrayBuffer()));
    } catch (_) {
      await store.delete(keyOf(f.path)); // spoiled: downloaded again
      throw new Stop('missing');
    }
  }
  const all = raw.reduce((n, b) => n + b.byteLength, 0);
  // Measured with full batches: what the small, the usual and the large files
  // (Korean, Chinese) come to need.
  const module = await start((all > 45e6 ? 768 : all > 25e6 ? 544 : 448) * 1024 * 1024);
  const place = (i, by) => {
    const m = new module.AlignedMemory(raw[i].byteLength, by);
    m.getByteArrayView().set(new Int8Array(raw[i]));
    raw[i] = null;
    return m;
  };
  const at = (role) => files.findIndex((f) => f.role === role);
  const vocabs = new module.AlignedMemoryList();
  files.forEach((f, i) => f.role === 'vocab' && vocabs.push_back(place(i, 64)));
  const model = new module.TranslationModel(CONFIG, place(at('model'), 256), place(at('shortlist'), 64), vocabs, null);
  return { files: files.map((f) => f.path).join(), module, model, service: new module.BlockingService({ cacheSize: 0 }) };
}

async function translate(files, texts) {
  const same = files.map((f) => f.path).join();
  if (engine && engine.files !== same) throw new Stop('engine');
  engine = engine || (await load(files));
  const { module, service, model } = engine;
  const input = new module.VectorString(), options = new module.VectorResponseOptions();
  for (const t of texts) {
    input.push_back(t);
    options.push_back({ alignment: false, html: false, qualityScores: false });
  }
  const answer = service.translate(model, input, options);
  const out = texts.map((_, i) => answer.get(i).getTranslatedText());
  for (const x of [input, options, answer]) x.delete();
  return out;
}

// ---------------------------------------------------------------- messages

// One at a time, in the order asked.
let last = Promise.resolve();

self.onmessage = ({ data: m }) => {
  last = last.then(async () => {
    try {
      const ok = m.cmd === 'have' ? await have(m.files)
        : m.cmd === 'fetch' ? await download(m.files, m, (got) => self.postMessage({ id: m.id, got }))
        : await translate(m.files, m.texts);
      self.postMessage({ id: m.id, ok });
    } catch (e) {
      self.postMessage({ id: m.id, error: e instanceof Stop ? e.code : 'engine' });
    }
  });
};
