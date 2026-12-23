// GBL props backtest: αντιστοίχιση ονομάτων Superbet ↔ esake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nameKey } from '../scripts/gbl-props-backtest.mjs';

test('ονόματα Superbet («Επώνυμο, Όνομα») και esake («ΕΠΩΝΥΜΟ ΟΝΟΜΑ») δίνουν το ίδιο κλειδί', () => {
  assert.equal(nameKey('Funderburk, DJ'), nameKey('FUNDERBURK D.J.'));
  assert.equal(nameKey('Dorsey, Tyler'), nameKey('DORSEY TYLER'));
  assert.notEqual(nameKey('Dorsey, Tyler'), nameKey('DORSEY ALEX'));
});
