# ShipNow API — Entrega final Backend III

API REST para administrar usuarios, productos, pedidos (envíos), entregas, seguimiento y comprobantes. Integra los módulos de la cursada en un backend ejecutable localmente y en contenedores. El proyecto está pensado para un entorno controlado de revisión académica; no incluye autenticación ni autorización para exposición pública en Internet.

## Tecnologías

Node.js 22 (ES Modules), Express, MongoDB, Mongoose, Winston, Multer, Swagger UI / OpenAPI 3, Mocha, Chai, Supertest, Node Test Runner y Docker Compose.

## Arquitectura

```text
src/
  config/          Configuración, conexión, logger y almacenamiento
  constants/       Roles, estados y prioridades
  routes/          Definición de endpoints y middleware
  controllers/    Entrada HTTP y respuesta
  services/       Validación y reglas de negocio
  repositories/   Consultas y operaciones de persistencia
  models/         Esquemas e índices Mongoose
  errors/         Diccionario y excepciones de dominio
  middlewares/    Logging HTTP y manejo global de errores
  docs/           Contrato OpenAPI
  utils/          Paginación y funciones auxiliares
tests/            Pruebas unitarias y funcionales
```

Flujo de negocio: Router → Controller → Service → Repository → Model / MongoDB. Los servicios se prueban independientemente mediante inyección de repositorios. El modelo Order representa el pedido o envío; Delivery representa la entrega física asociada, con código de tracking y repartidor. Se mantiene esta separación de los módulos anteriores.

## Configuración e instalación local

Requisitos: Node.js >= 22.12, npm y MongoDB en ejecución. Desde la raíz del repositorio:

```bash
npm ci
cp .env.example .env
npm run dev
```

En PowerShell, reemplazar el comando cp por `Copy-Item .env.example .env`. Para ejecución sin recarga automática: `npm start`.

| Variable | Descripción | Ejemplo |
| --- | --- | --- |
| NODE_ENV | development, test o production (obligatoria) | development |
| PORT | Puerto HTTP, entero de 1 a 65535 (obligatoria) | 3000 |
| MONGODB_URI | URI MongoDB (obligatoria) | mongodb://127.0.0.1:27017/shipnow_dev |
| LOG_LEVEL | fatal, error, warning, info, http o debug | debug |
| ENABLE_SWAGGER | Habilitar documentación interactiva | true |
| UPLOADS_DIR | Ruta absoluta opcional; por defecto uploads/ | (vacío) |
| EXTERNAL_SERVICE_URL | URL HTTP(S) opcional; HTTPS en producción | (vacío) |

La lectura de variables está centralizada en config/runtime-env.js y su validación de arranque en config/env.config.js. Los archivos .env reales no se versionan. Se incluyen ejemplos de desarrollo, test y producción. Configurar una URI propia sin publicar credenciales.

## Documentación y endpoints

Swagger UI: http://localhost:3000/api/docs/  
OpenAPI JSON: http://localhost:3000/api/docs/openapi.json

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | /api/health | Estado del proceso HTTP |
| GET, POST | /api/users | Listar y crear usuarios |
| GET, PATCH, DELETE | /api/users/:id | Consultar, actualizar o eliminar usuario |
| POST | /api/users/:id/documents | Asociar documento |
| GET, POST | /api/orders | Listar y crear envíos |
| GET, PATCH, DELETE | /api/orders/:id | Consultar, editar o eliminar envío |
| PATCH | /api/orders/:id/status | Transición de estado |
| GET | /api/orders/:id/tracking | Seguimiento por ID |
| GET | /api/orders/tracking/:code | Seguimiento por código único |
| POST | /api/orders/:id/proofs | Adjuntar comprobante |
| GET, POST | /api/deliveries | Listar y crear entregas |
| PATCH | /api/deliveries/:id/status | Asignar repartidor y actualizar estado |
| GET | /api/deliveries/:id | Consultar entrega |
| GET | /api/deliveries/tracking/:code | Seguimiento por código |
| POST | /api/deliveries/:id/proofs | Adjuntar comprobante |
| GET, POST | /api/products | Listar y crear productos |
| GET, PATCH, DELETE | /api/products/:id | CRUD de productos |
| GET | /api/mocks/users, /couriers, /orders, /deliveries, /bundle | Generar mocks bajo /api/mocks |
| POST | /api/mocks/seed, /api/mocks/seed/all | Insertar mocks relacionados |
| GET | /api/logger/test | Probar niveles de registro |

Los listados de usuarios, pedidos y entregas admiten page y limit (20 por defecto, máximo 50). Pedidos y entregas permiten filtrar por status. Los listados excluyen metadatos de archivos; el listado de productos tiene un máximo de 50. Las respuestas de negocio siguen el formato `{ "status": "success", "payload": ... }`; las excepciones se normalizan como `{ "status": "error", "error": { "code": "...", "message": "..." } }`. DELETE exitoso responde 204 sin cuerpo.

### Flujo de envío

1. Crear un usuario (rol user por defecto).
2. Crear un pedido con user, description, deliveryAddress, totalAmount y priority opcional. El estado inicial es pending y se genera automáticamente un trackingCode único basado en su ObjectId.
3. Consultar el envío por ID. Editar los datos con PATCH mientras esté pendiente y no tenga entrega asociada.
4. Actualizar su estado mediante PATCH /api/orders/:id/status: pending → confirmed → in_transit → delivered. Se admite cancelar desde los estados no terminales; las transiciones inválidas devuelven 400.
5. Consultar tracking por ID o por el código retornado al crear el envío; si existe una entrega asociada, incluye su código y estado. Para crear la entrega, enviar { "order": "ID_DEL_PEDIDO" } a POST /api/deliveries mientras el pedido esté pendiente. El código del envío se reutiliza en la entrega.
6. Asignar un repartidor existente mediante PATCH /api/deliveries/:id/status con { "status": "assigned", "courier": "ID_REPARTIDOR" }. Luego pasar a in_transit y delivered; assigned e in_transit permiten failed. Los estados del pedido se sincronizan con los de la entrega. En desarrollo, POST /api/mocks/seed/all?qty=2 permite disponer de repartidores de prueba; en producción se presupone que los repartidores fueron provisionados por un administrador de la base de datos, sin habilitar cambios de roles desde la API pública.
7. Un envío pendiente o cancelado puede eliminarse únicamente si no tiene entrega asociada ni comprobantes. Si no cumple estas condiciones, se devuelve 409. Los pedidos vinculados a una entrega solo cambian de estado a través de la entrega. Tampoco se pueden eliminar usuarios con pedidos, entregas o documentos asociados (409). Las actualizaciones de entrega y pedido usan filtros de estado y una compensación ante errores; el MongoDB local funciona en modo standalone, sin transacciones multidocumento. El proyecto no promete atomicidad distribuida.

### Mocks, errores y logs

Los mocks emplean las constantes de roles, prioridades y estados, y generan relaciones coherentes. qty admite 1–100. Las rutas de mocks y logger de prueba están bloqueadas en producción. Winston centraliza los seis niveles fatal, error, warning, info, http y debug. `logs/error.log` conserva error y fatal; `logs/combined.log` registra la actividad según LOG_LEVEL. Ambos tienen rotación de 5 MB y hasta 7 archivos. Solo desarrollo usa consola. Los logs generados quedan fuera de Git.

### Archivos

Multer recibe multipart/form-data con campo file. Para documentos de usuario se requiere documentType: identity, license u other. Los comprobantes no reciben campos adicionales. Se aceptan PDF, PNG y JPEG, hasta 5 MB, con validación de extensión, MIME y firma del archivo. Los nombres persistidos son aleatorios. Se guardan metadatos en MongoDB, se eliminan archivos de cargas fallidas y no se publica uploads/ como carpeta estática.

Los archivos de desarrollo se guardan en uploads/users/documents, uploads/users/licenses, uploads/orders/proofs y uploads/deliveries/proofs. No se versionan. Los directorios se crean cuando se necesitan.

## Tests

```bash
npm test
```

El comando ejecuta tests unitarios y luego funcionales con Mocha, Chai y Supertest. Para ejecutar cada conjunto:

```bash
npm run test:unit
npm run test:functional
npm run audit
```

Los tests funcionales usan MongoDB Memory Server, que inicia una instancia MongoDB temporal y una base shipnow_test independiente de la URI de desarrollo. En la primera ejecución puede descargar el binario de MongoDB y necesitar conexión a Internet. Los archivos de prueba se guardan en un directorio temporal y se limpian. Se prueban el flujo de envíos, tracking, errores, usuarios, mocks, health, Swagger, paginación y cargas de archivos. GitHub Actions instala con npm ci, ejecuta npm audit y npm test, repite los tests funcionales y comprueba la API en Docker.

## Docker

Requisitos: Docker Engine o Docker Desktop y Docker Compose. No es necesario instalar Node.js ni MongoDB localmente para ejecutar la aplicación por este medio.

```bash
docker compose up --build -d
docker compose ps
docker compose logs api
docker compose down
```

También se puede usar `docker-compose up --build -d` si se dispone del ejecutable compatible. La API escucha en http://localhost:3000 y MongoDB se comunica mediante una red interna de Compose, sin publicar su puerto. El healthcheck de MongoDB impide iniciar la API antes de que la base esté lista. El healthcheck HTTP verifica el proceso de la API. Los volúmenes nombrados conservan datos, archivos y logs al detener el stack. La configuración de Compose es una demostración local, no un despliegue público.

El Dockerfile usa dos etapas: instalación reproducible de dependencias de producción y una imagen de ejecución sin dependencias de testing, con usuario node sin privilegios de root.

Construcción y ejecución independiente con una instancia MongoDB accesible desde el contenedor:

```bash
docker build -t shipnow-api .
docker run --rm --env-file .env -e NODE_ENV=production -e PORT=3000 -p 127.0.0.1:3000:3000 shipnow-api
```

Para este último comando, MONGODB_URI debe apuntar a un servidor MongoDB accesible desde el contenedor (no 127.0.0.1 si la base está fuera de él). Si se necesitan archivos y logs persistentes, montar volúmenes en /app/uploads y /app/logs. En Compose esto ya está configurado. Los endpoints internos quedan deshabilitados por NODE_ENV=production; Swagger se mantiene habilitado para la revisión local y puede desactivarse con ENABLE_SWAGGER=false.

## Control de versiones

No se suben node_modules, .env reales, logs, uploads, coverage ni temporales. El lockfile se versiona para instalaciones reproducibles.
