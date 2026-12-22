import { Injectable, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';

import { RED } from './plugins';

// Estado de conectividad con @capacitor/network; avisa cuando vuelve internet
@Injectable({ providedIn: 'root' })
export class RedService {
  private red = inject(RED);
  private iniciado = false;
  readonly enLinea = signal(true);
  readonly latencia = signal<number | null>(null);
  readonly reconectado$ = new Subject<void>();

  async iniciar(): Promise<void> {
    if (this.iniciado) {
      return;
    }
    this.iniciado = true;
    try {
      this.enLinea.set((await this.red.getStatus()).connected);
      await this.red.addListener('networkStatusChange', (estado) => this.actualizar(estado.connected));
    } catch {
      this.enLinea.set(navigator.onLine);
      window.addEventListener('online', () => this.actualizar(true));
      window.addEventListener('offline', () => this.actualizar(false));
    }
  }

  // Emite reconectado$ solo cuando se pasa de sin conexión a con conexión
  private actualizar(conectado: boolean): void {
    const antes = this.enLinea();
    this.enLinea.set(conectado);
    if (conectado && !antes) {
      this.reconectado$.next();
    }
  }
}
