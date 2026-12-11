import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PremiumService } from '../../../core/services/main/premium/premium.service';
import { MainWidget } from './main-widget';

describe('MainWidget premium offer', () => {
  const offerShown = (planCode?: string) => {
    TestBed.configureTestingModule({
      imports: [MainWidget],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PremiumService, useValue: { overview: () => of({ current: planCode ? { planCode } : undefined }) } },
      ],
    });
    const fixture = TestBed.createComponent(MainWidget);
    fixture.detectChanges();
    return !!fixture.nativeElement.querySelector('.premium-card');
  };

  it('is shown on the free plan', () => expect(offerShown()).toBeTrue());
  it('is hidden for Pro', () => expect(offerShown('PRO')).toBeFalse());
  it('is hidden for Suite', () => expect(offerShown('SUITE')).toBeFalse());
});
