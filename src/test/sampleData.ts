// Test-only sample data: the projects, sprints, pods and tickets the app used
// to ship with, saved in the shape mock mode keeps in browser storage.
// Tests call loadSampleData() to start from a realistic workspace.

import sample from './sample-data.json';
import { SAMPLE_PURGED_KEY } from '@/services/api/samplePurge';
import { mockStorageAdapter } from '@/services/api/mockAdapter';

export const SAMPLE_DATA = sample;

/** Put the sample workspace into localStorage (and stop the one-time cleanup from removing it). */
export function loadSampleData(storage: Storage = window.localStorage): void {
  for (const [key, value] of Object.entries(sample)) storage.setItem(key, JSON.stringify(value));
  storage.setItem(SAMPLE_PURGED_KEY, '1');
  mockStorageAdapter.resetForTests(); // re-read storage on next use
}
