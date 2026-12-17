export const rawConfig: Record<string, string | undefined> = {
  AVAILABILITY_ZONES: 'us-east-1a,us-east-1b',
  CLOUDFRONT_PREFIX_LIST_ID: 'pl-0123abcd',
  MACHINE_IMAGE_ID: 'ami-0123456789abcdef0',
  WEB_DOMAIN: 'shop.example.com',
  API_DOMAIN: 'api.example.com',
  CERTIFICATE_ARN: 'arn:aws:acm:us-east-1:000000000000:certificate/abc',
  GATEWAY_BASE_URL: 'https://gateway.test/v1',
  BUDGET_ALERT_EMAIL: 'alerts@example.com',
  DEPLOY_REPOSITORY: 'owner@1/shop@2',
};
