import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';

import { CATEGORIAS, ESTADOS, LISTA_ESTADOS, PRIORIDADES, SIN_CONEXION, type Estado } from '../../models/reporte.model';
import { PerifericosService } from '../../services/perifericos.service';
import { ReportesService } from '../../services/reportes.service';

@Component({
  selector: 'app-detalle',
  templateUrl: 'detalle.page.html',
  styleUrls: ['detalle.page.scss'],
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonBadge,
    IonList,
    IonItem,
    IonLabel,
    IonSegment,
    IonSegmentButton,
  ],
})
export class DetallePage {
  id = input.required<string>();
  private reportes = inject(ReportesService);
  private perifericos = inject(PerifericosService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private navCtrl = inject(NavController);

  estados = LISTA_ESTADOS;
  infoEstado = ESTADOS;
  infoCategoria = CATEGORIAS;
  infoPrioridad = PRIORIDADES;
  sinConexion = SIN_CONEXION;
  procesando = signal(false);
  reporte = computed(() => this.reportes.obtener(this.id()));
  mapa = computed(() => {
    const u = this.reporte()?.ubicacion;
    return u
      ? `https://www.openstreetmap.org/?mlat=${u.latitud}&mlon=${u.longitud}#map=18/${u.latitud}/${u.longitud}`
      : '';
  });

  async cambiarEstado(valor: unknown): Promise<void> {
    const reporte = this.reporte();
    const estado = valor as Estado;
    if (!reporte || !estado || estado === reporte.estado || this.procesando()) {
      return;
    }
    this.procesando.set(true);
    try {
      await this.reportes.cambiarEstado(reporte.id, estado);
      void this.perifericos.vibrar();
      await this.avisar(`Estado cambiado a «${ESTADOS[estado].etiqueta}»`, 'success');
    } finally {
      this.procesando.set(false);
    }
  }

  // Confirmación con ion-alert antes de una acción destructiva
  async confirmarEliminar(): Promise<void> {
    const alerta = await this.alertCtrl.create({
      header: '¿Eliminar reporte?',
      message: 'Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: () => void this.eliminar() },
      ],
    });
    await alerta.present();
  }

  private async eliminar(): Promise<void> {
    const reporte = this.reporte();
    if (!reporte) {
      return;
    }
    this.procesando.set(true);
    await this.reportes.eliminar(reporte.id);
    this.procesando.set(false);
    await this.avisar('Reporte eliminado', 'medium');
    await this.navCtrl.navigateBack('/tabs/reportes');
  }

  private async avisar(mensaje: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message: mensaje, color, duration: 2200, position: 'top' });
    await toast.present();
  }
}
