import { api } from '../../../shared/api/api';
import type { Product } from '../model/product';

export const productsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getProducts: build.query<Product[], void>({
      query: () => '/products',
      providesTags: ['Product'],
    }),
    getProduct: build.query<Product, string>({
      query: (id) => `/products/${id}`,
      providesTags: ['Product'],
    }),
  }),
});

export const { useGetProductsQuery, useGetProductQuery } = productsApi;
