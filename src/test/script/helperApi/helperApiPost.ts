import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';

export default class helperApiPost {
    public static async requestPost(
        url: string,
        headers: Record<string, any>,
        body: any
    ): Promise<AxiosResponse> {
        try {
            const config: AxiosRequestConfig = {
                headers: headers,
                validateStatus: (status) => true,
            };

            const response: AxiosResponse = await axios.post(url, body, config);
            return response;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`POST request failed: ${errorMessage}`);
        }
    }

    public static async requestPut(
        url: string,
        headers: Record<string, any>,
        body: any
    ): Promise<AxiosResponse> {
        try {
            const config: AxiosRequestConfig = {
                headers: headers,
                validateStatus: (status) => true,
            };

            const response: AxiosResponse = await axios.put(url, body, config);
            return response;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`PUT request failed: ${errorMessage}`);
        }
    }

    public static async requestDelete(
        url: string,
        headers: Record<string, any>
    ): Promise<AxiosResponse> {
        try {
            const config: AxiosRequestConfig = {
                headers: headers,
                validateStatus: (status) => true,
            };

            const response: AxiosResponse = await axios.delete(url, config);
            return response;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`DELETE request failed: ${errorMessage}`);
        }
    }
}
