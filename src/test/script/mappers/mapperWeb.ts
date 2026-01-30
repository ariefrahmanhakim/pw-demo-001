import { promises as fs } from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

/**
 * Web Mapper untuk mengelola properties, static data, translation, dan element locators
 */
export default class mapperWeb {
    /**
     * Get properties dari file .properties berdasarkan environment
     */
    static async getProperties(key: string): Promise<string> {
        const properties: { [key: string]: string } = {};
        const ENV = process.env.ENV || 'local';

        let propertiesFilePath: string;
        if (ENV.toLowerCase() === 'local') {
            propertiesFilePath = path.resolve('src/main/resources/local.properties');
        } else if (ENV.toLowerCase() === 'staging') {
            propertiesFilePath = path.resolve('src/main/resources/staging.properties');
        } else {
            propertiesFilePath = path.resolve('src/main/resources/production.properties');
        }

        try {
            const fileContent = await fs.readFile(propertiesFilePath, 'utf8');
            fileContent.split(/\r?\n/).forEach((line) => {
                const [propKey, value] = line.split('=');
                if (propKey && value) {
                    properties[propKey.trim()] = value.trim().replace(/"/g, '');
                }
            });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Error reading properties file: ${errorMessage}`);
        }

        const result = properties[key];
        if (!result) {
            throw new Error(`Property "${key}" not found in ${propertiesFilePath}`);
        }

        return result;
    }

    /**
     * Get element locator dari YAML file
     */
    static async getElement(tmpPath: string, elDt: string): Promise<string[]> {
        const elLoc = `${tmpPath}/${elDt}`;
        let pathArray = elLoc.split('/');
        const lastPath = pathArray[pathArray.length - 1];

        pathArray = this.removeLastElement(pathArray);
        const pathData = pathArray.join('/');

        const filePath = `src/main/resources/assets/webElements/${pathData}.yml`;
        try {
            await fs.access(filePath);
        } catch {
            throw new Error(`File not found: ${filePath}`);
        }

        const inputStream = await fs.readFile(filePath, 'utf8');
        const data = yaml.load(inputStream) as Record<string, any>;

        if (!data || !data[lastPath]) {
            throw new Error(`Key not found in YAML: ${lastPath}`);
        }

        const stringData = data[lastPath] as string;
        const parts = stringData.split(':', 2);

        return parts;
    }

    /**
     * Remove last element dari array
     */
    private static removeLastElement(arr: string[]): string[] {
        return arr.slice(0, -1);
    }

    /**
     * Get static data dari YAML file berdasarkan environment
     */
    static async getStaticData(path: string, keys: string): Promise<string> {
        let frontPath: string;

        if (path.includes('/')) {
            const thePath = path.split('/');
            frontPath = thePath[thePath.length - 2];
        } else {
            frontPath = path;
        }

        const ENV = process.env.ENV || 'local';

        const filePath = `src/main/resources/assets/staticData/web/${frontPath}.yml`;
        let data: any;
        try {
            const fileContents = await fs.readFile(filePath, 'utf8');
            data = yaml.load(fileContents) as Record<string, any>;
        } catch (err) {
            throw new Error(`File not found: ${filePath}`);
        }

        // Support nested keys with dot notation (e.g., "loginPage.username")
        const keyPath = keys.split('.');
        let theKeys = data;
        for (const key of keyPath) {
            if (!theKeys || typeof theKeys !== 'object') {
                throw new Error(`Key "${keys}" not found in the YAML file.`);
            }
            theKeys = theKeys[key];
        }

        if (!theKeys) {
            throw new Error(`Key "${keys}" not found in the YAML file.`);
        }

        // If theKeys is an object with environment keys
        if (typeof theKeys === 'object' && theKeys[ENV]) {
            return theKeys[ENV];
        }

        // If theKeys is a direct string value
        if (typeof theKeys === 'string') {
            return theKeys;
        }

        throw new Error(`No value found for environment "${ENV}" or key "${keys}".`);
    }

    /**
     * Get translation dari YAML file berdasarkan language
     */
    static async getTranslation(path: string, keys: string): Promise<string> {
        let frontPath: string;

        if (path.includes('/')) {
            const thePath = path.split('/');
            frontPath = thePath[thePath.length - 2];
        } else {
            frontPath = path;
        }

        const TRANS = process.env.TRANS || 'en';
        const filePath = `src/main/resources/assets/translation/web/${frontPath}.yml`;

        try {
            const fileContent = await fs.readFile(filePath, 'utf8');
            const data: Record<string, any> = yaml.load(fileContent) as Record<string, any>;

            if (!data[keys]) {
                throw new Error(`Key "${keys}" not found in the translation file.`);
            }

            const values: Record<string, string> = data[keys] as Record<string, string>;

            if (!values[TRANS]) {
                throw new Error(`Translation "${TRANS}" not found for key "${keys}".`);
            }

            return values[TRANS];
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Error reading translation file: ${errorMessage}`);
        }
    }
}
