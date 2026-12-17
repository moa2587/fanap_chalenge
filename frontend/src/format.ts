const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR');

const CATEGORY_LABELS: Record<string, string> = {
  delivery: 'ارسال و تحویل',
  payment: 'پرداخت',
  refund: 'بازگشت وجه',
  product_quality: 'کیفیت کالا',
  account: 'حساب کاربری',
  other: 'سایر',
};

const CHANNEL_LABELS: Record<string, string> = {
  app: 'اپلیکیشن',
  chat: 'گفت‌وگو',
  email: 'ایمیل',
  instagram: 'اینستاگرام',
  telegram: 'تلگرام',
  web: 'وب‌سایت',
  web_form: 'فرم وب',
};

export function formatNumber(value: number): string {
  return NUMBER_FORMATTER.format(value);
}

export function formatPercent(part: number, total: number): string {
  if (!total) return '۰٫۰٪';
  const percentage = new Intl.NumberFormat('fa-IR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format((part / total) * 100);
  return `${percentage}٪`;
}

export function formatCategory(cat: string): string {
  return CATEGORY_LABELS[cat] ?? cat;
}

export function formatChannel(channel: string): string {
  return CHANNEL_LABELS[channel.toLowerCase()] ?? channel;
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Tehran',
  }).format(date);
}

export function formatBusinessTime(minutes: number): string {
  const absoluteMinutes = Math.abs(minutes);
  const hours = Math.floor(absoluteMinutes / 60);
  const remainder = absoluteMinutes % 60;
  if (hours === 0) return `${formatNumber(remainder)} دقیقه`;
  if (remainder === 0) return `${formatNumber(hours)} ساعت`;
  return `${formatNumber(hours)} ساعت و ${formatNumber(remainder)} دقیقه`;
}
