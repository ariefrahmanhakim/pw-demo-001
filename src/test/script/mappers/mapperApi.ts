import { promises as fs } from 'fs';
import * as path from 'path';
import assert from 'assert';
import * as yaml from 'js-yaml';

/**
 * API Mapper untuk mengelola properties, static data, dan translation untuk API
 */
export class mapperApi {
    /**
     * Cari file JSON berdasarkan nama di dalam folder
     */
    static async fullPathByName(parentFolder: string, fileName: string): Promise<string> {
        const fullName = `${fileName}.json`;
        const result: string[] = [];

        async function findFile(dir: string) {
            const files = await fs.readdir(dir, { withFileTypes: true });
            for (const file of files) {
                const filePath = path.join(dir, file.name);
                if (file.isDirectory()) {
                    await findFile(filePath);
                } else if (file.name.toLowerCase() === fullName.toLowerCase()) {
                    try {
                        await fs.access(filePath);
                        result.push(filePath);
                    } catch {
                        // Ignore unreadable files
                    }
                }
            }
        }

        await findFile(parentFolder);

        assert.strictEqual(result.length, 1, `File not found or multiple files detected for ${fileName}`);
        const fullPath = result[0];

        return fullPath;
    }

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
     * Get static data dari YAML file berdasarkan environment
     */
    static async getStaticData(dataValue: string): Promise<any> {
        const pathSegments = dataValue.split(".");
        const ENV = process.env.ENV || "local";

        const filePath = path.resolve(
            'src/main/resources/assets/staticData/api',
            `${pathSegments[0]}.yml`
        );

        try {
            const fileContent = await fs.readFile(filePath, 'utf8');
            const data = yaml.load(fileContent) as Record<string, any>;
            const theKeys = data[pathSegments[1]];

            if (!theKeys) {
                throw new Error(`Key "${pathSegments[1]}" not found in YAML: ${filePath}`);
            }

            const staticDataValue = theKeys[ENV];

            if (!staticDataValue) {
                throw new Error(`No value found for environment "${ENV}" in key "${pathSegments[1]}".`);
            }

            return staticDataValue;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Error reading static data: ${errorMessage}`);
        }
    }

    /**
     * Get translation dari YAML file berdasarkan language
     */
    static async getTranslation(dataValue: string): Promise<any> {
        const pathSegments = dataValue.split(".");
        const ENV = process.env.TRANS || "en";

        const filePath = path.resolve(
            'src/main/resources/assets/translation/api',
            `${pathSegments[0]}.yml`
        );

        try {
            const fileContent = await fs.readFile(filePath, 'utf8');
            const data = yaml.load(fileContent) as Record<string, any>;
            const translationKeys = data[pathSegments[1]];

            if (!translationKeys) {
                throw new Error(`Key "${pathSegments[1]}" not found in YAML: ${filePath}`);
            }

            const translationValue = translationKeys[ENV];

            if (!translationValue) {
                throw new Error(`No translation found for language "${ENV}" in key "${pathSegments[1]}".`);
            }

            return translationValue;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Error reading translation: ${errorMessage}`);
        }
    }
}
