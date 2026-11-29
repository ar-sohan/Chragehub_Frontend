// Shapes returned by the ChargeHub API (see the API's /api/docs).

export type Role = 'DRIVER' | 'GARAGE_OWNER' | 'TECHNICIAN' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'PENDING_APPROVAL' | 'SUSPENDED';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  status: UserStatus;
  statusReason: string | null;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  ownerProfile?: {
    businessName: string | null;
    payoutMethod: 'BKASH' | 'NAGAD' | 'BANK' | null;
    payoutAccount: string | null;
  } | null;
  technicianProfile?: {
    skills: string[];
    experienceYears: number;
    certification: string | null;
    serviceArea: string | null;
    bio: string | null;
    approvedAt: string | null;
  } | null;
}

export type BayKind = 'PARKING' | 'CHARGING';
export type BayStatus = 'ACTIVE' | 'OUT_OF_SERVICE' | 'DISABLED';

export interface Bay {
  id: string;
  garageId: string;
  label: string;
  kind: BayKind;
  connector: string | null;
  powerKw: number | null;
  pricePerHour: number;
  status: BayStatus;
  notes: string | null;
}

export type DayHours = { open: string; close: string } | null;
export type OpeningHours = Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', DayHours>;

export type GarageStatus = 'DRAFT' | 'PENDING_REVIEW' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';

export interface Garage {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  addressLine: string;
  area: string;
  city: string;
  latitude: number;
  longitude: number;
  timezone: string;
  contactPhone: string | null;
  photos: string[];
  amenities: string[];
  openingHours: OpeningHours;
  status: GarageStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  bays: Bay[];
  hostName?: string;
  owner?: User;
  bayCount?: number;
}

export interface GarageHit {
  id: string;
  name: string;
  area: string;
  addressLine: string;
  latitude: number;
  longitude: number;
  photos: string[];
  amenities: string[];
  openingHours: OpeningHours;
  bayCount: number;
  chargingBays: number;
  minPrice: number | null;
  maxPowerKw: number | null;
  connectors: string[];
  distanceKm: number | null;
}

export interface Availability {
  garageId: string;
  date: string;
  dayStart: string;
  openingHours: DayHours;
  bays: Array<{
    bayId: string;
    label: string;
    kind: BayKind;
    status: BayStatus;
    busy: Array<{ start: string; end: string }>;
  }>;
}

export type BookingStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_REVIEW'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NO_SHOW';

export interface Booking {
  id: string;
  reference: string;
  driverId: string;
  bayId: string;
  garageId: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  holdExpiresAt: string | null;
  vehiclePlate: string | null;
  vehicleModel: string | null;
  hourlyRate: number;
  durationMinutes: number;
  amount: number;
  platformFee: number;
  ownerEarning: number;
  currency: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  energyKwh: number | null;
  overstayMinutes: number;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  createdAt: string;
  bay: Pick<Bay, 'id' | 'label' | 'kind' | 'connector' | 'powerKw'>;
  garage: Pick<
    Garage,
    'id' | 'name' | 'area' | 'addressLine' | 'latitude' | 'longitude' | 'timezone' | 'contactPhone' | 'ownerId'
  >;
  driver: Pick<User, 'id' | 'fullName' | 'phone'>;
}

export interface Quote {
  available: boolean;
  reason: string | null;
  hourlyRate: number;
  durationMinutes: number;
  amount: number;
  platformFee: number;
  ownerEarning: number;
  holdMinutes: number;
}

export type PaymentMethod = 'CARD' | 'BKASH' | 'NAGAD';

export interface Payment {
  id: string;
  reference: string;
  bookingId: string;
  driverId: string;
  amount: number;
  method: PaymentMethod;
  status: string;
  instrument: string | null;
  walletTxnId: string | null;
  payerAccount: string | null;
  failureReason: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  refundDueAmount: number;
  refundedAmount: number;
  refundReference: string | null;
  createdAt: string;
  booking?: Pick<Booking, 'id' | 'reference' | 'startsAt' | 'endsAt' | 'status'> & {
    garage?: Pick<Garage, 'id' | 'name' | 'area'>;
  };
  driver?: Pick<User, 'id' | 'fullName' | 'email' | 'phone'>;
}

export interface PaymentMethods {
  sandbox: boolean;
  methods: Array<{
    method: PaymentMethod;
    kind: 'instant' | 'manual';
    label: string;
    merchantNumber?: string;
    instructions: string;
  }>;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  readAt: string | null;
  createdAt: string;
}

export interface Ticket {
  id: string;
  reference: string;
  garageId: string;
  bayId: string | null;
  type: 'FAULT' | 'UPGRADE' | 'INSPECTION';
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  status: string;
  reporterRole: Role;
  reportedById: string;
  technicianId: string | null;
  takesBayOffline: boolean;
  resolutionNote: string | null;
  partsUsed: Array<{ name: string; quantity: number; unitCost?: number }>;
  laborHours: number | null;
  checklist: Array<{ item: string; ok: boolean; note?: string }> | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  garage: Pick<Garage, 'id' | 'name' | 'area' | 'addressLine' | 'latitude' | 'longitude' | 'ownerId' | 'contactPhone'>;
  bay: Pick<Bay, 'id' | 'label' | 'kind' | 'connector' | 'powerKw' | 'status'> | null;
  technician: Pick<User, 'id' | 'fullName' | 'phone'> | null;
  reportedBy: Pick<User, 'id' | 'fullName'>;
  events?: Array<{
    id: string;
    kind: string;
    toStatus: string | null;
    note: string | null;
    createdAt: string;
    actor: { id: string; fullName: string; role: Role } | null;
  }>;
}

export interface Earnings {
  available: number;
  lifetimeEarned: number;
  pendingSettlement: number;
  minimumPayout: number;
  payoutAccount: { method: string; account: string } | null;
  monthly: Array<{ month: string; amount: number }>;
}

export interface LedgerEntry {
  id: string;
  type: 'EARNING' | 'PAYOUT' | 'PAYOUT_REVERSAL';
  amount: number;
  description: string;
  bookingId: string | null;
  createdAt: string;
}

export interface Payout {
  id: string;
  ownerId: string;
  amount: number;
  method: string;
  account: string;
  status: 'REQUESTED' | 'PAID' | 'REJECTED';
  reference: string | null;
  note: string | null;
  processedAt: string | null;
  createdAt: string;
  owner?: Pick<User, 'id' | 'fullName' | 'email' | 'phone'>;
}

export interface AdminOverview {
  generatedAt: string;
  queues: Record<
    | 'payments_to_verify'
    | 'payments_to_reconcile'
    | 'refunds_pending'
    | 'payouts_requested'
    | 'garages_to_review'
    | 'technicians_to_approve'
    | 'tickets_unassigned'
    | 'bays_out_of_service',
    number
  >;
  users: Array<{ role: Role; status: UserStatus; count: number }>;
  garages: Record<string, number>;
  last30Days: { gmv_30d: number; fees_30d: number; paid_bookings_30d: number; cancelled_30d: number; no_shows_30d: number };
  daily: Array<{ day: string; bookings: number; revenue: number }>;
  activeTicketsBySeverity: Record<string, number>;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  createdAt: string;
  actor: { id: string; fullName: string; email: string } | null;
}
