# Alejandro López Murillo

Tienda de ropa técnica en español con Next.js, Tailwind, Three.js, Supabase Auth, PostgreSQL y Stripe Checkout. El catálogo de demostración es ficticio, los precios están en pesos colombianos (COP) y se admiten envíos a Colombia y España. El inventario es por producto y se comparte entre tallas.

[**Explorar la tienda en vivo ↗**](https://alejandro-lopez-murillo-tienda.business-alejandrolopezmurillo.workers.dev/)

[![Galería 3D en escritorio con la chaqueta Alpine Shell en gris glaciar](docs/images/galeria.jpg)](https://alejandro-lopez-murillo-tienda.business-alejandrolopezmurillo.workers.dev/)

## La tienda en el celular

| Galería 3D | Ficha de producto | Catálogo |
| :---: | :---: | :---: |
| ![Galería móvil con la chaqueta Summit Pro naranja](docs/images/movil.jpg) | ![Descripción, tallas y precio de Summit Pro](docs/images/producto.jpg) | ![Buscador y prendas de la colección](docs/images/catalogo.jpg) |

## Demostración local

Con Node 22.13 o posterior y npm, ejecuta `npm ci` y `npm run dev`. Abre http://127.0.0.1:3000. Sin credenciales y solo en desarrollo, la tienda guarda usuarios y pedidos en el archivo privado `.local-store`. Usa datos ficticios. El carrito y los favoritos se conservan en el navegador.

Desde el icono de usuario, elige **Entrar como administrador · Demo local**. Puedes crear, editar y retirar artículos desmarcando Publicado, suspender y reactivar usuarios y consultar pedidos. Para probar una compra como cliente, cierra la sesión de administración, registra una cuenta y confirma un pedido de prueba. No se procesa ningún pago en este modo. No expongas el servidor de desarrollo a Internet.

## Conexión a servicios externos

1. El proyecto Alejandro López Murillo ya tiene las tablas instaladas. Para otra instalación vacía ejecuta `schema.sql`, `notifications.sql` y `access.sql` en ese orden una sola vez en el editor SQL. Activa el acceso por correo y contraseña en Auth y configura la URL del sitio para la confirmación del correo.
2. En una instalación nueva copia `.env.example` a `.env.local`. La instalación actual ya tiene SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY. Añade SUPABASE_SERVICE_ROLE_KEY en el servidor para las tareas de pago, despacho y correo. Nunca expongas la clave de servicio al navegador. RLS permite el catálogo activo y restringe perfiles y pedidos por cuenta y permisos. La API comprueba la identidad y los permisos en cada petición.
3. Define SITE_URL con el origen público HTTPS sin barra final. Para desarrollo usa http://127.0.0.1:3000. Añade STRIPE_SECRET_KEY inicialmente en modo de prueba. Configura en Stripe los eventos `checkout.session.completed` y `checkout.session.expired` para `/api/webhook`. Guarda el secreto de firma en STRIPE_WEBHOOK_SECRET. Para desarrollo con Stripe CLI puedes usar `stripe listen --forward-to http://127.0.0.1:3000/api/webhook` y el secreto que muestra ese proceso.
4. Reinicia el servidor. Registra tu cuenta, confirma el correo e inicia sesión para crear la fila de cliente. Comprueba su UUID en Supabase Auth y ejecuta en el editor SQL, sustituyendo el UUID.

```sql
update public.customers set admin = true where id = 'UUID_DE_TU_CUENTA';
```

5. Recarga y entra desde Mi cuenta. La sesión dura como máximo una hora. Comprueba en modo de prueba el importe, la dirección de envío, la llegada del webhook y el historial de pedidos antes de habilitar cobros. Para producción ejecuta `npm run build` y `npm start` con las variables configuradas y HTTPS.

La reserva de existencias se hace en una transacción al abrir Checkout. Volver sin pagar mantiene la reserva hasta el vencimiento de la sesión (unos 32 minutos). La confirmación depende del webhook firmado. Si falla la entrega, revisa los eventos y reenvíalos desde Stripe. No se incluyen devoluciones automáticas, cálculo fiscal ni integración logística.

## Visor y pruebas

Las mallas se calculan a partir de las siluetas y de texturas generadas. Los laterales son aproximados. Para nuevos artículos utiliza un PNG o WebP transparente de hasta 1 MB. Si no existe una vista trasera dedicada se reutiliza la textura frontal. Sin WebGL se muestra una vista plana.

- `npm test` comprueba TypeScript y ejecuta el esquema en PostgreSQL embebido con PGlite. Prueba precios, stock insuficiente e idempotencia.
- `node preview.mjs` prueba la interfaz con Chrome instalado, el servidor local activo y una copia limpia sin datos ni credenciales. Genera capturas en /tmp.
- `npm run build` genera la compilación de producción.

## Activación de pedidos y correos

El proyecto actual ya incluye los cinco productos de `catalog.sql` con stock cero. Carga el inventario real en Administración. Reserva `demo.sql` para pruebas. En una instalación que ya tenía el esquema de pedidos, revisa y aplica las migraciones pendientes de notificaciones y acceso y comprueba moneda e inventario antes de abrir ventas.

Configura un dominio verificado en Resend y completa `RESEND_API_KEY`, `MAIL_FROM` (remitente verificado), `STORE_EMAIL` (buzón de despacho) y `CRON_SECRET` (secreto aleatorio exclusivo del servidor). Configura también el SMTP de Supabase Auth para los mensajes de registro. No compartas secretos en el chat. 

El programador declarado en `vercel.json` requiere un despliegue que admita ejecuciones cada cinco minutos. Alternativamente programa en tu servidor una solicitud GET a `/api/notifications` con cabecera Authorization Bearer y el secreto del programador. Verifica que el proceso recibe respuestas correctas y revisa en Resend la entrega. Se procesan ocho mensajes por ejecución. Los fallos se reintentan cada cinco minutos hasta doce veces. Revisa las filas de `order_mail` con doce intentos y sin fecha de envío para investigar fallos persistentes.

El pago confirmado por Stripe deja en cola el correo de compra con PDF y un único recordatorio interno si el pedido sigue en preparación tras 24 horas. Desde Administración → Pedidos, registra la transportadora y la guía al despachar y confirma la entrega cuando corresponda. Ambos cambios generan correos transaccionales. No hay sincronización con transportadoras. El PDF es un comprobante comercial, sin facturación electrónica fiscal.

En Mi cuenta → Consultar mi pedido, el asistente reconoce preguntas mediante reglas locales y consulta los pedidos propios en cada turno. No usa un modelo generativo. Comprueba con dos usuarios de prueba que cada uno solo pueda descargar sus propios documentos.

## Tienda publicada en Cloudflare

La galería está en https://alejandro-lopez-murillo-tienda.business-alejandrolopezmurillo.workers.dev . El Worker sirve los recursos generados por Next.js y reutiliza las rutas de la API. Para actualizarlo, ejecuta `npm run cloud:deploy` con la sesión de Cloudflare autorizada. El archivo de configuración se genera a partir del URL y la clave publicable de Supabase. Configura el resto de variables como secretos en Cloudflare, incluida SITE_URL con el origen público sin barra final. En Supabase Auth, ajusta la URL del sitio de confirmación al mismo origen.

El Worker tiene un disparador cada cinco minutos. El procesamiento de la cola queda inactivo mientras falten las credenciales de servidor de Supabase y Resend. No dupliques el programador con Vercel.
