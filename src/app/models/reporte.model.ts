export type Estado = 'pendiente' | 'revision' | 'resuelto';
export type Categoria = 'bache' | 'luminaria' | 'microbasural' | 'senaletica' | 'fuga' | 'otro';
export type Prioridad = 'baja' | 'media' | 'alta';

export interface Ubicacion {
  latitud: number;
  longitud: number;
  precision: number;
}

export interface Entorno {
  direccion?: string;
  temperatura?: number;
  clima?: string;
}

export interface Reporte {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: Categoria;
  prioridad: Prioridad;
  estado: Estado;
  foto?: string;
  ubicacion?: Ubicacion;
  entorno?: Entorno;
  creadoEn: number;
  actualizadoEn: number;
  sincronizado: boolean;
}

export type DatosReporte = Pick<
  Reporte,
  'titulo' | 'descripcion' | 'categoria' | 'prioridad' | 'foto' | 'ubicacion' | 'entorno'
>;

export interface Etiqueta {
  etiqueta: string;
  color: string;
  icono: string;
}

export const ESTADOS: Record<Estado, Etiqueta> = {
  pendiente: { etiqueta: 'Pendiente', color: 'warning', icono: 'time-outline' },
  revision: { etiqueta: 'En revisión', color: 'tertiary', icono: 'eye-outline' },
  resuelto: { etiqueta: 'Resuelto', color: 'success', icono: 'checkmark-circle-outline' },
};

export const SIN_CONEXION: Etiqueta = { etiqueta: 'Sin conexión', color: 'medium', icono: 'cloud-offline-outline' };

export const CATEGORIAS: Record<Categoria, Etiqueta> = {
  bache: { etiqueta: 'Bache en calzada', color: 'primary', icono: 'construct-outline' },
  luminaria: { etiqueta: 'Luminaria apagada', color: 'primary', icono: 'bulb-outline' },
  microbasural: { etiqueta: 'Microbasural', color: 'primary', icono: 'trash-outline' },
  senaletica: { etiqueta: 'Señalética dañada', color: 'primary', icono: 'trail-sign-outline' },
  fuga: { etiqueta: 'Fuga de agua', color: 'primary', icono: 'water-outline' },
  otro: { etiqueta: 'Otro', color: 'primary', icono: 'ellipsis-horizontal-circle-outline' },
};

export const PRIORIDADES: Record<Prioridad, Etiqueta> = {
  baja: { etiqueta: 'Prioridad baja', color: 'medium', icono: 'flag-outline' },
  media: { etiqueta: 'Prioridad media', color: 'primary', icono: 'flag-outline' },
  alta: { etiqueta: 'Prioridad alta', color: 'danger', icono: 'flag' },
};

export const LISTA_ESTADOS = Object.keys(ESTADOS) as Estado[];
export const LISTA_CATEGORIAS = Object.keys(CATEGORIAS) as Categoria[];
export const LISTA_PRIORIDADES = Object.keys(PRIORIDADES) as Prioridad[];
