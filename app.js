'use strict';
const api = window.SplitGuard, $ = id => document.getElementById(id);
let dataset = api.demo(), report, custom = false;
const pct = n => n === null ? 'undefined' : (100 * n).toFixed(1) + '%';
function save(name, value, type) {
  const url = URL.createObjectURL(new Blob([value], { type })), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function run() {
  $('error').textContent = '';
  try {
    const seed = Number($('seed').value);
    if (!Number.isInteger(seed) || seed < 1 || seed > 999999) throw new Error('Choose an integer seed from 1 to 999999.');
    if (!custom) dataset = api.demo(seed, $('fingerprint').checked);
    report = api.evaluate(dataset, seed);
    $('row-count').textContent = report.rowCount;
    $('group-count').textContent = report.groupCount;
    $('status').textContent = `${custom ? 'Your local CSV' : 'Fictional example'} · seed ${seed} · ${dataset.features.length} numeric features · 3-nearest-neighbors`;
    for (const mode of ['row', 'group']) {
      const r = report.results[mode];
      $(mode + '-score').replaceChildren(document.createTextNode(pct(r.accuracy)), Object.assign(document.createElement('small'), { textContent: 'held-out accuracy' }));
      $(mode + '-bar').style.width = (100 * r.accuracy) + '%';
      $(mode + '-shared').textContent = `${r.sharedGroups.length} / ${r.testGroups}`;
      $(mode + '-baseline').textContent = pct(r.baseline);
      $(mode + '-balanced').textContent = pct(r.balancedAccuracy);
      const m = r.confusion;
      $(mode + '-matrix').innerHTML = `<table><caption>Confusion matrix · actual ↓ / predicted →</caption><thead><tr><th></th><th scope="col">0</th><th scope="col">1</th></tr></thead><tbody><tr><th scope="row">0</th><td>${m[0][0]}</td><td>${m[0][1]}</td></tr><tr><th scope="row">1</th><td>${m[1][0]}</td><td>${m[1][1]}</td></tr></tbody></table>`;
    }
    const gap = 100 * (report.results.row.accuracy - report.results.group.accuracy);
    $('gap-title').textContent = `${Math.abs(gap).toFixed(1)} percentage points ${gap >= 0 ? 'lower' : 'higher'} on unseen groups.`;
    $('gap-copy').textContent = custom
      ? 'This comparison does not prove leakage. Decide whether you need to predict new rows from familiar groups or outcomes for entirely unseen groups. Check class balance, time order, feature meaning, and repeated experiments before choosing a validation design.'
      : $('fingerprint').checked ? 'The fictional learner profile lets the model recognize repeated learners. A row split rewards that shortcut. A group split tests whether the pattern transfers to people it has never seen.' : 'The identifying profile is removed. Only the noisy signal remains, so the scores can change with seed and class balance. There is no guarantee that row splitting always scores higher.';
    $('audit').replaceChildren();
    for (const mode of ['row', 'group']) {
      const r = report.results[mode], p = document.createElement('p');
      p.textContent = `${mode.toUpperCase()}: ${r.trainRows} train rows / ${r.testRows} test rows; ${r.trainGroups} train groups / ${r.testGroups} test groups; ${r.sharedGroups.length} shared groups.`;
      $('audit').append(p);
    }
    for (const text of ['Standardization is fitted on training rows only. Euclidean distance; k = 3; stable tie-breaking. The training-majority class is the baseline. Undefined class metrics are shown explicitly.', 'Group IDs are excluded from model features. Numeric profile features can still encode identity. Groups are an evaluation boundary, not a guarantee of independence.', 'CSV exports and audit downloads contain the data or group/row identifiers you provided. Files are created locally only when you click Download or Export. No data are saved automatically.']) {
      const p = document.createElement('p'); p.textContent = text; $('audit').append(p);
    }
    $('export').disabled = false;
  } catch (e) { $('error').textContent = e.message; $('export').disabled = true; }
}
$('rerun').addEventListener('click', run);
$('seed').addEventListener('change', run);
$('fingerprint').addEventListener('change', run);
$('reset').addEventListener('click', () => { custom = false; $('fingerprint').disabled = false; $('csv-file').value = ''; $('dataset-title').textContent = 'Repeated learners'; $('dataset-description').textContent = '72 fictional learners, observed 8 times each. Profiles identify a learner; the useful signal is deliberately noisy.'; run(); });
$('csv-file').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  try { if (file.size > 1e6) throw new Error('CSV must be under 1 MB.'); const parsed = api.parseCSV(await file.text()); dataset = parsed; custom = true; $('fingerprint').disabled = true; $('dataset-title').textContent = 'Your local dataset'; $('dataset-description').textContent = 'Numeric features from your CSV. Group and label columns define the comparison. Nothing is uploaded.'; run(); }
  catch (error) { $('error').textContent = error.message; }
});
$('download-data').addEventListener('click', () => save('splitguard-data.csv', api.csv(dataset), 'text/csv'));
$('export').addEventListener('click', () => { if (report) save('splitguard-audit.json', JSON.stringify(report, null, 2), 'application/json'); });
run();
