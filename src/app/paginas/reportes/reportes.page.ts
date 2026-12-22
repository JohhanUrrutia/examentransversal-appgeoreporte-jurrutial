import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonChip,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSkeletonText,
  IonSpinner,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  ToastController,
  type InfiniteScrollCustomEvent,
  type RefresherCustomEvent,
} from '@ionic/angular';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import {
  CATEGORIAS,
  ESTADOS,
  LISTA_CATEGORIAS,
  LISTA_ESTADOS,
  PRIORIDADES,
  SIN_CONEXION,
  type Categoria,
  type Estado,
} from '../../models/reporte.model';
import { RedService } from '../../services/red.service';
import { ReportesService } from '../../services/reportes.service';

export const TAMANO_PAGINA = 10;

@Component({
  selector: 'app-reportes',
  templateUrl: 'reportes.page.html',
  styleUrls: ['reportes.page.scss'],
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonButton,
    IonIcon,
    IonSpinner,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonChip,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonCard,
    IonItem,
    IonThumbnail,
    IonBadge,
    IonSkeletonText,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonFab,
    IonFabButton,
  ],
})
export class ReportesPage {
  reportes = inject(ReportesService);
  red = inject(RedService);
  private toastCtrl = inject(ToastController);
  private termino$ = new Subject<string>();

  estados = LISTA_ESTADOS;
  categorias = LISTA_CATEGORIAS;
  infoEstado = ESTADOS;
  infoCategoria = CATEGORIAS;
  infoPrioridad = PRIORIDADES;
  sinConexion = SIN_CONEXION;
  esqueletos = [1, 2, 3, 4];

  busqueda = signal('');
  limite = signal(TAMANO_PAGINA);

  // Lista filtrada por estado, categoría y texto; se recalcula sola al cambiar cualquier filtro
  filtrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const estado = this.reportes.filtroEstado();
    const categoria = this.reportes.filtroCategoria();
    return this.reportes
      .reportes()
      .filter((r) => estado === 'todos' || r.estado === estado)
      .filter((r) => categoria === 'todas' || r.categoria === categoria)
      .filter(
        (r) =>
          !texto ||
          `${r.titulo} ${r.descripcion} ${r.entorno?.direccion ?? ''} ${CATEGORIAS[r.categoria].etiqueta}`
            .toLowerCase()
            .includes(texto),
      );
  });

  // Paginación local para ion-infinite-scroll
  visibles = computed(() => this.filtrados().slice(0, this.limite()));
  hayFiltros = computed(
    () =>
      !!this.busqueda().trim() ||
      this.reportes.filtroEstado() !== 'todos' ||
      this.reportes.filtroCategoria() !== 'todas',
  );

  constructor() {
    // Debounce del buscador para no filtrar en cada tecla
    this.termino$.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed()).subscribe((texto) => {
      this.busqueda.set(texto);
      this.limite.set(TAMANO_PAGINA);
    });
  }

  buscar(texto: string | null | undefined): void {
    this.termino$.next(texto ?? '');
  }

  filtrarEstado(valor: unknown): void {
    this.reportes.filtroEstado.set((valor as Estado | 'todos') ?? 'todos');
    this.limite.set(TAMANO_PAGINA);
  }

  filtrarCategoria(categoria: Categoria | 'todas'): void {
    this.reportes.filtroCategoria.set(this.reportes.filtroCategoria() === categoria ? 'todas' : categoria);
    this.limite.set(TAMANO_PAGINA);
  }

  limpiarFiltros(): void {
    this.termino$.next('');
    this.busqueda.set('');
    this.reportes.filtroEstado.set('todos');
    this.reportes.filtroCategoria.set('todas');
  }

  cargarMas(evento: InfiniteScrollCustomEvent): void {
    this.limite.update((l) => l + TAMANO_PAGINA);
    void evento.target.complete();
  }

  async refrescar(evento: RefresherCustomEvent): Promise<void> {
    await this.sincronizar();
    await evento.target.complete();
  }

  async sincronizar(): Promise<void> {
    if (!this.red.enLinea()) {
      return this.avisar('Sin conexión. Los reportes se enviarán al recuperar internet', 'medium');
    }
    const ok = await this.reportes.sincronizar();
    await this.avisar(
      ok ? 'Reportes actualizados' : (this.reportes.error() ?? 'No se pudo sincronizar'),
      ok ? 'success' : 'danger',
    );
  }

  private async avisar(mensaje: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message: mensaje, color, duration: 2200, position: 'top' });
    await toast.present();
  }
}
