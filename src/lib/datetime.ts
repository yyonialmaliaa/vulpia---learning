export const TIME_ZONE = "Asia/Jakarta";

const DAY = 86_400_000;
const WIB_OFFSET = 7 * 3_600_000;

export const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Tanggal kalender WIB, disimpan sebagai tengah malam UTC (sama seperti kolom @db.Date) */
export function wibDate(at: Date = new Date()) {
  const shifted = new Date(at.getTime() + WIB_OFFSET);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

export function wibHour(at: Date = new Date()) {
  return new Date(at.getTime() + WIB_OFFSET).getUTCHours();
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY);
}

/** Awal hari WIB sebagai waktu absolut */
export function startOfWibDay(date: Date) {
  return new Date(wibDate(date).getTime() - WIB_OFFSET);
}

/** Senin pada minggu yang sama, untuk tanggal kalender WIB */
export function startOfWeek(date: Date) {
  const weekday = date.getUTCDay();
  return addDays(date, weekday === 0 ? -6 : 1 - weekday);
}

export function daysBetween(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / DAY);
}

export function greeting(at: Date = new Date()) {
  const hour = wibHour(at);
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

const longDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: TIME_ZONE });
const weekdayDate = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const longDateOnly = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDateOnly = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const weekdayDateOnly = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** Untuk waktu absolut (kolom DateTime) */
export const formatDate = (date: Date) => longDate.format(date);
export const formatShortDate = (date: Date) => shortDate.format(date);
export const formatWeekdayDate = (date: Date) => weekdayDate.format(date);
export const formatTime = (date: Date) => time.format(date);
export const formatDateTime = (date: Date) => `${shortDate.format(date)}, ${time.format(date)}`;
/** "Sel 27 Okt · 07.00", untuk kartu yang sempit */
export const formatDayTime = (date: Date) =>
  `${DAY_NAMES[wibDate(date).getUTCDay()].slice(0, 3)} ${shortDate.format(date)} · ${time.format(date)}`;

/** Untuk tanggal kalender (kolom @db.Date) */
export const formatDay = (date: Date) => longDateOnly.format(date);
export const formatShortDay = (date: Date) => shortDateOnly.format(date);
export const formatWeekdayDay = (date: Date) => weekdayDateOnly.format(date);

export function formatDayRange(start: Date, end: Date) {
  if (start.getTime() === end.getTime()) return formatDay(start);
  return `${formatShortDay(start)} - ${formatDay(end)}`;
}

/** "Hari ini", "Besok", "3 hari lagi", "Lewat 2 hari" */
export function dueLabel(due: Date, now: Date = new Date()) {
  const diff = daysBetween(wibDate(now), wibDate(due));
  if (due < now) {
    if (diff === 0) return `Lewat, tadi ${formatTime(due)}`;
    return diff === -1 ? "Lewat sejak kemarin" : `Lewat ${-diff} hari`;
  }
  if (diff === 0) return `Hari ini, ${formatTime(due)}`;
  if (diff === 1) return `Besok, ${formatTime(due)}`;
  return `${diff} hari lagi`;
}

/** inline: untuk disisipkan di tengah kalimat ("dikirim kemarin") */
export function timeAgo(date: Date, now: Date = new Date(), inline = false) {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return inline ? "baru saja" : "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return inline ? "kemarin" : "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  return inline ? `pada ${formatShortDate(date)}` : formatShortDate(date);
}

/** Nilai input datetime-local (jam WIB) menjadi waktu absolut */
export function parseWibDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+07:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Waktu absolut untuk input datetime-local dalam jam WIB */
export function wibDateTimeInput(date: Date) {
  return new Date(date.getTime() + WIB_OFFSET).toISOString().slice(0, 16);
}
