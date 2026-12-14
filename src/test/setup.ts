import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { mockStorageAdapter } from '@/services/api/mockAdapter';
import { resetSamplePurgeForTests } from '@/services/api/samplePurge';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  // Every test starts from an empty workspace; call loadSampleData() for sample data.
  mockStorageAdapter.resetForTests();
  resetSamplePurgeForTests();
});
