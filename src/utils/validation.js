/**
 * validation.js — Validación y sanitización de inputs.
 * Usado en formularios del cliente y del administrador.
 */

// ─── Sanitización ──────────────────────────────────────────────────────────

/** Elimina caracteres HTML peligrosos para prevenir XSS. */
export const sanitizeText = (str) =>
  String(str ?? '')
    .trim()
    .replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#x27;' }[c]));

/** Normaliza espacios múltiples. */
export const cleanText = (str) =>
  sanitizeText(str).replace(/\s+/g, ' ');

// ─── Validadores individuales ──────────────────────────────────────────────

export const isValidName = (v) =>
  typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= 120;

export const isValidPhone = (v) => {
  const digits = String(v ?? '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 20;
};

export const isValidAmount = (v) => {
  const n = Number(v);
  return !isNaN(n) && n > 0 && n <= 99_999_999;
};

export const isValidDate = (v) => {
  if (!v) return false;
  const d = new Date(v + 'T00:00:00');
  return !isNaN(d.getTime());
};

export const isValidTime = (v) =>
  /^\d{2}:\d{2}$/.test(v ?? '');

export const isValidPaymentMethod = (v) =>
  ['transfer', 'cash'].includes(v);

// ─── Validadores de formulario completos ──────────────────────────────────

/** Valida el formulario de reserva del cliente. Retorna mensaje de error o ''. */
export const validateBookingForm = ({ name, phone, payment }) => {
  if (!isValidName(name))         return 'Por favor ingresá tu nombre completo (mínimo 2 caracteres).';
  if (!isValidPhone(phone))       return 'El teléfono debe tener al menos 7 dígitos.';
  if (!isValidPaymentMethod(payment)) return 'Seleccioná un método de pago.';
  return '';
};

/** Valida un ingreso manual. */
export const validateIngreso = ({ concept, amount, date }) => {
  if (!concept?.trim())    return 'El concepto es obligatorio.';
  if (concept.trim().length > 200) return 'El concepto no puede superar los 200 caracteres.';
  if (!isValidAmount(amount)) return 'Ingresá un monto válido mayor a 0.';
  if (!isValidDate(date))  return 'La fecha no es válida.';
  return '';
};

/** Valida un gasto. */
export const validateGasto = ({ category, concept, amount, date }) => {
  if (!category)           return 'Seleccioná una categoría.';
  if (!concept?.trim())    return 'El concepto es obligatorio.';
  if (concept.trim().length > 200) return 'El concepto no puede superar los 200 caracteres.';
  if (!isValidAmount(amount)) return 'Ingresá un monto válido mayor a 0.';
  if (!isValidDate(date))  return 'La fecha no es válida.';
  return '';
};

/** Sanitiza un objeto de reserva antes de guardarlo. */
export const sanitizeBooking = (b) => ({
  ...b,
  clientName:  cleanText(b.clientName),
  clientPhone: String(b.clientPhone ?? '').trim().slice(0, 30),
  time:        String(b.time ?? '').trim(),
  date:        String(b.date ?? '').trim(),
});

/** Sanitiza un ingreso manual. */
export const sanitizeIngreso = (i) => ({
  ...i,
  concept: cleanText(i.concept).slice(0, 200),
  note:    cleanText(i.note ?? '').slice(0, 500),
  amount:  Math.abs(Number(i.amount)),
});

/** Sanitiza un gasto. */
export const sanitizeGasto = (g) => ({
  ...g,
  concept: cleanText(g.concept).slice(0, 200),
  note:    cleanText(g.note ?? '').slice(0, 500),
  amount:  Math.abs(Number(g.amount)),
});
