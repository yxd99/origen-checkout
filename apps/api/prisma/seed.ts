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

const optionVariants = (
  name: string,
  choices: { value: string; sku: string; priceInCents: number; stock: number }[],
): VariantSeed[] =>
  choices.map(({ value, ...variant }) => ({ ...variant, options: [{ name, value }] }));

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
    slug: 'prensa-francesa',
    previousSlug: 'prensa-francesa-600ml',
    name: 'Prensa francesa',
    description:
      'Prensa de vidrio borosilicato con filtro de acero inoxidable. La de 600 ml rinde hasta 4 tazas.',
    imageUrl: '/images/products/prensa-francesa.webp',
    variants: optionVariants('Capacidad', [
      { value: '350 ml', sku: 'prensa-francesa-350ml', priceInCents: 8_900_000, stock: 10 },
      { value: '600 ml', sku: 'prensa-francesa-600ml', priceInCents: 12_900_000, stock: 8 },
      { value: '1 L', sku: 'prensa-francesa-1l', priceInCents: 15_900_000, stock: 6 },
    ]),
  },
  {
    slug: 'molino-manual-ceramica',
    name: 'Molino manual de cerámica',
    description:
      'Muelas cónicas de cerámica con molienda ajustable, de espresso a prensa francesa.',
    imageUrl: '/images/products/molino-manual-ceramica.webp',
    variants: optionVariants('Acabado', [
      {
        value: 'Acero inoxidable',
        sku: 'molino-manual-ceramica',
        priceInCents: 18_900_000,
        stock: 5,
      },
      {
        value: 'Negro mate',
        sku: 'molino-manual-ceramica-negro',
        priceInCents: 19_900_000,
        stock: 4,
      },
    ]),
  },
  {
    slug: 'cafetera-chemex',
    previousSlug: 'cafetera-chemex-6-tazas',
    name: 'Cafetera Chemex',
    description: 'Cafetera de filtrado en vidrio con collar de madera y cordón de cuero.',
    imageUrl: '/images/products/cafetera-chemex.webp',
    variants: optionVariants('Capacidad', [
      { value: '3 tazas', sku: 'cafetera-chemex-3-tazas', priceInCents: 17_900_000, stock: 5 },
      { value: '6 tazas', sku: 'cafetera-chemex-6-tazas', priceInCents: 21_500_000, stock: 4 },
      { value: '8 tazas', sku: 'cafetera-chemex-8-tazas', priceInCents: 24_900_000, stock: 3 },
    ]),
  },
  {
    slug: 'filtros-papel',
    previousSlug: 'filtros-papel-100-unidades',
    name: 'Filtros de papel',
    description: 'Filtros de papel sin blanquear para métodos de goteo y Chemex.',
    imageUrl: '/images/products/filtros-papel.webp',
    variants: optionVariants('Cantidad', [
      {
        value: '100 unidades',
        sku: 'filtros-papel-100-unidades',
        priceInCents: 3_200_000,
        stock: 40,
      },
      {
        value: '300 unidades',
        sku: 'filtros-papel-300-unidades',
        priceInCents: 8_400_000,
        stock: 20,
      },
    ]),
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

const fortunes = [
  'Un buen día empieza con una buena taza. El suyo ya va en camino.',
  'La paciencia es como el café filtrado: lo mejor llega gota a gota.',
  'Hoy alguien le va a contar algo importante. Escuche con un café en la mano.',
  'Las mejores ideas aparecen entre el primer y el segundo sorbo.',
  'Muela el café justo antes de prepararlo: el aroma se lo agradecerá.',
  'Una pausa a tiempo rinde más que una hora de afán.',
  'Lo que hoy siembra con calma, mañana lo cosecha con gusto.',
  'Comparta la próxima taza: las buenas noticias saben mejor acompañadas.',
  'El agua a 93 °C y usted en su mejor momento: nada puede salir mal.',
  'Esta semana una conversación de sobremesa le abrirá una puerta.',
  'Como el grano en el tueste, sus planes están tomando su mejor punto.',
  'La montaña se sube paso a paso; el café, sorbo a sorbo.',
];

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
  for (const message of fortunes) {
    await prisma.fortune.upsert({ where: { message }, create: { message }, update: {} });
  }
  console.log(`Seeded ${products.length} products and ${fortunes.length} fortunes`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
