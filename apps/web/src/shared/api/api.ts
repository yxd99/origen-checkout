import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import { env } from '../../config/env';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: env.API_URL }),
  tagTypes: ['Product'],
  endpoints: () => ({}),
});
