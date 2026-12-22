import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCol,
  IonContent,
  IonFooter,
  IonGrid,
  IonHeader,
  IonIcon,
  IonInput,
  IonMenuButton,
  IonNote,
  IonRow,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';
import { Subject, debounceTime, of, switchMap } from 'rxjs';

import {
  CATEGORIAS,
  LISTA_CATEGORIAS,
  LISTA_PRIORIDADES,
  PRIORIDADES,
  type Categoria,
  type DatosReporte,
  type Entorno,
  type Prioridad,
  type Ubicacion,
} from '../../models/reporte.model';
import { PerifericosService } from '../../services/perifericos.service';
import { RedService } from '../../services/red.service';
import { ReportesService } from '../../services/reportes.service';
import { UbicacionApiService } from '../../services/ubicacion-api.service';

type Campo = 'titulo' | 'descripcion' | 'categoria' | 'prioridad';

const OBLIGATORIO: Record<Campo, string> = {
  titulo: 'Escribe un título para la incidencia',
  descripcion: 'Describe brevemente lo que observas',
  categoria: 'Selecciona una categoría',
  prioridad: 'Selecciona una prioridad',
};

@Component({
  selector: 'app-formulario',
  templateUrl: 'formulario.page.html',
  styleUrls: ['formulario.page.scss'],
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonBackButton,
    IonContent,
    IonCard,
    IonCardContent,
    IonGrid,
    IonRow,
    IonCol,
    IonButton,
    IonIcon,
    IonSpinner,
    IonNote,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption,
    IonFooter,
  ],
})
export class FormularioPage {
  id = input<string>();
  private fb = inject(NonNullableFormBuilder);
  private reportes = inject(ReportesService);
  private perifericos = inject(PerifericosService);
  private ubicacionApi = inject(UbicacionApiService);
  private red = inject(RedService);
  private navCtrl = inject(NavController);
  private toastCtrl = inject(ToastController);
  private elemento = inject(ElementRef<HTMLElement>);
  private ubicaciones$ = new Subject<Ubicacion>();
  private cargado?: string;

  categorias = LISTA_CATEGORIAS;
  prioridades = LISTA_PRIORIDADES;
  infoCategoria = CATEGORIAS;
  infoPrioridad = PRIORIDADES;

  // Formulario reactivo con validaciones por campo
  formulario = this.fb.group({
    titulo: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(80)]],
    descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
    categoria: ['' as Categoria | '', Validators.required],
    prioridad: ['media' as Prioridad, Validators.required],
  });

  foto = signal<string | undefined>(undefined);
  ubicacion = signal<Ubicacion | undefined>(undefined);
  entorno = signal<Entorno | undefined>(undefined);
  capturando = signal(false);
  obteniendoUbicacion = signal(false);
  enriqueciendo = signal(false);
  errorUbicacion = signal('');
  guardando = signal(false);
  editando = computed(() => !!this.id());

  constructor() {
    // Debounce + switchMap: espera 400 ms y cancela la consulta anterior de dirección y clima
    this.ubicaciones$
      .pipe(
        debounceTime(400),
        switchMap((ubicacion) => {
          if (!this.red.enLinea()) {
            return of(undefined);
          }
          this.enriqueciendo.set(true);
          return this.ubicacionApi.enriquecer(ubicacion);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((entorno) => {
        this.entorno.set(entorno && Object.keys(entorno).length ? entorno : undefined);
        this.enriqueciendo.set(false);
      });
  }

  ionViewWillEnter(): void {
    const id = this.id();
    if (!id) {
      if (!this.ubicacion() && !this.obteniendoUbicacion()) {
        void this.obtenerUbicacion();
      }
      return;
    }
    const reporte = this.reportes.obtener(id);
    if (!reporte) {
      void this.avisar('El reporte ya no existe', 'danger');
      void this.navCtrl.navigateRoot('/tabs/reportes');
      return;
    }
    if (this.cargado !== id) {
      this.cargado = id;
      this.formulario.reset({
        titulo: reporte.titulo,
        descripcion: reporte.descripcion,
        categoria: reporte.categoria,
        prioridad: reporte.prioridad,
      });
      this.foto.set(reporte.foto);
      this.ubicacion.set(reporte.ubicacion);
      this.entorno.set(reporte.entorno);
    }
  }

  error(campo: Campo): string {
    const errores = this.formulario.controls[campo].errors;
    if (!errores) {
      return '';
    }
    if (errores['required']) {
      return OBLIGATORIO[campo];
    }
    if (errores['minlength']) {
      return `Debe tener al menos ${errores['minlength'].requiredLength} caracteres`;
    }
    if (errores['maxlength']) {
      return `No puede superar los ${errores['maxlength'].requiredLength} caracteres`;
    }
    return 'Valor no válido';
  }

  async tomarFoto(origen: 'camara' | 'galeria'): Promise<void> {
    this.capturando.set(true);
    try {
      const foto = await this.perifericos.tomarFoto(origen);
      if (foto) {
        this.foto.set(foto);
      }
    } catch (e) {
      await this.avisar(e instanceof Error ? e.message : 'No se pudo obtener la foto', 'danger');
    } finally {
      this.capturando.set(false);
    }
  }

  quitarFoto(): void {
    this.foto.set(undefined);
  }

  async obtenerUbicacion(): Promise<void> {
    this.obteniendoUbicacion.set(true);
    this.errorUbicacion.set('');
    try {
      const ubicacion = await this.perifericos.obtenerUbicacion();
      this.ubicacion.set(ubicacion);
      this.entorno.set(undefined);
      this.ubicaciones$.next(ubicacion);
    } catch (e) {
      this.errorUbicacion.set(e instanceof Error ? e.message : 'No se pudo obtener la ubicación');
    } finally {
      this.obteniendoUbicacion.set(false);
    }
  }

  // Guarda el reporte evitando envíos duplicados y limpia el formulario al terminar
  async guardar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      setTimeout(() =>
        this.elemento.nativeElement
          .querySelector('.ng-invalid:not(form)')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
      await this.avisar('Revisa los campos marcados en rojo', 'warning');
      return;
    }
    this.guardando.set(true);
    try {
      const valor = this.formulario.getRawValue();
      const datos: DatosReporte = {
        titulo: valor.titulo.trim(),
        descripcion: valor.descripcion.trim(),
        categoria: valor.categoria as Categoria,
        prioridad: valor.prioridad,
        foto: this.foto(),
        ubicacion: this.ubicacion(),
        entorno: this.entorno(),
      };
      const id = this.id();
      if (id) {
        await this.reportes.editar(id, datos);
        this.cargado = undefined;
        void this.perifericos.vibrar();
        await this.avisar('Reporte actualizado', 'success');
        await this.navCtrl.navigateBack(['/reporte', id]);
        return;
      }
      await this.reportes.crear(datos);
      void this.perifericos.vibrar();
      await this.avisar(
        this.red.enLinea() ? 'Reporte registrado' : 'Guardado sin conexión, se enviará automáticamente',
        'success',
      );
      this.limpiar();
      await this.navCtrl.navigateRoot('/tabs/reportes');
    } catch {
      await this.avisar('No se pudo guardar el reporte', 'danger');
    } finally {
      this.guardando.set(false);
    }
  }

  limpiar(): void {
    this.formulario.reset({ titulo: '', descripcion: '', categoria: '', prioridad: 'media' });
    this.foto.set(undefined);
    this.ubicacion.set(undefined);
    this.entorno.set(undefined);
    this.errorUbicacion.set('');
  }

  private async avisar(mensaje: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message: mensaje, color, duration: 2200, position: 'top' });
    await toast.present();
  }
}
