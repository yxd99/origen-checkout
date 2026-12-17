const TIME_ZONE = 'America/Bogota';

const day = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const time = new Intl.DateTimeFormat('es-CO', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: TIME_ZONE,
});

export const formatDateTime = (iso: string): string => {
  const date = new Date(iso);
  return `${day.format(date)} · ${time.format(date)}`.replace(/\s/gu, ' ');
};
