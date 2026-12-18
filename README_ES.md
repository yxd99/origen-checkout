# Origen

[English](README.md) | Español

[![CI](https://github.com/yxd99/origen-checkout/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yxd99/origen-checkout/actions/workflows/ci.yml)
[![cobertura de la API: 99%](https://img.shields.io/badge/cobertura%20API-99%25-brightgreen)](#pruebas)
[![cobertura de la web: 99%](https://img.shields.io/badge/cobertura%20web-99%25-brightgreen)](#pruebas)

![Node.js 26](https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20232A?logo=react)
![NestJS 12](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![AWS CDK](https://img.shields.io/badge/AWS-CDK-232F3E)

Tienda en línea de café de especialidad y equipos de preparación, con pago con tarjeta. El cliente elige un producto, paga con una tarjeta de prueba y ve el resultado junto con las existencias actualizadas.

|                                   |                                            |
| --------------------------------- | ------------------------------------------ |
| Tienda                            | https://origen.yesidhernandez.dev          |
| API                               | https://origen-api.yesidhernandez.dev/api  |
| Documentación de la API (Swagger) | https://origen-api.yesidhernandez.dev/docs |

Los pagos usan el ambiente de pruebas de la pasarela, así que no se mueve dinero real.

## Arquitectura

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture-dark.png">
  <img src="docs/architecture.png" alt="El navegador carga la aplicación de React desde CloudFront y S3, y llama a la API por una segunda distribución de CloudFront. La API corre en Docker sobre EC2 en una subred privada, guarda los datos en RDS PostgreSQL en subredes aisladas y llega a la pasarela de pagos por una instancia NAT. El número de la tarjeta va directo del navegador a la pasarela. El navegador y la API envían errores y trazas a Sentry. GitHub Actions entra con OIDC a un rol de despliegue de IAM, que asume los roles de CDK para desplegar con CloudFormation." width="100%">
</picture>

| Carpeta           | Qué contiene                                                                        |
| ----------------- | ----------------------------------------------------------------------------------- |
| `apps/web`        | Aplicación de una sola página en React 19 con Redux Toolkit, Vite y Tailwind CSS    |
| `apps/api`        | API en NestJS 12 con Prisma 7 y PostgreSQL 18                                       |
| `apps/infra`      | Infraestructura de AWS, definida con CDK                                            |
| `packages/shared` | Validaciones, precios, reglas de tarjetas y ubicaciones que usan ambas aplicaciones |

La API sigue una arquitectura hexagonal. En cada módulo, `domain` contiene las reglas y los puertos, `application` los casos de uso e `infrastructure` los adaptadores de HTTP, la base de datos y la pasarela. Los casos de uso devuelven un `Result` en lugar de lanzar excepciones, así que cada error esperado hace parte del tipo y se convierte en respuesta HTTP en un solo lugar.

## Cómo funciona un pago

1. El cliente ingresa sus datos de contacto, entrega y tarjeta, y revisa el pedido.
2. El navegador envía la tarjeta a la pasarela y recibe un token. El número de la tarjeta y el CVC nunca llegan a esta API.
3. La API reserva las existencias y crea una transacción `PENDING`, su cliente y su entrega en una sola transacción de base de datos.
4. La API cobra el token por medio de la pasarela y guarda el resultado.
5. Si el pago se aprueba, la entrega queda asignada. Si no, las existencias vuelven a estar disponibles.

El estado final puede llegar de tres formas: cuando el cliente consulta la transacción, por un webhook firmado o por una tarea que revisa los pagos pendientes cada minuto. Las tres comparten las mismas reglas, así que un pago se cierra una sola vez.

## Modelo de datos

```mermaid
erDiagram
  products ||--|{ product_variants : has
  products ||--o{ transactions : "sold in"
  product_variants ||--o{ transactions : "sold in"
  customers ||--o{ transactions : makes
  transactions ||--o| deliveries : ships
  fortunes |o--o{ transactions : "comes with"

  products {
    uuid id PK
    string slug UK
    string name
    string description
    string image_url
    char currency
  }
  product_variants {
    uuid id PK
    uuid product_id FK
    string sku UK
    json options
    int price_in_cents
    int stock
  }
  customers {
    uuid id PK
    string email UK
    string full_name
    string phone_number
  }
  transactions {
    uuid id PK
    string reference UK
    string idempotency_key UK
    uuid product_id FK
    uuid variant_id FK
    uuid customer_id FK
    uuid fortune_id FK
    int quantity
    int product_amount_in_cents
    int base_fee_in_cents
    int delivery_fee_in_cents
    int total_in_cents
    enum status
    string gateway_transaction_id UK
    string card_brand
    char card_last_four
  }
  deliveries {
    uuid id PK
    uuid transaction_id FK
    string recipient_name
    string address_line_1
    char municipality_code
    string city
    string region
    enum status
  }
  fortunes {
    uuid id PK
    string message UK
    boolean active
  }
```

- **Estado de la transacción:** `PENDING`, `APPROVED`, `DECLINED`, `VOIDED` o `ERROR`.
- **Estado de la entrega:** `PENDING`, `ASSIGNED` o `CANCELLED`.
- **Valores:** se guardan en centavos, como enteros. El nombre y los precios del producto se copian en la transacción, así que los cambios posteriores del catálogo no alteran las compras anteriores.
- **Existencias:** no pueden quedar por debajo de cero. La actualización solo se hace si alcanzan, y la base de datos también lo exige.

## API

| Método | Ruta                     | Para qué sirve                                                                  |
| ------ | ------------------------ | ------------------------------------------------------------------------------- |
| `GET`  | `/api/products`          | Listar los productos con sus variantes y existencias                            |
| `GET`  | `/api/products/:id`      | Consultar un producto                                                           |
| `GET`  | `/api/checkout/config`   | Consultar las tarifas y lo que el navegador necesita para tokenizar una tarjeta |
| `POST` | `/api/transactions`      | Crear una transacción y cobrarla                                                |
| `GET`  | `/api/transactions/:id`  | Consultar una transacción. Requiere su `X-Transaction-Token`                    |
| `POST` | `/api/webhooks/payments` | Recibir los eventos de pago firmados de la pasarela                             |
| `GET`  | `/api/health`            | Verificar que la API responde                                                   |

Los errores de negocio incluyen un `code` estable, como `INSUFFICIENT_STOCK`. El detalle de las solicitudes y respuestas está en [Swagger](https://origen-api.yesidhernandez.dev/docs).

## Seguridad

- **Datos de la tarjeta:** nunca se guardan, ni se registran en los logs, ni se envían a esta API. Solo se conservan la marca y los últimos cuatro dígitos.
- **Acceso a las compras:** al crear una transacción se entrega un token que se necesita para consultarla. Sin él, la API responde `404`, así que conocer el id no basta.
- **Pagos repetidos:** cada intento lleva un `Idempotency-Key`. Reintentar o recargar la página devuelve la misma transacción en lugar de cobrar otra vez.
- **Respuestas perdidas:** si la pasarela no responde, la transacción queda `PENDING` y se revisa después, en lugar de marcarse como fallida.
- **Webhooks:** la firma, el valor y la moneda se verifican antes de cambiar cualquier dato.
- **HTTP:** solo HTTPS, encabezados de seguridad, una Content Security Policy estricta, una lista de orígenes permitidos en CORS y un límite de solicitudes por cliente.
- **Red:** la API no tiene dirección pública y solo acepta tráfico de CloudFront. La base de datos solo acepta a la API, por TLS verificado.
- **Secretos:** se guardan cifrados en AWS Systems Manager Parameter Store. GitHub despliega con credenciales temporales.

### Sesión simulada

La tienda no tiene inicio de sesión, así que cada compra queda ligada al navegador donde se hizo:

1. Al crear una transacción, la API devuelve un `accessToken`: un HMAC del id de la transacción, firmado con un secreto que solo conoce el servidor.
2. El navegador lo guarda en `localStorage` y lo envía en el encabezado `X-Transaction-Token` para consultar esa compra.
3. En una ventana de incógnito o en otro navegador no existe ese token, así que **Mis compras** aparece vacía y el enlace de una compra muestra "No encontramos este pago". Es el comportamiento esperado.

El token da acceso a una sola compra y no identifica a una persona. Una tienda con cuentas lo reemplazaría por autenticación real.

## Observabilidad

La API y la web envían sus datos a [Sentry](https://sentry.io), cada una a su propio proyecto, con el mismo entorno y la misma versión (el commit desplegado).

- **Errores:** fallas inesperadas de la API, caídas de la base de datos o de la pasarela, errores al mostrar una página y solicitudes que no llegan a la API. Los errores esperados, como una tarjeta rechazada, no se reportan.
- **Trazas:** el navegador inicia la traza y la API la continúa, así que una sola vista va desde la página hasta la consulta SQL. En producción se registra el 10 % de las visitas.
- **Logs:** los de la API van a CloudWatch y a Sentry. Cada solicitud tiene un `X-Request-Id`, que también aparece como etiqueta en sus errores.
- **Privacidad:** nunca se envían encabezados, cookies, cuerpos de las solicitudes, parámetros de consulta ni variables locales. Las pruebas comprueban que los datos de la tarjeta y los tokens no salgan.

Si el DSN está vacío, el monitoreo queda desactivado. Se configura con `SENTRY_DSN` en la API, `VITE_SENTRY_DSN` en la web, y `API_SENTRY_DSN` y `WEB_SENTRY_DSN` para el despliegue.

## Pruebas

| Carpeta           | Pruebas | Sentencias |   Ramas | Funciones |  Líneas |
| ----------------- | ------: | ---------: | ------: | --------: | ------: |
| `apps/api`        |     158 |    98,43 % | 94,53 % |   98,30 % | 99,12 % |
| `apps/web`        |     134 |    99,49 % | 96,41 % |   96,42 % | 99,49 % |
| `packages/shared` |      61 |    95,08 % |   100 % |     100 % |   100 % |
| `apps/infra`      |      35 |    90,00 % |   100 % |   86,95 % | 89,53 % |

Todas usan Jest, y la verificación falla si la cobertura baja del 80 %. Se ejecutan con `pnpm test:cov`.

## Ejecución local

Se necesitan Node.js 26, pnpm 10, Docker y las llaves de prueba de la pasarela de pagos.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

En `apps/api/.env`, complete los valores `GATEWAY_*` y un `TRANSACTION_ACCESS_SECRET` de al menos 32 caracteres. `openssl rand -hex 32` genera uno. Luego:

```bash
docker compose up -d db
pnpm build
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api db:seed
pnpm dev
```

La tienda abre en http://localhost:5173 y Swagger en http://localhost:3000/docs.

## Despliegue

`main` solo acepta commits firmados que lleguen por un pull request con todas las verificaciones aprobadas: formato, lint, tipos, pruebas y compilación. Desplegar es un paso aparte y manual: el workflow **Deploy** solo corre desde `main` y solo después de que pasan las verificaciones.

Cada versión ejecuta las migraciones y el seed, inicia la versión nueva y espera a que responda bien. Si no lo hace, vuelve la versión anterior y el despliegue falla. La web se publica después de la API, así que nunca llama a una versión más vieja de ella.

La configuración está en `apps/infra/.env.example`.

## Decisiones de diseño

- **Prisma** ofrece consultas tipadas y migraciones versionadas, y queda detrás de los puertos de los repositorios, así que el dominio no depende de él.
- **EC2 en lugar de Lambda:** la API necesita una base de datos privada y salida a internet, y ejecuta una tarea periódica. Un servidor pequeño lo resuelve sin arranques en frío ni un NAT gateway administrado.
- **Las existencias se reservan antes de cobrar,** así dos clientes no pueden pagar la última unidad al mismo tiempo.
- **El avance se conserva al recargar la página,** salvo los datos de la tarjeta, que nunca se guardan.
- **Las compras se recuerdan en el navegador,** porque la tienda no maneja cuentas. Consulte [Sesión simulada](#sesión-simulada).

## Créditos

- Los departamentos y municipios provienen de DIVIPOLA, publicada por el DANE en [datos.gov.co](https://www.datos.gov.co/resource/gdxc-w37w).
- Las fotos de los productos están en [CREDITS.md](apps/web/public/images/products/CREDITS.md), con sus autores y licencias.
