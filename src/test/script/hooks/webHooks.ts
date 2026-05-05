import { BeforeAll, AfterAll, Before, After, Status } from '@cucumber/cucumber';
import { chromium, firefox, webkit, Browser, BrowserContext, Page } from '@playwright/test';
import { sessionVariable, isParallelMode } from '../mappers/mapperUtils';
import { initializeCrossFeatureStorage } from '../mappers/mapperCrossShared';
import { promises as fs } from 'fs';
import * as path from 'path';

// Browser lifecycle strategy
const shouldIsolateBrowser = isParallelMode() && process.env.REUSE_BROWSER !== 'true';
const shouldReuseBrowser = !shouldIsolateBrowser;
const keepContextAlive = isParallelMode() ? false : (process.env.KEEP_BROWSER_OPEN !== 'false');

let sharedBrowser: Browser | undefined;
let browser: Browser;
let context: BrowserContext;
let page: Page;
let closeBrowserAfterScenario = false;
let activeFeatureUri: string | undefined;
let featureBrowserStarted: boolean = false;

//AUTO MODE: Decide connection mode based on environment variable
export async function createBrowserInstance(
  browserType: string,
  endpoint?: string
) {
  if (!endpoint) {
    console.log('[BrowserFactory] Launch local browser');
    if (browserType === 'firefox') return firefox.launch();
    if (browserType === 'webkit') return webkit.launch();
    return chromium.launch();
  }

  console.log(`[BrowserFactory] Connecting to remote server: ${endpoint}`);

  const normalized = endpoint.trim();

  //CDP MODE (Chromium only)
  if (normalized.startsWith('http')) {
    console.log('[BrowserFactory] Mode: CDP');

    if (browserType !== 'chromium') {
      throw new Error('CDP only supports chromium');
    }

    return await chromium.connectOverCDP(normalized);
  }

  //PLAYWRIGHT WS MODE
  if (normalized.startsWith('ws://') || normalized.startsWith('wss://')) {
    console.log('[BrowserFactory] Mode: Playwright WS');

    if (browserType === 'firefox') return await firefox.connect(normalized);
    if (browserType === 'webkit') return await webkit.connect(normalized);
    return await chromium.connect(normalized);
  }

  throw new Error(`Unsupported endpoint format: ${endpoint}`);
}

// Before all scenarios
BeforeAll({ timeout: 60000 }, async function () {
  await initializeCrossFeatureStorage();

  if (shouldReuseBrowser) {
    sharedBrowser = await createBrowserInstance(process.env.BROWSER || 'chromium', process.env.CDP_ENDPOINT);
    browser = sharedBrowser;
    console.log('[BeforeAll] ✓ Browser ready (reuse across scenarios)');
  } else {
    console.log('[BeforeAll] Browser isolation enabled: launching per scenario');
  }
});

// Before each scenario
Before({ tags: '@web' }, async function () {
  closeBrowserAfterScenario = false;

  sessionVariable.set('forceCloseBrowser', false);

  const featureUri = this.pickle?.uri || this.pickle?.name || 'unknown';
  const isNewFeature = activeFeatureUri && activeFeatureUri !== featureUri;

  if (isNewFeature && featureBrowserStarted) {
    try {
      if (page && !page.isClosed()) await page.close();
      if (context) await context.close();
      console.log('[Before] Closed previous feature browser/context');
    } catch (error) {
      console.error('[Before] Error closing previous feature context:', error);
    }
    featureBrowserStarted = false;
  }

  if (shouldReuseBrowser) {
    if (!sharedBrowser || !sharedBrowser.isConnected()) {
      sharedBrowser = await createBrowserInstance(process.env.BROWSER || 'chromium', process.env.CDP_ENDPOINT);
      console.log('[Before] Recreated shared browser');
    }
    browser = sharedBrowser;
  } else {
    browser = await createBrowserInstance(process.env.BROWSER || 'chromium', process.env.CDP_ENDPOINT);
    closeBrowserAfterScenario = true;
  }

  const canReuseContext =
    keepContextAlive &&
    shouldReuseBrowser &&
    context &&
    page &&
    !page.isClosed() &&
    activeFeatureUri === featureUri;

  if (canReuseContext) {
    console.log('[Before] Reusing existing context');
  } else {
    context = await browser.newContext();
    page = await context.newPage();
    featureBrowserStarted = true;
    console.log('[Before] Created new context');
  }

  sessionVariable.set('page', page);

  const scenarioName = this.pickle?.name || 'Unknown';
  const timestamp = Date.now();
  sessionVariable.set('scenarioName', `${scenarioName}_${timestamp}`);
  sessionVariable.set('scenarioTimestamp', timestamp);
  activeFeatureUri = featureUri;
});

// After each scenario
After({ tags: '@web' }, async function (scenario) {
  if (
    scenario.result?.status === Status.FAILED ||
    scenario.result?.status === Status.AMBIGUOUS ||
    scenario.result?.status === Status.UNDEFINED
  ) {
    try {
      const currentPage: Page | undefined = sessionVariable.get<Page>('page');
      if (currentPage && !currentPage.isClosed()) {
        const screenshotDir = './test-results/screenshots';
        await fs.mkdir(screenshotDir, { recursive: true });

        const scenarioName = this.pickle?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'failed';
        const screenshotPath = path.join(screenshotDir, `${scenarioName}_${Date.now()}.png`);

        const screenshot = await currentPage.screenshot({
          path: screenshotPath,
          fullPage: true
        });

        if (this.attach) {
          await this.attach(screenshot, 'image/png');
        }
      }
    } catch (error) {
      console.error('Screenshot failed:', error);
    }
  }

  const forceCloseBrowser = sessionVariable.get<boolean>('forceCloseBrowser') || false;
  const shouldKeepContext = (keepContextAlive && shouldReuseBrowser) && !forceCloseBrowser;

  if (!shouldKeepContext) {
    try {
      if (page && !page.isClosed()) await page.close();
      if (context) await context.close();
    } catch (error) {
      console.error('Error closing context:', error);
    }
  }

  if (closeBrowserAfterScenario && browser?.isConnected()) {
    try {
      await browser.close();
      console.log('[After] Closed isolated browser');
    } catch (error) {
      console.error('[After] Error closing browser:', error);
    }
  }

  if (isParallelMode()) {
    sessionVariable.clearScenarioData();
  }
});

// After all scenarios
AfterAll({ timeout: 30000 }, async function () {
  if (!shouldReuseBrowser) return;

  try {
    if (sharedBrowser && sharedBrowser.isConnected()) {
      console.log('[AfterAll] Closing shared browser...');
      await sharedBrowser.close();
    }
  } catch (error) {
    console.error('[AfterAll] Error:', error);
  }
});