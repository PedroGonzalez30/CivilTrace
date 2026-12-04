/**
 * @archivo PantallaEscogerObra.tsx
 * @proyecto Civil Trace
 * @descripcion El supervisor elige la obra donde pasará asistencia (Figma
 *   SUP_Asistencia_EscogerObra, 96:2903).
 * @autor Emilio Manuel Esquivel
 * @fecha 23/11/2026
 * @version 1.2.0
 * @requerimientos RF-27 Registrar asistencia por el supervisor
 * @historial 23/11/2026 - Emilio Manuel Esquivel - Creación (feature 001)
 *   24/11/2026 - Emilio Manuel Esquivel - Subtítulo y pie configurables para reusarla como "Mis
 *   obras" en Inicio (SUP_Trabajo_VerObras, feature 003)
 *   03/12/2026 - Emilio Manuel Esquivel - Ordenar por más recientes o por días restantes y aviso
 *   "Nueva actividad" en Inicio cuando un trabajador sube una evidencia (feature 009)
 */

// 1. Importaciones
import { useFocusEffect } from '@react-navigation/native';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import EncabezadoApp from '@/componentes/EncabezadoApp';
import { IconoEdificio } from '@/componentes/Iconos';
import { COLORES } from '@/constantes/colores';
import { RADIOS, SOMBRAS, TIPOGRAFIA } from '@/constantes/tema';
import { useObrasSupervisadas } from '@/hooks/useObrasSupervisadas';
import {
  guardarObrasVistas,
  leerObrasVistas,
  type ObrasVistas,
  tieneActividadNueva,
} from '@/servicios/local/servicioAvisosLocales';
import type { SesionAutenticacion } from '@/tipos/autenticacion';
import type { ObraSupervisada } from '@/tipos/asistencia';

// 2. Tipos e interfaces
interface PantallaEscogerObraProps {
  sesion: SesionAutenticacion;
  onElegirObra: (obra: ObraSupervisada) => void;
  // Inicio (feature 003) usa otro subtítulo y agrega el código de trabajadores al final.
  subtitulo?: string;
  pie?: ReactNode;
  // Feature 009: solo en Inicio se avisa "Nueva actividad" y se marca la obra como vista al abrirla.
  conAvisos?: boolean;
}

export type OrdenObras = 'recientes' | 'diasRestantes';

// 3. Constantes del módulo
const MENSAJE_SIN_OBRAS = 'Todavía no supervisas ninguna obra.';
const SUBTITULO_ASISTENCIA = 'Selecciona una de las obras en las que pasarás asistencia';
const OPCIONES_ORDEN: { clave: OrdenObras; etiqueta: string }[] = [
  { clave: 'recientes', etiqueta: 'Más recientes' },
  { clave: 'diasRestantes', etiqueta: 'Días restantes' },
];

// 4. Funciones auxiliares
/**
 * Ordena las obras: las más recientes primero (fecha de alta) o las que terminan antes primero.
 * Sin fecha de alta (API anterior) se conserva el orden recibido.
 */
export function ordenarObras(obras: ObraSupervisada[], orden: OrdenObras): ObraSupervisada[] {
  const copia = [...obras];
  if (orden === 'diasRestantes') {
    // Fechas AAAA-MM-DD: el texto ordena igual que la fecha.
    return copia.sort((a, b) => a.fechaFinal.localeCompare(b.fechaFinal));
  }
  return copia.sort((a, b) => (b.creadaEn ?? '').localeCompare(a.creadaEn ?? ''));
}

// 5. Componente principal
export default function PantallaEscogerObra({
  sesion,
  onElegirObra,
  subtitulo = SUBTITULO_ASISTENCIA,
  pie,
  conAvisos = false,
}: PantallaEscogerObraProps) {
  const { obras, cargando, error, recargar } = useObrasSupervisadas(sesion.token);
  const [orden, setOrden] = useState<OrdenObras>('recientes');
  const [vistas, setVistas] = useState<ObrasVistas | null>(null);
  const usuarioId = sesion.usuario.id;

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  // La primera vez en este teléfono no hay nada "nuevo": se toma lo actual como ya visto.
  useEffect(() => {
    if (!conAvisos || cargando || vistas !== null) {
      return;
    }
    let cancelado = false;
    void leerObrasVistas(usuarioId).then((guardadas) => {
      if (cancelado) {
        return;
      }
      if (guardadas) {
        setVistas(guardadas);
        return;
      }
      const iniciales: ObrasVistas = {};
      for (const obra of obras) {
        if (obra.ultimaEvidenciaEn) {
          iniciales[obra.id] = obra.ultimaEvidenciaEn;
        }
      }
      setVistas(iniciales);
      void guardarObrasVistas(usuarioId, iniciales);
    });
    return () => {
      cancelado = true;
    };
  }, [conAvisos, cargando, obras, usuarioId, vistas]);

  const obrasOrdenadas = useMemo(() => ordenarObras(obras, orden), [obras, orden]);

  const manejarElegir = (obra: ObraSupervisada) => {
    if (conAvisos && vistas && obra.ultimaEvidenciaEn) {
      const nuevas = { ...vistas, [obra.id]: obra.ultimaEvidenciaEn };
      setVistas(nuevas);
      void guardarObrasVistas(usuarioId, nuevas);
    }
    onElegirObra(obra);
  };

  return (
    <View style={estilos.contenedor}>
      <EncabezadoApp />
      <ScrollView
        contentContainerStyle={estilos.contenido}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={recargar} />}
      >
        <Text style={estilos.titulo}>
          Bienvenido{sesion.usuario.empresa ? ` a ${sesion.usuario.empresa}` : ''}
        </Text>
        <Text style={estilos.subtitulo}>{subtitulo}</Text>
        {error ? <Text style={estilos.error}>{error}</Text> : null}
        {!cargando && !error && obras.length === 0 ? (
          <Text style={estilos.subtitulo}>{MENSAJE_SIN_OBRAS}</Text>
        ) : null}
        {obras.length > 1 ? (
          <View style={estilos.filaOrden} accessibilityRole="radiogroup">
            <Text style={estilos.etiquetaOrden}>Ordenar por</Text>
            {OPCIONES_ORDEN.map((opcion) => {
              const activa = opcion.clave === orden;
              return (
                <Pressable
                  key={opcion.clave}
                  style={[estilos.chipOrden, activa && estilos.chipOrdenActivo]}
                  onPress={() => setOrden(opcion.clave)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: activa }}
                >
                  <Text style={[estilos.textoOrden, activa && estilos.textoOrdenActivo]}>
                    {opcion.etiqueta}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {obrasOrdenadas.map((obra) => {
          const esNueva =
            conAvisos &&
            vistas !== null &&
            tieneActividadNueva(obra.ultimaEvidenciaEn ?? null, vistas[obra.id]);
          return (
            <Pressable
              key={obra.id}
              style={estilos.tarjeta}
              onPress={() => manejarElegir(obra)}
              accessibilityRole="button"
              accessibilityHint={esNueva ? 'Tiene una actividad nueva' : undefined}
            >
              <View style={estilos.filaNombre}>
                <IconoEdificio color={COLORES.textoSutil} />
                <Text style={estilos.nombre}>{obra.nombre}</Text>
                {esNueva ? (
                  <View style={estilos.insigniaNueva}>
                    <Text style={estilos.textoNueva}>Nueva actividad</Text>
                  </View>
                ) : null}
              </View>
              <Dato etiqueta="Descripción" valor={obra.descripcion} />
              <Dato etiqueta="Dirección" valor={obra.direccion} />
              <View style={estilos.filaFechas}>
                <Dato etiqueta="Fecha de inicio" valor={formatearFechaCorta(obra.fechaInicio)} />
                <Dato etiqueta="Fecha de fin" valor={formatearFechaCorta(obra.fechaFinal)} />
              </View>
            </Pressable>
          );
        })}
        {pie}
      </ScrollView>
    </View>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor || '—'}</Text>
    </View>
  );
}

// "2026-10-12" → "12/10/2026", como en el Figma.
function formatearFechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

// 6. Estilos
const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: COLORES.pantalla },
  contenido: { padding: 24, gap: 16, paddingBottom: 40 },
  titulo: { ...TIPOGRAFIA.titulo1, color: COLORES.texto },
  subtitulo: { ...TIPOGRAFIA.subtitulo, color: COLORES.textoAtenuado },
  error: { ...TIPOGRAFIA.leyenda, color: COLORES.error },
  filaOrden: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  etiquetaOrden: { ...TIPOGRAFIA.leyenda, color: COLORES.textoSutil },
  chipOrden: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIOS.pildora,
    borderWidth: 1,
    borderColor: COLORES.borde,
    backgroundColor: COLORES.superficie,
  },
  chipOrdenActivo: { backgroundColor: COLORES.primario, borderColor: COLORES.primario },
  textoOrden: { ...TIPOGRAFIA.leyenda, color: COLORES.texto },
  textoOrdenActivo: { color: COLORES.superficie },
  tarjeta: {
    backgroundColor: COLORES.superficie,
    borderRadius: RADIOS.tarjeta,
    padding: 16,
    gap: 10,
    ...SOMBRAS.tarjeta,
  },
  filaNombre: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nombre: { ...TIPOGRAFIA.titulo4, color: COLORES.texto, flex: 1 },
  insigniaNueva: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIOS.pildora,
    backgroundColor: COLORES.marca,
  },
  textoNueva: { ...TIPOGRAFIA.leyenda, color: COLORES.superficie },
  filaFechas: { flexDirection: 'row', gap: 24 },
  dato: { gap: 2, flexShrink: 1 },
  etiqueta: { ...TIPOGRAFIA.leyenda, color: COLORES.textoTenue },
  valor: { ...TIPOGRAFIA.subtitulo, color: COLORES.texto },
});
