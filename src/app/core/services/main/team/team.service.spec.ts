import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TeamService } from './team.service';

describe('TeamService', () => {
  let service: TeamService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TeamService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('searches teams with the query', () => {
    let result: unknown;
    service.search('nex').subscribe((r) => (result = r));
    const req = http.expectOne((r) => r.url.endsWith('/api/v1/teams') && r.params.get('q') === 'nex');
    req.flush({ data: { teams: [{ id: '1', username: 'nextech' }] } });
    expect(result).toEqual([{ id: '1', username: 'nextech' }] as never);
  });

  it('escapes the username in the path', () => {
    service.get('a b').subscribe();
    http.expectOne((r) => r.url.endsWith('/api/v1/teams/a%20b')).flush({ data: {} });
  });

  it('reads username availability', () => {
    let available: boolean | undefined;
    service.usernameAvailable('nextech').subscribe((a) => (available = a));
    http.expectOne((r) => r.url.endsWith('/team-usernames/nextech/availability')).flush({ data: { available: true } });
    expect(available).toBe(true);
  });
});
