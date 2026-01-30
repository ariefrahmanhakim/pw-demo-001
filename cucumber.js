const getFormatters = () => {
  const formatters = [];

  // Always show summary in terminal
  formatters.push('summary');

  // Generate HTML and JSON cucumber reports
  formatters.push('html:test-results/cucumber-report.html');
  formatters.push('json:test-results/cucumber-report.json');

  return formatters;
};

module.exports = {
  default: {
    parallel: parseInt(process.env.MAX_INSTANCES || '1', 10),
    require: [
      'src/test/script/hooks/logging.ts',
      'src/test/script/hooks/timeouts.ts',
      'src/test/script/hooks/apiHooks.ts',
      'src/test/script/hooks/webHooks.ts',
      'src/test/script/stepDefinitions/**/*.ts',
    ],
    requireModule: ['ts-node/register'],
    paths: ['src/test/resources/features/**/*.feature'],
    format: getFormatters(),
    formatOptions: { snippetInterface: 'async-await' },
    // Run scenarios in order within each feature file (sequential)
    // Multiple workers process different feature files in parallel
    dryRun: false,
    order: 'defined',
  },
};
