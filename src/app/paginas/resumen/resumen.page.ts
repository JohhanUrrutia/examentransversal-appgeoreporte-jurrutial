import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCol,
  IonContent,
  IonGrid,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonNote,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonRow,
  IonSpinner,
  IonTitle,
  IonToolbar,
  type RefresherCustomEvent,
} from '@ionic/angular';

import { CATEGORIAS, ESTADOS, LISTA_CATEGORIAS, LISTA_ESTADOS } from '../../models/reporte.model';
import { RedService } from '../../services/red.service';
import { ReportesService } from '../../services/reportes.service';

@Component({
  selector: 'app-resumen',
  templateUrl: 'resumen.page.html',
  styleUrls: ['resumen.page.scss'],
  imports: [
    DatePipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardContent,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonProgressBar,
    IonBadge,
    IonButton,
    IonSpinner,
  ],
})
export class ResumenPage {
  reportes = inject(ReportesService);
  red = inject(RedService);
  infoEstado = ESTADOS;
  infoCategoria = CATEGORIAS;
  estados = LISTA_ESTADOS;

  total = computed(() => this.reportes.reportes().length);
  porEstado = computed(() => {
    const lista = this.reportes.reportes();
    return Object.fromEntries(this.estados.map((e) => [e, lista.filter((r) => r.estado === e).length]));
  });
  porCategoria = computed(() => {
    const lista = this.reportes.reportes();
    return LISTA_CATEGORIAS.map((categoria) => ({
      categoria,
      cantidad: lista.filter((r) => r.categoria === categoria).length,
    })).sort((a, b) => b.cantidad - a.cantidad);
  });

  async refrescar(evento: RefresherCustomEvent): Promise<void> {
    await this.reportes.sincronizar();
    await evento.target.complete();
  }
}
