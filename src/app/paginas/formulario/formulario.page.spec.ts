import { provideHttpClient } from '@angular/common/http';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController, ToastController } from '@ionic/angular';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PerifericosService } from '../../services/perifericos.service';
import { ReportesService } from '../../services/reportes.service';

import { FormularioPage } from './formulario.page';

describe('FormularioPage', () => {
  let fixture: ComponentFixture<FormularioPage>;
  let pagina: FormularioPage;
  const ubicacion = { latitud: -53.16, longitud: -70.91, precision: 6 };
  const perifericos = { tomarFoto: vi.fn(), obtenerUbicacion: vi.fn(), vibrar: vi.fn() };
  const reportes = { crear: vi.fn(), editar: vi.fn(), obtener: vi.fn() };
  const toast = { create: vi.fn() };

  beforeEach(() => {
    perifericos.tomarFoto.mockReset().mockResolvedValue('data:image/jpeg;base64,AAAA');
    perifericos.obtenerUbicacion.mockReset().mockResolvedValue(ubicacion);
    perifericos.vibrar.mockReset().mockResolvedValue(undefined);
    reportes.crear.mockReset().mockImplementation(() => new Promise((r) => setTimeout(() => r({ id: 'x' }), 10)));
    toast.create.mockReset().mockResolvedValue({ present: vi.fn() });
    TestBed.configureTestingModule({
      imports: [FormularioPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: PerifericosService, useValue: perifericos },
        { provide: ReportesService, useValue: reportes },
        { provide: ToastController, useValue: toast },
        { provide: NavController, useValue: { navigateRoot: vi.fn(), navigateBack: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(FormularioPage);
    pagina = fixture.componentInstance;
    fixture.detectChanges();
  });

  const completar = () =>
    pagina.formulario.setValue({
      titulo: 'Bache en la esquina',
      descripcion: 'Bache grande que daña neumáticos',
      categoria: 'bache',
      prioridad: 'alta',
    });

  it('obtiene la ubicación al entrar a un reporte nuevo', async () => {
    pagina.ionViewWillEnter();
    await vi.waitFor(() => expect(pagina.ubicacion()).toEqual(ubicacion));
  });

  it('valida los campos obligatorios con mensajes claros', () => {
    expect(pagina.formulario.valid).toBe(false);
    expect(pagina.error('titulo')).toBe('Escribe un título para la incidencia');
    pagina.formulario.controls.titulo.setValue('abc');
    expect(pagina.error('titulo')).toBe('Debe tener al menos 5 caracteres');
    expect(pagina.error('categoria')).toBe('Selecciona una categoría');
  });

  it('no guarda si hay campos vacíos', async () => {
    await pagina.guardar();
    expect(reportes.crear).not.toHaveBeenCalled();
    expect(pagina.formulario.controls.titulo.touched).toBe(true);
  });

  it('adjunta la foto capturada', async () => {
    await pagina.tomarFoto('camara');
    expect(pagina.foto()).toBe('data:image/jpeg;base64,AAAA');
  });

  it('muestra el error si no se puede usar la cámara', async () => {
    perifericos.tomarFoto.mockRejectedValue(new Error('Sin permiso de cámara'));
    await pagina.tomarFoto('camara');
    expect(toast.create).toHaveBeenCalledWith(expect.objectContaining({ message: 'Sin permiso de cámara' }));
    expect(pagina.capturando()).toBe(false);
  });

  it('evita envíos duplicados y limpia el formulario tras guardar', async () => {
    completar();
    pagina.foto.set('data:image/jpeg;base64,AAAA');
    const primero = pagina.guardar();
    const segundo = pagina.guardar();
    expect(pagina.guardando()).toBe(true);
    await Promise.all([primero, segundo]);
    expect(reportes.crear).toHaveBeenCalledTimes(1);
    expect(perifericos.vibrar).toHaveBeenCalled();
    expect(pagina.formulario.getRawValue()).toEqual({ titulo: '', descripcion: '', categoria: '', prioridad: 'media' });
    expect(pagina.foto()).toBeUndefined();
    expect(pagina.guardando()).toBe(false);
  });
});
