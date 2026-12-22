import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { UbicacionApiService, describirClima, formatearDireccion } from './ubicacion-api.service';

describe('UbicacionApiService', () => {
  let api: UbicacionApiService;
  let http: HttpTestingController;
  const ubicacion = { latitud: -53.16, longitud: -70.91, precision: 5 };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(UbicacionApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('arma una dirección legible con calle, sector y comuna', () => {
    expect(
      formatearDireccion({
        address: { road: 'Avenida Colón', house_number: '820', suburb: 'Centro', city: 'Punta Arenas' },
      }),
    ).toBe('Avenida Colón 820, Centro, Punta Arenas');
    expect(formatearDireccion({ display_name: 'Lugar sin calle' })).toBe('Lugar sin calle');
  });

  it('describe el clima según el código de Open-Meteo', () => {
    expect(describirClima(0)).toBe('Despejado');
    expect(describirClima(3)).toBe('Nublado');
    expect(describirClima(63)).toBe('Lluvia');
    expect(describirClima(95)).toBe('Tormenta');
  });

  it('combina la dirección de Nominatim y el clima de Open-Meteo', async () => {
    const promesa = firstValueFrom(api.enriquecer(ubicacion));
    const nominatim = http.expectOne((r) => r.url.includes('nominatim'));
    expect(nominatim.request.params.get('lat')).toBe('-53.16');
    nominatim.flush({ address: { road: 'Calle Bories', city: 'Punta Arenas' } });
    http.expectOne((r) => r.url.includes('open-meteo')).flush({ current: { temperature_2m: 4.5, weather_code: 61 } });
    await expect(promesa).resolves.toEqual({
      direccion: 'Calle Bories, Punta Arenas',
      temperatura: 4.5,
      clima: 'Lluvia',
    });
  });

  it('entrega lo que pudo obtener si una API falla', async () => {
    const promesa = firstValueFrom(api.enriquecer(ubicacion));
    http.expectOne((r) => r.url.includes('nominatim')).flush('error', { status: 500, statusText: 'Error' });
    http.expectOne((r) => r.url.includes('open-meteo')).flush({ current: { temperature_2m: 2 } });
    await expect(promesa).resolves.toEqual({ temperatura: 2, clima: undefined });
  });
});
