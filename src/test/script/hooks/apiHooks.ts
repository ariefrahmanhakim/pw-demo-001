import { Before, After, BeforeAll, IWorld } from '@cucumber/cucumber';
import { sessionVariable, isParallelMode } from '../mappers/mapperUtils';
import { initializeCrossFeatureStorage } from '../mappers/mapperCrossShared';
import { AxiosResponse } from 'axios';

interface ApiWorld extends IWorld {
  map: Record<string, any>;
  headers: Map<string, any> | Record<string, any>;
  body: any;
  param: Map<string, any> | Record<string, any>;
  service: string;
  endpoint: string;
  responseBody: string;
  resp: AxiosResponse<any> | any;
}

BeforeAll({ timeout: 10000 }, async function () {
  // Initialize cross-feature data storage for parallel mode
  await initializeCrossFeatureStorage();
});

Before({ tags: '@api' }, async function (this: ApiWorld) {
  this.map = {};
  this.headers = new Map();
  this.body = {};
  this.param = new Map();
  this.service = '';
  this.endpoint = '';
  this.responseBody = '';
  this.resp = {} as AxiosResponse<any>;

  const scenarioName = this.pickle?.name || 'unknown_scenario';
  const timestamp = Date.now();
  sessionVariable.set('scenarioName', `${scenarioName}_${timestamp}`);
  sessionVariable.set('scenarioTimestamp', timestamp);
});

After({ tags: '@api' }, async function () {
  // Clear scenario-specific variables ONLY in parallel mode
  // In single instance mode, keep all data for reuse across scenarios
  if (isParallelMode()) {
    sessionVariable.clearScenarioData();
  }
});
