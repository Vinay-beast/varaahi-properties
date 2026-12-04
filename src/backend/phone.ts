export function internationalPhone(value: string): string | undefined {
 const phone = value.trim();
 if (!/^\+?[0-9 ()-]{8,24}$/.test(phone)) return;
 const digits = phone.replace(/\D/g, '');
 if (/^[1-9]\d{9}$/.test(digits) && !phone.startsWith('+')) return '91' + digits;
 if (phone.startsWith('+') ? /^[1-9]\d{7,14}$/.test(digits) : /^[1-9]\d{10,14}$/.test(digits)) return digits;
}
