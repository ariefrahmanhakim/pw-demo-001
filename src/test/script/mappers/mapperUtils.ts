/**
 * Check if running in parallel mode (multiple instances)
 */
export function isParallelMode(): boolean {
    const maxInstances = parseInt(process.env.MAX_INSTANCES || '1', 10);
    return maxInstances > 1;
}

/**
 * Global session variable storage for sharing data between steps
 */
export class sessionVariable {
    private static variables = new Map<string, any>();

    static set(key: string, value: any): void {
        this.variables.set(key, value);
    }

    static get<T>(key: string): T | undefined {
        return this.variables.get(key);
    }

    static clear(): void {
        this.variables.clear();
    }

    static getAll(): Map<string, any> {
        return this.variables;
    }

    static remove(key: string): void {
        this.variables.delete(key);
    }

    /**
     * Clear only scenario-specific variables (page, context)
     * Keeps shared data like tokens, user info, etc.
     * NOTE: scenarioName and scenarioTimestamp are preserved for Allure reporting
     */
    static clearScenarioData(): void {
        // Remove only browser-related keys
        // Keep: scenarioName, scenarioTimestamp (needed by Allure)
        const scenarioKeys = ['page'];
        scenarioKeys.forEach(key => this.variables.delete(key));
    }

    /**
     * Set data that should persist across scenarios in the same worker
     * Use this for: auth tokens, user IDs, shared test data
     */
    static setShared(key: string, value: any): void {
        this.variables.set(`shared:${key}`, value);
    }

    /**
     * Get shared data that persists across scenarios
     */
    static getShared<T>(key: string): T | undefined {
        return this.variables.get(`shared:${key}`);
    }

    /**
     * Remove specific shared data
     */
    static removeShared(key: string): void {
        this.variables.delete(`shared:${key}`);
    }

    /**
     * Clear all shared data (useful in BeforeAll or AfterAll)
     */
    static clearAllShared(): void {
        const keysToDelete: string[] = [];
        this.variables.forEach((_, key) => {
            if (key.startsWith('shared:')) {
                keysToDelete.push(key);
            }
        });
        keysToDelete.forEach(key => this.variables.delete(key));
    }
}
