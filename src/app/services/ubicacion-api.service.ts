import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, catchError, forkJoin, map, of } from 'rxjs';

import { environment } from '../../environments/environment';
import type { NominatimDto, OpenMeteoDto } from '../models/api.model';
import type { Entorno, Ubicacion } from '../models/reporte.model';

const CLIMAS: [number, string][] = [
  [0, 'Despejado'],
  [2, 'Parcialmente nublado'],
  [3, 'Nublado'],
  [48, 'Niebla'],
  [57, 'Llovizna'],
  [67, 'Lluvia'],
  [77, 'Nieve'],
  [82, 'Chubascos'],
  [86, 'Chubascos de nieve'],
  [99, 'Tormenta'],
];

export function describirClima(codigo: number): string {
  return CLIMAS.find(([limite]) => codigo <= limite)?.[1] ?? 'Desconocido';
}

export function formatearDireccion(dto: NominatimDto): string | undefined {
  const d = dto.address ?? {};
  const calle = [d['road'] ?? d['pedestrian'] ?? d['footway'], d['house_number']].filter(Boolean).join(' ');
  const sector = d['suburb'] ?? d['neighbourhood'] ?? d['city_district'];
  const comuna = d['city'] ?? d['town'] ?? d['village'] ?? d['municipality'];
  const partes = [calle, sector, comuna].filter((p, i, lista) => p && lista.indexOf(p) === i);
  return partes.length ? partes.join(', ') : dto.display_name;
}

// Enriquecimiento por ubicación: dirección con Nominatim y clima con Open-Meteo
@Injectable({ providedIn: 'root' })
export class UbicacionApiService {
  private http = inject(HttpClient);

  // Consulta ambas APIs en paralelo; si una falla, se entrega lo que se pudo obtener
  enriquecer(ubicacion: Ubicacion): Observable<Entorno> {
    return forkJoin({ direccion: this.direccion(ubicacion), clima: this.clima(ubicacion) }).pipe(
      map(({ direccion, clima }) => ({ ...clima, ...(direccion ? { direccion } : {}) })),
    );
  }

  private direccion(u: Ubicacion): Observable<string | undefined> {
    return this.http
      .get<NominatimDto>(environment.nominatimUrl, {
        params: { format: 'jsonv2', lat: u.latitud, lon: u.longitud, zoom: 18, 'accept-language': 'es' },
      })
      .pipe(
        map(formatearDireccion),
        catchError(() => of(undefined)),
      );
  }

  private clima(u: Ubicacion): Observable<Pick<Entorno, 'temperatura' | 'clima'>> {
    return this.http
      .get<OpenMeteoDto>(environment.climaUrl, {
        params: { latitude: u.latitud, longitude: u.longitud, current: 'temperature_2m,weather_code' },
      })
      .pipe(
        map(({ current }) =>
          typeof current?.temperature_2m === 'number'
            ? {
                temperatura: current.temperature_2m,
                clima: current.weather_code !== undefined ? describirClima(current.weather_code) : undefined,
              }
            : {},
        ),
        catchError(() => of({})),
      );
  }
}
