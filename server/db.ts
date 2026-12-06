import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import type {
  BookingPayment,
  BookingStatus,
  BusinessAgenda,
  PeyMethod,
  ServiceItem,
  SlotStatus,
  TimeSlot,
} from '../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'aparta.db'));

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS businesses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL,
    specialist_label TEXT NOT NULL,
    date_label TEXT NOT NULL,
    services_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS business_metrics (
    business_id TEXT PRIMARY KEY,
    released_holds_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS time_slots (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    time_label TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'available',
    booking_id TEXT,
    client_name TEXT,
    service_name TEXT,
    deposit_mxn REAL,
    full_price_mxn REAL,
    hold_expires_at TEXT,
    confirmed_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_slots_business ON time_slots(business_id);

  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    slot_id TEXT NOT NULL,
    time_label TEXT NOT NULL,
    client_name TEXT NOT NULL,
    service_name TEXT NOT NULL,
    duration_min INTEGER NOT NULL,
    full_price_mxn REAL NOT NULL,
    deposit_mxn REAL NOT NULL,
    charged_amount_mxn REAL NOT NULL,
    is_demo_peso_mode INTEGER NOT NULL DEFAULT 0,
    pey_method TEXT,
    mode TEXT NOT NULL,
    status TEXT NOT NULL,
    hold_expires_at TEXT NOT NULL,
    pey_transaction_id TEXT,
    pey_codi_id TEXT,
    pey_qr_id TEXT,
    pey_qr_data_url TEXT,
    phone_number TEXT,
    num_ref TEXT NOT NULL,
    pass_qr_data_url TEXT,
    webhook_deliveries INTEGER NOT NULL DEFAULT 0,
    idempotency_blocked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    confirmed_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_bookings_business ON bookings(business_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_tx ON bookings(pey_transaction_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_qr ON bookings(pey_qr_id);

  CREATE TABLE IF NOT EXISTS processed_webhooks (
    idempotency_key TEXT PRIMARY KEY,
    webhook_id TEXT,
    transaction_id TEXT,
    booking_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    raw_payload TEXT NOT NULL,
    received_at TEXT NOT NULL
  );
`);

interface BusinessSeed {
  id: string;
  name: string;
  category: string;
  location: string;
  specialistLabel: string;
  dateLabel: string;
  services: ServiceItem[];
  slotTimes: string[];
  sampleConfirmedSlotIndex: number;
  sampleClient: string;
  sampleServiceIndex: number;
}

const BUSINESS_SEEDS: BusinessSeed[] = [
  {
    id: 'barberia-norte',
    name: 'Barbería Norte',
    category: 'Barbería',
    location: 'Condesa, CDMX',
    specialistLabel: 'Barbero: Mateo V.',
    dateLabel: 'Hoy',
    services: [
      { id: 'corte', name: 'Corte Clásico', durationMin: 30, fullPriceMxn: 220, depositMxn: 50 },
      { id: 'corte-barba', name: 'Corte + Barba', durationMin: 45, fullPriceMxn: 320, depositMxn: 80 },
      { id: 'barba', name: 'Diseño de Barba', durationMin: 25, fullPriceMxn: 150, depositMxn: 40 },
    ],
    slotTimes: ['10:00', '11:00', '12:00', '13:30', '16:00', '17:00', '18:30', '19:30'],
    sampleConfirmedSlotIndex: 0,
    sampleClient: 'Diego R.',
    sampleServiceIndex: 1,
  },
  {
    id: 'estudio-luna',
    name: 'Estudio Luna',
    category: 'Uñas & Pestañas',
    location: 'Providencia, GDL',
    specialistLabel: 'Especialista: Valeria S.',
    dateLabel: 'Hoy',
    services: [
      { id: 'gelish', name: 'Gelish Manos', durationMin: 45, fullPriceMxn: 280, depositMxn: 70 },
      { id: 'acrilico', name: 'Uñas Acrílicas', durationMin: 75, fullPriceMxn: 520, depositMxn: 120 },
      { id: 'lifting', name: 'Lifting de Pestañas', durationMin: 60, fullPriceMxn: 450, depositMxn: 100 },
    ],
    slotTimes: ['10:30', '12:00', '13:30', '15:30', '17:00', '18:30'],
    sampleConfirmedSlotIndex: 0,
    sampleClient: 'Camila M.',
    sampleServiceIndex: 0,
  },
  {
    id: 'padel-reforma',
    name: 'Club Pádel Reforma',
    category: 'Canchas',
    location: 'San Pedro, MTY',
    specialistLabel: 'Cancha 2 Techada',
    dateLabel: 'Hoy',
    services: [
      { id: 'cancha-60', name: 'Renta Cancha 60 min', durationMin: 60, fullPriceMxn: 600, depositMxn: 150 },
      { id: 'cancha-90', name: 'Renta Cancha 90 min', durationMin: 90, fullPriceMxn: 850, depositMxn: 200 },
      { id: 'clase', name: 'Clase Privada', durationMin: 60, fullPriceMxn: 480, depositMxn: 120 },
    ],
    slotTimes: ['09:00', '10:30', '16:00', '17:30', '19:00', '20:30'],
    sampleConfirmedSlotIndex: 0,
    sampleClient: 'Equipo Pumas',
    sampleServiceIndex: 0,
  },
];

function seedIfEmpty(): void {
  const count = db.prepare('SELECT COUNT(*) as c FROM businesses').get() as { c: number };
  if (count.c > 0) return;

  for (const seed of BUSINESS_SEEDS) {
    db.prepare(`
      INSERT INTO businesses (id, name, category, location, specialist_label, date_label, services_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      seed.id,
      seed.name,
      seed.category,
      seed.location,
      seed.specialistLabel,
      seed.dateLabel,
      JSON.stringify(seed.services)
    );

    db.prepare(`
      INSERT INTO business_metrics (business_id, released_holds_count) VALUES (?, 0)
    `).run(seed.id);

    insertSeedSlots(seed);
  }
}

function insertSeedSlots(seed: BusinessSeed): void {
  const now = new Date().toISOString();
  const sampleService = seed.services[seed.sampleServiceIndex] || seed.services[0];

  seed.slotTimes.forEach((timeLabel, idx) => {
    const slotId = `${seed.id}_slot_${idx}`;
    if (idx === seed.sampleConfirmedSlotIndex) {
      const bookingId = `bk_seed_${seed.id}`;
      db.prepare(`
        INSERT INTO time_slots (
          id, business_id, sort_order, time_label, status, booking_id,
          client_name, service_name, deposit_mxn, full_price_mxn, hold_expires_at, confirmed_at
        ) VALUES (?, ?, ?, ?, 'confirmed', ?, ?, ?, ?, ?, NULL, ?)
      `).run(
        slotId,
        seed.id,
        idx,
        timeLabel,
        bookingId,
        seed.sampleClient,
        sampleService.name,
        sampleService.depositMxn,
        sampleService.fullPriceMxn,
        now
      );

      db.prepare(`
        INSERT INTO bookings (
          id, business_id, slot_id, time_label, client_name, service_name, duration_min,
          full_price_mxn, deposit_mxn, charged_amount_mxn, is_demo_peso_mode,
          pey_method, mode, status, hold_expires_at, pey_transaction_id, num_ref,
          webhook_deliveries, idempotency_blocked, created_at, confirmed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pn', 'sandbox', 'CONFIRMED', ?, ?, ?, 1, 0, ?, ?)
      `).run(
        bookingId,
        seed.id,
        slotId,
        timeLabel,
        seed.sampleClient,
        sampleService.name,
        sampleService.durationMin,
        sampleService.fullPriceMxn,
        sampleService.depositMxn,
        sampleService.depositMxn,
        now,
        `01SEED${seed.id.slice(0, 6).toUpperCase()}`,
        String(100000 + idx),
        now,
        now
      );
    } else {
      db.prepare(`
        INSERT INTO time_slots (
          id, business_id, sort_order, time_label, status
        ) VALUES (?, ?, ?, ?, 'available')
      `).run(slotId, seed.id, idx, timeLabel);
    }
  });
}

seedIfEmpty();

function mapSlotRow(row: Record<string, unknown>): TimeSlot {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    timeLabel: String(row.time_label),
    status: String(row.status) as SlotStatus,
    bookingId: row.booking_id ? String(row.booking_id) : null,
    clientName: row.client_name ? String(row.client_name) : null,
    serviceName: row.service_name ? String(row.service_name) : null,
    depositMxn: row.deposit_mxn !== null ? Number(row.deposit_mxn) : null,
    fullPriceMxn: row.full_price_mxn !== null ? Number(row.full_price_mxn) : null,
    holdExpiresAt: row.hold_expires_at ? String(row.hold_expires_at) : null,
    confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
  };
}

function mapBookingRow(row: Record<string, unknown>): BookingPayment {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    slotId: String(row.slot_id),
    timeLabel: String(row.time_label),
    clientName: String(row.client_name),
    serviceName: String(row.service_name),
    durationMin: Number(row.duration_min),
    fullPriceMxn: Number(row.full_price_mxn),
    depositMxn: Number(row.deposit_mxn),
    chargedAmountMxn: Number(row.charged_amount_mxn),
    isDemoPesoMode: Boolean(row.is_demo_peso_mode),
    peyMethod: row.pey_method ? (String(row.pey_method) as PeyMethod) : null,
    mode: String(row.mode) === 'production' ? 'production' : 'sandbox',
    status: String(row.status) as BookingStatus,
    holdExpiresAt: String(row.hold_expires_at),
    peyTransactionId: row.pey_transaction_id ? String(row.pey_transaction_id) : null,
    peyCodiId: row.pey_codi_id ? String(row.pey_codi_id) : null,
    peyQrId: row.pey_qr_id ? String(row.pey_qr_id) : null,
    peyQrDataUrl: row.pey_qr_data_url ? String(row.pey_qr_data_url) : null,
    phoneNumber: row.phone_number ? String(row.phone_number) : null,
    numRef: String(row.num_ref),
    passQrDataUrl: row.pass_qr_data_url ? String(row.pass_qr_data_url) : null,
    webhookDeliveries: Number(row.webhook_deliveries || 0),
    idempotencyBlocked: Number(row.idempotency_blocked || 0),
    createdAt: String(row.created_at),
    confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
  };
}

/**
 * Libera automáticamente todos los horarios cuyo apartado temporal expiró sin pago CoDi.
 * Devuelve la lista de businessId afectados para emitirles SSE en vivo.
 */
export function releaseExpiredHolds(): string[] {
  const nowIso = new Date().toISOString();
  const expiredRows = db
    .prepare(
      "SELECT id, business_id, slot_id FROM bookings WHERE status = 'HOLD' AND hold_expires_at <= ?"
    )
    .all(nowIso) as Record<string, unknown>[];

  if (expiredRows.length === 0) return [];

  const affectedBusinesses = new Set<string>();

  for (const row of expiredRows) {
    const bookingId = String(row.id);
    const businessId = String(row.business_id);
    const slotId = String(row.slot_id);

    db.prepare("UPDATE bookings SET status = 'EXPIRED' WHERE id = ? AND status = 'HOLD'").run(
      bookingId
    );
    db.prepare(`
      UPDATE time_slots SET
        status = 'available',
        booking_id = NULL,
        client_name = NULL,
        service_name = NULL,
        deposit_mxn = NULL,
        full_price_mxn = NULL,
        hold_expires_at = NULL
      WHERE id = ? AND booking_id = ? AND status = 'held'
    `).run(slotId, bookingId);

    db.prepare(
      'UPDATE business_metrics SET released_holds_count = released_holds_count + 1 WHERE business_id = ?'
    ).run(businessId);

    affectedBusinesses.add(businessId);
  }

  return [...affectedBusinesses];
}

export function listBusinessesSummary(): Array<{
  id: string;
  name: string;
  category: string;
  location: string;
}> {
  const rows = db
    .prepare('SELECT id, name, category, location FROM businesses')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    category: String(r.category),
    location: String(r.location),
  }));
}

export function getBusinessAgenda(businessId: string): BusinessAgenda | null {
  releaseExpiredHolds();

  const bRow = db
    .prepare('SELECT * FROM businesses WHERE id = ?')
    .get(businessId) as Record<string, unknown> | undefined;
  if (!bRow) return null;

  const slotRows = db
    .prepare('SELECT * FROM time_slots WHERE business_id = ? ORDER BY sort_order ASC')
    .all(businessId) as Record<string, unknown>[];

  const bookingRows = db
    .prepare('SELECT * FROM bookings WHERE business_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(businessId) as Record<string, unknown>[];

  const metricsRow = db
    .prepare('SELECT released_holds_count FROM business_metrics WHERE business_id = ?')
    .get(businessId) as { released_holds_count: number } | undefined;

  const slots = slotRows.map(mapSlotRow);
  const bookings = bookingRows.map(mapBookingRow);
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const collectedDepositsMxn =
    Math.round(confirmedBookings.reduce((acc, b) => acc + b.depositMxn, 0) * 100) / 100;

  return {
    id: String(bRow.id),
    name: String(bRow.name),
    category: String(bRow.category),
    location: String(bRow.location),
    specialistLabel: String(bRow.specialist_label),
    dateLabel: String(bRow.date_label),
    services: JSON.parse(String(bRow.services_json)) as ServiceItem[],
    slots,
    bookings,
    confirmedCount: slots.filter((s) => s.status === 'confirmed').length,
    collectedDepositsMxn,
    releasedHoldsCount: metricsRow ? Number(metricsRow.released_holds_count) : 0,
  };
}

export function createSlotHold(params: {
  businessId: string;
  slotId: string;
  serviceId: string;
  clientName?: string;
  isDemoPesoMode: boolean;
  holdSeconds: number;
  mode: 'production' | 'sandbox';
}): { error?: string; statusCode?: number; booking?: BookingPayment; agenda?: BusinessAgenda } {
  releaseExpiredHolds();

  const agenda = getBusinessAgenda(params.businessId);
  if (!agenda) return { error: 'Negocio no encontrado.', statusCode: 404 };

  const service = agenda.services.find((s) => s.id === params.serviceId);
  if (!service) return { error: 'Servicio no válido.', statusCode: 400 };

  const slotRow = db
    .prepare('SELECT * FROM time_slots WHERE id = ? AND business_id = ?')
    .get(params.slotId, params.businessId) as Record<string, unknown> | undefined;
  if (!slotRow) return { error: 'Horario no encontrado.', statusCode: 404 };

  if (String(slotRow.status) !== 'available') {
    return {
      error: 'Ese horario acaba de ser apartado o confirmado por otra persona. Elige otro disponible.',
      statusCode: 409,
    };
  }

  const bookingId = `bk_${crypto.randomBytes(5).toString('hex')}`;
  const numRef = String(Math.floor(1000000 + Math.random() * 8999999)).slice(0, 7);
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const holdExpiresAt = new Date(now + params.holdSeconds * 1000).toISOString();
  const clientName = (params.clientName || '').trim() || 'Cliente';
  const chargedAmountMxn = params.isDemoPesoMode ? 0.01 : service.depositMxn;

  // Candado atómico WHERE status = 'available' para evitar doble reserva
  const updateResult = db.prepare(`
    UPDATE time_slots SET
      status = 'held',
      booking_id = ?,
      client_name = ?,
      service_name = ?,
      deposit_mxn = ?,
      full_price_mxn = ?,
      hold_expires_at = ?
    WHERE id = ? AND status = 'available'
  `).run(
    bookingId,
    clientName,
    service.name,
    service.depositMxn,
    service.fullPriceMxn,
    holdExpiresAt,
    params.slotId
  );

  if (updateResult.changes === 0) {
    return {
      error: 'Ese horario acaba de ser apartado. Elige otro horario libre.',
      statusCode: 409,
    };
  }

  db.prepare(`
    INSERT INTO bookings (
      id, business_id, slot_id, time_label, client_name, service_name, duration_min,
      full_price_mxn, deposit_mxn, charged_amount_mxn, is_demo_peso_mode,
      mode, status, hold_expires_at, num_ref, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'HOLD', ?, ?, ?)
  `).run(
    bookingId,
    params.businessId,
    params.slotId,
    String(slotRow.time_label),
    clientName,
    service.name,
    service.durationMin,
    service.fullPriceMxn,
    service.depositMxn,
    chargedAmountMxn,
    params.isDemoPesoMode ? 1 : 0,
    params.mode,
    holdExpiresAt,
    numRef,
    createdAt
  );

  return {
    booking: getBookingById(bookingId)!,
    agenda: getBusinessAgenda(params.businessId)!,
  };
}

export function getBookingById(bookingId: string): BookingPayment | null {
  const row = db
    .prepare('SELECT * FROM bookings WHERE id = ?')
    .get(bookingId) as Record<string, unknown> | undefined;
  return row ? mapBookingRow(row) : null;
}

export function attachBookingPeyPayment(
  bookingId: string,
  meta: {
    clientName?: string;
    isDemoPesoMode?: boolean;
    chargedAmountMxn?: number;
    peyMethod: PeyMethod;
    mode: 'production' | 'sandbox';
    peyTransactionId?: string | null;
    peyCodiId?: string | null;
    peyQrId?: string | null;
    peyQrDataUrl?: string | null;
    phoneNumber?: string | null;
  }
): BookingPayment | null {
  const booking = getBookingById(bookingId);
  if (!booking) return null;

  const finalClientName = (meta.clientName || '').trim() || booking.clientName;

  db.prepare(`
    UPDATE bookings SET
      client_name = ?,
      is_demo_peso_mode = COALESCE(?, is_demo_peso_mode),
      charged_amount_mxn = COALESCE(?, charged_amount_mxn),
      pey_method = ?,
      mode = ?,
      pey_transaction_id = COALESCE(?, pey_transaction_id),
      pey_codi_id = COALESCE(?, pey_codi_id),
      pey_qr_id = COALESCE(?, pey_qr_id),
      pey_qr_data_url = COALESCE(?, pey_qr_data_url),
      phone_number = COALESCE(?, phone_number)
    WHERE id = ?
  `).run(
    finalClientName,
    meta.isDemoPesoMode !== undefined ? (meta.isDemoPesoMode ? 1 : 0) : null,
    meta.chargedAmountMxn ?? null,
    meta.peyMethod,
    meta.mode,
    meta.peyTransactionId ?? null,
    meta.peyCodiId ?? null,
    meta.peyQrId ?? null,
    meta.peyQrDataUrl ?? null,
    meta.phoneNumber ?? null,
    bookingId
  );

  db.prepare('UPDATE time_slots SET client_name = ? WHERE booking_id = ?').run(
    finalClientName,
    bookingId
  );

  return getBookingById(bookingId);
}

export function expireBookingHold(bookingId: string): {
  booking: BookingPayment | null;
  agenda: BusinessAgenda | null;
} {
  const booking = getBookingById(bookingId);
  if (!booking) return { booking: null, agenda: null };

  if (booking.status === 'HOLD') {
    db.prepare("UPDATE bookings SET status = 'EXPIRED' WHERE id = ?").run(bookingId);
    db.prepare(`
      UPDATE time_slots SET
        status = 'available',
        booking_id = NULL,
        client_name = NULL,
        service_name = NULL,
        deposit_mxn = NULL,
        full_price_mxn = NULL,
        hold_expires_at = NULL
      WHERE id = ? AND booking_id = ?
    `).run(booking.slotId, bookingId);
    db.prepare(
      'UPDATE business_metrics SET released_holds_count = released_holds_count + 1 WHERE business_id = ?'
    ).run(booking.businessId);
  }

  return {
    booking: getBookingById(bookingId),
    agenda: getBusinessAgenda(booking.businessId),
  };
}

export function findBookingForWebhook(params: {
  bookingId?: string;
  transactionId?: string;
  qrId?: string;
  numRef?: string;
}): BookingPayment | null {
  if (params.bookingId) {
    const byId = getBookingById(params.bookingId);
    if (byId) return byId;
  }
  if (params.transactionId) {
    const row = db
      .prepare('SELECT * FROM bookings WHERE pey_transaction_id = ?')
      .get(params.transactionId) as Record<string, unknown> | undefined;
    if (row) return mapBookingRow(row);
  }
  if (params.qrId) {
    const row = db
      .prepare('SELECT * FROM bookings WHERE pey_qr_id = ?')
      .get(params.qrId) as Record<string, unknown> | undefined;
    if (row) return mapBookingRow(row);
  }
  if (params.numRef) {
    const row = db
      .prepare('SELECT * FROM bookings WHERE num_ref = ? ORDER BY created_at DESC LIMIT 1')
      .get(params.numRef) as Record<string, unknown> | undefined;
    if (row) return mapBookingRow(row);
  }
  return null;
}

export async function confirmBookingIdempotently(params: {
  idempotencyKey: string;
  webhookId: string;
  transactionId?: string;
  eventType: string;
  bookingId: string;
  rawPayload: string;
}): Promise<{ isDuplicate: boolean; booking: BookingPayment | null; agenda: BusinessAgenda | null }> {
  const existing = db
    .prepare('SELECT idempotency_key FROM processed_webhooks WHERE idempotency_key = ?')
    .get(params.idempotencyKey);

  const before = getBookingById(params.bookingId);
  if (!before) return { isDuplicate: false, booking: null, agenda: null };

  if (existing || before.status === 'CONFIRMED') {
    db.prepare(
      'UPDATE bookings SET webhook_deliveries = webhook_deliveries + 1, idempotency_blocked = idempotency_blocked + 1 WHERE id = ?'
    ).run(params.bookingId);

    return {
      isDuplicate: true,
      booking: getBookingById(params.bookingId),
      agenda: getBusinessAgenda(before.businessId),
    };
  }

  const now = new Date().toISOString();
  const passPayload = JSON.stringify({
    app: 'Aparta',
    bookingId: before.id,
    businessId: before.businessId,
    timeLabel: before.timeLabel,
    clientName: before.clientName,
    serviceName: before.serviceName,
    tx: params.transactionId || before.peyTransactionId || before.numRef,
  });
  const passQrDataUrl = await QRCode.toDataURL(passPayload, {
    width: 240,
    margin: 2,
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });

  db.prepare(`
    INSERT INTO processed_webhooks (idempotency_key, webhook_id, transaction_id, booking_id, event_type, raw_payload, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.idempotencyKey,
    params.webhookId,
    params.transactionId || null,
    params.bookingId,
    params.eventType,
    params.rawPayload,
    now
  );

  db.prepare(`
    UPDATE bookings SET
      status = 'CONFIRMED',
      pey_transaction_id = COALESCE(?, pey_transaction_id),
      pass_qr_data_url = ?,
      confirmed_at = ?,
      webhook_deliveries = webhook_deliveries + 1
    WHERE id = ?
  `).run(params.transactionId || null, passQrDataUrl, now, params.bookingId);

  db.prepare(`
    UPDATE time_slots SET
      status = 'confirmed',
      booking_id = ?,
      client_name = ?,
      service_name = ?,
      deposit_mxn = ?,
      full_price_mxn = ?,
      hold_expires_at = NULL,
      confirmed_at = ?
    WHERE id = ?
  `).run(
    before.id,
    before.clientName,
    before.serviceName,
    before.depositMxn,
    before.fullPriceMxn,
    now,
    before.slotId
  );

  return {
    isDuplicate: false,
    booking: getBookingById(params.bookingId),
    agenda: getBusinessAgenda(before.businessId),
  };
}

export function resetBusinessAgenda(businessId: string): BusinessAgenda | null {
  const seed = BUSINESS_SEEDS.find((s) => s.id === businessId);
  if (!seed) return null;

  db.prepare(
    'DELETE FROM processed_webhooks WHERE booking_id IN (SELECT id FROM bookings WHERE business_id = ?)'
  ).run(businessId);
  db.prepare('DELETE FROM bookings WHERE business_id = ?').run(businessId);
  db.prepare('DELETE FROM time_slots WHERE business_id = ?').run(businessId);
  db.prepare('UPDATE business_metrics SET released_holds_count = 0 WHERE business_id = ?').run(
    businessId
  );
  insertSeedSlots(seed);

  return getBusinessAgenda(businessId);
}
