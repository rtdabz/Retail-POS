import type { Product } from '../types/pos';

export const riceWeights = [1, 2, 5, 10, 25, 50];

export function ricePackaging(kg: number) {
  const unit = kg >= 25 ? 'sack' : 'pack';
  return { retailUnit: unit, wholesaleUnit: unit, sackWeightKg: 1, packSize: kg + ' kg ' + unit };
}

export function isLooseRice(p: Product) {
  return p.category === 'Rice' && p.retailUnit === 'kg' && !p.looseRiceId;
}

export function canRepack(from: Product, to: Product) {
  return from.id !== to.id && [from, to].every(p =>
    p.active && !p.archivedAt && p.category === 'Rice' && (isLooseRice(p) || p.looseRiceId)) &&
    (from.looseRiceId ?? from.id) === (to.looseRiceId ?? to.id);
}

export function repackAmounts(from: Product, to: Product, kg: number) {
  if (!canRepack(from, to)) throw new Error('Choose two active SKUs of the same rice.');
  const deduct = kg / (from.netWeightKg ?? 1);
  const add = kg / (to.netWeightKg ?? 1);
  if (kg <= 0 || !Number.isSafeInteger(kg) || !Number.isInteger(deduct) || !Number.isInteger(add)) {
    throw new Error('Enter a weight that makes whole packs on both sides.');
  }
  if (deduct > from.stockKg) throw new Error('Insufficient stock for repacking.');
  return { deduct, add };
}
