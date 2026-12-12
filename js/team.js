export const activeTeam = new URLSearchParams(globalThis.location?.search).get('team') === 'chuo' ? 'chuo' : 'waseda';
export const isChuo = activeTeam === 'chuo';
