/**
 * @archivo servicioNotificaciones.ts
 * @proyecto Civil Trace
 * @descripcion Pide a la API los avisos desde la última consulta (GET /notificaciones) para
 *   mostrarlos como notificaciones locales (feature 009).
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009, D-39)
 */

// 1. Importaciones
import { ErrorApi, llamarApi } from '@/conexion/clienteApi';

// 2. Tipos e interfaces
export interface Aviso {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  obraId: string;
  actividadId: string | null;
  fecha: string;
}

export interface RespuestaAvisos {
  ahora: string;
  avisos: Aviso[];
}

// 3. Constantes del módulo
const MENSAJE_RESPUESTA_INVALIDA = 'El servidor envió una respuesta inesperada';

// 4. Funciones privadas
function esAviso(valor: unknown): valor is Aviso {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }
  const aviso = valor as Record<string, unknown>;
  return (
    typeof aviso.id === 'string' &&
    typeof aviso.titulo === 'string' &&
    typeof aviso.mensaje === 'string'
  );
}

// 5. Funciones públicas
/**
 * @param desde - Valor `ahora` de la consulta anterior; sin él la API solo devuelve el instante
 *   desde el que empezará a avisar.
 * @throws ErrorApi si la respuesta no tiene la forma esperada; ErrorSinConexion sin red.
 */
export async function consultarAvisos(
  tokenAcceso: string,
  desde: string | null,
): Promise<RespuestaAvisos> {
  const consulta = desde ? `?desde=${encodeURIComponent(desde)}` : '';
  const respuesta = (await llamarApi(`/notificaciones${consulta}`, { tokenAcceso })) as unknown;
  if (
    typeof respuesta !== 'object' ||
    respuesta === null ||
    typeof (respuesta as RespuestaAvisos).ahora !== 'string' ||
    !Array.isArray((respuesta as RespuestaAvisos).avisos)
  ) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }
  const { ahora, avisos } = respuesta as RespuestaAvisos;
  return { ahora, avisos: avisos.filter(esAviso) };
}
