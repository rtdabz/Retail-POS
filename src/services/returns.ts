import type { PosTransaction } from '../types/pos';
import { roundCurrency, roundKg } from '../utils/unitConversion.ts';
import { allowsFractions } from '../data/units.ts';

// Preserve the receipt. Allocate discounts and tax proportionally, rounding the
// remaining balance so that the final reversal always consumes the last cent.
export function remainingSale(tx: PosTransaction): PosTransaction {
  if (!tx.returns?.length) return tx;
  const lines = tx.lines.map((line,i) => {
    const returned = tx.returns!.reduce((n,r)=>n+r.quantities[i],0);
    const quantity = roundKg(line.quantity-returned);
    const fraction = quantity/line.quantity;
    return {...line,quantity,weightKg:roundKg(line.weightKg*fraction),lineTotal:roundCurrency(line.lineTotal*fraction)};
  });
  const subtotal = roundCurrency(lines.reduce((n,l)=>n+l.lineTotal,0));
  const amount = tx.subtotal ? roundCurrency(tx.amount*subtotal/tx.subtotal) : 0;
  const totalWeightKg = lines.reduce((n,l)=>n+(l.baseUnit==='g' ? l.weightKg/1000 :
    !l.baseUnit || l.baseUnit==='kg' ? l.weightKg : 0),0);
  return {...tx,lines,subtotal,amount,totalWeightKg:roundKg(totalWeightKg)};
}

export function planReturn(tx: PosTransaction, requested?: number[]) {
  const before = remainingSale(tx);
  const quantities = requested === undefined ? before.lines.map(l=>l.quantity) : requested;
  if (!Array.isArray(quantities) || quantities.length!==tx.lines.length || !quantities.some(q=>q>0) ||
      quantities.some((q,i)=>{
        const line = before.lines[i];
        return !Number.isFinite(q) || q<0 || q!==roundKg(q) || q>line.quantity ||
          ((line.sellingType==='Wholesale' || !allowsFractions(line.sellingUnit)) && !Number.isInteger(q));
      })) throw new Error('Check return quantities against the remaining sale.');
  const entry = {quantities,amount:0,at:new Date().toISOString()};
  const returns = [...(tx.returns ?? []),entry];
  const after = remainingSale({...tx,returns});
  const full = after.lines.every(l=>l.quantity===0);
  const amount = roundCurrency(before.amount-after.amount);
  if (!Number.isFinite(amount) || amount<0 || amount>before.amount || (full && after.amount!==0)) {
    throw new Error('Cannot reconcile this receipt.');
  }
  entry.amount = amount;
  const lines = before.lines.map((line,i)=>({
    ...line,quantity:quantities[i],weightKg:roundKg(line.weightKg-after.lines[i].weightKg),
    lineTotal:roundCurrency(line.lineTotal-after.lines[i].lineTotal),
  })).filter(l=>l.quantity>0);
  if (lines.some(l=>l.weightKg<=0)) throw new Error('Invalid return conversion.');
  return {amount,full,returns,lines};
}
