import data from '../data/catalog.json';
import type { Catalog, SeriesDef, SquishyDef } from './types';

export const CATALOG = data as Catalog;
const byId = new Map(CATALOG.squishies.map(s => [s.id, s]));

export const getSquishy = (id: string): SquishyDef | undefined => byId.get(id);
export const getSeries = (id: string): SeriesDef | undefined => CATALOG.series.find(s => s.id === id);
export const seriesItems = (seriesId: string, cat: Catalog = CATALOG): SquishyDef[] =>
  cat.squishies.filter(s => s.series === seriesId);
