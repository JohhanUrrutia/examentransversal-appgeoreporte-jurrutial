import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../environments/environment';
import { ErrorApi, type ReporteDto } from '../models/api.model';
import type { Reporte } from '../models/reporte.model';

import { apiInterceptor } from './api.interceptor';
import { RedService } from './red.service';
import { ReportesApiService, aDto, aReporte } from './reportes-api.service';

const dto: ReporteDto = {
  id: '7',
  titulo: 'Bache en Av. Colón',
  descripcion: 'Bache profundo',
  categoria: 'bache',
  prioridad: 'alta',
  estado: 'revision',
  foto: null,
  latitud: -53.16,
  longitud: -70.91,
  precision: 6,
  direccion: 'Avenida Colón 820',
  temperatura: 6.4,
  clima: 'Nublado',
  creadoEn: '2026-12-15T10:00:00.000Z',
  actualizadoEn: '2026-12-15T11:00:00.000Z',
};

describe('Mapeo de DTOs', () => {
  it('convierte el JSON de la API al modelo de la app', () => {
    const reporte = aReporte(dto);
    expect(reporte).toMatchObject({
      id: '7',
      estado: 'revision',
      ubicacion: { latitud: -53.16, longitud: -70.91, precision: 6 },
      entorno: { direccion: 'Avenida Colón 820', temperatura: 6.4, clima: 'Nublado' },
      sincronizado: true,
    });
    expect(reporte.creadoEn).toBe(Date.parse(dto.creadoEn));
  });

  it('usa valores seguros cuando el JSON viene incompleto', () => {
    const reporte = aReporte({ id: 3, categoria: 'x', estado: '?', foto: 'http://x' } as unknown as ReporteDto);
    expect(reporte).toMatchObject({ id: '3', titulo: 'Sin título', categoria: 'otro', prioridad: 'media' });
    expect(reporte.estado).toBe('pendiente');
    expect(reporte.foto).toBeUndefined();
    expect(reporte.ubicacion).toBeUndefined();
  });

  it('convierte el modelo al DTO sin el id', () => {
    const resultado = aDto(aReporte(dto));
    expect(resultado).not.toHaveProperty('id');
    expect(resultado).toMatchObject({ latitud: -53.16, direccion: 'Avenida Colón 820', creadoEn: dto.creadoEn });
  });
});

describe('ReportesApiService', () => {
  let api: ReportesApiService;
  let http: HttpTestingController;
  const url = 'https://demo.mockapi.io/api/v1/reportes';
  const reporte: Reporte = { ...aReporte(dto), sincronizado: false };

  beforeEach(() => {
    vi.useFakeTimers();
    environment.apiUrl = 'https://demo.mockapi.io/api/v1';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: RedService, useValue: { latencia: { set: vi.fn() } } },
      ],
    });
    api = TestBed.inject(ReportesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.apiUrl = '';
    vi.useRealTimers();
    http.verify();
  });

  it('lista los reportes (GET)', async () => {
    const promesa = api.listar();
    const solicitud = http.expectOne(url);
    expect(solicitud.request.headers.get('Accept')).toBe('application/json');
    solicitud.flush([dto]);
    await expect(promesa).resolves.toHaveLength(1);
  });

  it('crea un reporte (POST) sin reintentar', async () => {
    const promesa = api.crear(reporte);
    const solicitud = http.expectOne({ method: 'POST', url });
    expect(solicitud.request.body.titulo).toBe(dto.titulo);
    solicitud.flush({ ...dto, id: '99' }, { status: 201, statusText: 'Created' });
    await expect(promesa).resolves.toMatchObject({ id: '99' });
  });

  it('actualiza el estado (PUT)', async () => {
    const promesa = api.actualizar({ ...reporte, estado: 'resuelto' });
    const solicitud = http.expectOne({ method: 'PUT', url: `${url}/7` });
    expect(solicitud.request.body.estado).toBe('resuelto');
    solicitud.flush({ ...dto, estado: 'resuelto' });
    await expect(promesa).resolves.toMatchObject({ estado: 'resuelto' });
  });

  it('elimina (DELETE) y considera 404 como ya eliminado', async () => {
    const promesa = api.eliminar('7');
    http.expectOne({ method: 'DELETE', url: `${url}/7` }).flush('Not found', { status: 404, statusText: 'Not Found' });
    await expect(promesa).resolves.toBeUndefined();
  });

  it('informa un error 4xx sin reintentar', async () => {
    const promesa = api.actualizar(reporte);
    http.expectOne(`${url}/7`).flush('Bad', { status: 400, statusText: 'Bad Request' });
    await expect(promesa).rejects.toEqual(new ErrorApi('Los datos enviados no son válidos', 400));
  });

  it('reintenta ante un error 5xx y luego informa el error', async () => {
    const promesa = api.listar();
    promesa.catch(() => undefined);
    http.expectOne(url).flush('Error', { status: 503, statusText: 'Unavailable' });
    await vi.advanceTimersByTimeAsync(400);
    http.expectOne(url).flush('Error', { status: 503, statusText: 'Unavailable' });
    await vi.advanceTimersByTimeAsync(800);
    http.expectOne(url).flush('Error', { status: 503, statusText: 'Unavailable' });
    await expect(promesa).rejects.toMatchObject({ estado: 503 });
  });

  it('se recupera si el reintento tiene éxito', async () => {
    const promesa = api.listar();
    http.expectOne(url).flush('Error', { status: 500, statusText: 'Error' });
    await vi.advanceTimersByTimeAsync(400);
    http.expectOne(url).flush([dto]);
    await expect(promesa).resolves.toHaveLength(1);
  });

  it('corta la solicitud si supera el tiempo máximo', async () => {
    const promesa = api.crear(reporte);
    promesa.catch(() => undefined);
    const solicitud = http.expectOne(url);
    await vi.advanceTimersByTimeAsync(10001);
    expect(solicitud.cancelled).toBe(true);
    await expect(promesa).rejects.toMatchObject({ estado: 408 });
  });
});
