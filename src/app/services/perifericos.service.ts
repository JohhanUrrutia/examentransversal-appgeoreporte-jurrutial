import { Injectable, inject, signal } from '@angular/core';
import { MediaTypeSelection, type MediaResult } from '@capacitor/camera';
import { NotificationType } from '@capacitor/haptics';

import type { Ubicacion } from '../models/reporte.model';

import { AlmacenamientoOfflineService } from './almacenamiento-offline.service';
import { CAMARA, GEOLOCALIZACION, HAPTICA } from './plugins';

// Parámetros para reducir el peso de las fotos: lado máximo en píxeles y calidad JPEG
export const LADO_MAXIMO = 1024;
export const CALIDAD = 0.6;
export const PERMISO_CAMARA = 'Sin permiso de cámara. Actívalo en los ajustes del teléfono';
export const PERMISO_GALERIA = 'Sin permiso para acceder a tus fotos. Actívalo en los ajustes del teléfono';
export const PERMISO_UBICACION = 'Sin permiso de ubicación. Actívalo en los ajustes del teléfono';
export const SIN_CAMARA = 'Este dispositivo no tiene una cámara disponible';
export const SIN_GPS = 'No se pudo obtener la ubicación. Revisa que el GPS esté encendido';

export class ErrorPeriferico extends Error {}

type EstadoPermiso = 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' | 'limited';

// Servicio que encapsula los plugins de Capacitor: cámara, GPS y vibración
@Injectable({ providedIn: 'root' })
export class PerifericosService {
  private camara = inject(CAMARA);
  private geolocalizacion = inject(GEOLOCALIZACION);
  private haptica = inject(HAPTICA);
  private almacenamiento = inject(AlmacenamientoOfflineService);
  readonly vibracion = signal(true);

  async cargarAjustes(): Promise<void> {
    this.vibracion.set(await this.almacenamiento.obtener('vibracion', true));
  }

  async cambiarVibracion(activa: boolean): Promise<void> {
    this.vibracion.set(activa);
    await this.almacenamiento.guardar('vibracion', activa);
  }

  // Captura una foto o la elige desde la galería, verificando antes el permiso
  async tomarFoto(origen: 'camara' | 'galeria'): Promise<string | null> {
    const tipo = origen === 'camara' ? 'camera' : 'photos';
    await this.asegurarPermiso(
      async () => (await this.camara.checkPermissions())[tipo],
      async () => (await this.camara.requestPermissions({ permissions: [tipo] }))[tipo],
      origen === 'camara' ? PERMISO_CAMARA : PERMISO_GALERIA,
    );
    let resultado: MediaResult | undefined;
    try {
      const opciones = { quality: CALIDAD * 100, targetWidth: LADO_MAXIMO, targetHeight: LADO_MAXIMO };
      resultado =
        origen === 'camara'
          ? await this.camara.takePhoto({ ...opciones, correctOrientation: true })
          : (
              await this.camara.chooseFromGallery({
                ...opciones,
                mediaType: MediaTypeSelection.Photo,
                allowMultipleSelection: false,
              })
            ).results[0];
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      if (/cancel/i.test(mensaje)) {
        return null;
      }
      throw new ErrorPeriferico(/camera|not available|no device|unavailable/i.test(mensaje) ? SIN_CAMARA : mensaje);
    }
    const ruta = resultado?.webPath ?? resultado?.uri;
    if (!ruta) {
      return null;
    }
    return this.comprimir(ruta);
  }

  // Obtiene latitud, longitud y precisión; si la alta precisión falla, reintenta con baja precisión
  async obtenerUbicacion(): Promise<Ubicacion> {
    await this.asegurarPermiso(
      async () => (await this.geolocalizacion.checkPermissions()).location,
      async () => (await this.geolocalizacion.requestPermissions({ permissions: ['location'] })).location,
      PERMISO_UBICACION,
    );
    let posicion;
    try {
      posicion = await this.geolocalizacion.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      });
    } catch {
      try {
        posicion = await this.geolocalizacion.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 120000,
        });
      } catch {
        throw new ErrorPeriferico(SIN_GPS);
      }
    }
    return {
      latitud: posicion.coords.latitude,
      longitud: posicion.coords.longitude,
      precision: Math.round(posicion.coords.accuracy),
    };
  }

  // Retroalimentación táctil al confirmar una acción
  async vibrar(): Promise<void> {
    if (!this.vibracion()) {
      return;
    }
    try {
      await this.haptica.notification({ type: NotificationType.Success });
    } catch {
      return;
    }
  }

  // Flujo de permisos: checkPermissions() → requestPermissions(); si se deniega, mensaje amigable
  private async asegurarPermiso(
    consultar: () => Promise<EstadoPermiso>,
    solicitar: () => Promise<EstadoPermiso>,
    mensaje: string,
  ): Promise<void> {
    let estado: EstadoPermiso;
    try {
      estado = await consultar();
      if (estado === 'prompt' || estado === 'prompt-with-rationale') {
        estado = await solicitar();
      }
    } catch {
      return;
    }
    if (estado === 'denied') {
      throw new ErrorPeriferico(mensaje);
    }
  }

  // Redimensiona y comprime la imagen en un canvas para reducir el payload
  private async comprimir(ruta: string): Promise<string> {
    if (typeof createImageBitmap !== 'function' && ruta.startsWith('data:')) {
      return ruta;
    }
    const blob = await (await fetch(ruta)).blob();
    if (typeof createImageBitmap !== 'function') {
      return this.aDataUrl(blob);
    }
    try {
      const imagen = await createImageBitmap(blob);
      const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      return lienzo.toDataURL('image/jpeg', CALIDAD);
    } catch {
      return this.aDataUrl(blob);
    }
  }

  private aDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(lector.result as string);
      lector.onerror = () => reject(lector.error);
      lector.readAsDataURL(blob);
    });
  }
}
