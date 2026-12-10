export type Nation = 'USSR'|'Germany'|'USA'|'Britain'|'France'|'Italy'|'Japan'|'Finland'|'AxisMinor'|'AlliedMinor'|'Other';

export const DEFAULT_ELR: Record<Nation, number> = {
  Japan: 10, Germany: 9, Britain: 9, Finland: 9, USSR: 8, USA: 8, France: 8,
  AlliedMinor: 7, Italy: 6, AxisMinor: 6, Other: 6,
};
/** Published-scenario ELR + 6, capped at 10. */
export const retroElr = (published: number) => Math.min(10, published + 6);

export type ElrEffect =
  | { type: 'none' } | { type: 'reduce' }
  | { type: 'berserkAll' } | { type: 'berserkOne' }
  | { type: 'surrenderAll' } | { type: 'surrenderOne' };

/** Special results take precedence over the plain ELR failure (they occur on very low rolls). */
export function elrCheck(dr: number, nation: Nation, elr: number): ElrEffect {
  if (nation === 'USSR') { if (dr === 2) return { type: 'berserkAll' }; if (dr === 3) return { type: 'berserkOne' }; }
  if (nation === 'Japan') { if (dr <= 3) return { type: 'berserkAll' }; if (dr === 4) return { type: 'berserkOne' }; }
  if (nation === 'Italy' || nation === 'AxisMinor') {
    if (dr === 2) return { type: 'surrenderAll' }; if (dr === 3) return { type: 'surrenderOne' };
  }
  return dr > elr ? { type: 'reduce' } : { type: 'none' };
}
