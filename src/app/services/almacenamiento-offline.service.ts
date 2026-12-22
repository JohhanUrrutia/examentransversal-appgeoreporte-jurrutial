import { Injectable, inject } from '@angular/core';

import { PREFERENCIAS } from './plugins';

// Caché local con @capacitor/preferences: guarda reportes, cola de cambios y ajustes en el teléfono
@Injectable({ providedIn: 'root' })
export class AlmacenamientoOfflineService {
  private preferencias = inject(PREFERENCIAS);

  async obtener<T>(clave: string, defecto: T): Promise<T> {
    const { value } = await this.preferencias.get({ key: clave });
    if (value === null) {
      return defecto;
    }
    try {
      return JSON.parse(value) as T;
    } catch {
      return defecto;
    }
  }

  async guardar(clave: string, valor: unknown): Promise<void> {
    await this.preferencias.set({ key: clave, value: JSON.stringify(valor) });
  }
}
