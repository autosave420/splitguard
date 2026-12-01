(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined') module.exports = api;
  else root.SplitGuard = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function random(seed) {
    let a = seed >>> 0;
    return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function shuffle(items, rng) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
    return result;
  }
  function demo(seed = 42, useFingerprint = true) {
    const rng = random(seed), rows = [];
    const normal = () => Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-8))) * Math.cos(2 * Math.PI * rng());
    for (let subject = 0; subject < 72; subject++) {
      const label = rng() < .5 ? 0 : 1;
      const fingerprint = Array.from({ length: 8 }, () => normal() * 3);
      for (let visit = 0; visit < 8; visit++) {
        const signal = (label ? .4 : -.4) + normal();
        const fullFeatures = [...fingerprint.map(n => n + normal() * .06), signal];
        const features = useFingerprint ? fullFeatures : [signal];
        rows.push({ id: `row-${subject}-${visit}`, group: `learner-${subject + 1}`, label, x: features });
      }
    }
    return { rows, features: useFingerprint ? [...Array.from({ length: 8 }, (_, i) => `profile_${i + 1}`), 'noisy_signal'] : ['noisy_signal'] };
  }
  function validate(data) {
    if (!data || !Array.isArray(data.rows) || data.rows.length < 20 || data.rows.length > 2000) throw new Error('Use 20–2,000 rows.');
    if (!Array.isArray(data.features) || data.features.length < 1 || data.features.length > 30) throw new Error('Use 1–30 numeric features.');
    const ids = new Set(), labels = new Set(), groups = new Set();
    for (const row of data.rows) {
      if (typeof row.id !== 'string' || ids.has(row.id)) throw new Error('Each row needs a unique ID.');
      ids.add(row.id);
      if (typeof row.group !== 'string' || !row.group.trim()) throw new Error('Every row needs a group.');
      if (row.label !== 0 && row.label !== 1) throw new Error('Labels must be 0 or 1.');
      if (!Array.isArray(row.x) || row.x.length !== data.features.length || row.x.some(n => !Number.isFinite(n) || Math.abs(n) > 1e12)) throw new Error('Feature values must be finite numbers with magnitude at most 1e12.');
      labels.add(row.label); groups.add(row.group);
    }
    if (labels.size !== 2) throw new Error('Include both binary classes.');
    if (groups.size < 4) throw new Error('Include at least four distinct groups.');
    return data;
  }
  function split(rows, mode, seed = 42, fraction = .25) {
    if (!['row', 'group'].includes(mode)) throw new Error('Unknown split mode.');
    const rng = random(seed);
    const items = mode === 'group' ? [...new Set(rows.map(r => r.group))] : rows;
    const shuffled = shuffle(items, rng), count = Math.max(1, Math.min(items.length - 1, Math.round(items.length * fraction)));
    const held = new Set(shuffled.slice(0, count).map(r => mode === 'group' ? r : r.id));
    const test = [], train = [];
    for (const row of rows) (held.has(mode === 'group' ? row.group : row.id) ? test : train).push(row);
    return { train, test };
  }
  function trainScaler(train) {
    const d = train[0].x.length;
    const mean = Array.from({ length: d }, (_, i) => train.reduce((s, r) => s + r.x[i], 0) / train.length);
    const scale = mean.map((m, i) => Math.sqrt(train.reduce((s, r) => s + (r.x[i] - m) ** 2, 0) / train.length) || 1);
    return { mean, scale };
  }
  function predict(train, test, scaler, k = 3) {
    const normalize = x => x.map((n, i) => (n - scaler.mean[i]) / scaler.scale[i]);
    const normalized = train.map(r => ({ x: normalize(r.x), label: r.label }));
    return test.map(row => {
      const x = normalize(row.x);
      const nearest = normalized.map((r, i) => ({ index: i, label: r.label, distance: r.x.reduce((s, n, j) => s + (n - x[j]) ** 2, 0) })).sort((a, b) => a.distance - b.distance || a.index - b.index).slice(0, Math.min(k, train.length));
      return nearest.reduce((s, r) => s + r.label, 0) > nearest.length / 2 ? 1 : 0;
    });
  }
  function metrics(truth, predicted) {
    const confusion = [[0, 0], [0, 0]];
    truth.forEach((v, i) => confusion[v][predicted[i]]++);
    const [tn, fp] = confusion[0], [fn, tp] = confusion[1], n = truth.length;
    const recall0 = tn + fp ? tn / (tn + fp) : null;
    const recall1 = tp + fn ? tp / (tp + fn) : null;
    return { accuracy: (tn + tp) / n, balancedAccuracy: recall0 === null || recall1 === null ? null : (recall0 + recall1) / 2, precision: tp + fp ? tp / (tp + fp) : null, recall: recall1, confusion, n };
  }
  function evaluate(data, seed = 42) {
    validate(data);
    const results = {};
    for (const mode of ['row', 'group']) {
      const { train, test } = split(data.rows, mode, seed);
      const trainGroups = new Set(train.map(r => r.group));
      const testGroups = [...new Set(test.map(r => r.group))];
      const sharedGroups = testGroups.filter(g => trainGroups.has(g));
      const scaler = trainScaler(train);
      const predicted = predict(train, test, scaler);
      const majority = train.filter(r => r.label === 1).length > train.length / 2 ? 1 : 0;
      results[mode] = {
        ...metrics(test.map(r => r.label), predicted),
        baseline: metrics(test.map(r => r.label), test.map(() => majority)).accuracy,
        trainRows: train.length, testRows: test.length, trainGroups: trainGroups.size, testGroups: testGroups.length,
        sharedGroups, trainIds: train.map(r => r.id), testIds: test.map(r => r.id),
        predictions: test.map((r, i) => ({ id: r.id, group: r.group, actual: r.label, predicted: predicted[i] })),
        scaler,
      };
    }
    return { version: 1, seed, model: '3-nearest-neighbors; Euclidean distance; train-only standardization', testFraction: .25, featureNames: data.features, rowCount: data.rows.length, groupCount: new Set(data.rows.map(r => r.group)).size, results,
      interpretation: 'Row and group splits answer different questions. A score gap suggests sensitivity to splitting, not proof of leakage in every application. Synthetic results do not establish real-world model performance.' };
  }
  function parseCSV(text) {
    if (text.length > 1e6) throw new Error('CSV must be under 1 MB.');
    const table = [], row = []; let cell = '', quoted = false;
    for (let i = 0; i <= text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else if (c === undefined) throw new Error('Unclosed quote.'); else cell += c; }
      else if (c === '"' && cell === '') quoted = true;
      else if (c === ',' || c === '\n' || c === undefined) { row.push(cell.replace(/\r$/, '')); cell = ''; if (c !== ',') { if (row.some(v => v.trim())) table.push(row.splice(0)); else row.length = 0; } }
      else cell += c;
    }
    if (table.length < 2) throw new Error('CSV needs a header and rows.');
    const header = table.shift().map(s => s.trim());
    if (new Set(header).size !== header.length || header.some(s => !s)) throw new Error('Column names must be unique and nonempty.');
    const gi = header.indexOf('group'), li = header.indexOf('label'), ii = header.indexOf('id');
    if (gi < 0 || li < 0) throw new Error('Include group and label columns.');
    const fi = header.map((_, i) => i).filter(i => i !== gi && i !== li && i !== ii);
    const data = { features: fi.map(i => header[i]), rows: table.map((r, i) => {
      if (r.length !== header.length) throw new Error(`Row ${i + 2} has the wrong number of columns.`);
      if (!['0', '1'].includes(r[li].trim()) || fi.some(j => !r[j].trim())) throw new Error(`Row ${i + 2} needs a binary label and complete numeric features.`);
      return { id: ii < 0 ? `csv-${i + 1}` : r[ii], group: r[gi], label: Number(r[li]), x: fi.map(j => Number(r[j])) };
    }) };
    return validate(data);
  }
  function csv(data) {
    const escape = s => /[",\r\n]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);
    return [['id', 'group', 'label', ...data.features], ...data.rows.map(r => [r.id, r.group, r.label, ...r.x])].map(r => r.map(escape).join(',')).join('\n');
  }
  return { random, demo, validate, split, trainScaler, predict, metrics, evaluate, parseCSV, csv };
});
