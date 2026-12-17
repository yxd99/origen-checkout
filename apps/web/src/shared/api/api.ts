import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import { env } from '../../config/env';
import { reportError } from '../lib/monitoring';

const request = fetchBaseQuery({ baseUrl: env.API_URL });

const monitoredRequest: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  context,
  options,
) => {
  const result = await request(args, context, options);
  if (result.error?.status === 'FETCH_ERROR' && !context.signal.aborted) {
    reportError(`API unreachable: ${context.endpoint}`);
  }
  return result;
};

export const api = createApi({
  reducerPath: 'api',
  baseQuery: monitoredRequest,
  tagTypes: ['Product'],
  endpoints: () => ({}),
});
