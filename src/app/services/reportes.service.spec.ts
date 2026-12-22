import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { preferenciasEnMemoria } from '../../testing/dobles';
import type { DatosReporte, Reporte } from '../models/reporte.model';

import { PREFERENCIAS, RED } from './plugins';
import { RedService } from './red.service';
import { ReportesApiService } from './reportes-api.service';
import { ReportesService, SIN_API } from './reportes.service';
import { UbicacionApiService } from './ubicacion-api.service';

const datos: DatosReporte = {
  titulo: 'Luminaria apagada',
  descripcion: 'Poste sin luz hace tres días',
  categoria: 'luminaria',
  prioridad: 'media',
  ubicacion: { latitud: -53.16, longitud: -70.91, precision: 8 },
};

const remoto = (id: string, extra: Partial<Reporte> = {}): Reporte => ({
  ...datos,
  id,
  estado: 'pendiente',
  creadoEn: 1,
  actualizadoEn: 1,
  sincronizado: true,
  ...extra,
});

describe('ReportesService', () => {
  let servicio: ReportesService;
  let almacen: ReturnType<typeof preferenciasEnMemoria>;
  let red: RedService;
  let conectado = true;
  const api = {
    configurada: true,
    listar: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
  };
  const ubicacionApi = { enriquecer: vi.fn() };

  beforeEach(() => {
    conectado = true;
    api.configurada = true;
    api.listar.mockReset().mockResolvedValue([]);
    api.crear.mockReset().mockImplementation(async (r: Reporte) => ({ ...r, id: 'r-1', sincronizado: true }));
    api.actualizar.mockReset().mockImplementation(async (r: Reporte) => ({ ...r, sincronizado: true }));
    api.eliminar.mockReset().mockResolvedValue(undefined);
    ubicacionApi.enriquecer.mockReset().mockReturnValue(of({ direccion: 'Calle Bories 100' }));
    almacen = preferenciasEnMemoria();
    TestBed.configureTestingModule({
      providers: [
        { provide: ReportesApiService, useValue: api },
        { provide: UbicacionApiService, useValue: ubicacionApi },
        { provide: PREFERENCIAS, useValue: almacen.plugin },
        {
          provide: RED,
          useValue: {
            getStatus: async () => ({ connected: conectado, connectionType: 'wifi' }),
            addListener: async () => ({ remove: async () => undefined }),
          },
        },
      ],
    });
    servicio = TestBed.inject(ReportesService);
    red = TestBed.inject(RedService);
  });

  it('muestra de inmediato los reportes guardados en caché', async () => {
    almacen.datos.set('reportes', JSON.stringify([remoto('5')]));
    api.listar.mockReturnValue(new Promise(() => undefined));
    await servicio.iniciar();
    expect(servicio.cargando()).toBe(false);
    expect(servicio.reportes()[0].id).toBe('5');
  });

  it('guarda en cola los reportes creados sin conexión', async () => {
    red.enLinea.set(false);
    const reporte = await servicio.crear(datos);
    expect(reporte.id).toMatch(/^local-/);
    expect(reporte.estado).toBe('pendiente');
    expect(servicio.pendientes()).toBe(1);
    expect(api.crear).not.toHaveBeenCalled();
    expect(JSON.parse(almacen.datos.get('reportes')!)).toHaveLength(1);
  });

  it('sincroniza la cola al recuperar la conexión y enriquece con la ubicación', async () => {
    red.enLinea.set(false);
    const local = await servicio.crear(datos);
    red.enLinea.set(true);
    api.listar.mockResolvedValue([remoto('r-1', { entorno: { direccion: 'Calle Bories 100' } })]);
    await expect(servicio.sincronizar()).resolves.toBe(true);
    expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ entorno: { direccion: 'Calle Bories 100' } }));
    expect(servicio.pendientes()).toBe(0);
    expect(servicio.obtener(local.id)?.id).toBe('r-1');
  });

  it('elimina en el servidor los reportes borrados sin conexión', async () => {
    almacen.datos.set('reportes', JSON.stringify([remoto('8')]));
    conectado = false;
    await servicio.iniciar();
    await servicio.eliminar('8');
    expect(servicio.reportes()).toHaveLength(0);
    expect(servicio.pendientes()).toBe(1);
    red.enLinea.set(true);
    await servicio.sincronizar();
    expect(api.eliminar).toHaveBeenCalledWith('8');
    expect(servicio.pendientes()).toBe(0);
  });

  it('cambia el estado y lo envía con PUT', async () => {
    almacen.datos.set('reportes', JSON.stringify([remoto('9')]));
    conectado = false;
    await servicio.iniciar();
    await servicio.cambiarEstado('9', 'resuelto');
    red.enLinea.set(true);
    api.listar.mockResolvedValue([remoto('9', { estado: 'resuelto' })]);
    await servicio.sincronizar();
    expect(api.actualizar).toHaveBeenCalledWith(expect.objectContaining({ id: '9', estado: 'resuelto' }));
    expect(servicio.obtener('9')?.estado).toBe('resuelto');
  });

  it('mantiene los cambios locales si el servidor falla', async () => {
    api.crear.mockRejectedValue(new Error('500'));
    await servicio.crear(datos);
    await expect(servicio.sincronizar()).resolves.toBe(false);
    expect(servicio.pendientes()).toBe(1);
    expect(servicio.error()).toBe('No se pudo sincronizar');
  });

  it('avisa si la API no está configurada', async () => {
    api.configurada = false;
    await expect(servicio.sincronizar()).resolves.toBe(false);
    expect(servicio.error()).toBe(SIN_API);
  });
});
