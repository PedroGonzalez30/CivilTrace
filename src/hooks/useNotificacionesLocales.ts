/**
 * @archivo useNotificacionesLocales.ts
 * @proyecto Civil Trace
 * @descripcion Con sesión iniciada, pregunta a la API cada minuto (y al volver a la app) si hay
 *   avisos nuevos y los muestra como notificaciones locales (feature 009, D-39). Dueño: el cliente
 *   aceptó o no aceptó una entrega. Supervisor: un trabajador subió una evidencia. Trabajador: le
 *   asignaron una actividad o revisaron su evidencia.
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009, D-39)
 */

// 1. Importaciones
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { guardarDesdeAvisos, leerDesdeAvisos } from '@/servicios/local/servicioAvisosLocales';
import {
  mostrarNotificacion,
  prepararNotificaciones,
} from '@/servicios/local/notificacionesLocales';
import { consultarAvisos } from '@/servicios/servicioNotificaciones';
import type { SesionAutenticacion } from '@/tipos/autenticacion';

// 3. Constantes del módulo
export const INTERVALO_CONSULTA_MS = 60 * 1000;

// 4. Funciones públicas
/**
 * Una consulta: pide los avisos desde la anterior, muestra cada uno y guarda el nuevo `desde`.
 * La primera vez en el teléfono solo guarda el instante, para no avisar de golpe lo anterior.
 */
export async function revisarAvisos(tokenAcceso: string, usuarioId: string): Promise<number> {
  const desde = await leerDesdeAvisos(usuarioId);
  const { ahora, avisos } = await consultarAvisos(tokenAcceso, desde);
  for (const aviso of avisos) {
    await mostrarNotificacion(aviso.titulo, aviso.mensaje, {
      tipo: aviso.tipo,
      obraId: aviso.obraId,
      actividadId: aviso.actividadId,
    });
  }
  await guardarDesdeAvisos(usuarioId, ahora);
  return avisos.length;
}

// 5. Hook
export function useNotificacionesLocales(sesion: SesionAutenticacion | null): void {
  // El token se renueva cada pocos minutos; la consulta siempre usa el vigente.
  const token = useRef(sesion?.token ?? null);
  useEffect(() => {
    token.current = sesion?.token ?? null;
  }, [sesion?.token]);
  const usuarioId = sesion?.usuario.id ?? null;

  useEffect(() => {
    if (!usuarioId) {
      return;
    }
    let activo = true;
    let consultando = false;

    const consultar = async () => {
      if (!activo || consultando || !token.current) {
        return;
      }
      consultando = true;
      try {
        await revisarAvisos(token.current, usuarioId);
      } catch {
        // Sin red o con el token por renovarse: se reintenta en la siguiente vuelta.
      } finally {
        consultando = false;
      }
    };

    void prepararNotificaciones().then(() => consultar());
    const intervalo = setInterval(() => void consultar(), INTERVALO_CONSULTA_MS);
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        void consultar();
      }
    });

    return () => {
      activo = false;
      clearInterval(intervalo);
      suscripcion.remove();
    };
  }, [usuarioId]);
}
