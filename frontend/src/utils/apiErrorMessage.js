export default function apiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (typeof data === 'string') return data;
  if (!data || typeof data !== 'object') return fallback;

  const detail = data.detail || data.error;
  if (detail) {
    return Array.isArray(detail) ? detail.join(' ') : String(detail);
  }

  const messages = Object.entries(data)
    .map(([field, value]) => {
      const text = Array.isArray(value)
        ? value.map((item) => String(item)).join(' ')
        : typeof value === 'string' ? value : '';
      return text ? `${field}: ${text}` : '';
    })
    .filter(Boolean);
  return messages.length ? messages.join(' ') : fallback;
}
