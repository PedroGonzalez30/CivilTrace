/**
 * @archivo useAlturaEncabezado.ts
 * @proyecto Civil Trace
 * @descripcion Altura real del encabezado (con el área segura), medida por EncabezadoApp. Los
 *   fondos difuminados de los avisos empiezan justo debajo de él (feature 009): antes usaban una
 *   altura fija de 96 y quedaba una franja sin difuminar.
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009)
 */

// 1. Importaciones
import { useSyncExternalStore } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAMANOS } from '@/constantes/tema';

// 3. Constantes del módulo
let alturaMedida = 0;
const oyentes = new Set<() => void>();

function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function leer(): number {
  return alturaMedida;
}

// 4. Funciones públicas
/** La llama EncabezadoApp cada vez que se acomoda. */
export function registrarAlturaEncabezado(altura: number): void {
  if (altura > 0 && Math.abs(altura - alturaMedida) >= 0.5) {
    alturaMedida = altura;
    oyentes.forEach((oyente) => oyente());
  }
}

/**
 * @returns La altura del encabezado; mientras no se ha medido, la del diseño más el área segura.
 */
export function useAlturaEncabezado(): number {
  const medida = useSyncExternalStore(suscribir, leer, leer);
  const margenes = useSafeAreaInsets();
  return medida > 0 ? medida : TAMANOS.encabezadoApp + margenes.top;
}
