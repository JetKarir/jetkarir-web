import { TestBed } from '@angular/core/testing';
import { AdBox, newAd } from './ad-box';

describe('AdBox', () => {
  it('keeps the days and ages within bounds', () => {
    const fixture = TestBed.createComponent(AdBox);
    const ad = newAd();
    fixture.componentRef.setInput('ad', ad);
    fixture.componentRef.setInput('config', { available: true, pricePerDay: 20000, maxDays: 30 });
    const box = fixture.componentInstance;
    box.days(-10);
    expect(ad.days).toBe(1);
    box.days(50);
    expect(ad.days).toBe(30);
    const input = document.createElement('input');
    input.value = '60';
    box.setAge('ageMin', { target: input } as unknown as Event);
    expect(ad.ageMin).toBe(45);
    expect(input.value).toBe('45');
  });
});
