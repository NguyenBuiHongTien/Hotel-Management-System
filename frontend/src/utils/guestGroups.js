export function normalizeGuestPhone(value = '') {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.startsWith('84') && digits.length >= 10 ? `0${digits.slice(2)}` : digits;
}

export function groupGuestsByPhone(guests) {
  const groups = new Map();
  for (const guest of guests) {
    const phone = normalizeGuestPhone(guest.phoneNumber);
    const key = phone ? `phone:${phone}` : `guest:${guest._id}`;
    if (!groups.has(key)) groups.set(key, { key, phone, guests: [] });
    groups.get(key).guests.push(guest);
  }
  return [...groups.values()];
}
