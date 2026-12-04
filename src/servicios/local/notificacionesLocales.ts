/**
 * @archivo notificacionesLocales.ts
 * @proyecto Civil Trace
 * @descripcion Muestra notificaciones locales en el teléfono con expo-notifications (feature 009).
 *   No son push: la app las muestra cuando, al consultar la API, encuentra avisos nuevos.
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009, D-39)
 */

// 1. Importaciones
import {
  AndroidImportance,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

// 3. Constantes del módulo
// Las notificaciones inmediatas (trigger null) van al canal "default": se crea con ese id para
// darle nombre e importancia alta.
const ID_CANAL = 'default';
let preparado = false;

// 4. Funciones públicas
/**
 * Configura cómo se muestran (también con la app abierta), crea el canal de Android y pide el
 * permiso. En Android 13+ el permiso solo se puede pedir después de crear un canal.
 *
 * @returns Si el usuario permitió las notificaciones.
 */
export async function prepararNotificaciones(): Promise<boolean> {
  try {
    if (!preparado) {
      setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      if (Platform.OS === 'android') {
        await setNotificationChannelAsync(ID_CANAL, {
          name: 'Avisos de obra',
          importance: AndroidImportance.HIGH,
        });
      }
      preparado = true;
    }
    const actual = await getPermissionsAsync();
    if (actual.granted) {
      return true;
    }
    if (!actual.canAskAgain) {
      return false;
    }
    const pedido = await requestPermissionsAsync();
    return pedido.granted;
  } catch {
    // Sin notificaciones la app sigue funcionando; los avisos se ven al abrir cada pantalla.
    return false;
  }
}

/** Muestra una notificación en este momento. */
export async function mostrarNotificacion(
  titulo: string,
  mensaje: string,
  datos: Record<string, unknown> = {},
): Promise<void> {
  try {
    await scheduleNotificationAsync({
      content: { title: titulo, body: mensaje, data: datos },
      trigger: null,
    });
  } catch {
    // Una notificación que no sale no debe interrumpir la app.
  }
}
