import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { AppComponent } from './app.component';
import { ReportesService } from './services/reportes.service';

describe('AppComponent', () => {
  it('crea la app e inicia la carga de reportes', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
    const iniciar = vi.spyOn(TestBed.inject(ReportesService), 'iniciar').mockResolvedValue();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
    expect(iniciar).toHaveBeenCalled();
  });
});
