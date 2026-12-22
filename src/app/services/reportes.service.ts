import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ErrorApi } from '../models/api.model';
import type { Categoria, DatosReporte, Estado, Reporte } from '../models/reporte.model';

import { AlmacenamientoOfflineService } from './almacenamiento-offline.service';
import { RedService } from './red.service';
import { ReportesApiService } from './reportes-api.service';
import { UbicacionApiService } from './ubicacion-api.service';

export const SIN_API = 'Configura apiUrl en environment para sincronizar';

// Estado central de los reportes: caché local, cola offline y sincronización con la API
@Injectable({ providedIn: 'root' })
export class ReportesService {
  private almacenamiento = inject(AlmacenamientoOfflineService);
  private api = inject(ReportesApiService);
  private ubicacionApi = inject(UbicacionApiService);
  private red = inject(RedService);
  private iniciado = false;
  private alias = new Map<string, string>();

  readonly reportes = signal<Reporte[]>([]);
  readonly eliminaciones = signal<string[]>([]);
  readonly cargando = signal(true);
  readonly sincronizando = signal(false);
  readonly ultimaSincronizacion = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly filtroEstado = signal<Estado | 'todos'>('todos');
  readonly filtroCategoria = signal<Categoria | 'todas'>('todas');
  readonly pendientes = computed(
    () => this.reportes().filter((r) => !r.sincronizado).length + this.eliminaciones().length,
  );

  get apiConfigurada(): boolean {
    return this.api.configurada;
  }

  // Muestra de inmediato los reportes cacheados y luego sincroniza en segundo plano
  async iniciar(): Promise<void> {
    if (this.iniciado) {
      return;
    }
    this.iniciado = true;
    this.reportes.set(await this.almacenamiento.obtener<Reporte[]>('reportes', []));
    this.eliminaciones.set(await this.almacenamiento.obtener<string[]>('eliminaciones', []));
    this.ultimaSincronizacion.set(await this.almacenamiento.obtener<number | null>('ultimaSincronizacion', null));
    this.cargando.set(false);
    await this.red.iniciar();
    // Al volver internet se envía automáticamente la cola pendiente
    this.red.reconectado$.subscribe(() => void this.sincronizar());
    void this.sincronizar();
  }

  obtener(id: string): Reporte | undefined {
    const real = this.alias.get(id) ?? id;
    return this.reportes().find((r) => r.id === real);
  }

  // Los reportes nuevos usan un id local hasta que la API les asigna uno definitivo
  async crear(datos: DatosReporte): Promise<Reporte> {
    const ahora = Date.now();
    const reporte: Reporte = {
      ...datos,
      id: `local-${crypto.randomUUID()}`,
      estado: 'pendiente',
      creadoEn: ahora,
      actualizadoEn: ahora,
      sincronizado: false,
    };
    await this.guardar([reporte, ...this.reportes()]);
    void this.sincronizar();
    return reporte;
  }

  async editar(id: string, cambios: Partial<DatosReporte> & { estado?: Estado }): Promise<void> {
    const actual = this.obtener(id);
    if (!actual) {
      return;
    }
    const reporte: Reporte = { ...actual, ...cambios, actualizadoEn: Date.now(), sincronizado: false };
    await this.guardar(this.reportes().map((r) => (r.id === actual.id ? reporte : r)));
    void this.sincronizar();
  }

  cambiarEstado(id: string, estado: Estado): Promise<void> {
    return this.editar(id, { estado });
  }

  async eliminar(id: string): Promise<void> {
    const actual = this.obtener(id);
    if (!actual) {
      return;
    }
    if (!actual.id.startsWith('local-')) {
      this.eliminaciones.update((lista) => [...lista, actual.id]);
      await this.almacenamiento.guardar('eliminaciones', this.eliminaciones());
    }
    await this.guardar(this.reportes().filter((r) => r.id !== actual.id));
    void this.sincronizar();
  }

  // Sincronización: 1) eliminaciones pendientes, 2) envío de la cola, 3) descarga de la lista remota
  async sincronizar(): Promise<boolean> {
    if (!this.api.configurada) {
      this.error.set(SIN_API);
      return false;
    }
    if (!this.red.enLinea() || this.sincronizando()) {
      return false;
    }
    this.sincronizando.set(true);
    this.error.set(null);
    try {
      for (const id of this.eliminaciones()) {
        await this.api.eliminar(id);
        this.eliminaciones.update((lista) => lista.filter((e) => e !== id));
        await this.almacenamiento.guardar('eliminaciones', this.eliminaciones());
      }
      for (const local of this.reportes().filter((r) => !r.sincronizado)) {
        await this.subir(local);
      }
      const remotos = await this.api.listar();
      const locales = this.reportes().filter((r) => !r.sincronizado);
      const ids = new Set(locales.map((r) => r.id));
      const borrados = new Set(this.eliminaciones());
      await this.guardar(
        [...locales, ...remotos.filter((r) => !ids.has(r.id) && !borrados.has(r.id))].sort(
          (a, b) => b.creadoEn - a.creadoEn,
        ),
      );
      this.ultimaSincronizacion.set(Date.now());
      await this.almacenamiento.guardar('ultimaSincronizacion', this.ultimaSincronizacion());
      return true;
    } catch (e) {
      this.error.set(e instanceof ErrorApi ? e.message : 'No se pudo sincronizar');
      return false;
    } finally {
      this.sincronizando.set(false);
    }
  }

  // Envía un reporte; si se registró sin conexión, primero obtiene su dirección y clima
  private async subir(local: Reporte): Promise<void> {
    let reporte = local;
    if (reporte.ubicacion && !reporte.entorno) {
      const entorno = await firstValueFrom(this.ubicacionApi.enriquecer(reporte.ubicacion));
      reporte = Object.keys(entorno).length ? { ...reporte, entorno } : reporte;
    }
    const remoto = reporte.id.startsWith('local-') ? await this.api.crear(reporte) : await this.api.actualizar(reporte);
    const actual = this.reportes().find((r) => r.id === local.id);
    if (remoto.id !== local.id) {
      this.alias.set(local.id, remoto.id);
    }
    const cambiado = actual && actual.actualizadoEn !== local.actualizadoEn;
    const final: Reporte = cambiado
      ? { ...actual, id: remoto.id }
      : { ...reporte, id: remoto.id, foto: remoto.foto ?? reporte.foto, sincronizado: true };
    await this.guardar(this.reportes().map((r) => (r.id === local.id ? final : r)));
  }

  private async guardar(reportes: Reporte[]): Promise<void> {
    this.reportes.set(reportes);
    await this.almacenamiento.guardar('reportes', reportes);
  }
}
