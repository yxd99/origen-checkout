import type { Product } from '../src/features/catalog/model/product';

export const coffee: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada',
  name: 'Café Sierra Nevada',
  description: 'Café de origen de la Sierra Nevada de Santa Marta.',
  imageUrl: '/images/products/cafe-sierra-nevada.webp',
  currency: 'COP',
  fromPriceInCents: 2_600_000,
  totalStock: 77,
  variants: [
    {
      id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c01',
      sku: 'cafe-sierra-nevada-250g-grano',
      options: [
        { name: 'Presentación', value: '250 g' },
        { name: 'Molienda', value: 'En grano' },
      ],
      priceInCents: 2_600_000,
      stock: 30,
    },
    {
      id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c02',
      sku: 'cafe-sierra-nevada-250g-molido',
      options: [
        { name: 'Presentación', value: '250 g' },
        { name: 'Molienda', value: 'Molido' },
      ],
      priceInCents: 2_600_000,
      stock: 18,
    },
    {
      id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c03',
      sku: 'cafe-sierra-nevada-500g-grano',
      options: [
        { name: 'Presentación', value: '500 g' },
        { name: 'Molienda', value: 'En grano' },
      ],
      priceInCents: 4_800_000,
      stock: 25,
    },
    {
      id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c04',
      sku: 'cafe-sierra-nevada-500g-molido',
      options: [
        { name: 'Presentación', value: '500 g' },
        { name: 'Molienda', value: 'Molido' },
      ],
      priceInCents: 4_800_000,
      stock: 4,
    },
  ],
};

export const grinder: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b13',
  slug: 'molino-manual-ceramica',
  name: 'Molino manual de cerámica',
  description: 'Muelas cónicas de cerámica con molienda ajustable.',
  imageUrl: '/images/products/molino-manual-ceramica.webp',
  currency: 'COP',
  fromPriceInCents: 18_900_000,
  totalStock: 5,
  variants: [
    {
      id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9d03',
      sku: 'molino-manual-ceramica',
      options: [],
      priceInCents: 18_900_000,
      stock: 5,
    },
  ],
};

export const checkoutConfig = {
  publicKey: 'pub_test_key',
  gatewayBaseUrl: 'https://gateway.test/v1',
  baseFeeInCents: 200_000,
  deliveryFeeInCents: 1_000_000,
  acceptanceToken: 'acceptance-token',
  acceptancePermalink: 'https://gateway.example/terms.pdf',
  personalDataAuthToken: 'personal-data-token',
  personalDataAuthPermalink: 'https://gateway.example/personal-data.pdf',
};

export const contact = {
  fullName: 'Yesid Hernandez',
  email: 'yesid@example.com',
  phoneNumber: '3001234567',
  departmentCode: '63',
  municipalityCode: '63001',
  addressLine1: 'Calle 21 # 14-30',
  addressLine2: 'Apto 402',
  postalCode: '630004',
};

export const approvedTransaction = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9e01',
  reference: 'ORD-MXR0805C-DFBCCB',
  productId: coffee.id,
  variantId: coffee.variants[0]!.id,
  productName: coffee.name,
  variantLabel: '250 g · En grano',
  quantity: 2,
  unitPriceInCents: 2_600_000,
  productAmountInCents: 5_200_000,
  baseFeeInCents: 200_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 6_400_000,
  currency: 'COP',
  status: 'APPROVED' as const,
  statusMessage: null,
  cardBrand: 'VISA',
  cardLastFour: '4242',
  deliveryStatus: 'ASSIGNED',
  fortune: 'Las mejores ideas aparecen entre el primer y el segundo sorbo.' as string | null,
  createdAt: '2026-12-17T12:00:00.000Z',
  finalizedAt: '2026-12-17T12:00:04.000Z',
};
