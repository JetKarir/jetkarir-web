import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PremiumPage } from './premium';
import { PremiumService } from '../../../core/services/main/premium/premium.service';

const plan = (code: string, price: number) => ({ code, name: code, price, priceUsdCents: 0, periodNote: '/ bulan', summary: '', featured: false, features: [] });
const overview = {
  available: true,
  plans: [plan('FREE', 0), plan('PRO', 60000), plan('SUITE', 600000)],
  comparison: [{ label: 'AI Auto-Apply', free: false, pro: true, suite: true }],
  pending: [],
};

describe('PremiumPage', () => {
  it('asks for consent before paying, with the chosen method', () => {
    const api = jasmine.createSpyObj<PremiumService>('PremiumService', ['overview', 'buy', 'sync']);
    api.overview.and.returnValue(of(overview));
    api.buy.and.returnValue(of({ id: '1', planCode: 'PRO', amount: 60000, status: 'PENDING' }));
    TestBed.configureTestingModule({ imports: [PremiumPage], providers: [provideRouter([]), { provide: PremiumService, useValue: api }] });
    const fixture = TestBed.createComponent(PremiumPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(1);

    page.choose(overview.plans[1]);
    page.method.set('CARD');
    page.pay(overview.plans[1]);
    expect(api.buy).not.toHaveBeenCalled();

    page.agreed.set(true);
    page.pay(overview.plans[1]);
    expect(api.buy).toHaveBeenCalledWith('PRO', 'CARD');
  });
});
