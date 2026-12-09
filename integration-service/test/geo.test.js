'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { haversineKm, terdekat } = require('../lib/geo');

test('jarak titik yang sama = 0', () => {
  assert.equal(haversineKm(-6.9147, 107.6098, -6.9147, 107.6098), 0);
});

test('Gedung Sate -> Alun-alun Bandung ~2,5 km', () => {
  const d = haversineKm(-6.9025, 107.6188, -6.9218, 107.6071);
  assert.ok(d > 2.4 && d < 2.6, `d=${d}`);
});

test('1 derajat lintang ~111 km', () => {
  const d = haversineKm(0, 0, 1, 0);
  assert.ok(Math.abs(d - 111.2) < 0.5, `d=${d}`);
});

test('koordinat tidak valid -> NaN', () => {
  assert.ok(Number.isNaN(haversineKm(null, 1, 2, 3)));
  assert.ok(Number.isNaN(haversineKm(1, undefined, 2, 3)));
  assert.ok(Number.isNaN(haversineKm('', 1, 2, 3)));
});

test('terdekat: urut naik, dibatasi n, lewati koordinat kosong', () => {
  const items = [
    { id: 'jauh', lat: -6.95, lng: 107.65 },
    { id: 'kosong', lat: null, lng: null },
    { id: 'dekat', lat: -6.915, lng: 107.61 },
    { id: 'sedang', lat: -6.93, lng: 107.62 },
  ];
  const r = terdekat(items, -6.9147, 107.6098, 2);
  assert.deepEqual(r.map((x) => x.item.id), ['dekat', 'sedang']);
  assert.ok(r[0].jarakKm <= r[1].jarakKm);
});

test('terdekat: input bukan array -> []', () => {
  assert.deepEqual(terdekat(null, 0, 0, 3), []);
});
