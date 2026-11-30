import { describe, expect, it } from 'vitest';
import { ageOn, formatBirthDate, formatPhone, maskPhone, telLink, whatsappLink } from './students';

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

describe('maskPhone', () => {
  it('formats partial input progressively', () => {
    expect(maskPhone('5')).toBe('(5');
    expect(maskPhone('51')).toBe('(51');
    expect(maskPhone('519')).toBe('(51) 9');
    expect(maskPhone('519876')).toBe('(51) 9876');
    expect(maskPhone('5198765')).toBe('(51) 9876-5');
  });

  it('formats landline and mobile numbers', () => {
    expect(maskPhone('5198765432')).toBe('(51) 9876-5432');
    expect(maskPhone('51998765432')).toBe('(51) 99876-5432');
  });

  it('drops a pasted +55 country code', () => {
    expect(maskPhone('+55 51 99876-5432')).toBe('(51) 99876-5432');
    expect(maskPhone('+55 (51) 3333-4444')).toBe('(51) 3333-4444');
  });

  it('keeps 55 as a DDD', () => {
    expect(maskPhone('55998765432')).toBe('(55) 99876-5432');
  });

  it('ignores letters and digits past the limit', () => {
    expect(maskPhone('51a9b98765432999')).toBe('(51) 99876-5432');
  });

  it('is empty without digits', () => {
    expect(maskPhone('')).toBe('');
    expect(maskPhone('abc')).toBe('');
  });
});
