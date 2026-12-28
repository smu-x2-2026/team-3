export const formatDays = (n: number) => (n <= 1 ? "당일치기" : `${n - 1}박 ${n}일`);
export const formatKm = (km: number) => (km < 0.1 ? "100m 안" : km < 1 ? `약 ${Math.round(km * 10) * 100}m` : `약 ${km.toFixed(1)}km`);
export const DAY_COLORS = ["#0A482F", "#1D4ED8", "#B45309", "#7C3AED", "#BE123C", "#0F766E", "#334155"];
