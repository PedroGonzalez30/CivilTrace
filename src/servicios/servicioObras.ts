/**
 * @archivo servicioObras.ts
 * @proyecto Civil Trace
 * @descripcion Consulta, crea y edita obras en la API.
 * @autor Pedro Ivan Gonzalez Valdez
 * @fecha 16/11/2026
 * @version 1.1.0
 * @requerimientos RF-44 Mostrar obras
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Editar obra (feature 009)
 */

// 1. Importaciones
import { ErrorApi, llamarApi } from '@/conexion/clienteApi';
import type { ResultadoEnlacePortal } from '@/tipos/entrega';
import type { DatosNuevaObra, Obra } from '@/tipos/obra';
import { convertirFechaLocalAIso, convertirIsoAFechaLocal } from '@/utilidades/formatearFecha';

// 3. Constantes del módulo
const MENSAJE_RESPUESTA_INVALIDA = 'El servidor envió una respuesta inesperada';
const MENSAJE_FECHA_INVALIDA = 'Revisa las fechas de la obra';
const SIN_DATO = '—';

// 4. Funciones privadas
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

function textoOSinDato(valor: unknown): string {
  return typeof valor === 'string' && valor.trim() ? valor : SIN_DATO;
}

/**
 * Convierte una obra de la API en una Obra de la app, comprobando que traiga todo.
 */
function aObra(valor: unknown): Obra {
  if (!esObjeto(valor)) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }

  const { id, nombre, direccion, fechaInicio, fechaFinal } = valor;
  if (
    typeof id !== 'string' ||
    typeof nombre !== 'string' ||
    typeof direccion !== 'string' ||
    typeof fechaInicio !== 'string' ||
    typeof fechaFinal !== 'string'
  ) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }

  const inicio = convertirIsoAFechaLocal(fechaInicio);
  const fin = convertirIsoAFechaLocal(fechaFinal);
  if (!inicio || !fin) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }

  return {
    id,
    nombre,
    resumen: textoOSinDato(valor.resumen),
    descripcion: textoOSinDato(valor.descripcion),
    direccion,
    fechaInicio: inicio,
    fechaFinal: fin,
    supervisor: textoOSinDato(valor.supervisor),
    cliente: textoOSinDato(valor.cliente),
    supervisorId: typeof valor.supervisorId === 'string' ? valor.supervisorId : '',
    correoCliente: typeof valor.correoCliente === 'string' ? valor.correoCliente : '',
  };
}

// 5. Funciones públicas
/**
 * Pide las obras de la empresa del usuario.
 *
 * @param tokenAcceso - Token de acceso de la sesión.
 * @returns Las obras de la empresa; vacío si no tiene ninguna.
 * @throws ErrorApi si no hay conexión o la sesión expiró.
 */
export async function obtenerObras(tokenAcceso: string): Promise<Obra[]> {
  const respuesta = await llamarApi('/obras', { tokenAcceso });
  if (!esObjeto(respuesta) || !Array.isArray(respuesta.obras)) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }
  return respuesta.obras.map(aObra);
}

function aResultadoEnlace(valor: unknown): ResultadoEnlacePortal | null {
  return ['ENVIADO', 'FALLIDO', 'SIN_CORREO'].includes(String(valor))
    ? (valor as ResultadoEnlacePortal)
    : null;
}

/**
 * Edita los datos de una obra (feature 009, solo el dueño). Si cambió el correo del cliente, la API
 * le manda el enlace del portal al correo nuevo.
 *
 * @throws ErrorApi con el mensaje de la API si los datos no son válidos.
 */
export async function editarObra(
  tokenAcceso: string,
  idObra: string,
  datos: DatosNuevaObra,
): Promise<ObraCreada> {
  const fechaInicio = convertirFechaLocalAIso(datos.fechaInicio);
  const fechaFinal = convertirFechaLocalAIso(datos.fechaFin);
  if (!fechaInicio || !fechaFinal) {
    throw new ErrorApi(MENSAJE_FECHA_INVALIDA, null);
  }
  const respuesta = await llamarApi(`/obras/${encodeURIComponent(idObra)}`, {
    metodo: 'PATCH',
    tokenAcceso,
    cuerpo: {
      nombre: datos.nombre.trim(),
      descripcion: datos.descripcion.trim(),
      cliente: datos.cliente.trim(),
      correoCliente: datos.correoCliente.trim(),
      direccion: datos.direccion.trim(),
      fechaInicio,
      fechaFinal,
      supervisorId: datos.supervisorId,
    },
  });
  if (!esObjeto(respuesta)) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }
  return { obra: aObra(respuesta.obra), enlacePortal: aResultadoEnlace(respuesta.enlacePortal) };
}

export interface ObraCreada {
  obra: Obra;
  // Correo con el enlace del portal que la API manda al crear la obra (RF-65, feature 004).
  enlacePortal: ResultadoEnlacePortal | null;
}

/**
 * Crea una obra. Solo el dueño tiene permiso.
 *
 * @param tokenAcceso - Token de acceso de la sesión.
 * @param datos - Datos del formulario (fechas como DD/MM/AAAA).
 * @returns La obra creada y si salió el correo con el enlace del portal.
 * @throws ErrorApi con un mensaje en español si los datos no son válidos o no hay conexión.
 */
export async function crearObra(tokenAcceso: string, datos: DatosNuevaObra): Promise<ObraCreada> {
  const fechaInicio = convertirFechaLocalAIso(datos.fechaInicio);
  const fechaFinal = convertirFechaLocalAIso(datos.fechaFin);
  if (!fechaInicio || !fechaFinal) {
    throw new ErrorApi(MENSAJE_FECHA_INVALIDA, null);
  }

  const respuesta = await llamarApi('/obras', {
    metodo: 'POST',
    tokenAcceso,
    cuerpo: {
      nombre: datos.nombre.trim(),
      descripcion: datos.descripcion.trim(),
      cliente: datos.cliente.trim(),
      correoCliente: datos.correoCliente.trim(),
      direccion: datos.direccion.trim(),
      fechaInicio,
      fechaFinal,
      // Si va vacío no se manda: la API deja la obra sin supervisor.
      supervisorId: datos.supervisorId || undefined,
      trabajadoresIds: datos.trabajadoresIds,
    },
  });
  if (!esObjeto(respuesta)) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }
  return { obra: aObra(respuesta.obra), enlacePortal: aResultadoEnlace(respuesta.enlacePortal) };
}

// Feature 006 (RF-68 Asignar trabajadores a una obra, SRS v5.0).
export interface PersonaObra {
  id: string;
  nombre: string;
  oficio: string | null;
}

export interface TrabajadoresDeObra {
  asignados: PersonaObra[];
  disponibles: PersonaObra[];
}

function aTrabajadoresDeObra(valor: unknown): TrabajadoresDeObra {
  if (!esObjeto(valor) || !Array.isArray(valor.asignados) || !Array.isArray(valor.disponibles)) {
    throw new ErrorApi(MENSAJE_RESPUESTA_INVALIDA, null);
  }
  return {
    asignados: valor.asignados as PersonaObra[],
    disponibles: valor.disponibles as PersonaObra[],
  };
}

/**
 * Trabajadores de la empresa asignados y disponibles para una obra.
 *
 * @param tokenAcceso - Token del supervisor de la obra o del dueño.
 * @param idObra - Obra.
 */
export async function listarTrabajadoresDeObra(
  tokenAcceso: string,
  idObra: string,
): Promise<TrabajadoresDeObra> {
  return aTrabajadoresDeObra(
    await llamarApi(`/obras/${encodeURIComponent(idObra)}/trabajadores`, { tokenAcceso }),
  );
}

/**
 * Asigna trabajadores a una obra ya creada (RF-68).
 *
 * @param tokenAcceso - Token del supervisor de la obra o del dueño.
 * @param idObra - Obra.
 * @param trabajadoresIds - Trabajadores elegidos.
 * @returns La lista actualizada.
 */
export async function asignarTrabajadores(
  tokenAcceso: string,
  idObra: string,
  trabajadoresIds: string[],
): Promise<TrabajadoresDeObra> {
  return aTrabajadoresDeObra(
    await llamarApi(`/obras/${encodeURIComponent(idObra)}/trabajadores`, {
      metodo: 'POST',
      tokenAcceso,
      cuerpo: { trabajadoresIds },
    }),
  );
}
