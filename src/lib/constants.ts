export const PROPERTY_CATEGORIES = [
  "Residential Lands",
  "Open Plots",
  "Apartments",
  "Flats",
  "Villas",
  "Residential Ventures",
  "Commercial Properties",
  "Agricultural Lands",
] as const;

export type PropertyCategory = (typeof PROPERTY_CATEGORIES)[number];
