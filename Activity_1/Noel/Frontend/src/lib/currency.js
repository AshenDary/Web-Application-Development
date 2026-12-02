const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const toCentavos = (value) => Math.round((Number(value) || 0) * 100);
export const formatPeso = (value) => peso.format(Number(value) || 0);
