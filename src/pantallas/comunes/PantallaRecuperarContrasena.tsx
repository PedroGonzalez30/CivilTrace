/**
 * @archivo PantallaRecuperarContrasena.tsx
 * @proyecto Civil Trace
 * @descripcion Recuperar la contraseña olvidada en dos pasos (D-42): se pide un código al correo y
 *   con él se pone una contraseña nueva. Se abre desde "¿Olvidaste tu contraseña?".
 * @autor Emilio Manuel Esquivel
 * @fecha 04/12/2026
 * @version 1.0.0
 * @requerimientos RF-03 Iniciar sesión (recuperación de acceso)
 * @historial 04/12/2026 - Emilio Manuel Esquivel - Creación (feature 010)
 */

// 1. Importaciones
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BotonPrincipal,
  CampoTexto,
  EncabezadoApp,
  EncabezadoPantalla,
  IconoFlechaIzquierda,
  ModalExito,
  TarjetaFormulario,
} from '@/componentes';
import type { CampoTextoRef } from '@/componentes';
import { COLORES } from '@/constantes/colores';
import { TIPOGRAFIA } from '@/constantes/tema';
import {
  avisoCodigoEnviado,
  TEXTOS_INICIO_SESION,
  TEXTOS_RECUPERAR_CONTRASENA as TEXTOS,
} from '@/constantes/textos';
import { useFormulario } from '@/hooks/useFormulario';
import { restablecerContrasena, solicitarRecuperacion } from '@/servicios/servicioAutenticacion';
import {
  CAMPOS_RESTABLECER_CONTRASENA,
  CAMPOS_SOLICITUD_RECUPERACION,
  validarRestablecerContrasena,
  validarSolicitudRecuperacion,
} from '@/utilidades/validacionAutenticacion';

// 2. Tipos e interfaces
interface PantallaRecuperarContrasenaProps {
  onRegresar: () => void;
}

// 3. Constantes del módulo
const TAMANO_ICONO_VOLVER = 18;
const ESPACIO_INFERIOR_BASE = 24;
// La API manda a lo más un código por minuto a cada cuenta (D-42).
const SEGUNDOS_PARA_REENVIAR = 60;
const MILISEGUNDOS_POR_SEGUNDO = 1000;

// 4. Componente principal
export default function PantallaRecuperarContrasena({
  onRegresar,
}: PantallaRecuperarContrasenaProps) {
  const margenesSeguros = useSafeAreaInsets();
  const referenciaNueva = useRef<CampoTextoRef>(null);
  const referenciaConfirmacion = useRef<CampoTextoRef>(null);
  const [correoEnviado, setCorreoEnviado] = useState<string | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const [errorReenvio, setErrorReenvio] = useState<string | null>(null);
  const [esExitoVisible, setEsExitoVisible] = useState(false);

  useEffect(() => {
    if (segundosRestantes <= 0) {
      return undefined;
    }
    const temporizador = setTimeout(
      () => setSegundosRestantes((anteriores) => anteriores - 1),
      MILISEGUNDOS_POR_SEGUNDO,
    );
    return () => clearTimeout(temporizador);
  }, [segundosRestantes]);

  const solicitud = useFormulario({
    campos: CAMPOS_SOLICITUD_RECUPERACION,
    valoresIniciales: { correo: '' },
    validar: validarSolicitudRecuperacion,
    onEnviar: async ({ correo }) => {
      const limpio = correo.trim();
      await solicitarRecuperacion(limpio);
      setCorreoEnviado(limpio);
      setSegundosRestantes(SEGUNDOS_PARA_REENVIAR);
    },
  });

  const restablecimiento = useFormulario({
    campos: CAMPOS_RESTABLECER_CONTRASENA,
    valoresIniciales: { codigo: '', contrasenaNueva: '', confirmacion: '' },
    validar: validarRestablecerContrasena,
    onEnviar: async ({ codigo, contrasenaNueva }) => {
      await restablecerContrasena(correoEnviado ?? '', codigo.trim(), contrasenaNueva);
      setEsExitoVisible(true);
    },
  });

  const manejarReenviar = async () => {
    if (!correoEnviado || segundosRestantes > 0) {
      return;
    }
    setErrorReenvio(null);
    try {
      await solicitarRecuperacion(correoEnviado);
      setSegundosRestantes(SEGUNDOS_PARA_REENVIAR);
    } catch (error) {
      setErrorReenvio(error instanceof Error ? error.message : null);
    }
  };

  const manejarOtroCorreo = () => {
    setCorreoEnviado(null);
    setSegundosRestantes(0);
    setErrorReenvio(null);
    restablecimiento.reiniciar();
  };

  const errorEnvio = correoEnviado ? restablecimiento.errorEnvio : solicitud.errorEnvio;

  return (
    <View style={estilos.contenedor}>
      <EncabezadoApp />
      {/* En Android de borde a borde el sistema ya no sube la pantalla: se hace aquí (D-27). */}
      <KeyboardAvoidingView style={estilos.flexible} behavior="padding">
        <ScrollView
          contentContainerStyle={[
            estilos.contenido,
            { paddingBottom: ESPACIO_INFERIOR_BASE + margenesSeguros.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable style={estilos.volver} onPress={onRegresar} hitSlop={8}>
            <IconoFlechaIzquierda tamano={TAMANO_ICONO_VOLVER} color={COLORES.marca} />
            <Text style={estilos.textoVolver}>{TEXTOS.volver}</Text>
          </Pressable>
          <EncabezadoPantalla
            titulo={TEXTOS.titulo}
            subtitulo={correoEnviado ? TEXTOS.subtituloCodigo : TEXTOS.subtituloCorreo}
          />
          {correoEnviado ? (
            <>
              <Text style={estilos.aviso}>{avisoCodigoEnviado(correoEnviado)}</Text>
              <TarjetaFormulario>
                <CampoTexto
                  etiqueta={TEXTOS.etiquetaCodigo}
                  esObligatorio
                  textoMarcador={TEXTOS.marcadorCodigo}
                  valor={restablecimiento.valores.codigo}
                  error={restablecimiento.obtenerError('codigo')}
                  editable={!restablecimiento.estaEnviando}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  returnKeyType="next"
                  onCambiarTexto={restablecimiento.manejarCambio('codigo')}
                  onPerderFoco={restablecimiento.manejarPerdidaFoco('codigo')}
                  onEnviar={() => referenciaNueva.current?.focus()}
                />
                <CampoTexto
                  etiqueta={TEXTOS.etiquetaNueva}
                  esObligatorio
                  textoMarcador={TEXTOS.marcadorContrasena}
                  valor={restablecimiento.valores.contrasenaNueva}
                  error={restablecimiento.obtenerError('contrasenaNueva')}
                  editable={!restablecimiento.estaEnviando}
                  puedeAlternarVisibilidad
                  autoCapitalize="none"
                  autoComplete="new-password"
                  returnKeyType="next"
                  referenciaEntrada={referenciaNueva}
                  onCambiarTexto={restablecimiento.manejarCambio('contrasenaNueva')}
                  onPerderFoco={restablecimiento.manejarPerdidaFoco('contrasenaNueva')}
                  onEnviar={() => referenciaConfirmacion.current?.focus()}
                />
                <CampoTexto
                  etiqueta={TEXTOS.etiquetaConfirmacion}
                  esObligatorio
                  textoMarcador={TEXTOS.marcadorContrasena}
                  valor={restablecimiento.valores.confirmacion}
                  error={restablecimiento.obtenerError('confirmacion')}
                  editable={!restablecimiento.estaEnviando}
                  puedeAlternarVisibilidad
                  autoCapitalize="none"
                  autoComplete="new-password"
                  returnKeyType="done"
                  referenciaEntrada={referenciaConfirmacion}
                  onCambiarTexto={restablecimiento.manejarCambio('confirmacion')}
                  onPerderFoco={restablecimiento.manejarPerdidaFoco('confirmacion')}
                  onEnviar={restablecimiento.manejarEnvio}
                />
              </TarjetaFormulario>
            </>
          ) : (
            <TarjetaFormulario>
              <CampoTexto
                etiqueta={TEXTOS.etiquetaCorreo}
                esObligatorio
                textoMarcador={TEXTOS_INICIO_SESION.marcadorCorreo}
                valor={solicitud.valores.correo}
                error={solicitud.obtenerError('correo')}
                editable={!solicitud.estaEnviando}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="send"
                onCambiarTexto={solicitud.manejarCambio('correo')}
                onPerderFoco={solicitud.manejarPerdidaFoco('correo')}
                onEnviar={solicitud.manejarEnvio}
              />
            </TarjetaFormulario>
          )}
          {errorEnvio ? <Text style={estilos.error}>{errorEnvio}</Text> : null}
          {errorReenvio ? <Text style={estilos.error}>{errorReenvio}</Text> : null}
          <View style={estilos.acciones}>
            {correoEnviado ? (
              <>
                <BotonPrincipal
                  etiqueta={TEXTOS.cambiar}
                  estaCargando={restablecimiento.estaEnviando}
                  onPresionar={restablecimiento.manejarEnvio}
                />
                <Text
                  style={[estilos.enlace, segundosRestantes > 0 && estilos.enlaceInactivo]}
                  onPress={manejarReenviar}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: segundosRestantes > 0 }}
                >
                  {segundosRestantes > 0
                    ? `${TEXTOS.reenviar} en ${segundosRestantes} s`
                    : TEXTOS.reenviar}
                </Text>
                <Text style={estilos.enlace} onPress={manejarOtroCorreo} accessibilityRole="button">
                  {TEXTOS.otroCorreo}
                </Text>
              </>
            ) : (
              <BotonPrincipal
                etiqueta={TEXTOS.enviarCodigo}
                estaCargando={solicitud.estaEnviando}
                onPresionar={solicitud.manejarEnvio}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {esExitoVisible ? (
        <ModalExito
          titulo={TEXTOS.exitoTitulo}
          descripcion={TEXTOS.exitoDescripcion}
          etiquetaBoton={TEXTOS.etiquetaAceptar}
          onCerrar={onRegresar}
          onAceptar={onRegresar}
        />
      ) : null}
    </View>
  );
}

// 5. Estilos
const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: COLORES.fondo },
  flexible: { flex: 1 },
  contenido: { gap: 24, paddingTop: 10, paddingHorizontal: 24 },
  volver: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    height: 24,
  },
  textoVolver: { ...TIPOGRAFIA.enlace, color: COLORES.marca },
  aviso: { ...TIPOGRAFIA.leyenda, color: COLORES.textoAtenuado },
  error: { textAlign: 'center', ...TIPOGRAFIA.leyenda, color: COLORES.error },
  acciones: { gap: 16 },
  enlace: { alignSelf: 'center', ...TIPOGRAFIA.enlace, color: COLORES.primario },
  enlaceInactivo: { color: COLORES.textoSutil },
});
