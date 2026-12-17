import { beforeAll, describe, expect, it } from '@jest/globals';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { rawConfig } from '../../../test/config';
import { loadConfig } from '../../config/env';
import { BudgetStack } from '../budget.stack';

describe('BudgetStack', () => {
  let template: Template;

  beforeAll(() => {
    const config = loadConfig({ ...rawConfig, MONTHLY_BUDGET_USD: '25' });
    template = Template.fromStack(
      new BudgetStack(new App(), 'Budget', { config, env: { region: 'us-east-1' } }),
    );
  });

  it('counts the spending that credits pay for', () => {
    template.hasResourceProperties('AWS::Budgets::Budget', {
      Budget: {
        BudgetType: 'COST',
        TimeUnit: 'MONTHLY',
        BudgetLimit: { Amount: 25, Unit: 'USD' },
        CostTypes: { IncludeCredit: false, IncludeRefund: false },
        CostFilters: Match.absent(),
      },
    });
  });

  it('emails at half, 80 % and all of the budget', () => {
    const [budget] = Object.values(template.findResources('AWS::Budgets::Budget'));

    expect(budget!.Properties.NotificationsWithSubscribers).toEqual(
      [50, 80, 100].map((threshold) => ({
        Notification: {
          ComparisonOperator: 'GREATER_THAN',
          NotificationType: 'ACTUAL',
          Threshold: threshold,
          ThresholdType: 'PERCENTAGE',
        },
        Subscribers: [{ Address: 'alerts@example.com', SubscriptionType: 'EMAIL' }],
      })),
    );
  });
});
