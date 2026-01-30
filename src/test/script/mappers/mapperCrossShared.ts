/**
 * Cross-Feature Data Storage Handler
 * 
 * Enables data sharing across different feature files in parallel mode
 * by using persistent file-based storage that all worker processes can access.
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import * as os from 'os';

// Store cross-feature data in a temporary directory
const CROSS_FEATURE_STORAGE_DIR = path.join(os.tmpdir(), 'cucumber-shared-data');
const CROSS_FEATURE_STORAGE_FILE = path.join(CROSS_FEATURE_STORAGE_DIR, 'shared-data.json');

/**
 * Interface for cross-feature shared data
 */
interface CrossFeatureData {
  [key: string]: {
    value: any;
    timestamp: number;
    source: string; // Which feature/scenario created this
  };
}

/**
 * Initialize storage directory
 */
export async function initializeCrossFeatureStorage(): Promise<void> {
  try {
    await fs.mkdir(CROSS_FEATURE_STORAGE_DIR, { recursive: true });
  } catch (error) {
    console.warn('[CrossFeatureStorage] Failed to create storage directory:', error);
  }
}

/**
 * Load all cross-feature shared data from file
 */
async function loadCrossFeatureData(): Promise<CrossFeatureData> {
  try {
    const data = await fs.readFile(CROSS_FEATURE_STORAGE_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    // File doesn't exist yet or empty
    return {};
  }
}

/**
 * Save cross-feature shared data to file
 */
async function saveCrossFeatureData(data: CrossFeatureData): Promise<void> {
  try {
    await fs.writeFile(CROSS_FEATURE_STORAGE_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.warn('[CrossFeatureStorage] Failed to save cross-feature data:', error);
  }
}

/**
 * Save data that should be accessible across feature files
 * Use for: auth tokens, user IDs, shared test data that spans multiple features
 * 
 * @param key - unique identifier
 * @param value - data to store
 * @param source - optional source/context (e.g., scenario name)
 */
export async function setCrossFeatureShared(
  key: string,
  value: any,
  source: string = 'unknown'
): Promise<void> {
  try {
    const data = await loadCrossFeatureData();
    data[key] = {
      value,
      timestamp: Date.now(),
      source,
    };
    await saveCrossFeatureData(data);
    console.log(`[CrossFeatureStorage] Saved cross-feature data: ${key} (source: ${source})`);
  } catch (error) {
    console.error('[CrossFeatureStorage] Failed to save:', error);
    throw new Error(`Failed to save cross-feature data: ${error}`);
  }
}

/**
 * Retrieve data that was saved by another feature
 * 
 * @param key - unique identifier
 * @returns value if found, undefined otherwise
 */
export async function getCrossFeatureShared<T>(key: string): Promise<T | undefined> {
  try {
    const data = await loadCrossFeatureData();
    if (data[key]) {
      console.log(`[CrossFeatureStorage] Retrieved cross-feature data: ${key} (source: ${data[key].source})`);
      return data[key].value as T;
    }
    return undefined;
  } catch (error) {
    console.warn('[CrossFeatureStorage] Failed to retrieve:', error);
    return undefined;
  }
}

/**
 * Remove specific cross-feature data
 */
export async function removeCrossFeatureShared(key: string): Promise<void> {
  try {
    const data = await loadCrossFeatureData();
    delete data[key];
    await saveCrossFeatureData(data);
    console.log(`[CrossFeatureStorage] Removed cross-feature data: ${key}`);
  } catch (error) {
    console.warn('[CrossFeatureStorage] Failed to remove:', error);
  }
}

/**
 * Clear all cross-feature data (useful in BeforeAll/AfterAll)
 */
export async function clearAllCrossFeatureShared(): Promise<void> {
  try {
    await saveCrossFeatureData({});
    console.log('[CrossFeatureStorage] Cleared all cross-feature shared data');
  } catch (error) {
    console.warn('[CrossFeatureStorage] Failed to clear:', error);
  }
}

/**
 * Get all cross-feature data (for debugging)
 */
export async function getAllCrossFeatureShared(): Promise<CrossFeatureData> {
  return await loadCrossFeatureData();
}
