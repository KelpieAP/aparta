# Aparta

[![CI](https://github.com/KelpieAP/aparta/actions/workflows/ci.yml/badge.svg)](https://github.com/KelpieAP/aparta/actions/workflows/ci.yml)

Agenda y anticipos automáticos anti-plantón con **CoDi®** vía **pey** para barberías, estudios de belleza y canchas deportivas en México.

- **Demo en vivo:** https://aparta.onrender.com
- **Video Demo (YouTube):** https://youtu.be/RaPi3P9IoJ4

<!-- HACKATON-CRITERIA-START -->
## Guía rápida para el Jurado (5 Criterios Oficiales · Hackatón México 2026)

> Cada fila enlaza al segundo exacto del video demo (`0:48`) y al archivo de código en este repositorio:

| Criterio Oficial (Peso) | Segundo en Video | Qué demuestra | Evidencia en Código |
| :--- | :---: | :--- | :--- |
| **1. Uso de CoDi® y API de `pey` (30%)** | [`0:08` Generación QR](https://youtu.be/RaPi3P9IoJ4?t=8) · [`0:17` Escaneo real](https://youtu.be/RaPi3P9IoJ4?t=17) | Generación de QR CoDi® real en producción + escaneo en app bancaria | [server/peyClient.ts](server/peyClient.ts) |
| **2. Impacto y relevancia (25%)** | [`0:00` Problema](https://youtu.be/RaPi3P9IoJ4?t=0) · [`0:24` Ahorro 4.06%](https://youtu.be/RaPi3P9IoJ4?t=24) | Salones, barberías y consultorios eliminan plantones cobrando anticipo CoDi® sin comisiones | [README.md](README.md) |
| **3. Experiencia y diseño (15%)** | [`0:08` Flujo UX](https://youtu.be/RaPi3P9IoJ4?t=8) | Agenda con bloqueo de horario de 5 minutos, QR/Push en 1 clic y pase digital de llegada | [src/App.tsx](src/App.tsx) |
| **4. Ejecución técnica (15%)** | [`0:24` Webhook e Idempotencia](https://youtu.be/RaPi3P9IoJ4?t=24) | Hold atómico en SQLite, webhook HMAC-SHA256, SSE en vivo y pase imprimible | [server/index.ts](server/index.ts) · [server/db.ts](server/db.ts) |
| **5. Originalidad (15%)** | [`0:00` Propuesta](https://youtu.be/RaPi3P9IoJ4?t=0) · [`0:34` Ventajas](https://youtu.be/RaPi3P9IoJ4?t=34) | Bloqueo temporal automático de citas ligado a liquidación CoDi® instantánea y vista móvil del cliente | [src/App.tsx](src/App.tsx) |

## Ventajas clave frente a otras propuestas

- **Demo web en 1 clic (sin descargas ni APKs):** funciona directo en cualquier navegador móvil o de escritorio sin instalar apps.
- **Código 100% abierto y auditable:** frontend + backend completos en GitHub con validación de tipos y build en producción.
- **Uso multi-endpoint real de `pey`:** `POST /codi/qr` + `POST /codi/pn` (Push) + Standard Webhooks HMAC-SHA256.
- **Cobros reales a `$0.01 MXN`:** modo jurado activo en producción para validar con cualquier app bancaria de México.
<!-- HACKATON-CRITERIA-END -->

> **Por qué nace:** Los negocios por cita pierden hasta 30% de sus espacios por cancelaciones de último minuto (*no-shows*), y revisar capturas de transferencia por WhatsApp es lento y fácil de falsificar. Aparta bloquea el horario por 5 minutos y confirma la cita solo cuando entra el anticipo bancario por CoDi®.

---

## Qué hace

- **Bloqueo atómico de 5 minutos:** al elegir un servicio y tocar un horario libre, el espacio queda apartado temporalmente con reloj en vivo para evitar dobles reservas.
- **Anticipo CoDi® sin comisiones:** cobra por notificación directa al celular (`POST /codi/pn`) o código QR (`POST /codi/qr`) vía pey con **$0.00 de comisión**.
- **Liberación automática anti-plantón:** un proceso en servidor (*sweeper*) libera el horario automáticamente si pasan 5 minutos sin pago (también demostrable con 1 clic mediante `Simular expiración`).
- **Pase Digital con QR al confirmar:** al acreditarse el anticipo, genera al instante un Pase de Llegada con QR y muestra el saldo restante en sucursal.
- **Vista móvil para el cliente (`?negocio=...&vista=cliente`) + panel *En el bolsillo de tu cliente*:** permite ver exactamente lo que recibe el usuario final en su teléfono.
- **Modo Demo `$0.01 MXN` + vista rápida opcional:** permite probar cobros reales de 1 centavo o simular la confirmación desde navegador si no tienes el banco a la mano.

---

## Seguridad e idempotencia

- **Verificación criptográfica de webhooks:** `POST /api/webhooks/pey` valida la firma HMAC de **Standard Webhooks** (`standardwebhooks`) sobre el `rawBody` antes de cualquier parseo JSON.
- **Idempotencia atómica en SQLite:** cada confirmación queda registrada en `processed_webhooks`; si llega un webhook repetido, se bloquea sin duplicar citas ni cobros (demostrable desde el botón `Idempotencia` en citas confirmadas).
- **Cero almacenamiento de datos sensibles:** Aparta no almacena CLABEs bancarias de clientes ni credenciales bancarias; las llaves viven únicamente en variables de entorno del servidor.
- **Endpoint sandbox bloqueado en producción:** `/api/bookings/:id/sandbox-confirm` responde `403 Forbidden` cuando hay una API key activa de `api.pey.mx`. (`/api/bookings/:id/demo-confirm` existe aparte para recorridos rápidos opcionales de demostración).

---

## Cómo está hecho

```mermaid
flowchart LR
    Cliente["📅 Estudio Aparta / Móvil"] -->|"1. Elige servicio y horario"| API["⚙️ Express + Node 24"]
    API -->|"2. Bloquea slot 5 min"| DB[("🗄️ SQLite + Sweeper")]
    API -->|"3. POST /codi/pn o /codi/qr"| Pey["💳 API de pey"]
    Pey -->|"Cobra anticipo (0% comisión)"| Banxico["🏦 Red CoDi® Banxico"]
    Pey -->|"4. Webhook firmado (HMAC)"| Webhook["🔐 POST /api/webhooks/pey"]
    Webhook -->|"Confirma cita + genera Pase QR"| DB
    Webhook -->|"SSE booking_confirmed"| Cliente
    DB -->|"Si expira 5 min: hold_expired"| Cliente
```

---

## Un cobro, paso a paso

```mermaid
sequenceDiagram
    actor U as Cliente
    participant A as Aparta Server
    participant P as API de pey / CoDi®

    U->>A: Elige "Corte + Barba" y toca "14:00 hrs"
    A->>A: Bloquea slot 14:00 por 300s (HOLD)
    U->>A: Solicita anticipo CoDi ($0.01 demo) vía Push o QR
    A->>P: POST /codi/pn o POST /codi/qr (metadata bookingId)
    P-->>A: Devuelve transactionId / qrString
    U->>P: Autoriza el anticipo en su app bancaria
    P->>A: POST /api/webhooks/pey (Standard Webhooks)
    A->>A: Valida firma + cambia slot a CONFIRMED + crea Pase QR
    A-->>U: SSE booking_confirmed -> Muestra Pase Digital de Llegada
```

---

## Lo que sigue (Roadmap)

**Hoy en vivo:** bloqueo temporal de 5 minutos, anticipos CoDi® reales, liberación automática por expiración y Pase QR digital.

1. **Recordatorios por WhatsApp 2 h antes:** envío automático del Pase QR y ubicación antes de la cita.
2. **Sincronización con Google Calendar:** bloqueo bidireccional con la agenda personal de cada especialista.
3. **Lista de espera automática:** aviso inmediato al siguiente interesado si un apartado expira sin pago.

---

## Documentación de pey

- Documentación oficial: https://docs.pey.mx
- Portal de comercio y webhooks: https://portal.pey.mx
- Portal del Hackatón México 2026: https://pey.build

---

## Textos listos para postular y entregar en `pey.build`

### Descripción del Proyecto (máx. 500 palabras)
**Aparta** es un sistema de reservas y agenda con anticipo automático anti-plantón para barberías, estudios, clínicas y canchas deportivas en México, conectado a CoDi® mediante el API de pey.

Cuando un cliente elige un servicio y toca un horario libre, **Aparta** bloquea atómicamente ese espacio durante **5 minutos** con un reloj en vivo para evitar reservas duplicadas. Para confirmar la cita, el cliente paga su anticipo en segundos con **CoDi Push (`POST /codi/pn`)** o **Código QR (`POST /codi/qr`)** sin comisiones y sin tener que mandar capturas de pantalla por WhatsApp.

Al recibirse el webhook verificado (**Standard Webhooks** con idempotencia), la agenda se actualiza en tiempo real a **"Confirmada"** y entrega al cliente su **Pase QR digital**. Si el tiempo expira sin pago, un proceso automático libera el horario para otros clientes.

### Instrucciones para probar el Proyecto (máx. 1000 palabras)
*(Nota: Si la demo está alojada en plan gratuito, la primera carga puede tardar ~25 segundos mientras despierta el servidor).*
1. Abre la URL pública de **Aparta** (no requiere cuenta ni contraseña).
2. Selecciona cualquiera de los 3 negocios de ejemplo (*Barbería Norte*, *Estudio Luna* o *Club Pádel Reforma*) y verifica que **Demo $0.01 MXN** esté activo si quieres probar con 1 centavo real.
3. Elige uno de los 3 servicios y haz clic en cualquier horario libre (`Reservar`) en la agenda en vivo.
4. En el panel lateral de reserva verás el reloj de **5 minutos**: ingresa tu nombre opcional y elige pagar por **Notificación Push** (celular de 10 dígitos con CoDi activo), **Código QR CoDi**, o presiona **"Simular anticipo (vista rápida)"** si deseas recorrer el flujo sin banco a la mano.
5. Si quieres probar la función anti-plantón sin esperar 5 minutos, presiona **"Simular expiración"** en la tarjeta naranja para ver cómo se libera el horario automáticamente. También puedes abrir la **vista móvil del cliente** (`?vista=cliente`).

### Declaración de componentes previos y de terceros (Sección 9)
Todo el sistema de agenda, bloqueo temporal de horarios e integración con el API de pey fueron construidos durante el Hackatón México 2026 con librerías open-source estándar (`react`, `express`, `tailwindcss`, `lucide-react`, `qrcode`, `standardwebhooks`, `node:sqlite`). No hay componentes propietarios previos.

---

## Autoría

Proyecto desarrollado para el **Hackatón México 2026** — creado por **Kelpie Alcalá**.
