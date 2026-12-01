# SplitGuard

**A score is only as good as its split.** A browser-based ML validation lab for students working with repeated observations. Compare a random row split with a disjoint group split, inspect class metrics and shared groups, and export a reproducible audit.

## Run

No package dependencies. Node.js 18+ for the local server and tests:

```sh
npm start
# http://127.0.0.1:4320
npm test
npm run evaluate
```

Deploy `index.html`, `style.css`, `app.js`, and `core.js` on any static host. Documentation and evaluation can be hosted beside them. Demo: https://autosave420.github.io/splitguard/

## Try it

1. Compare the fictional repeated-learner dataset at seed 42. The high row-split score includes learners seen in training.
2. Read the unseen-group score and verify zero shared groups.
3. Turn off **Include learner profile**. Only the noisy task signal remains.
4. Change the seed or import a local CSV. Required columns: `group`, `label` (0/1), 1–30 numeric feature columns; `id` is optional. 20–2,000 rows, four or more groups, both classes; up to 1 MB. Text is escaped in the interface, not interpreted as HTML.
5. Inspect the split and export the audit JSON, which contains row IDs, group IDs, predictions, train-only scaling parameters, and metrics. It does not contain original feature vectors. Dataset download contains your original numeric data.

Files stay in the current tab. There is no server inference, analytics, automatic storage, or upload. Downloads are explicit local actions. A CSV dataset is not persisted across refreshes.

## Method and Evaluation

The model is 3-nearest-neighbors with Euclidean distance. Every feature is standardized using only training rows. The seed drives a deterministic shuffle. A row split holds out 25% of rows; a group split holds out 25% of groups. Test rows never train the model or scaler. The baseline predicts the training-majority class. Accuracy, balanced accuracy and confusion counts are calculated on the test rows. A class metric is undefined when its denominator is zero.

The built-in synthetic generator creates 72 groups with eight repeated observations each, eight noisy identity-profile dimensions, and one noisy label-associated signal. Its purpose is to make the repeated-group shortcut visible. The example is a designed teaching demonstration, not an actual learner study or a benchmark of predictive performance. `evaluation-report.json` reports five seeds with and without profile features; `evaluate.cjs` regenerates it. Seven tests cover split separation, train-only scaling, independently computed confusion metrics, CSV portability, malformed input, and deterministic behavior.

A difference between scores is **not proof** of leakage. Predicting future records of known people and predicting entirely new people are different tasks. Group holdout does not solve time leakage, selection bias, target leakage within features, or incorrect group definitions. The small comparison has no uncertainty interval and can have class imbalance. No real-world validation or user study has been conducted.

## Intended benefit and potential harm

For students learning evaluation design before trusting a model score. It may help make shared-group contamination visible. An incorrect grouping, poorly chosen features, or overinterpretation of a small test can still mislead. This is not a fairness certification, clinical decision tool, or production auditing service. Use public or synthetic data for shared demonstrations; do not upload private records to a public repository.

## Architecture and attribution

`core.js`: deterministic generation, CSV parsing/validation, splitting, scaling, kNN inference and metrics, shared by browser and tests. `app.js`: local state and interface. `evaluate.cjs`: reproducible synthetic runs. Vanilla HTML/CSS/JavaScript, system fonts, original CSS artwork, no third-party assets or model weights. MIT license.

Prepared for Jiaxuan Lv (吕佳轩), Fudan University pharmacy undergraduate, as a solo hackathon project, 2 December 2026. **OpenAI Codex/ChatGPT was used extensively to design and implement the project, write tests and documentation, generate fictional examples, and carry out verification.** No advisor, pilot users, real learner data or independently measured educational impact. The entrant has not personally reviewed or explained every function; this autonomous AI-assisted preparation is disclosed rather than presented as unaided student work.

Next steps: test on a permissioned repeated-measures dataset, add grouped cross-validation and temporal splits, estimate uncertainty by resampling groups, improve worker-based handling of larger datasets, and run independent accessibility and educational usability studies.
