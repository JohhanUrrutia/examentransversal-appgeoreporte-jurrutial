export interface ReporteDto {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  prioridad: string;
  estado: string;
  foto: string | null;
  latitud: number | null;
  longitud: number | null;
  precision: number | null;
  direccion: string | null;
  temperatura: number | null;
  clima: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export type NuevoReporteDto = Omit<ReporteDto, 'id'>;

export interface NominatimDto {
  display_name?: string;
  address?: Record<string, string | undefined>;
}

export interface OpenMeteoDto {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
}

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje);
  }
}
