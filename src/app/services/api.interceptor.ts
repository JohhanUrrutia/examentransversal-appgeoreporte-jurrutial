import { HttpErrorResponse, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TimeoutError, catchError, retry, tap, throwError, timeout, timer } from 'rxjs';

import { ErrorApi } from '../models/api.model';

import { RedService } from './red.service';

// Límites de red: 10 s por solicitud y hasta 2 reintentos ante fallos transitorios
export const TIEMPO_MAXIMO = 10000;
export const REINTENTOS = 2;

// Solo se reintenta cuando el fallo puede ser temporal (sin red, timeout, 429 o 5xx)
const transitorio = (error: unknown) =>
  error instanceof TimeoutError ||
  (error instanceof HttpErrorResponse && (error.status === 0 || error.status === 429 || error.status >= 500));

// Traduce cualquier error HTTP a un mensaje claro para el usuario según su código de estado
export function mensajeError(error: unknown): ErrorApi {
  if (error instanceof ErrorApi) {
    return error;
  }
  if (error instanceof TimeoutError) {
    return new ErrorApi('El servidor tardó demasiado en responder', 408);
  }
  if (!(error instanceof HttpErrorResponse)) {
    return new ErrorApi('Ocurrió un error inesperado', -1);
  }
  const estado = error.status;
  if (estado === 0) {
    return new ErrorApi('No hay conexión con el servidor', 0);
  }
  if (estado === 400 || estado === 422) {
    return new ErrorApi('Los datos enviados no son válidos', estado);
  }
  if (estado === 401 || estado === 403) {
    return new ErrorApi('No tienes permiso para realizar esta acción', estado);
  }
  if (estado === 404) {
    return new ErrorApi('El reporte no existe en el servidor', estado);
  }
  if (estado === 429) {
    return new ErrorApi('Demasiadas solicitudes, intenta en unos segundos', estado);
  }
  if (estado >= 500) {
    return new ErrorApi('El servidor no está disponible, intenta más tarde', estado);
  }
  return new ErrorApi(`Error HTTP ${estado}`, estado);
}

// Interceptor global: cabeceras comunes, timeout, reintentos, latencia y manejo de errores
export const apiInterceptor: HttpInterceptorFn = (solicitud, siguiente) => {
  const red = inject(RedService);
  const inicio = performance.now();
  const idempotente = ['GET', 'PUT', 'DELETE'].includes(solicitud.method);
  const destino = `${solicitud.method} ${solicitud.url.split('?')[0]}`;
  return siguiente(solicitud.clone({ setHeaders: { Accept: 'application/json' } })).pipe(
    timeout(TIEMPO_MAXIMO),
    retry({
      count: idempotente ? REINTENTOS : 0,
      delay: (error, intento) => {
        if (!transitorio(error)) {
          return throwError(() => error);
        }
        console.warn(`[GeoReporte] Reintento ${intento} de ${destino}`);
        return timer(400 * 2 ** (intento - 1));
      },
    }),
    tap((evento) => {
      if (evento instanceof HttpResponse) {
        const latencia = Math.round(performance.now() - inicio);
        red.latencia.set(latencia);
        console.info(`[GeoReporte] ${destino} → ${evento.status} · ${latencia} ms`);
      }
    }),
    catchError((error) => {
      const errorApi = mensajeError(error);
      console.error(`[GeoReporte] ${destino} → ${errorApi.estado} · ${errorApi.message}`);
      return throwError(() => errorApi);
    }),
  );
};
