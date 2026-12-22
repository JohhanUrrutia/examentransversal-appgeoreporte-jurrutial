import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, computed, inject } from '@angular/core';
import {
  IonApp,
  IonBadge,
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenu,
  IonMenuToggle,
  IonNote,
  IonRouterOutlet,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';

import { registrarIconos } from './iconos';
import { ESTADOS, LISTA_ESTADOS, type Estado } from './models/reporte.model';
import { PerifericosService } from './services/perifericos.service';
import { RedService } from './services/red.service';
import { ReportesService } from './services/reportes.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [
    DatePipe,
    IonApp,
    IonRouterOutlet,
    IonMenu,
    IonMenuToggle,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonIcon,
    IonBadge,
    IonNote,
    IonButton,
    IonSpinner,
    IonToggle,
  ],
})
export class AppComponent implements OnInit {
  reportes = inject(ReportesService);
  red = inject(RedService);
  perifericos = inject(PerifericosService);
  private navCtrl = inject(NavController);
  private toastCtrl = inject(ToastController);
  estados = LISTA_ESTADOS;
  info = ESTADOS;
  conteo = computed(() => {
    const lista = this.reportes.reportes();
    return Object.fromEntries(this.estados.map((e) => [e, lista.filter((r) => r.estado === e).length]));
  });

  constructor() {
    registrarIconos();
  }

  ngOnInit(): void {
    void this.perifericos.cargarAjustes();
    void this.reportes.iniciar();
  }

  filtrar(estado: Estado | 'todos'): void {
    this.reportes.filtroEstado.set(estado);
    this.reportes.filtroCategoria.set('todas');
    void this.navCtrl.navigateRoot('/tabs/reportes');
  }

  async sincronizar(): Promise<void> {
    const ok = await this.reportes.sincronizar();
    const toast = await this.toastCtrl.create({
      message: ok ? 'Reportes sincronizados' : (this.reportes.error() ?? 'Sin conexión, se sincronizará al volver'),
      color: ok ? 'success' : 'warning',
      duration: 2200,
      position: 'top',
    });
    await toast.present();
  }
}
