import { bdt } from '@/lib/format';

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  charging: boolean;
  label: string;
  title: string;
}

/** Dhaka, between Gulshan and Tejgaon. */
export const DHAKA: [number, number] = [23.7808, 90.4093];

export const priceLabel = (min: number | null) => (min == null ? 'Full' : `${bdt(min)}/h`);
