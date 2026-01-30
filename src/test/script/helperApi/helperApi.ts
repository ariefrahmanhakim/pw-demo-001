import * as path from 'path';
import { promises as fs } from 'fs';
import { mapperApi } from '../mappers/mapperApi';
import helperApiGet from './helperApiGet';
import helperApiPost from './helperApiPost';
import axios, { AxiosResponse } from 'axios';

export default class helperApi {
    public static async fileToJsonObjectSimple(
        parentFolder: string | null,
        fileName: string
    ): Promise<Record<string, any>> {
        let jsonObject: Record<string, any> = {};

        try {
            const fullPath = await this.setParentFolder(parentFolder, fileName);
            const fileContent = await fs.readFile(fullPath, 'utf-8');
            jsonObject = JSON.parse(fileContent);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to load JSON file: ${errorMessage}`);
        }

        return jsonObject;
    }

    static async setParentFolder(parentFolder: string | null, fileName: string): Promise<string> {
        if (!parentFolder) {
            parentFolder = '/src/main/resources/assets/api/';
        }

        const dataPath = path.join(process.cwd(), parentFolder);
        const fullPath = await mapperApi.fullPathByName(dataPath, fileName);

        return fullPath;
    }

    public static objectToMap(obj: any): Map<string, any> {
        if (obj == null) {
            return obj;
        }

        const map = new Map<string, any>();

        try {
            const jsonString = JSON.stringify(obj);
            const parsedObject: Record<string, any> = JSON.parse(jsonString);

            Object.entries(parsedObject).forEach(([key, value]) => {
                map.set(key, value);
            });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to convert object to map: ${errorMessage}`);
        }

        return map;
    }

    public static toJsonObjectOrArray(input: any): object | any[] {
        if (input == null) {
            return input;
        }

        if (typeof input === 'string') {
            const str = input.trim();

            if (str.startsWith('{')) {
                return this.jsonStringToJsonObject(str);
            } else if (str.startsWith('[')) {
                return this.jsonStringToJsonArray(str);
            } else {
                throw new Error('Unknown string format. Input must be a valid JSON object or array.');
            }
        } else if (typeof input === 'object') {
            return input;
        } else {
            throw new Error('Input must be a valid JSON object or array, or a string representing one.');
        }
    }

    public static jsonStringToJsonObject(jsonString: string): object {
        try {
            const parsed = JSON.parse(jsonString);
            if (typeof parsed === 'object' && parsed !== null) {
                return parsed;
            } else {
                throw new Error('Provided string is not a JSON object');
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Invalid JSON object format: ${errorMessage}`);
        }
    }

    public static jsonStringToJsonArray(jsonString: string): any[] {
        try {
            const parsed = JSON.parse(jsonString);
            if (Array.isArray(parsed)) {
                return parsed;
            } else {
                throw new Error('Provided string is not a JSON array');
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Invalid JSON array format: ${errorMessage}`);
        }
    }

    public static async requestSelection(
        method: string,
        service: string,
        endpoint: string,
        headers: Record<string, any>,
        body: any,
        param: Record<string, any>
    ): Promise<any> {
        const url = `${service}${endpoint}`;
        let resp: any;

        switch (method.toLowerCase()) {
            case 'get':
                resp = await helperApiGet.requestGet(url, headers);
                break;

            case 'getparam':
                resp = await helperApiGet.requestGetParam(url, headers, param);
                break;

            case 'post':
                resp = await helperApiPost.requestPost(url, headers, body);
                break;

            case 'put':
                resp = await helperApiPost.requestPut(url, headers, body);
                break;

            case 'delete':
                resp = await helperApiPost.requestDelete(url, headers);
                break;

            default:
                throw new Error(`Method not found: ${method}`);
        }

        return resp;
    }

    static async getDataSource(value: string): Promise<any> {
        if (value.includes('{') && value.includes('}')) {
            const insideCurlyStr = value.substring(value.indexOf("{") + 1, value.indexOf("}"));
            const split = insideCurlyStr.split("-");

            switch (split[0]) {
                case "data":
                    return split[1];

                case "properties":
                    return await mapperApi.getProperties(split[1]);

                case "staticData":
                    return await mapperApi.getStaticData(split[1]);

                case "translation":
                    return await mapperApi.getTranslation(split[1]);

                default:
                    throw new Error(`Invalid type get data source: ${split[0]}`);
            }
        }
        return value;
    }
}
