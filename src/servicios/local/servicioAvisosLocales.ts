/**
 * @archivo servicioAvisosLocales.ts
 * @proyecto Civil Trace
 * @descripcion Datos de los avisos guardados en el teléfono (feature 009): desde cuándo pedir
 *   avisos a la API y qué obras ya vio el supervisor después de su última evidencia nueva.
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009, D-39)
 */

// 1. Importaciones
import * as SecureStore from 'expo-secure-store';

// 2. Tipos e interfaces
// Obra → fecha (ISO) de la última evidencia que el supervisor ya vio.
export type ObrasVistas = Record<string, string>;

// 3. Constantes del módulo
const PREFIJO_DESDE = 'civiltrace.avisos.desde.';
const PREFIJO_VISTAS = 'civiltrace.avisos.obrasVistas.';

// 4. Funciones privadas
// Una clave por usuario: si otra persona inicia sesión en el teléfono no hereda sus avisos.
function clave(prefijo: string, usuarioId: string): string {
  return `${prefijo}${usuarioId.replace(/[^A-Za-z0-9._-]/g, '_')}`;
}

// 5. Funciones públicas
/** Valor `ahora` de la última consulta de avisos; null si nunca se ha consultado. */
export async function leerDesdeAvisos(usuarioId: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(clave(PREFIJO_DESDE, usuarioId));
  } catch {
    return null;
  }
}

export async function guardarDesdeAvisos(usuarioId: string, desde: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(clave(PREFIJO_DESDE, usuarioId), desde);
  } catch {
    // Sin guardarlo solo se repite la consulta desde el valor anterior.
  }
}

/** Obras vistas; null si el supervisor nunca abrió la lista en este teléfono. */
export async function leerObrasVistas(usuarioId: string): Promise<ObrasVistas | null> {
  try {
    const texto = await SecureStore.getItemAsync(clave(PREFIJO_VISTAS, usuarioId));
    if (!texto) {
      return null;
    }
    const datos: unknown = JSON.parse(texto);
    return typeof datos === 'object' && datos !== null ? (datos as ObrasVistas) : null;
  } catch {
    return null;
  }
}

export async function guardarObrasVistas(usuarioId: string, vistas: ObrasVistas): Promise<void> {
  try {
    await SecureStore.setItemAsync(clave(PREFIJO_VISTAS, usuarioId), JSON.stringify(vistas));
  } catch {
    // Sin guardarlo, el aviso "Nueva actividad" vuelve a salir; no se pierde nada.
  }
}

/**
 * ¿La obra tiene una evidencia de un trabajador que el supervisor no ha visto?
 *
 * @param ultimaEvidenciaEn - Fecha ISO de la última evidencia de un trabajador en la obra.
 * @param vistaHasta - Fecha ISO de la última evidencia ya vista.
 */
export function tieneActividadNueva(
  ultimaEvidenciaEn: string | null,
  vistaHasta: string | undefined,
): boolean {
  if (!ultimaEvidenciaEn) {
    return false;
  }
  return !vistaHasta || ultimaEvidenciaEn > vistaHasta;
}
