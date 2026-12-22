import type { Routes } from '@angular/router';

// Rutas con carga diferida (lazy loading): cada página se descarga solo al visitarla
export const routes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./paginas/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: 'reportes',
        loadComponent: () => import('./paginas/reportes/reportes.page').then((m) => m.ReportesPage),
      },
      {
        path: 'nuevo',
        loadComponent: () => import('./paginas/formulario/formulario.page').then((m) => m.FormularioPage),
      },
      {
        path: 'resumen',
        loadComponent: () => import('./paginas/resumen/resumen.page').then((m) => m.ResumenPage),
      },
      { path: '', redirectTo: 'reportes', pathMatch: 'full' },
    ],
  },
  // Vista de detalle con parámetro
  {
    path: 'reporte/:id',
    loadComponent: () => import('./paginas/detalle/detalle.page').then((m) => m.DetallePage),
  },
  {
    path: 'reporte/:id/editar',
    loadComponent: () => import('./paginas/formulario/formulario.page').then((m) => m.FormularioPage),
  },
  { path: '', redirectTo: 'tabs/reportes', pathMatch: 'full' },
  { path: '**', redirectTo: 'tabs/reportes' },
];
