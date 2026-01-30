import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';

export default class helperApiGet {
    public static async requestGet(url: string, headers: Record<string, any>): Promise<AxiosResponse> {
        try {
            const config: AxiosRequestConfig = {
                headers: headers,
                validateStatus: (status) => true,
            };

            const response: AxiosResponse = await axios.get(url, config);
            return response;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`GET request failed: ${errorMessage}`);
        }
    }

    public static async requestGetParam(
        url: string,
        headers: Record<string, any>,
        param: Record<string, any>
    ): Promise<AxiosResponse> {
        try {
            const config: AxiosRequestConfig = {
                headers: headers,
                params: param,
                validateStatus: (status) => true,
            };

            const response: AxiosResponse = await axios.get(url, config);
            return response;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`GET request with params failed: ${errorMessage}`);
        }
    }
}
