import { App, Tags } from 'aws-cdk-lib';

import { readConfig } from '../src/config/env';
import { ApiStack } from '../src/stacks/api.stack';
import { BudgetStack } from '../src/stacks/budget.stack';
import { DeliveryStack } from '../src/stacks/delivery.stack';
import { webBuild } from '../src/stacks/web-build';
import { WebStack } from '../src/stacks/web.stack';

const app = new App();
const config = readConfig();
const env = { region: 'us-east-1' };

new DeliveryStack(app, 'PaymentsDelivery', { config, env });
new BudgetStack(app, 'PaymentsBudget', { config, env });
const api = new ApiStack(app, 'PaymentsApi', { config, env });
const web = new WebStack(app, 'PaymentsWeb', {
  config,
  env,
  site: webBuild(config),
});
web.addDependency(api);

Tags.of(app).add('project', 'payments');
