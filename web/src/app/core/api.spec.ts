import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CRYPT } from '../testing/samples';
import { Api } from './api';

describe('Api', () => {
  it('saves only what changes on a map, with the version it was read at', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const saved = TestBed.inject(Api).saveMap('crypt', 3, CRYPT);
    const call = TestBed.inject(HttpTestingController).expectOne('/api/maps/crypt/state');
    expect(call.request.method).toBe('PUT');
    const { ground, things, pawns, marks, fight, fog } = CRYPT;
    const heroes: never[] = [];
    expect(call.request.body).toEqual({
      version: 3,
      ground,
      things,
      pawns,
      marks,
      fight,
      fog,
      heroes,
    });
    call.flush({ version: 4 });
    expect(await saved).toEqual({ version: 4 });
  });
});
