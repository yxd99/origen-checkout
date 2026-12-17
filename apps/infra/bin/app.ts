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
new ApiStack(app, 'PaymentsApi', { config, env });
new WebStack(app, 'PaymentsWeb', {
  config,
  env,
  site: webBuild(`https://${config.API_DOMAIN}/api`),
});

Tags.of(app).add('project', 'payments');
