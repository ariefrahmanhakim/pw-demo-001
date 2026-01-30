import { Given, When, Then, IWorld } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import helperApi from '../helperApi/helperApi';
import { mapperApi } from '../mappers/mapperApi';
import { sessionVariable } from '../mappers/mapperUtils';
import {
    setCrossFeatureShared,
    getCrossFeatureShared,
    removeCrossFeatureShared,
    clearAllCrossFeatureShared,
} from '../mappers/mapperCrossShared';
import { AxiosResponse } from 'axios';


/**
 * Define World interface untuk API testing
 */
interface ApiWorld extends IWorld {
    map: Record<string, any>;
    headers: Record<string, any>;
    body: any;
    param: Record<string, any>;
    service: string;
    endpoint: string;
    responseBody: string;
    resp: AxiosResponse<any>;
}

// Hooks moved to src/test/script/hooks/apiHooks.ts

/**
 * Given steps
 */
Given(/^User get data json template (.*)$/, async function (this: ApiWorld, fileName: string) {
    try {
        const parentFolder: string | null = null;
        this.map = await helperApi.fileToJsonObjectSimple(parentFolder, fileName);

        this.endpoint = this.map["endpoint"] || '';
        this.headers = helperApi.objectToMap(this.map["headers"]) || new Map();
        this.body = helperApi.toJsonObjectOrArray(this.map["body"]) || {};
        this.param = helperApi.objectToMap(this.map["queryParam"]) || new Map();
        this.service = this.map["service"] || '';
    } catch (error) {
        throw new Error(`Failed to load JSON template: ${(error as Error).message}`);
    }
});

/**
 * When steps
 */
When(/^User update value of endpoint using (last|between|full|betweenLast) (.*)$/, async function (
    this: ApiWorld,
    type: string,
    value: string
) {
    try {
        const data: any = await helperApi.getDataSource(value);

        switch (type) {
            case 'last':
                this.endpoint = this.endpoint + '/' + data;
                break;

            case "between":
                const valBetweenArr = value.split('/', 2);
                const valBetween = valBetweenArr[1];
                this.endpoint = this.endpoint + "/" + data + "/" + valBetween;
                break;

            case "full":
                this.endpoint = data;
                break;

            case "betweenLast":
                const valLastEndpointArr = value.split("}/", 2);
                const valLastEndpoint = valLastEndpointArr[1];
                this.endpoint = this.endpoint + "/" + data + "/" + valLastEndpoint;
                break;

            default:
                throw new Error(`Invalid update value type: ${type}`);
        }
    } catch (error) {
        throw new Error(`Failed to update endpoint: ${(error as Error).message}`);
    }
});

When(/^User update value of header :$/, async function (this: ApiWorld, table) {
    try {
        const rows = table.rowsHash();

        if (!this.map || !this.map.headers) {
            throw new Error('Headers not initialized');
        }

        Object.entries(rows).forEach(([key, value]) => {
            this.map.headers[key] = value;
        });

        this.headers = helperApi.objectToMap(this.map.headers);
    } catch (error) {
        throw new Error(`Failed to update headers: ${(error as Error).message}`);
    }
});

When(/^User update value of param :$/, async function (this: ApiWorld, table) {
    try {
        const rows = table.rowsHash();

        if (!this.map || !this.map.queryParam) {
            throw new Error('Query params not initialized');
        }

        Object.entries(rows).forEach(([key, value]) => {
            this.map.queryParam[key] = value;
        });

        this.param = helperApi.objectToMap(this.map.queryParam);
    } catch (error) {
        throw new Error(`Failed to update params: ${(error as Error).message}`);
    }
});

When(/^User update value of body :$/, async function (this: ApiWorld, table) {
    try {
        const rows = table.rowsHash();

        if (!this.map || !this.map.body) {
            throw new Error('Body not initialized');
        }

        Object.entries(rows).forEach(([key, value]) => {
            this.map.body[key] = value;
        });

        this.body = this.map.body;
    } catch (error) {
        throw new Error(`Failed to update body: ${(error as Error).message}`);
    }
});

When(/^User send (GET|GETPARAM|POST|PUT|DELETE) request$/, async function (
    this: ApiWorld,
    method: string
) {
    try {
        const headersObj: Record<string, any> = {};
        const paramObj: Record<string, any> = {};
        
        this.headers.forEach((value: any, key: string) => {
            headersObj[key] = value;
        });
        
        this.param.forEach((value: any, key: string) => {
            paramObj[key] = value;
        });

        this.resp = await helperApi.requestSelection(
            method,
            this.service,
            this.endpoint,
            headersObj,
            this.body,
            paramObj
        );

        this.responseBody = JSON.stringify(this.resp.data);
    } catch (error) {
        throw new Error(`Failed to send request: ${(error as Error).message}`);
    }
});

/**
 * Then steps
 */
Then(/^User verify response (.*) code$/, async function (this: ApiWorld, expectedCode: number) {
    try {
        expect(this.resp.status).toBe(expectedCode);
    } catch (error) {
        throw new Error(`Response code verification failed. Expected: ${expectedCode}, Got: ${this.resp.status}`);
    }
});

Then(/^User verify response body contains (.*)$/, async function (this: ApiWorld, key: string) {
    try {
        const responseData = this.resp.data;
        expect(responseData).toHaveProperty(key);
    } catch (error) {
        throw new Error(`Response body verification failed: ${(error as Error).message}`);
    }
});

Then(/^User verify response body value (.*) is (.*)$/, async function (
    this: ApiWorld,
    key: string,
    expectedValue: string
) {
    try {
        const responseData = this.resp.data;
        const actualValue = responseData[key];
        expect(actualValue).toBe(expectedValue);
    } catch (error) {
        throw new Error(`Response value verification failed: ${(error as Error).message}`);
    }
});

/**
 * Shared Data Management Steps for API
 * Use these to persist data across scenarios in the same worker
 */

// Save value from response body as shared data
When(/^User save response value "(.*)" as shared "(.*)"$/, async function (
    this: ApiWorld,
    jsonPath: string,
    sharedKey: string
) {
    try {
        const keys = jsonPath.replace('$.', '').split('.');
        let value: any = this.resp.data;
        
        for (const key of keys) {
            if (value && typeof value === 'object' && key in value) {
                value = value[key];
            } else {
                throw new Error(`Path "${jsonPath}" not found in response`);
            }
        }
        
        sessionVariable.setShared(sharedKey, value);
        console.log(`✓ Saved shared data "${sharedKey}": ${value}`);
    } catch (error) {
        throw new Error(`Failed to save response value: ${(error as Error).message}`);
    }
});

// Save entire response body as shared data
When(/^User save entire response as shared "(.*)"$/, async function (
    this: ApiWorld,
    sharedKey: string
) {
    try {
        sessionVariable.setShared(sharedKey, this.resp.data);
        console.log(`✓ Saved entire response as shared data "${sharedKey}"`);
    } catch (error) {
        throw new Error(`Failed to save response: ${(error as Error).message}`);
    }
});

// Save response header as shared data
When(/^User save response header "(.*)" as shared "(.*)"$/, async function (
    this: ApiWorld,
    headerName: string,
    sharedKey: string
) {
    try {
        const headerValue = this.resp.headers[headerName.toLowerCase()];
        if (!headerValue) throw new Error(`Header "${headerName}" not found in response`);
        
        sessionVariable.setShared(sharedKey, headerValue);
        console.log(`✓ Saved shared data "${sharedKey}": ${headerValue}`);
    } catch (error) {
        throw new Error(`Failed to save header: ${(error as Error).message}`);
    }
});

// Use saved shared data in request body
When(/^User set request body field "(.*)" with saved shared "(.*)"$/, async function (
    this: ApiWorld,
    fieldName: string,
    sharedKey: string
) {
    try {
        const value = sessionVariable.getShared(sharedKey);
        if (value === undefined) {
            throw new Error(`No shared data found for: ${sharedKey}. Make sure to save it in a previous scenario.`);
        }
        
        if (typeof this.body === 'object' && !Array.isArray(this.body)) {
            this.body[fieldName] = value;
        } else {
            this.body = { [fieldName]: value };
        }
        
        console.log(`✓ Set body field "${fieldName}" with saved data "${sharedKey}": ${value}`);
    } catch (error) {
        throw new Error(`Failed to set body field: ${(error as Error).message}`);
    }
});

// Use saved shared data in request header
When(/^User set request header "(.*)" with saved shared "(.*)"$/, async function (
    this: ApiWorld,
    headerName: string,
    sharedKey: string
) {
    try {
        const value = sessionVariable.getShared<string>(sharedKey);
        if (!value) {
            throw new Error(`No shared data found for: ${sharedKey}. Make sure to save it in a previous scenario.`);
        }
        
        if (this.headers instanceof Map) {
            this.headers.set(headerName, value);
        } else {
            this.headers[headerName] = value;
        }
        
        console.log(`✓ Set header "${headerName}" with saved data "${sharedKey}"`);
    } catch (error) {
        throw new Error(`Failed to set header: ${(error as Error).message}`);
    }
});

// Use saved shared data in endpoint (replace placeholder)
When(/^User use saved shared "(.*)" in endpoint as "(.*)"$/, async function (
    this: ApiWorld,
    sharedKey: string,
    placeholder: string
) {
    try {
        const value = sessionVariable.getShared<string>(sharedKey);
        if (!value) {
            throw new Error(`No shared data found for: ${sharedKey}. Make sure to save it in a previous scenario.`);
        }
        
        this.endpoint = this.endpoint.replace(`{${placeholder}}`, value);
        console.log(`✓ Replaced {${placeholder}} with saved data "${sharedKey}": ${value}`);
        console.log(`  Endpoint: ${this.endpoint}`);
    } catch (error) {
        throw new Error(`Failed to update endpoint: ${(error as Error).message}`);
    }
});

// Verify response value matches saved shared data
Then(/^User verify response value "(.*)" matches saved shared "(.*)"$/, async function (
    this: ApiWorld,
    jsonPath: string,
    sharedKey: string
) {
    try {
        const expectedValue = sessionVariable.getShared(sharedKey);
        if (expectedValue === undefined) {
            throw new Error(`No shared data found for: ${sharedKey}`);
        }
        
        const keys = jsonPath.replace('$.', '').split('.');
        let actualValue: any = this.resp.data;
        
        for (const key of keys) {
            if (actualValue && typeof actualValue === 'object' && key in actualValue) {
                actualValue = actualValue[key];
            } else {
                throw new Error(`Path "${jsonPath}" not found in response`);
            }
        }
        
        expect(actualValue).toBe(expectedValue);
        console.log(`✓ Response value matches saved data "${sharedKey}"`);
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

// Save API response value as cross-feature shared
When(/^User save response value "(.*)" as cross-feature shared "(.*)"$/, async function (jsonPath: string, crossFeatureKey: string) {
    if (!this.resp || !this.resp.data) {
        throw new Error('No response available. Make sure to send a request first.');
    }

    const value = jsonPath === '$' ? this.resp.data : this.resp.data[jsonPath];
    
    if (value === undefined) {
        throw new Error(`Response path not found: ${jsonPath}`);
    }

    const scenarioName = sessionVariable.get<string>('scenarioName') || 'unknown';
    await setCrossFeatureShared(crossFeatureKey, value, `api:${scenarioName}`);
    console.log(`✓ Saved cross-feature API data: ${crossFeatureKey} = ${JSON.stringify(value)}`);
});

// Use cross-feature API data in request body
When(/^User set request body field "(.*)" with cross-feature shared "(.*)"$/, async function (field: string, crossFeatureKey: string) {
    const value = await getCrossFeatureShared(crossFeatureKey);

    if (value === undefined) {
        throw new Error(`No cross-feature data found for: ${crossFeatureKey}`);
    }

    if (typeof this.body !== 'object' || this.body === null) {
        this.body = {};
    }

    this.body[field] = value;
    console.log(`✓ Set request body field "${field}" with cross-feature data: ${JSON.stringify(value)}`);
});

// Use cross-feature API data in request header
When(/^User set request header "(.*)" with cross-feature shared "(.*)"$/, async function (header: string, crossFeatureKey: string) {
    const value = await getCrossFeatureShared<string>(crossFeatureKey);

    if (value === undefined) {
        throw new Error(`No cross-feature data found for: ${crossFeatureKey}`);
    }

    if (this.headers instanceof Map) {
        this.headers.set(header, value);
    } else {
        this.headers[header] = value;
    }

    console.log(`✓ Set request header "${header}" with cross-feature data: ${value}`);
});

// Use cross-feature data in endpoint placeholder
When(/^User use cross-feature shared "(.*)" in endpoint as "(.*)"$/, async function (crossFeatureKey: string, placeholder: string) {
    const value = await getCrossFeatureShared<string>(crossFeatureKey);

    if (value === undefined) {
        throw new Error(`No cross-feature data found for: ${crossFeatureKey}`);
    }

    this.endpoint = this.endpoint.replace(`{${placeholder}}`, value);
    console.log(`✓ Replaced {${placeholder}} in endpoint with cross-feature data: ${value}`);
});

// Verify response matches cross-feature data
Then(/^User verify response value "(.*)" matches cross-feature shared "(.*)"$/, async function (jsonPath: string, crossFeatureKey: string) {
    try {
        if (!this.resp || !this.resp.data) {
            throw new Error('No response available');
        }

        const actualValue = jsonPath === '$' ? this.resp.data : this.resp.data[jsonPath];
        const expectedValue = await getCrossFeatureShared(crossFeatureKey);

        if (expectedValue === undefined) {
            throw new Error(`No cross-feature data found for: ${crossFeatureKey}`);
        }

        expect(actualValue).toEqual(expectedValue);
        console.log(`✓ Response value matches cross-feature data "${crossFeatureKey}"`);
    } catch (error) {
        throw new Error(`Verification failed: ${(error as Error).message}`);
    }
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
