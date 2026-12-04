/**
 * @archivo EtiquetaCampo.tsx
 * @proyecto Civil Trace
 * @descripcion Etiqueta de un campo de formulario; los obligatorios llevan un asterisco rojo.
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009)
 */

// 1. Importaciones
import { StyleSheet, Text } from 'react-native';

import { COLORES } from '@/constantes/colores';
import { TIPOGRAFIA } from '@/constantes/tema';

// 2. Tipos e interfaces
interface EtiquetaCampoProps {
  texto: string;
  esObligatorio?: boolean;
}

// 4. Componente principal
export default function EtiquetaCampo({ texto, esObligatorio }: EtiquetaCampoProps) {
  return (
    <Text style={estilos.etiqueta}>
      {texto}
      {esObligatorio ? (
        <Text style={estilos.asterisco} accessibilityLabel="obligatorio">
          {' *'}
        </Text>
      ) : null}
    </Text>
  );
}

// 5. Estilos
const estilos = StyleSheet.create({
  etiqueta: {
    ...TIPOGRAFIA.etiqueta,
    color: COLORES.texto,
  },
  asterisco: {
    color: COLORES.error,
  },
});
