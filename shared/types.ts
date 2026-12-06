export type SlotStatus = 'available' | 'held' | 'confirmed';
export type BookingStatus = 'HOLD' | 'CONFIRMED' | 'EXPIRED';
export type PeyMethod = 'pn' | 'qr';

export interface ServiceItem {
  id: string;
  name: string;
  durationMin: number;
  fullPriceMxn: number;
  depositMxn: number;
}

export interface TimeSlot {
  id: string;
  businessId: string;
  timeLabel: string;
  status: SlotStatus;
  bookingId: string | null;
  clientName: string | null;
  serviceName: string | null;
  depositMxn: number | null;
  fullPriceMxn: number | null;
  holdExpiresAt: string | null;
  confirmedAt: string | null;
}

export interface BookingPayment {
  id: string;
  businessId: string;
  slotId: string;
  timeLabel: string;
  clientName: string;
  serviceName: string;
  durationMin: number;
  fullPriceMxn: number;
  depositMxn: number;
  chargedAmountMxn: number;
  isDemoPesoMode: boolean;
  peyMethod: PeyMethod | null;
  mode: 'production' | 'sandbox';
  status: BookingStatus;
  holdExpiresAt: string;
  peyTransactionId: string | null;
  peyCodiId: string | null;
  peyQrId: string | null;
  peyQrDataUrl: string | null;
  phoneNumber: string | null;
  numRef: string;
  passQrDataUrl: string | null;
  webhookDeliveries: number;
  idempotencyBlocked: number;
  createdAt: string;
  confirmedAt: string | null;
}

export interface BusinessAgenda {
  id: string;
  name: string;
  category: string;
  location: string;
  specialistLabel: string;
  dateLabel: string;
  services: ServiceItem[];
  slots: TimeSlot[];
  bookings: BookingPayment[];
  confirmedCount: number;
  collectedDepositsMxn: number;
  releasedHoldsCount: number;
}

export interface SystemConfigStatus {
  peyMode: 'production' | 'sandbox';
  hasWebhookSecret: boolean;
  holdSeconds: number;
  publicBaseUrl: string;
  webhookEndpoint: string;
  githubRepoUrl?: string;
}
