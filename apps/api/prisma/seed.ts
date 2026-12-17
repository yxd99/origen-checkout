import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';

interface VariantSeed {
  sku: string;
  previousSku?: string;
  options: { name: string; value: string }[];
  priceInCents: number;
  stock: number;
}

interface ProductSeed {
  slug: string;
  previousSlug?: string;
  name: string;
  description: string;
  imageUrl: string;
  variants: VariantSeed[];
}

const coffeeVariants = (
  slug: string,
  prices: { small: number; large: number },
  stock: [number, number, number, number],
): VariantSeed[] => {
  const sizes = [
    { value: '250 g', code: '250g', priceInCents: prices.small },
    { value: '500 g', code: '500g', priceInCents: prices.large },
  ];
  const grinds = [
    { value: 'En grano', code: 'grano' },
    { value: 'Molido', code: 'molido' },
  ];
  return sizes.flatMap((size, sizeIndex) =>
    grinds.map((grind, grindIndex) => ({
      sku: `${slug}-${size.code}-${grind.code}`,
      options: [
        { name: 'Presentación', value: size.value },
        { name: 'Molienda', value: grind.value },
      ],
      priceInCents: size.priceInCents,
      stock: stock[sizeIndex * 2 + grindIndex] ?? 0,
    })),
  );
};

const withPreviousSku = (variants: VariantSeed[], sku: string, previousSku: string) =>
  variants.map((variant) => (variant.sku === sku ? { ...variant, previousSku } : variant));

const single = (slug: string, priceInCents: number, stock: number): VariantSeed[] => [
  { sku: slug, options: [], priceInCents, stock },
];

const products: ProductSeed[] = [
  {
    slug: 'cafe-sierra-nevada',
    previousSlug: 'cafe-sierra-nevada-500g',
    name: 'Café Sierra Nevada',
    description:
      'Café de origen de la Sierra Nevada de Santa Marta. Tostión media, notas a panela, cacao y naranja.',
    imageUrl: '/images/products/cafe-sierra-nevada.webp',
    variants: withPreviousSku(
      coffeeVariants('cafe-sierra-nevada', { small: 2_600_000, large: 4_800_000 }, [30, 18, 25, 4]),
      'cafe-sierra-nevada-500g-grano',
      'cafe-sierra-nevada-500g',
    ),
  },
  {
    slug: 'cafe-huila-geisha',
    previousSlug: 'cafe-huila-geisha-250g',
    name: 'Café Huila Geisha',
    description:
      'Variedad Geisha cultivada en Pitalito, Huila. Proceso lavado, notas florales a jazmín y durazno.',
    imageUrl: '/images/products/cafe-huila-geisha.webp',
    variants: withPreviousSku(
      coffeeVariants('cafe-huila-geisha', { small: 6_500_000, large: 12_000_000 }, [12, 6, 5, 3]),
      'cafe-huila-geisha-250g-grano',
      'cafe-huila-geisha-250g',
    ),
  },
  {
    slug: 'prensa-francesa-600ml',
    name: 'Prensa francesa 600 ml',
    description:
      'Prensa de vidrio borosilicato con filtro de acero inoxidable. Rinde hasta 4 tazas.',
    imageUrl: '/images/products/prensa-francesa-600ml.webp',
    variants: single('prensa-francesa-600ml', 12_900_000, 8),
  },
  {
    slug: 'molino-manual-ceramica',
    name: 'Molino manual de cerámica',
    description:
      'Muelas cónicas de cerámica con molienda ajustable, de espresso a prensa francesa.',
    imageUrl: '/images/products/molino-manual-ceramica.webp',
    variants: single('molino-manual-ceramica', 18_900_000, 5),
  },
  {
    slug: 'cafetera-chemex-6-tazas',
    name: 'Cafetera Chemex 6 tazas',
    description: 'Cafetera de filtrado en vidrio con collar de madera y cordón de cuero.',
    imageUrl: '/images/products/cafetera-chemex-6-tazas.webp',
    variants: single('cafetera-chemex-6-tazas', 21_500_000, 4),
  },
  {
    slug: 'filtros-papel-100-unidades',
    name: 'Filtros de papel x 100',
    description: 'Filtros de papel sin blanquear para métodos de goteo y Chemex.',
    imageUrl: '/images/products/filtros-papel-100-unidades.webp',
    variants: single('filtros-papel-100-unidades', 3_200_000, 40),
  },
];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function rename(
  model: 'product' | 'productVariant',
  field: 'slug' | 'sku',
  from: string | undefined,
  to: string,
): Promise<void> {
  if (!from) return;
  const delegate = prisma[model] as unknown as {
    count(args: object): Promise<number>;
    updateMany(args: object): Promise<unknown>;
  };
  if ((await delegate.count({ where: { [field]: to } })) > 0) return;
  await delegate.updateMany({ where: { [field]: from }, data: { [field]: to } });
}

async function seed(): Promise<void> {
  for (const { variants, previousSlug, ...product } of products) {
    await rename('product', 'slug', previousSlug, product.slug);
    const { id: productId } = await prisma.product.upsert({
      where: { slug: product.slug },
      create: product,
      update: product,
    });

    for (const [position, { previousSku, stock, ...variant }] of variants.entries()) {
      await rename('productVariant', 'sku', previousSku, variant.sku);
      await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        create: { ...variant, productId, position, stock },
        update: { ...variant, productId, position },
      });
    }
  }
  console.log(`Seeded ${products.length} products`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
