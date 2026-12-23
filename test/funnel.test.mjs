// Μέτρηση διαδρομής Fantasy → picks: ταξινόμηση διευθύνσεων και script που συντάσσεται.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, funnelScript, internalScript } from '../src/funnel.mjs';

const P = { fx: '/fantasy/', picks: ['/stoixima/', '/tipsters/', '/stoixima-tis-imeras/'], pickWords: ['prognostika'] };
test('ταξινόμηση σελίδων', () => {
  assert.deepEqual(classify('/fantasy/optimizer/', P), { step: 'fantasy_tool', tool: 'optimizer' });
  assert.deepEqual(classify('/fantasy/agonistiki-20/arxigoi/', P), { step: 'fantasy' });
  assert.deepEqual(classify('/tipsters/high-fidelity/', P), { step: 'picks' });
  assert.deepEqual(classify('/arthra/ntoumpai-panathinaikos-prognostika-19i-agonistiki/', P), { step: 'picks' });
  assert.equal(classify('/omada/panathinaikos/', P), null);
});
test('τα scripts είναι έγκυρη JavaScript', () => {
  assert.doesNotThrow(() => new Function(funnelScript(P)));
  assert.doesNotThrow(() => new Function(internalScript));
});
