/**
 * @archivo PantallaAgregarActividad.tsx
 * @proyecto Civil Trace
 * @descripcion El supervisor agrega una actividad a su obra (Figma Sup_Agregar1ActividadObra,
 *   168:781): nombre, principal responsable (trabajadores de la obra), descripción, fecha de
 *   inicio y fecha de fin estimada. Con `idActividad` edita una actividad existente (supervisor de
 *   la obra o dueño).
 * @autor Emilio Manuel Esquivel
 * @fecha 24/11/2026
 * @version 1.1.0
 * @requerimientos CP10 Registrar y modificar actividad, RF-07 Modificar actividad
 * @historial 24/11/2026 - Emilio Manuel Esquivel - Creación (feature 003)
 *   03/12/2026 - Emilio Manuel Esquivel - Modo edición, asterisco en los obligatorios y
 *   responsables desde los trabajadores asignados a la obra, que también puede consultar el dueño
 *   (feature 009, RF-07)
 */

// 1. Importaciones
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import BotonPrincipal from '@/componentes/BotonPrincipal';
import CampoTexto from '@/componentes/CampoTexto';
import EncabezadoApp from '@/componentes/EncabezadoApp';
import { IconoChevronIzquierda } from '@/componentes/Iconos';
import SelectorOpcion, { type OpcionSelector } from '@/componentes/SelectorOpcion';
import TarjetaFormulario from '@/componentes/TarjetaFormulario';
import { ErrorApi } from '@/conexion/clienteApi';
import { COLORES } from '@/constantes/colores';
import { RADIOS, SOMBRAS, TIPOGRAFIA } from '@/constantes/tema';
import {
  crearActividad,
  editarActividad,
  obtenerDetalleActividad,
} from '@/servicios/servicioActividades';
import { listarTrabajadoresDeObra } from '@/servicios/servicioObras';
import type { ActividadDetalle, DatosNuevaActividad } from '@/tipos/actividad';
import { aplicarMascaraFecha } from '@/utilidades/formatearFecha';
import { type ErroresActividad, validarActividad } from '@/utilidades/validacionActividad';

// 2. Tipos e interfaces
interface PantallaAgregarActividadProps {
  tokenAcceso: string;
  idObra: string;
  obraNombre: string;
  onRegresar: () => void;
  onAgregada: () => void;
  // Feature 009: con el id, la pantalla edita esa actividad.
  idActividad?: string;
}

type CampoTextoActividad = Exclude<keyof DatosNuevaActividad, 'responsableId'>;

// 3. Constantes del módulo
const VALORES_INICIALES: DatosNuevaActividad = {
  nombre: '',
  responsableId: '',
  descripcion: '',
  fechaInicio: '',
  fechaEntrega: '',
};
const MENSAJE_ERROR = 'No se pudo agregar la actividad. Intenta de nuevo.';
const MENSAJE_ERROR_EDICION = 'No se pudieron guardar los cambios. Intenta de nuevo.';
const MENSAJE_ERROR_CARGA = 'No se pudo cargar la actividad.';
const MENSAJE_SIN_TRABAJADORES = 'Esta obra no tiene trabajadores asignados.';

// 4. Funciones auxiliares
function valoresDeActividad(actividad: ActividadDetalle): DatosNuevaActividad {
  return {
    nombre: actividad.nombre,
    responsableId: actividad.responsableId ?? '',
    descripcion: actividad.descripcion,
    fechaInicio: actividad.fechaInicio ?? '',
    fechaEntrega: actividad.fechaEntrega,
  };
}

// 5. Componente principal
export default function PantallaAgregarActividad({
  tokenAcceso,
  idObra,
  obraNombre,
  onRegresar,
  onAgregada,
  idActividad,
}: PantallaAgregarActividadProps) {
  const esEdicion = idActividad !== undefined;
  const [valores, setValores] = useState<DatosNuevaActividad>(VALORES_INICIALES);
  const [errores, setErrores] = useState<ErroresActividad>({});
  const [trabajadores, setTrabajadores] = useState<OpcionSelector[] | null>(null);
  const [cargandoActividad, setCargandoActividad] = useState(esEdicion);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Los responsables posibles son los trabajadores asignados a la obra. Al editar se carga la
  // actividad; si su responsable ya no está asignado, se conserva como opción.
  useEffect(() => {
    let cancelado = false;
    const cargarTrabajadores = listarTrabajadoresDeObra(tokenAcceso, idObra)
      .then(({ asignados }) => asignados.map(({ id, nombre }) => ({ id, etiqueta: nombre })))
      .catch(() => [] as OpcionSelector[]);
    const cargarActividad = idActividad
      ? obtenerDetalleActividad(tokenAcceso, idObra, idActividad)
      : Promise.resolve(null);

    Promise.all([cargarTrabajadores, cargarActividad])
      .then(([opciones, actividad]) => {
        if (cancelado) {
          return;
        }
        if (actividad) {
          setValores(valoresDeActividad(actividad));
          const faltaResponsable =
            actividad.responsableId &&
            !opciones.some((opcion) => opcion.id === actividad.responsableId);
          if (faltaResponsable && actividad.responsableId) {
            opciones.push({ id: actividad.responsableId, etiqueta: actividad.responsable });
          }
        }
        setTrabajadores(opciones);
      })
      .catch((falla: unknown) => {
        if (!cancelado) {
          setTrabajadores([]);
          setError(falla instanceof ErrorApi ? falla.message : MENSAJE_ERROR_CARGA);
        }
      })
      .finally(() => {
        if (!cancelado) {
          setCargandoActividad(false);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [tokenAcceso, idObra, idActividad]);

  const cambiar =
    (clave: keyof DatosNuevaActividad, esFecha = false) =>
    (texto: string) => {
      setValores((anteriores) => ({
        ...anteriores,
        [clave]: esFecha ? aplicarMascaraFecha(texto) : texto,
      }));
      setErrores((anteriores) => ({ ...anteriores, [clave]: undefined }));
      setError(null);
    };

  const manejarGuardar = async () => {
    const encontrados = validarActividad(valores);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) {
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      if (idActividad) {
        await editarActividad(tokenAcceso, idObra, idActividad, valores);
      } else {
        await crearActividad(tokenAcceso, idObra, valores);
      }
      onAgregada();
    } catch (falla) {
      const generico = esEdicion ? MENSAJE_ERROR_EDICION : MENSAJE_ERROR;
      setError(falla instanceof ErrorApi ? falla.message : generico);
    } finally {
      setEnviando(false);
    }
  };

  const campo = (
    clave: CampoTextoActividad,
    etiqueta: string,
    textoMarcador: string,
    extra: { esFecha?: boolean; esMultilinea?: boolean; esObligatorio?: boolean } = {},
  ) => (
    <CampoTexto
      etiqueta={etiqueta}
      esObligatorio={extra.esObligatorio}
      textoMarcador={textoMarcador}
      valor={valores[clave]}
      error={errores[clave]}
      editable={!enviando}
      esMultilinea={extra.esMultilinea}
      keyboardType={extra.esFecha ? 'number-pad' : 'default'}
      onCambiarTexto={cambiar(clave, extra.esFecha)}
    />
  );

  return (
    <View style={estilos.contenedor}>
      <EncabezadoApp />
      {/* En Android de borde a borde el sistema ya no sube la pantalla: se hace aquí (D-27). */}
      <KeyboardAvoidingView style={estilos.teclado} behavior="padding">
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.encabezado}>
            <Pressable style={estilos.regresar} onPress={onRegresar} accessibilityLabel="Regresar">
              <IconoChevronIzquierda tamano={20} color={COLORES.textoAtenuado} />
            </Pressable>
            <Text style={estilos.titulo}>
              {esEdicion ? 'Editar actividad' : `Agregar actividad para ${obraNombre}`}
            </Text>
          </View>
          <Text style={estilos.subtitulo}>
            {esEdicion
              ? 'Corrige los datos de la actividad'
              : 'Completa los datos para agregar una actividad'}
          </Text>
          {cargandoActividad ? (
            <ActivityIndicator color={COLORES.marca} style={estilos.cargando} />
          ) : (
            <TarjetaFormulario estilo={estilos.tarjeta}>
              {campo('nombre', 'Nombre de la actividad', 'Colocar loseta', { esObligatorio: true })}
              <SelectorOpcion
                etiqueta="Principal responsable"
                esObligatorio
                valor={valores.responsableId}
                textoMarcador="Elige a un trabajador"
                opciones={trabajadores ?? []}
                error={errores.responsableId}
                onSeleccionar={cambiar('responsableId')}
              />
              {trabajadores !== null && trabajadores.length === 0 ? (
                <Text style={estilos.ayuda}>{MENSAJE_SIN_TRABAJADORES}</Text>
              ) : null}
              {campo('descripcion', 'Descripción', 'Colocar loseta en baño de segundo piso', {
                esMultilinea: true,
              })}
              {campo('fechaInicio', 'Fecha de inicio', '02/10/2026', { esFecha: true })}
              {campo('fechaEntrega', 'Fecha de fin estimada', '27/10/2026', {
                esFecha: true,
                esObligatorio: true,
              })}
              {error ? <Text style={estilos.error}>{error}</Text> : null}
              <BotonPrincipal
                etiqueta={esEdicion ? 'Guardar cambios' : 'Agregar'}
                estaCargando={enviando}
                onPresionar={() => void manejarGuardar()}
              />
            </TarjetaFormulario>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// 6. Estilos
const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: COLORES.pantalla },
  teclado: { flex: 1 },
  contenido: { padding: 18, gap: 10, paddingBottom: 40 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  regresar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORES.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    ...SOMBRAS.tarjeta,
  },
  titulo: { ...TIPOGRAFIA.titulo2, color: COLORES.texto, flex: 1 },
  subtitulo: { ...TIPOGRAFIA.leyenda, color: COLORES.textoAtenuado },
  cargando: { marginTop: 24 },
  tarjeta: { gap: 12, padding: 18, borderRadius: RADIOS.tarjeta },
  ayuda: { ...TIPOGRAFIA.leyenda, color: COLORES.textoSutil },
  error: { ...TIPOGRAFIA.leyenda, color: COLORES.error },
});
