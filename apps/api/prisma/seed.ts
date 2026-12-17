import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

const products = [
  {
    slug: 'cafe-sierra-nevada-500g',
    name: 'Café Sierra Nevada 500 g',
    description:
      'Café de origen de la Sierra Nevada de Santa Marta. Tostión media, notas a panela, cacao y naranja.',
    imageUrl: '/images/products/cafe-sierra-nevada-500g.webp',
    priceInCents: 4_800_000,
    stock: 25,
  },
  {
    slug: 'cafe-huila-geisha-250g',
    name: 'Café Huila Geisha 250 g',
    description:
      'Variedad Geisha cultivada en Pitalito, Huila. Proceso lavado, notas florales a jazmín y durazno.',
    imageUrl: '/images/products/cafe-huila-geisha-250g.webp',
    priceInCents: 6_500_000,
    stock: 12,
  },
  {
    slug: 'prensa-francesa-600ml',
    name: 'Prensa francesa 600 ml',
    description:
      'Prensa de vidrio borosilicato con filtro de acero inoxidable. Rinde hasta 4 tazas.',
    imageUrl: '/images/products/prensa-francesa-600ml.webp',
    priceInCents: 12_900_000,
    stock: 8,
  },
  {
    slug: 'molino-manual-ceramica',
    name: 'Molino manual de cerámica',
    description:
      'Muelas cónicas de cerámica con molienda ajustable, de espresso a prensa francesa.',
    imageUrl: '/images/products/molino-manual-ceramica.webp',
    priceInCents: 18_900_000,
    stock: 5,
  },
  {
    slug: 'cafetera-chemex-6-tazas',
    name: 'Cafetera Chemex 6 tazas',
    description: 'Cafetera de filtrado en vidrio con collar de madera y cordón de cuero.',
    imageUrl: '/images/products/cafetera-chemex-6-tazas.webp',
    priceInCents: 21_500_000,
    stock: 4,
  },
  {
    slug: 'filtros-papel-100-unidades',
    name: 'Filtros de papel x 100',
    description: 'Filtros de papel sin blanquear para métodos de goteo y Chemex.',
    imageUrl: '/images/products/filtros-papel-100-unidades.webp',
    priceInCents: 3_200_000,
    stock: 40,
  },
];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function seed(): Promise<void> {
  for (const { stock, ...product } of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      create: { ...product, stock },
      update: product,
    });
  }
  console.log(`Seeded ${products.length} products`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
