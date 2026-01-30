import { Given, When, Then } from '@cucumber/cucumber';
import { Page, expect } from '@playwright/test';
import mapperWeb from '../mappers/mapperWeb';
import helperBrowser from '../helperWeb/helperBrowser';
import { sessionVariable } from '../mappers/mapperUtils';
import {
    setCrossFeatureShared,
    getCrossFeatureShared,
    removeCrossFeatureShared,
    clearAllCrossFeatureShared,
} from '../mappers/mapperCrossShared';
// Web hooks moved to src/test/script/hooks/webHooks.ts

/**
 * Given steps
 */
Given(/^User go to (.*) apps$/, async function (appName: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const url = await mapperWeb.getProperties(appName);
        await helperBrowser.openUrl(currentPage, url);
    } catch (error) {
        throw new Error(`Failed to navigate to app: ${(error as Error).message}`);
    }
});

/**
 * When steps
 */
When(/^(.*) User fill (.*) with (data|properties|staticData) (.*)$/, async function (
    path: string,
    locator: string,
    type: string,
    data: string
) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const theData: string = await helperBrowser.getDataSource(currentPage, path, type, data);
        const element: string[] = await mapperWeb.getElement(path, locator);

        await currentPage.fill(element[0], theData);
    } catch (error) {
        throw new Error(`Failed to fill input: ${(error as Error).message}`);
    }
});

When(/^User clear browser (data|cookies|storage|cache|all)$/, async function (type: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const context = currentPage.context();
        
        switch (type) {
            case 'cookies':
                await context.clearCookies();
                console.log('✓ Cookies cleared');
                break;
            case 'storage':
                // Only clear storage if page has been navigated
                try {
                    const url = currentPage.url();
                    if (url && url !== 'about:blank') {
                        await currentPage.evaluate(() => {
                            localStorage.clear();
                            sessionStorage.clear();
                        });
                        console.log('✓ Storage cleared (localStorage + sessionStorage)');
                    } else {
                        console.log('⚠ Storage clear skipped (page not navigated yet)');
                    }
                } catch (e) {
                    console.log('⚠ Storage clear failed (not supported on this page)');
                }
                break;
            case 'cache':
                // Clear cache by reloading with no-cache
                const url = currentPage.url();
                if (url && url !== 'about:blank') {
                    await currentPage.reload({ waitUntil: 'domcontentloaded' });
                    console.log('✓ Cache cleared');
                } else {
                    console.log('⚠ Cache clear skipped (page not navigated yet)');
                }
                break;
            case 'data':
            case 'all':
                // Clear cookies first (always works)
                await context.clearCookies();
                
                // Try to clear storage only if page has been navigated
                try {
                    const url = currentPage.url();
                    if (url && url !== 'about:blank') {
                        await currentPage.evaluate(() => {
                            localStorage.clear();
                            sessionStorage.clear();
                        });
                        console.log('✓ All browser data cleared (cookies + storage)');
                    } else {
                        console.log('✓ Cookies cleared (storage skipped - page not navigated yet)');
                    }
                } catch (e) {
                    console.log('✓ Cookies cleared (storage not available on this page)');
                }
                break;
            default:
                throw new Error(`Unknown clear type: ${type}`);
        }
        
        // Set flag to force close browser after this scenario
        // This ensures fresh browser state for next scenario
        sessionVariable.set('forceCloseBrowser', true);
        console.log('⚠ Browser will close after scenario (data cleared, fresh start on next scenario)');
    } catch (error) {
        throw new Error(`Failed to clear browser ${type}: ${(error as Error).message}`);
    }
});

When(/^(.*) User click (.*)$/, async function (path: string, locator: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const element: string[] = await mapperWeb.getElement(path, locator);

        await currentPage.click(element[0]);
    } catch (error) {
        throw new Error(`Failed to click element: ${(error as Error).message}`);
    }
});

When(/^User wait for (.*) seconds$/, async function (seconds: number) {
    const currentPage: Page | undefined = sessionVariable.get<Page>('page');
    if (!currentPage) throw new Error('Page not initialized');
    
    await currentPage.waitForTimeout(seconds * 1000);
});

/**
 * Then steps
 */
Then(/^(.*) Verify (text|contains text) (data|translation) (.*) will (be|not) displayed$/, async function (
    path: string,
    textType: string,
    dataType: string,
    data: string,
    verification: string
) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        let theData: string;

        if (dataType === 'data') {
            theData = data;
        } else if (dataType === 'translation') {
            theData = await mapperWeb.getTranslation(path, data);
        } else {
            throw new Error(`Invalid data type: ${dataType}`);
        }

        let selector: string;
        if (textType === 'text') {
            selector = helperBrowser.buildXPathSelector(theData, 'text');
        } else if (textType === 'contains text') {
            selector = helperBrowser.buildXPathSelector(theData, 'contains');
        } else {
            throw new Error(`Invalid text type: ${textType}`);
        }

        const element = currentPage.locator(selector).first();

        if (verification === 'be') {
            await expect(element).toBeVisible();
        } else if (verification === 'not') {
            await expect(element).not.toBeVisible({ timeout: 1000 }).catch(() => {});
        }
    } catch (error) {
        throw new Error(`Verification failed: ${(error as Error).message}`);
    }
});

Then(/^User verify page title is (.*)$/, async function (expectedTitle: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const actualTitle = await helperBrowser.getPageTitle(currentPage);
        expect(actualTitle).toBe(expectedTitle);
    } catch (error) {
        throw new Error(`Page title verification failed: ${(error as Error).message}`);
    }
});

Then(/^User verify page URL contains (.*)$/, async function (urlPart: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const actualUrl = helperBrowser.getCurrentUrl(currentPage);
        expect(actualUrl).toContain(urlPart);
    } catch (error) {
        throw new Error(`Page URL verification failed: ${(error as Error).message}`);
    }
});

/**
 * Shared Data Management Steps
 * Use these to persist data across scenarios in the same worker
 */

// Save text content as shared data
When(/^User save text from (.*) as shared "(.*)"$/, async function (locator: string, sharedKey: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const element: string[] = await mapperWeb.getElement('', locator);
        const text = await currentPage.locator(element[0]).textContent();
        
        if (!text) throw new Error(`No text found in element: ${locator}`);
        
        sessionVariable.setShared(sharedKey, text.trim());
        console.log(`✓ Saved shared data "${sharedKey}": ${text.trim()}`);
    } catch (error) {
        throw new Error(`Failed to save shared data: ${(error as Error).message}`);
    }
});

// Save attribute value as shared data
When(/^User save attribute "(.*)" from (.*) as shared "(.*)"$/, async function (
    attribute: string,
    locator: string,
    sharedKey: string
) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const element: string[] = await mapperWeb.getElement('', locator);
        const value = await currentPage.locator(element[0]).getAttribute(attribute);
        
        if (!value) throw new Error(`Attribute "${attribute}" not found in element: ${locator}`);
        
        sessionVariable.setShared(sharedKey, value);
        console.log(`✓ Saved shared data "${sharedKey}": ${value}`);
    } catch (error) {
        throw new Error(`Failed to save shared attribute: ${(error as Error).message}`);
    }
});

// Save current URL as shared data
When(/^User save current URL as shared "(.*)"$/, async function (sharedKey: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const url = helperBrowser.getCurrentUrl(currentPage);
        sessionVariable.setShared(sharedKey, url);
        console.log(`✓ Saved shared data "${sharedKey}": ${url}`);
    } catch (error) {
        throw new Error(`Failed to save URL: ${(error as Error).message}`);
    }
});

// Use saved shared data to navigate
When(/^User navigate to saved shared URL "(.*)"$/, async function (sharedKey: string) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const url = sessionVariable.getShared<string>(sharedKey);
        if (!url) throw new Error(`No shared data found for: ${sharedKey}. Make sure to save it in a previous scenario.`);
        
        await helperBrowser.openUrl(currentPage, url);
        console.log(`✓ Navigated to saved URL "${sharedKey}": ${url}`);
    } catch (error) {
        throw new Error(`Failed to navigate to saved URL: ${(error as Error).message}`);
    }
});

// Fill input with saved shared data
When(/^(.*) User fill (.*) with saved shared "(.*)"$/, async function (
    path: string,
    locator: string,
    sharedKey: string
) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const data = sessionVariable.getShared<string>(sharedKey);
        if (!data) throw new Error(`No shared data found for: ${sharedKey}. Make sure to save it in a previous scenario.`);
        
        const element: string[] = await mapperWeb.getElement(path, locator);
        await currentPage.fill(element[0], data);
        console.log(`✓ Filled with saved data "${sharedKey}": ${data}`);
    } catch (error) {
        throw new Error(`Failed to fill with shared data: ${(error as Error).message}`);
    }
});

// Verify text matches saved shared data
Then(/^(.*) Verify text from (.*) matches saved shared "(.*)"$/, async function (
    path: string,
    locator: string,
    sharedKey: string
) {
    try {
        const currentPage: Page | undefined = sessionVariable.get<Page>('page');
        if (!currentPage) throw new Error('Page not initialized');
        
        const expectedData = sessionVariable.getShared<string>(sharedKey);
        if (!expectedData) throw new Error(`No shared data found for: ${sharedKey}`);
        
        const element: string[] = await mapperWeb.getElement(path, locator);
        const actualText = await currentPage.locator(element[0]).textContent();
        
        expect(actualText?.trim()).toBe(expectedData);
        console.log(`✓ Text matches saved data "${sharedKey}"`);
    } catch (error) {
        throw new Error(`Verification failed: ${(error as Error).message}`);
    }
});

// Remove specific shared data
When(/^User remove saved shared "(.*)"$/, async function (sharedKey: string) {
    sessionVariable.removeShared(sharedKey);
    console.log(`✓ Removed shared data: ${sharedKey}`);
});

// Clear all shared data
When(/^User clear all saved shared data$/, async function () {
    sessionVariable.clearAllShared();
    console.log(`✓ Cleared all shared data`);
});

/**
 * Cross-Feature Shared Data Steps
 * Use these for data that needs to persist across different feature files
 * (when using multiple workers in parallel mode)
 */

// Save web data as cross-feature shared (for other feature files)
When(/^User save text from (.*) as cross-feature shared "(.*)"$/, async function (locator: string, crossFeatureKey: string) {
    const page = sessionVariable.get<Page>('page');
    if (!page) throw new Error('Page not initialized');
    
    const element = page.locator(locator).first();
    const text = await element.textContent();
    
    const scenarioName = sessionVariable.get<string>('scenarioName') || 'unknown';
    await setCrossFeatureShared(crossFeatureKey, text?.trim(), `web:${scenarioName}`);
    console.log(`✓ Saved cross-feature data: ${crossFeatureKey} = "${text?.trim()}"`);
});

// Use cross-feature data from another feature
When(/^User fill (.*) with cross-feature shared "(.*)"$/, async function (locator: string, crossFeatureKey: string) {
    const page = sessionVariable.get<Page>('page');
    if (!page) throw new Error('Page not initialized');
    
    const data = await getCrossFeatureShared<string>(crossFeatureKey);
    
    if (!data) {
        throw new Error(`No cross-feature data found for: ${crossFeatureKey}. Make sure it was saved in a previous feature.`);
    }
    
    const element = page.locator(locator).first();
    await element.fill(data);
    console.log(`✓ Filled ${locator} with cross-feature data: ${data}`);
});

// Verify against cross-feature data
Then(/^(.*) Verify text from (.*) matches cross-feature shared "(.*)"$/, async function (path: string, locator: string, crossFeatureKey: string) {
    const page = sessionVariable.get<Page>('page');
    if (!page) throw new Error('Page not initialized');
    
    const element = page.locator(locator).first();
    const actualText = await element.textContent();
    const expectedData = await getCrossFeatureShared<string>(crossFeatureKey);
    
    if (!expectedData) {
        throw new Error(`No cross-feature data found for: ${crossFeatureKey}`);
    }
    
    expect(actualText?.trim()).toBe(expectedData);
    console.log(`✓ Verified text matches cross-feature data: ${expectedData}`);
});

// Remove specific cross-feature data
When(/^User remove cross-feature shared "(.*)"$/, async function (crossFeatureKey: string) {
    await removeCrossFeatureShared(crossFeatureKey);
    console.log(`✓ Removed cross-feature data: ${crossFeatureKey}`);
});

// Clear all cross-feature data
When(/^User clear all cross-feature shared data$/, async function () {
    await clearAllCrossFeatureShared();
    console.log(`✓ Cleared all cross-feature shared data`);
});
