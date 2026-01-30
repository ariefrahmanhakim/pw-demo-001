import { AfterStep, Before } from '@cucumber/cucumber';
import chalk from 'chalk';

type HookWorld = { __scenarioLabel?: string };

let scenarioCounter = 0;

Before(function (this: HookWorld, { pickle, gherkinDocument }) {
  scenarioCounter += 1;
  const uri = gherkinDocument?.uri || '';
  const line = (pickle as any)?.locations?.[0]?.line || 0;
  //const label = `${scenarioCounter}) Scenario: ${pickle?.name || 'Scenario'} # ${uri}:${line}`;
  const label = `${scenarioCounter}) Scenario: ${pickle?.name || 'Scenario'}`;
  this.__scenarioLabel = label;
  console.log(`\n${chalk.cyan(label)}`);
});

AfterStep(function ({ pickleStep, gherkinDocument, result }: any) {
  const stepText = pickleStep?.text || 'Step';
  const line = (pickleStep as any)?.locations?.[0]?.line || 0;
  const uri = gherkinDocument?.uri || '';
  const location = uri ? `${uri}:${line}` : `${line}`;
  const status = (result?.status || '').toUpperCase();
  const symbol = status === 'PASSED' ? '✔' : status === 'FAILED' ? '✖' : '➜';
  const coloredLine =
    status === 'PASSED'
      ? chalk.green(symbol)
      : status === 'FAILED'
      ? chalk.red(symbol)
      : chalk.yellow(symbol);
  //console.log(`   ${coloredLine} ${stepText} ${chalk.gray(`# ${location}`)}`);
    console.log(`   ${coloredLine} ${stepText}`);
  if (status === 'FAILED' && result?.message) {
    console.log(chalk.red(formatError(result.message)));
  }
});

function formatError(message: string): string {
  return String(message)
    .split('\n')
    .map((line) => `       ${line}`)
    .join('\n');
}
