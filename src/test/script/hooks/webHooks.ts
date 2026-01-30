import { BeforeAll, AfterAll, Before, After, Status } from '@cucumber/cucumber';
import { chromium, firefox, webkit, Browser, BrowserContext, Page } from '@playwright/test';
import { sessionVariable, isParallelMode } from '../mappers/mapperUtils';
import { initializeCrossFeatureStorage } from '../mappers/mapperCrossShared';
import { promises as fs } from 'fs';
import * as path from 'path';

// Browser lifecycle strategy
// - Parallel mode: isolate browser per scenario (avoid cross-scenario bleed)
// - Single instance: reuse browser to save startup time
const shouldIsolateBrowser = isParallelMode() && process.env.REUSE_BROWSER !== 'true';
const shouldReuseBrowser = !shouldIsolateBrowser;
// Auto-detect: single instance = keep context alive by default
// Override with KEEP_BROWSER_OPEN=false if needed
const keepContextAlive = isParallelMode() ? false : (process.env.KEEP_BROWSER_OPEN !== 'false');

let sharedBrowser: Browser | undefined;
let browser: Browser;
let context: BrowserContext;
let page: Page;
let closeBrowserAfterScenario = false;
let activeFeatureUri: string | undefined;
let featureBrowserStarted: boolean = false;

async function createBrowserInstance(): Promise<Browser> {
  const browserType = process.env.BROWSER || 'chromium';
  const headless = process.env.HEADLESS !== 'false';
  const cdpEndpoint = process.env.CDP_ENDPOINT || process.env.PW_WS_ENDPOINT;

  if (cdpEndpoint) {
    console.log(`[BrowserFactory] Connecting to remote server: ${cdpEndpoint}`);
    const response = await fetch(`${cdpEndpoint}/json/version`);
    const data = await response.json() as { webSocketDebuggerUrl?: string; browserType?: string };

    const wsEndpoint = data.webSocketDebuggerUrl;
    const remoteBrowserType = data.browserType || 'chromium';

    if (!wsEndpoint) {
      throw new Error(`No webSocketDebuggerUrl in response: ${JSON.stringify(data)}`);
    }

    console.log(`[BrowserFactory] Connecting to: ${wsEndpoint}`);
    console.log(`[BrowserFactory] Remote browser type: ${remoteBrowserType}`);

    if (remoteBrowserType === 'chromium') {
      return chromium.connect(wsEndpoint);
    }
    if (remoteBrowserType === 'firefox') {
      return firefox.connect(wsEndpoint);
    }
    if (remoteBrowserType === 'webkit') {
      return webkit.connect(wsEndpoint);
    }
    return chromium.connect(wsEndpoint);
  }

  console.log(`[BrowserFactory] Launching local ${browserType} browser (headless=${headless})`);
  if (browserType === 'chromium') {
    return chromium.launch({ headless });
  }
  if (browserType === 'firefox') {
    return firefox.launch({ headless });
  }
  if (browserType === 'webkit') {
    return webkit.launch({ headless });
  }
  return chromium.launch({ headless });
}

// Connect to browser once before all scenarios (only when reusing)
BeforeAll({ timeout: 60000 }, async function () {
  await initializeCrossFeatureStorage();

  if (shouldReuseBrowser) {
    sharedBrowser = await createBrowserInstance();
    browser = sharedBrowser;
    console.log('[BeforeAll] ✓ Browser ready (reuse across scenarios)');
  } else {
    console.log('[BeforeAll] Browser isolation enabled: launching per scenario');
  }
});

// Create new context (and browser if needed) for each scenario
Before({ tags: '@web' }, async function () {
  closeBrowserAfterScenario = false;

  // Reset the force close flag for new scenario
  sessionVariable.set('forceCloseBrowser', false);

  const featureUri = this.pickle?.uri || this.pickle?.name || 'unknown';
  const isNewFeature = activeFeatureUri && activeFeatureUri !== featureUri;

  // Close previous feature's browser/context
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
    // Ensure shared browser exists (fallback safety)
    if (!sharedBrowser || !sharedBrowser.isConnected()) {
      sharedBrowser = await createBrowserInstance();
      console.log('[Before] Recreated shared browser (was missing)');
    }
    browser = sharedBrowser;
  } else {
    // Parallel isolation: new browser per scenario
    browser = await createBrowserInstance();
    closeBrowserAfterScenario = true;
  }

  // Reuse context within same feature
  const canReuseContext = 
    keepContextAlive && 
    shouldReuseBrowser && 
    context && 
    page && 
    !page.isClosed() &&
    activeFeatureUri === featureUri; // Only reuse if same feature

  if (canReuseContext) {
    console.log('[Before] Reusing existing browser context (same feature)');
  } else {
    context = await browser.newContext();
    page = await context.newPage();
    featureBrowserStarted = true;
    console.log('[Before] Created new browser context (new feature or first scenario)');
  }
  
  sessionVariable.set('page', page);

  const scenarioName = this.pickle?.name || 'Unknown';
  const timestamp = Date.now();
  sessionVariable.set('scenarioName', `${scenarioName}_${timestamp}`);
  sessionVariable.set('scenarioTimestamp', timestamp);
  activeFeatureUri = featureUri;
});

After({ tags: '@web' }, async function (scenario) {
  if (scenario.result?.status === Status.FAILED || scenario.result?.status === Status.AMBIGUOUS || scenario.result?.status === Status.UNDEFINED) {
    try {
      const currentPage: Page | undefined = sessionVariable.get<Page>('page');
      if (currentPage && currentPage.isClosed && !currentPage.isClosed()) {
        const screenshotDir = './test-results/screenshots';
        try {
          await fs.mkdir(screenshotDir, { recursive: true });
        } catch (error) {
          // Directory might already exist, that's okay
        }

        const scenarioName = this.pickle?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'failed_scenario';
        const timestamp = Date.now();
        const screenshotPath = path.join(screenshotDir, `${scenarioName}_${timestamp}.png`);

        const screenshot = await currentPage.screenshot({
          path: screenshotPath,
          fullPage: true,
          timeout: 5000
        });

        if (this.attach) {
          await this.attach(screenshot, 'image/png');
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Failed to take screenshot:', errorMessage);
    }
  }

  // Only close page and context (keep shared browser alive) unless explicitly told to keep it
  // Check if "User clear browser" step was executed (forceCloseBrowser flag)
  const forceCloseBrowser = sessionVariable.get<boolean>('forceCloseBrowser') || false;
  
  // In parallel mode: keep context alive within same feature, close when feature ends
  // In single instance: keep context alive unless force close
  const shouldKeepContext = (keepContextAlive && shouldReuseBrowser) && !forceCloseBrowser;
  
  if (shouldKeepContext) {
    console.log('[After] Keeping context/page open for next scenario in same feature');
  } else {
    try {
      if (page && !page.isClosed()) {
        await page.close();
      }
      if (context) {
        await context.close();
      }
      if (forceCloseBrowser) {
        console.log('[After] Browser closed (forceCloseBrowser=true from "User clear browser" step)');
      }
    } catch (error) {
      console.error('Error closing context:', error);
    }
  }

  // Close browser if we isolated per scenario
  if (closeBrowserAfterScenario && browser && browser.isConnected()) {
    try {
      await browser.close();
      console.log('[After] Closed isolated browser for scenario');
    } catch (error) {
      console.error('[After] Error closing isolated browser:', error);
    }
  }

  // Clear scenario-specific variables ONLY in parallel mode
  // In single instance mode, keep all data for reuse across scenarios
  if (isParallelMode()) {
    sessionVariable.clearScenarioData();
  }
});

// Disconnect from browser once after all scenarios (only when reusing)
AfterAll({ timeout: 30000 }, async function () {
  if (!shouldReuseBrowser) return;

  try {
    if (sharedBrowser && sharedBrowser.isConnected()) {
      console.log('[AfterAll] Closing shared browser connection...');
      await sharedBrowser.close();
      console.log('[AfterAll] ✓ Shared browser closed');
    }
  } catch (error) {
    console.error('[AfterAll] Error closing shared browser:', error);
  }
});
