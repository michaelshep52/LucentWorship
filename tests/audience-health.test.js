import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudienceHealth } from '../src/lib/audience-health.js';

test('first acknowledgment has a deadline and a closed popup never reports healthy', () => {
  let now=0; const health=createAudienceHealth({now:()=>now});
  assert.equal(health.status(),null);
  health.requested(); health.published(1);
  now=5000; assert.match(health.status(),/did not acknowledge/);
  assert.equal(health.acknowledge(1),false);
  health.published(2); assert.equal(health.acknowledge(2),true);
  assert.match(health.status(),/recent channel update/);
  assert.match(health.status(true),/closed/);
  now=10000; assert.match(health.status(),/No recent/);
});
test('unsent, repeated and delayed acknowledgments cannot revive status; reopening requires fresh proof', () => {
  let now=0; const health=createAudienceHealth({now:()=>now});
  health.requested(); health.published(3);
  assert.equal(health.acknowledge(4),false);
  assert.equal(health.acknowledge(3),true);
  assert.equal(health.acknowledge(3),false);
  health.published(4); now=6000;
  assert.equal(health.acknowledge(4),false);
  health.requested(); assert.equal(health.acknowledge(4),false);
  health.published(5); assert.equal(health.acknowledge(5),true);
});
test('send failure cannot be overwritten by old success; fresh proof restores health',()=>{
  let now=0;const health=createAudienceHealth({now:()=>now});
  health.requested();health.published(1);assert.equal(health.acknowledge(1),true);
  health.published(2);health.failed('Update failed. Reopen audience.');
  assert.match(health.status(),/Update failed/);assert.equal(health.acknowledge(2),false);
  health.published(3);assert.equal(health.acknowledge(3),true);assert.match(health.status(),/recent channel update/);
  now=NaN;assert.match(health.status(),/No recent/);assert.equal(health.acknowledge(3),false);
});
