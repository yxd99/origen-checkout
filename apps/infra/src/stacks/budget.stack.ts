import type { StackProps } from 'aws-cdk-lib';
import { Stack } from 'aws-cdk-lib';
import { CfnBudget } from 'aws-cdk-lib/aws-budgets';
import type { Construct } from 'constructs';

import type { InfraConfig } from '../config/env';

const ALERT_PERCENTAGES = [50, 80, 100];

interface BudgetStackProps extends StackProps {
  config: InfraConfig;
}

export class BudgetStack extends Stack {
  constructor(scope: Construct, id: string, { config, ...props }: BudgetStackProps) {
    super(scope, id, props);

    new CfnBudget(this, 'MonthlyBudget', {
      budget: {
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: config.MONTHLY_BUDGET_USD, unit: 'USD' },
        costTypes: { includeCredit: false, includeRefund: false },
      },
      notificationsWithSubscribers: ALERT_PERCENTAGES.map((threshold) => ({
        notification: {
          comparisonOperator: 'GREATER_THAN',
          notificationType: 'ACTUAL',
          threshold,
          thresholdType: 'PERCENTAGE',
        },
        subscribers: [{ address: config.BUDGET_ALERT_EMAIL, subscriptionType: 'EMAIL' }],
      })),
    });
  }
}
