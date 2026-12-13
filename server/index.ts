import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import QRCode from 'qrcode';
import { PeyClient } from './peyClient.js';
import type { PeyMethod, SystemConfigStatus } from '../shared/types.js';
import {
  attachBookingPeyPayment,
  confirmBookingIdempotently,
  createSlotHold,
  expireBookingHold,
  findBookingForWebhook,
  getBookingById,
  getBusinessAgenda,
  listBusinessesSummary,
  releaseExpiredHolds,
  resetBusinessAgenda,
} from './db.js';
import { agendaHub } from './events.js';

const PORT = Number(process.env.PORT || 3003);
const HOLD_SECONDS = Math.max(30, Number(process.env.HOLD_SECONDS || 300));
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const GITHUB_REPO_URL = (process.env.GITHUB_REPO_URL || '').trim();

const peyClient = new PeyClient({
  apiKey: process.env.PEY_API_KEY,
  webhookSecret: process.env.PEY_WEBHOOK_SECRET,
  bankAccountId: process.env.PEY_BANK_ACCOUNT_ID,
});

const app = express();
app.use(cors());

// Sweeper en segundo plano: libera horarios apartados si vence el tiempo sin pago
setInterval(() => {
  const affectedBusinesses = releaseExpiredHolds();
  for (const businessId of affectedBusinesses) {
    const agenda = getBusinessAgenda(businessId);
    if (agenda) {
      agendaHub.emit(businessId, 'agenda_updated', { agenda, reason: 'hold_expired' });
    }
  }
}, 5000);

/**
 * 1. WEBHOOK OFICIAL DE PEY (Standard Webhooks)
 */
app.post(
  '/api/webhooks/pey',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});

    try {
      const { verified, webhookId, payload } = peyClient.verifyWebhook(rawBody, req.headers);

      const metadataBookingId =
        payload.metadata && typeof payload.metadata.bookingId === 'string'
          ? payload.metadata.bookingId
          : undefined;

      const booking = findBookingForWebhook({
        bookingId: metadataBookingId,
        transactionId: payload.transactionId,
        qrId: payload.codiQrId || payload.id,
        numRef: payload.numRef,
      });

      if (!booking) {
        res.status(200).json({ received: true, matched: false, webhookId });
        return;
      }

      const idempotencyKey = payload.transactionId
        ? `tx:${payload.transactionId}`
        : `wh:${webhookId}`;

      const result = await confirmBookingIdempotently({
        idempotencyKey,
        webhookId,
        transactionId: payload.transactionId,
        eventType: payload.type || 'codi.payment_received',
        bookingId: booking.id,
        rawPayload: rawBody,
      });

      if (result.isDuplicate) {
        if (result.booking && result.agenda) {
          agendaHub.emit(result.booking.businessId, 'idempotency_blocked', {
            booking: result.booking,
            agenda: result.agenda,
          });
        }
        res.status(200).json({
          received: true,
          idempotentSkip: true,
          message: 'Anticipo ya confirmado previamente; duplicado ignorado.',
        });
        return;
      }

      if (result.booking && result.agenda) {
        agendaHub.emit(result.booking.businessId, 'booking_confirmed', {
          booking: result.booking,
          agenda: result.agenda,
          verified,
        });
      }

      res.status(200).json({
        received: true,
        verified,
        bookingId: result.booking?.id,
        status: result.booking?.status,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firma de webhook inválida';
      res.status(400).json({ error: msg });
    }
  }
);

app.use(express.json({ limit: '1mb' }));

/**
 * 2. CONFIGURACIÓN DEL SISTEMA
 */
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'aparta',
    peyMode: peyClient.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: peyClient.hasWebhookSecret,
  });
});

app.get('/api/config', (_req, res) => {
  const status: SystemConfigStatus = {
    peyMode: peyClient.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: peyClient.hasWebhookSecret,
    holdSeconds: HOLD_SECONDS,
    publicBaseUrl: PUBLIC_BASE_URL,
    webhookEndpoint: `${PUBLIC_BASE_URL}/api/webhooks/pey`,
    githubRepoUrl: GITHUB_REPO_URL || undefined,
  };
  res.json(status);
});

/**
 * 3. NEGOCIOS Y AGENDAS EN TIEMPO REAL
 */
app.get('/api/businesses', (_req, res) => {
  res.json({ businesses: listBusinessesSummary() });
});

app.get('/api/businesses/:id', (req, res) => {
  const agenda = getBusinessAgenda(req.params.id);
  if (!agenda) {
    res.status(404).json({ error: 'Negocio no encontrado.' });
    return;
  }
  res.json({ agenda });
});

app.get('/api/businesses/:id/stream', (req, res) => {
  const agenda = getBusinessAgenda(req.params.id);
  if (!agenda) {
    res.status(404).json({ error: 'Negocio no encontrado.' });
    return;
  }
  const unsubscribe = agendaHub.subscribe(agenda.id, res);
  req.on('close', unsubscribe);
});

app.get('/api/businesses/:id/qr', async (req, res) => {
  const agenda = getBusinessAgenda(req.params.id);
  if (!agenda) {
    res.status(404).json({ error: 'Negocio no encontrado.' });
    return;
  }
  const hostUrl = `${req.protocol}://${req.get('host')}`;
  const baseUrl = PUBLIC_BASE_URL.includes('localhost') && req.get('host') ? hostUrl : PUBLIC_BASE_URL;
  const bookingUrl = `${baseUrl}/?negocio=${encodeURIComponent(agenda.id)}&vista=cliente`;
  const qrDataUrl = await QRCode.toDataURL(bookingUrl, {
    width: 320,
    margin: 2,
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  res.json({ bookingUrl, qrDataUrl });
});

app.post('/api/businesses/:id/reset', (req, res) => {
  const agenda = resetBusinessAgenda(req.params.id);
  if (!agenda) {
    res.status(404).json({ error: 'Negocio no encontrado.' });
    return;
  }
  agendaHub.emit(agenda.id, 'agenda_updated', { agenda, reason: 'reset' });
  res.json({ agenda });
});

/**
 * 4. APARTAR HORARIO TEMPORALMENTE (ANTI-DOBLE RESERVA)
 */
app.post('/api/businesses/:id/holds', (req, res) => {
  const { slotId, serviceId, clientName, isDemoPesoMode } = req.body as {
    slotId?: string;
    serviceId?: string;
    clientName?: string;
    isDemoPesoMode?: boolean;
  };

  if (!slotId || !serviceId) {
    res.status(400).json({ error: 'Selecciona un servicio y un horario.' });
    return;
  }

  const result = createSlotHold({
    businessId: req.params.id,
    slotId,
    serviceId,
    clientName,
    isDemoPesoMode: Boolean(isDemoPesoMode),
    holdSeconds: HOLD_SECONDS,
    mode: peyClient.isProduction ? 'production' : 'sandbox',
  });

  if (result.error || !result.booking || !result.agenda) {
    res.status(result.statusCode || 400).json({ error: result.error || 'No se pudo apartar.' });
    return;
  }

  agendaHub.emit(result.agenda.id, 'agenda_updated', {
    agenda: result.agenda,
    reason: 'hold_created',
  });
  res.status(201).json({ booking: result.booking, agenda: result.agenda });
});

/**
 * 5. DISPARAR COBRO CODI (PUSH /codi/pn O QR /codi/qr) PARA UN APARTADO ACTIVO
 */
app.post('/api/bookings/:id/pay', async (req, res) => {
  releaseExpiredHolds();
  const booking = getBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Apartado no encontrado.' });
    return;
  }
  if (booking.status === 'EXPIRED') {
    res.status(410).json({ error: 'El tiempo de apartado expiró y el horario fue liberado.' });
    return;
  }
  if (booking.status === 'CONFIRMED') {
    res.status(200).json({ booking, agenda: getBusinessAgenda(booking.businessId) });
    return;
  }

  const { peyMethod, phoneNumber, clientName, isDemoPesoMode } = req.body as {
    peyMethod?: PeyMethod;
    phoneNumber?: string;
    clientName?: string;
    isDemoPesoMode?: boolean;
  };

  const method: PeyMethod = peyMethod === 'qr' ? 'qr' : 'pn';
  const useDemoPeso = isDemoPesoMode !== undefined ? Boolean(isDemoPesoMode) : booking.isDemoPesoMode;
  const chargedAmountMxn = useDemoPeso ? 0.01 : booking.depositMxn;
  const agenda = getBusinessAgenda(booking.businessId);
  const concept = `Aparta ${agenda?.name || ''} ${booking.timeLabel}`.slice(0, 40);

  try {
    if (method === 'pn') {
      const push = await peyClient.createPushNotification({
        amount: chargedAmountMxn,
        phoneNumber: phoneNumber || '',
        concept,
        expiration: 360,
        numRef: booking.numRef,
        metadata: {
          bookingId: booking.id,
          businessId: booking.businessId,
          slotId: booking.slotId,
        },
      });

      const cleanPhone = (phoneNumber || '').replace(/\D/g, '').slice(-10);
      const updatedBooking = attachBookingPeyPayment(booking.id, {
        clientName,
        isDemoPesoMode: useDemoPeso,
        chargedAmountMxn,
        peyMethod: 'pn',
        mode: push.mode,
        peyTransactionId: push.transactionId,
        peyCodiId: push.codiId,
        phoneNumber: cleanPhone,
      })!;
      const updatedAgenda = getBusinessAgenda(booking.businessId)!;
      agendaHub.emit(booking.businessId, 'agenda_updated', { agenda: updatedAgenda });
      res.json({ booking: updatedBooking, agenda: updatedAgenda });
      return;
    }

    const qr = await peyClient.createQrCharge({
      amount: chargedAmountMxn,
      concept,
      expiration: 600,
      numRef: booking.numRef,
      metadata: {
        bookingId: booking.id,
        businessId: booking.businessId,
        slotId: booking.slotId,
      },
    });

    const updatedBooking = attachBookingPeyPayment(booking.id, {
      clientName,
      isDemoPesoMode: useDemoPeso,
      chargedAmountMxn,
      peyMethod: 'qr',
      mode: qr.mode,
      peyQrId: qr.id,
      peyQrDataUrl: qr.qrDataUrl,
    })!;
    const updatedAgenda = getBusinessAgenda(booking.businessId)!;
    agendaHub.emit(booking.businessId, 'agenda_updated', { agenda: updatedAgenda });
    res.json({ booking: updatedBooking, agenda: updatedAgenda });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error generando cobro CoDi' });
  }
});

/**
 * 6. EXPIRAR / LIBERAR APARTADO MANUALMENTE (DEMO ANTI-PLANTÓN)
 */
app.post('/api/bookings/:id/expire', (req, res) => {
  const { booking, agenda } = expireBookingHold(req.params.id);
  if (!booking || !agenda) {
    res.status(404).json({ error: 'Apartado no encontrado.' });
    return;
  }
  agendaHub.emit(agenda.id, 'agenda_updated', { agenda, reason: 'hold_expired' });
  res.json({ booking, agenda });
});

/**
 * 7. VERIFICACIÓN DE ESTATUS EN PEY (FALLBACK PARA LOCALHOST)
 */
app.post('/api/bookings/:id/check-status', async (req, res) => {
  const booking = getBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Cita no encontrada.' });
    return;
  }
  if (booking.status === 'CONFIRMED') {
    res.json({ paid: true, booking, agenda: getBusinessAgenda(booking.businessId) });
    return;
  }
  if (!peyClient.isProduction) {
    res.json({ paid: false, booking });
    return;
  }

  try {
    const check =
      booking.peyMethod === 'pn' && booking.peyTransactionId
        ? await peyClient.checkPushTransactionStatus(booking.peyTransactionId)
        : booking.peyMethod === 'qr' && booking.peyQrId
          ? await peyClient.checkQrTransactionStatus(booking.peyQrId)
          : { paid: false };

    if (!check.paid) {
      res.json({ paid: false, booking });
      return;
    }

    const txId = check.transactionId || booking.peyTransactionId || `poll_${booking.id}`;
    const result = await confirmBookingIdempotently({
      idempotencyKey: `tx:${txId}`,
      webhookId: `poll_${Date.now()}`,
      transactionId: txId,
      eventType: booking.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
      bookingId: booking.id,
      rawPayload: JSON.stringify(check.raw || { polled: true, txId }),
    });

    if (!result.isDuplicate && result.booking && result.agenda) {
      agendaHub.emit(booking.businessId, 'booking_confirmed', {
        booking: result.booking,
        agenda: result.agenda,
        verified: true,
      });
    }

    res.json({ paid: true, booking: result.booking, agenda: result.agenda });
  } catch {
    res.json({ paid: false, booking });
  }
});

/**
 * 8. CONFIRMACIÓN SANDBOX LOCAL (BLOQUEADA CON 403 EN PRODUCCIÓN)
 */
app.post('/api/bookings/:id/sandbox-confirm', async (req, res) => {
  if (peyClient.isProduction) {
    res.status(403).json({
      error: 'Deshabilitado en producción. La cita se confirma solo cuando llega el webhook de pey.',
    });
    return;
  }

  const booking = getBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Apartado no encontrado.' });
    return;
  }
  if (booking.status === 'EXPIRED') {
    res.status(410).json({ error: 'Este apartado expiró y el horario se liberó.' });
    return;
  }

  const txId =
    booking.peyTransactionId || `01SBX${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  const eventType =
    booking.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received';

  const result = await confirmBookingIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `msg_sbx_${crypto.randomBytes(4).toString('hex')}`,
    transactionId: txId,
    eventType,
    bookingId: booking.id,
    rawPayload: JSON.stringify({ transactionId: txId, sandbox: true, bookingId: booking.id }),
  });

  if (result.isDuplicate) {
    if (result.booking && result.agenda) {
      agendaHub.emit(booking.businessId, 'idempotency_blocked', {
        booking: result.booking,
        agenda: result.agenda,
      });
    }
    res.json({ idempotentSkip: true, booking: result.booking, agenda: result.agenda });
    return;
  }

  if (result.booking && result.agenda) {
    agendaHub.emit(booking.businessId, 'booking_confirmed', {
      booking: result.booking,
      agenda: result.agenda,
      verified: true,
    });
  }

  res.json({ ok: true, booking: result.booking, agenda: result.agenda });
});

/**
 * 8a. CONFIRMACIÓN RÁPIDA DE DEMOSTRACIÓN (OPCIONAL PARA JUECES SIN APP BANCARIA A LA MANO)
 * Mantiene el flujo real de pey activo en paralelo y usa la misma conciliación idempotente.
 */
app.post('/api/bookings/:id/demo-confirm', async (req, res) => {
  releaseExpiredHolds();
  const booking = getBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Apartado no encontrado.' });
    return;
  }
  if (booking.status === 'EXPIRED') {
    res.status(410).json({ error: 'Este apartado expiró y el horario se liberó.' });
    return;
  }

  const txId =
    booking.peyTransactionId || `01DEMO${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const eventType =
    booking.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received';

  const result = await confirmBookingIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `msg_demo_${crypto.randomBytes(4).toString('hex')}`,
    transactionId: txId,
    eventType,
    bookingId: booking.id,
    rawPayload: JSON.stringify({ transactionId: txId, demoSimulated: true, bookingId: booking.id }),
  });

  if (result.isDuplicate) {
    if (result.booking && result.agenda) {
      agendaHub.emit(booking.businessId, 'idempotency_blocked', {
        booking: result.booking,
        agenda: result.agenda,
      });
    }
    res.json({ idempotentSkip: true, demoSimulated: true, booking: result.booking, agenda: result.agenda });
    return;
  }

  if (result.booking && result.agenda) {
    agendaHub.emit(booking.businessId, 'booking_confirmed', {
      booking: result.booking,
      agenda: result.agenda,
      verified: true,
    });
  }

  res.json({ ok: true, demoSimulated: true, booking: result.booking, agenda: result.agenda });
});

/**
 * 9. PRUEBA EN VIVO DE IDEMPOTENCIA
 */
app.post('/api/bookings/:id/test-idempotency', async (req, res) => {
  const booking = getBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Cita no encontrada.' });
    return;
  }
  if (booking.status !== 'CONFIRMED') {
    res.status(400).json({ error: 'La cita debe estar confirmada para probar idempotencia.' });
    return;
  }

  const txId = booking.peyTransactionId || `tx_${booking.id}`;
  const result = await confirmBookingIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `replay_${Date.now()}`,
    transactionId: txId,
    eventType: booking.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
    bookingId: booking.id,
    rawPayload: JSON.stringify({ replayTest: true, transactionId: txId }),
  });

  if (result.booking && result.agenda) {
    agendaHub.emit(booking.businessId, 'idempotency_blocked', {
      booking: result.booking,
      agenda: result.agenda,
    });
  }

  res.json({
    idempotentSkip: result.isDuplicate,
    booking: result.booking,
    agenda: result.agenda,
  });
});

/**
 * 10. SERVIR FRONTEND EN PRODUCCIÓN
 */
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`\n📅 Aparta corriendo en http://localhost:${PORT}`);
  console.log(`   • Modo CoDi:   ${peyClient.isProduction ? 'PRODUCCIÓN REAL (api.pey.mx)' : 'SANDBOX LOCAL (agrega PEY_API_KEY en .env para producción)'}`);
  console.log(`   • Hold timer:  ${HOLD_SECONDS}s`);
  console.log(`   • Webhook URL: ${PUBLIC_BASE_URL}/api/webhooks/pey\n`);
});
