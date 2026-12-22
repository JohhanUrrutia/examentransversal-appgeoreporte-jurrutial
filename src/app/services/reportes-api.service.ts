import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, firstValueFrom, map, of, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { ErrorApi, type NuevoReporteDto, type ReporteDto } from '../models/api.model';
import {
  CATEGORIAS,
  ESTADOS,
  PRIORIDADES,
  type Categoria,
  type Estado,
  type Prioridad,
  type Reporte,
} from '../models/reporte.model';

const numero = (valor: unknown): number | undefined =>
  typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;

const fecha = (valor: unknown): number => {
  const tiempo = typeof valor === 'number' ? valor : Date.parse(String(valor));
  return Number.isFinite(tiempo) ? tiempo : Date.now();
};

// Convierte el JSON de la API al modelo de la app, con valores seguros si faltan datos
export function aReporte(dto: ReporteDto): Reporte {
  const latitud = numero(dto.latitud);
  const longitud = numero(dto.longitud);
  return {
    id: String(dto.id),
    titulo: String(dto.titulo ?? '').trim() || 'Sin título',
    descripcion: String(dto.descripcion ?? ''),
    categoria: dto.categoria in CATEGORIAS ? (dto.categoria as Categoria) : 'otro',
    prioridad: dto.prioridad in PRIORIDADES ? (dto.prioridad as Prioridad) : 'media',
    estado: dto.estado in ESTADOS ? (dto.estado as Estado) : 'pendiente',
    foto: typeof dto.foto === 'string' && dto.foto.startsWith('data:image/') ? dto.foto : undefined,
    ubicacion:
      latitud !== undefined && longitud !== undefined
        ? { latitud, longitud, precision: numero(dto.precision) ?? 0 }
        : undefined,
    entorno:
      dto.direccion || numero(dto.temperatura) !== undefined
        ? { direccion: dto.direccion ?? undefined, temperatura: numero(dto.temperatura), clima: dto.clima ?? undefined }
        : undefined,
    creadoEn: fecha(dto.creadoEn),
    actualizadoEn: fecha(dto.actualizadoEn),
    sincronizado: true,
  };
}

// Convierte el modelo de la app al formato que espera la API
export function aDto(reporte: Reporte): NuevoReporteDto {
  return {
    titulo: reporte.titulo,
    descripcion: reporte.descripcion,
    categoria: reporte.categoria,
    prioridad: reporte.prioridad,
    estado: reporte.estado,
    foto: reporte.foto ?? null,
    latitud: reporte.ubicacion?.latitud ?? null,
    longitud: reporte.ubicacion?.longitud ?? null,
    precision: reporte.ubicacion?.precision ?? null,
    direccion: reporte.entorno?.direccion ?? null,
    temperatura: reporte.entorno?.temperatura ?? null,
    clima: reporte.entorno?.clima ?? null,
    creadoEn: new Date(reporte.creadoEn).toISOString(),
    actualizadoEn: new Date(reporte.actualizadoEn).toISOString(),
  };
}

// Servicio HTTP del CRUD de reportes en MockAPI (GET, POST, PUT y DELETE)
@Injectable({ providedIn: 'root' })
export class ReportesApiService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl.replace(/\/+$/, '')}/reportes`;

  get configurada(): boolean {
    return environment.apiUrl.length > 0;
  }

  listar(): Promise<Reporte[]> {
    return firstValueFrom(
      this.http.get<ReporteDto[]>(this.url).pipe(map((lista) => (Array.isArray(lista) ? lista.map(aReporte) : []))),
    );
  }

  crear(reporte: Reporte): Promise<Reporte> {
    return firstValueFrom(this.http.post<ReporteDto>(this.url, aDto(reporte)).pipe(map(aReporte)));
  }

  actualizar(reporte: Reporte): Promise<Reporte> {
    return firstValueFrom(this.http.put<ReporteDto>(`${this.url}/${reporte.id}`, aDto(reporte)).pipe(map(aReporte)));
  }

  eliminar(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete(`${this.url}/${id}`).pipe(
        map(() => undefined),
        catchError((error) =>
          error instanceof ErrorApi && error.estado === 404 ? of(undefined) : throwError(() => error),
        ),
      ),
    );
  }
}
