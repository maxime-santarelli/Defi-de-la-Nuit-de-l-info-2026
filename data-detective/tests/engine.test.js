'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const catalogue = require('../demo.json');
const { report, simulate, validateRows } = require('../static/engine.js');
const { run } = require('../static/workflow.js');

test('le doublon exact explique le passage de quatre à cinq, puis la correction estimée à quatre', () => {
  const rows = validateRows(catalogue.filter((row) => row.room === 'space'));
  const result = report(simulate(rows, 'duplicate', 0));
  assert.equal(report(rows).raw.value, 4);
  assert.deepEqual([result.raw.value, result.estimate.value, result.delta], [5, 4, -1]);
  assert.equal(result.anomalies.length, 1);
  assert.deepEqual([result.anomalies[0].original_index, result.anomalies[0].index], [0, 4]);
  assert.deepEqual(result.rows[0], result.rows[4]);
});

test('une contradiction ou une donnée manquante exige de consulter la source', () => {
  const rows = validateRows(catalogue);
  const contradiction = report(simulate(rows, 'contradiction', 0));
  assert.deepEqual(
    contradiction.anomalies.map((issue) => issue.type),
    ['contradiction', 'contradiction'],
  );
  assert.equal(contradiction.estimate.value, 18);
  const missing = report(simulate(rows, 'missing', 0));
  assert.equal(missing.anomalies[0].type, 'missing');
  assert.equal(missing.anomalies[0].proposal, null);
  assert.ok(rows[0].title);
});

test('un résultat vide est compté comme zéro et les champs étrangers sont refusés', () => {
  assert.equal(report([]).raw.value, 0);
  assert.throws(() => validateRows([{ private: 'valeur' }]), /Champs autorisés/);
  assert.throws(() => validateRows([{ id: [] }]), /valeur simple/);
});

test('la décision modifie la copie et produit un événement avec les valeurs effectivement observées', () => {
  const rows = catalogue.filter((row) => row.room === 'space');
  const id = () => 'instantane-test';
  const loaded = run(null, 'load', { rows, context: 'Au-delà du ciel' }, catalogue, id);
  const version = { result_id: loaded.result.result_id, revision: 0 };
  const observed = run(
    loaded.state,
    'simulate',
    { ...version, action: 'duplicate', index: 0 },
    catalogue,
    id,
  );
  const decision = {
    ...version,
    revision: 1,
    id: observed.result.anomalies[0].id,
    reason: 'Même archive deux fois',
  };
  const review = run(observed.state, 'decision', { ...decision, decision: 'review' }, catalogue, id);
  assert.deepEqual(review.events[0].counts, { before: 5, estimated: 4, after: 5 });
  const accept = run(observed.state, 'decision', { ...decision, decision: 'accept' }, catalogue, id);
  assert.deepEqual(accept.events[0].counts, { before: 5, estimated: 4, after: 4 });
  assert.equal(loaded.state.rows.length, 4);
  assert.equal(observed.state.rows.length, 5);
  assert.throws(() => run(accept.state, 'decision', decision, catalogue, id), /Vue périmée/);
});
