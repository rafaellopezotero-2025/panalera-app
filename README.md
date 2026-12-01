# Pañalera — app de pedidos

Aplicación Expo para registrar pedidos, consultar productos y controlar stock. Usa Supabase para usuarios y sincronización en tiempo real.

## Requisitos

- Node.js LTS con npm
- Un proyecto Supabase para usar pedidos y productos

## Preparar el proyecto

```bash
npm install
cp .env.example .env
```

Editá `.env` con la URL y la clave pública `anon` de tu proyecto Supabase. No subas `.env` a GitHub.

En Supabase, ejecutá `supabase/schema.sql` desde el SQL Editor. Si ya tenías instalada una versión anterior de esta app, ejecutá solo `supabase/migration-v2.sql`. Después creá los usuarios desde Authentication → Users; el esquema asigna roles de administrador y empleado.

## Ejecutar en Linux Mint

```bash
npm run web
```

Expo mostrará una dirección local para abrir en Firefox. Para desarrollar en un Android con Expo Go, usá:

```bash
npm start
```

Escaneá el código QR con Expo Go. La vista web sirve para usar la app desde Mint; las funciones de impresión y compartir tickets pueden depender de las capacidades del navegador.

## Generar un APK Android

```bash
npx eas-cli@latest build:configure
npx eas-cli@latest build -p android --profile preview
```

EAS solicita iniciar sesión con una cuenta de Expo. El perfil `preview` debe configurarse para producir un APK instalable.

## Roles y stock

- Empleados y administradores pueden cargar pedidos, marcarlos como entregados y consultar productos.
- Solo administradores pueden crear productos, ajustar stock, cancelar o reabrir pedidos.
- Al guardar un pedido, Supabase descuenta el stock; al cancelar, lo devuelve.
- El aviso de stock bajo usa `min_stock` (3 por defecto).

## Datos del ticket

Editá `src/constants.ts` para configurar el nombre, dirección y teléfono del local.
