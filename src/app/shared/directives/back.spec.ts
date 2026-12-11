import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Back } from './back';

@Component({ imports: [Back], template: `<a appBack="/teams">back</a>` })
class Host {}

describe('Back', () => {
  const click = (navigationId: number, fromBack = false) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const location = TestBed.inject(Location);
    spyOn(location, 'getState').and.returnValue({ navigationId, fromBack });
    const back = spyOn(location, 'back');
    const go = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toBe('/teams');
    link.click();
    return { back, go };
  };

  it('returns to where the page was opened from', () => {
    const { back, go } = click(3);
    expect(back).toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });

  it('goes to the page above when opened straight from a link', () => {
    const { back, go } = click(1);
    expect(back).not.toHaveBeenCalled();
    expect(go).toHaveBeenCalledWith('/teams', { replaceUrl: true, state: { fromBack: true } });
  });

  it('does not return down to the page whose back button led here', () => {
    const { back, go } = click(2, true);
    expect(back).not.toHaveBeenCalled();
    expect(go).toHaveBeenCalled();
  });
});
