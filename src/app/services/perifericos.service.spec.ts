import { TestBed } from '@angular/core/testing';
import type { CameraPlugin } from '@capacitor/camera';
import type { GeolocationPlugin } from '@capacitor/geolocation';
import type { HapticsPlugin } from '@capacitor/haptics';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { preferenciasEnMemoria } from '../../testing/dobles';

import {
  CALIDAD,
  LADO_MAXIMO,
  PERMISO_CAMARA,
  PERMISO_UBICACION,
  PerifericosService,
  SIN_CAMARA,
  SIN_GPS,
} from './perifericos.service';
import { CAMARA, GEOLOCALIZACION, HAPTICA, PREFERENCIAS } from './plugins';

describe('PerifericosService', () => {
  let servicio: PerifericosService;
  const foto = 'data:image/jpeg;base64,/9j/AAAA';
  const camara = {
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    takePhoto: vi.fn(),
    chooseFromGallery: vi.fn(),
  };
  const gps = { checkPermissions: vi.fn(), requestPermissions: vi.fn(), getCurrentPosition: vi.fn() };
  const haptica = { notification: vi.fn() };

  beforeEach(() => {
    camara.checkPermissions.mockReset().mockResolvedValue({ camera: 'granted', photos: 'granted' });
    camara.requestPermissions.mockReset().mockResolvedValue({ camera: 'granted', photos: 'granted' });
    camara.takePhoto.mockReset().mockResolvedValue({ webPath: foto, saved: false });
    camara.chooseFromGallery.mockReset().mockResolvedValue({ results: [{ webPath: foto, saved: false }] });
    gps.checkPermissions.mockReset().mockResolvedValue({ location: 'granted', coarseLocation: 'granted' });
    gps.requestPermissions.mockReset().mockResolvedValue({ location: 'granted', coarseLocation: 'granted' });
    gps.getCurrentPosition
      .mockReset()
      .mockResolvedValue({ timestamp: 0, coords: { latitude: -53.16, longitude: -70.91, accuracy: 7.4 } });
    haptica.notification.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: CAMARA, useValue: camara as unknown as CameraPlugin },
        { provide: GEOLOCALIZACION, useValue: gps as unknown as GeolocationPlugin },
        { provide: HAPTICA, useValue: haptica as unknown as HapticsPlugin },
        { provide: PREFERENCIAS, useValue: preferenciasEnMemoria().plugin },
      ],
    });
    servicio = TestBed.inject(PerifericosService);
  });

  it('captura una foto con calidad y tamaño máximo controlados', async () => {
    await expect(servicio.tomarFoto('camara')).resolves.toMatch(/^data:image\/jpeg;base64,/);
    expect(camara.takePhoto).toHaveBeenCalledWith(
      expect.objectContaining({ quality: CALIDAD * 100, targetWidth: LADO_MAXIMO, targetHeight: LADO_MAXIMO }),
    );
  });

  it('permite elegir una foto desde la galería', async () => {
    await expect(servicio.tomarFoto('galeria')).resolves.toMatch(/^data:image/);
    expect(camara.chooseFromGallery).toHaveBeenCalledWith(expect.objectContaining({ allowMultipleSelection: false }));
  });

  it('consulta y luego solicita el permiso de cámara', async () => {
    camara.checkPermissions.mockResolvedValue({ camera: 'prompt', photos: 'prompt' });
    await servicio.tomarFoto('camara');
    expect(camara.requestPermissions).toHaveBeenCalledWith({ permissions: ['camera'] });
  });

  it('informa de forma amigable si el permiso de cámara es denegado', async () => {
    camara.checkPermissions.mockResolvedValue({ camera: 'denied', photos: 'denied' });
    await expect(servicio.tomarFoto('camara')).rejects.toThrow(PERMISO_CAMARA);
    expect(camara.takePhoto).not.toHaveBeenCalled();
  });

  it('devuelve null si el usuario cancela', async () => {
    camara.takePhoto.mockRejectedValue(new Error('User cancelled photos app'));
    await expect(servicio.tomarFoto('camara')).resolves.toBeNull();
  });

  it('informa cuando el dispositivo no tiene cámara', async () => {
    camara.takePhoto.mockRejectedValue(new Error('No camera available'));
    await expect(servicio.tomarFoto('camara')).rejects.toThrow(SIN_CAMARA);
  });

  it('obtiene la ubicación con alta precisión y timeout', async () => {
    await expect(servicio.obtenerUbicacion()).resolves.toEqual({ latitud: -53.16, longitud: -70.91, precision: 7 });
    expect(gps.getCurrentPosition).toHaveBeenCalledWith(
      expect.objectContaining({ enableHighAccuracy: true, timeout: 10000 }),
    );
  });

  it('reintenta con baja precisión si la alta precisión falla', async () => {
    gps.getCurrentPosition.mockRejectedValueOnce(new Error('Timeout expired'));
    await servicio.obtenerUbicacion();
    expect(gps.getCurrentPosition).toHaveBeenLastCalledWith(expect.objectContaining({ enableHighAccuracy: false }));
  });

  it('informa si el GPS no responde', async () => {
    gps.getCurrentPosition.mockRejectedValue(new Error('Location unavailable'));
    await expect(servicio.obtenerUbicacion()).rejects.toThrow(SIN_GPS);
  });

  it('informa de forma amigable si el permiso de ubicación es denegado', async () => {
    gps.checkPermissions.mockResolvedValue({ location: 'prompt', coarseLocation: 'prompt' });
    gps.requestPermissions.mockResolvedValue({ location: 'denied', coarseLocation: 'denied' });
    await expect(servicio.obtenerUbicacion()).rejects.toThrow(PERMISO_UBICACION);
  });

  it('vibra al confirmar solo si la opción está activa', async () => {
    await servicio.vibrar();
    expect(haptica.notification).toHaveBeenCalledTimes(1);
    await servicio.cambiarVibracion(false);
    await servicio.vibrar();
    expect(haptica.notification).toHaveBeenCalledTimes(1);
  });

  it('no falla si el dispositivo no soporta vibración', async () => {
    haptica.notification.mockRejectedValue(new Error('Not implemented'));
    await expect(servicio.vibrar()).resolves.toBeUndefined();
  });
});
