import { describe, expect, it } from 'vitest';
import { ageOn, formatBirthDate, formatPhone, telLink, whatsappLink } from './students';

describe('ageOn', () => {
  const today = new Date(2026, 10, 30);

  it('counts full years', () => {
    expect(ageOn('1990-05-20', today)).toBe(36);
  });

  it('does not count the year before the birthday', () => {
    expect(ageOn('1990-12-01', today)).toBe(35);
    expect(ageOn('1990-11-30', today)).toBe(36);
  });

  it('is 0 for a baby born today', () => {
    expect(ageOn('2026-11-30', today)).toBe(0);
  });
});

describe('phone links', () => {
  it('builds tel and WhatsApp links with the Brazil country code', () => {
    expect(telLink('51998765432')).toBe('tel:+5551998765432');
    expect(whatsappLink('51998765432')).toBe('https://wa.me/5551998765432');
  });

  it('formats mobile and landline numbers', () => {
    expect(formatPhone('51998765432')).toBe('(51) 99876-5432');
    expect(formatPhone('5133334444')).toBe('(51) 3333-4444');
  });
});

describe('formatBirthDate', () => {
  it('shows the date as dd/mm/yyyy', () => {
    expect(formatBirthDate('1990-05-20')).toBe('20/05/1990');
  });
});
