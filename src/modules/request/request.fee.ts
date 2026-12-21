export const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
export const roundWeight = roundMoney;

export interface PricedItem {
  pricePerKg: number;
  weightKg: number;
}

/** Fee = Σ (weight × saved price per kg). Each line is rounded to paisa so lines add up to the total. */
export const calculateFee = (items: PricedItem[]): number =>
  roundMoney(items.reduce((sum, item) => sum + roundMoney(item.weightKg * item.pricePerKg), 0));
