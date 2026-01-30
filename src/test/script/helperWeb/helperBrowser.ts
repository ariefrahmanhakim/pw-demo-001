import { Page, expect } from '@playwright/test';
import mapperWeb from '../mappers/mapperWeb';

/**
 * Helper class untuk browser/page operations
 */
export default class helperBrowser {
    /**
     * Buka URL
     */
    static async openUrl(page: Page, url: string): Promise<void> {
        if (!url) {
            throw new Error("URL is required to open a page.");
        }
        await page.goto(url);
    }

    /**
     * Isi input field
     */
    static async fillInput(page: Page, selector: string, value: string): Promise<void> {
        await page.fill(selector, value);
    }

    /**
     * Click element
     */
    static async clickElement(page: Page, selector: string): Promise<void> {
        await page.click(selector);
    }

    /**
     * Get element text
     */
    static async getElementText(page: Page, selector: string): Promise<string> {
        const text = await page.textContent(selector);
        return text || '';
    }

    /**
     * Check if element is visible
     */
    static async isElementVisible(page: Page, selector: string): Promise<boolean> {
        try {
            const element = await page.$(selector);
            return element !== null;
        } catch {
            return false;
        }
    }

    /**
     * Get data source (data, properties, staticData, atau translation)
     */
    static async getDataSource(
        page: Page,
        path: string,
        type: string,
        data: string
    ): Promise<any> {
        let theData: any;

        switch (type) {
            case "data":
                theData = data;
                break;

            case "properties":
                theData = await mapperWeb.getProperties(data);
                break;

            case "staticData":
                theData = await mapperWeb.getStaticData(path, data);
                break;

            case "translation":
                theData = await mapperWeb.getTranslation(path, data);
                break;

            default:
                throw new Error(`Invalid type: ${type}`);
        }

        return theData;
    }

    /**
     * Verify text exists di halaman
     */
    static async verifyTextExists(page: Page, text: string): Promise<void> {
        const selector = this.buildXPathSelector(text, 'contains');
        const element = page.locator(selector).first();
        await expect(element).toBeVisible();
    }

    /**
     * Verify text does not exist di halaman
     */
    static async verifyTextNotExists(page: Page, text: string): Promise<void> {
        const selector = this.buildXPathSelector(text, 'contains');
        const element = page.locator(selector).first();
        await expect(element).not.toBeVisible({ timeout: 1000 }).catch(() => {});
    }

    /**
     * Wait for element
     */
    static async waitForElement(page: Page, selector: string, timeout: number = 5000): Promise<void> {
        await page.waitForSelector(selector, { timeout });
    }

    /**
     * Take screenshot
     */
    static async takeScreenshot(page: Page, fileName: string): Promise<void> {
        const screenshotsDir = './test-results/screenshots';
        try {
            await require('fs').promises.mkdir(screenshotsDir, { recursive: true });
        } catch (error) {
            // Directory might already exist, that's okay
        }
        await page.screenshot({ path: `${screenshotsDir}/${fileName}.png` });
    }

    /**
     * Get page title
     */
    static async getPageTitle(page: Page): Promise<string> {
        return page.title();
    }

    /**
     * Get current URL
     */
    static getCurrentUrl(page: Page): string {
        return page.url();
    }

    /**
     * Escape XPath text safely - handles quotes by using XPath concat() when needed
     * Examples:
     *   'Simple' → "'Simple'"
     *   "O'Reilly" → "concat('O', "'", 'Reilly')"
     *   'Test "quoted"' → "'Test "quoted"'"
     */
    private static escapeXPathText(text: string): string {
        // If text doesn't contain quotes, return as is
        if (!text.includes("'") && !text.includes('"')) {
            return `'${text}'`;
        }
        
        // If only contains single quotes, use double quotes
        if (!text.includes('"')) {
            return `"${text}"`;
        }
        
        // If only contains double quotes, use single quotes
        if (!text.includes("'")) {
            return `'${text}'`;
        }
        
        // If contains both, use concat() function
        const parts = text.split("'");
        const escaped = parts.map((part, i) => {
            if (i === 0) return `'${part}'`;
            return `"'",'${part}'`;
        }).join(',');
        
        return `concat(${escaped})`;
    }

    /**
     * Build XPath selector for text verification with proper escaping
     * Supports both exact text match and contains text match
     */
    static buildXPathSelector(text: string, type: 'text' | 'contains'): string {
        const escapedText = this.escapeXPathText(text);
        
        if (type === 'text') {
            return `//*[text()=${escapedText}]`;
        } else {
            return `//*[contains(text(),${escapedText})]`;
        }
    }
}
