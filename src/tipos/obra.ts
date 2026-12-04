/**
 * @archivo obra.ts
 * @proyecto Civil Trace
 * @descripcion Interfaz que describe una obra de construcción.
 * @autor POR_COMPLETAR
 * @fecha POR_COMPLETAR
 * @version 1.1.0
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Supervisor y correo del cliente para editar la
 *   obra (feature 009)
 */

export interface Obra {
  id: string;
  nombre: string;
  resumen: string;
  descripcion: string;
  direccion: string;
  fechaInicio: string;
  fechaFinal: string;
  supervisor: string;
  cliente: string;
  // Feature 009: para editar la obra.
  supervisorId: string;
  correoCliente: string;
}

export interface DatosNuevaObra {
  nombre: string;
  descripcion: string;
  cliente: string;
  correoCliente: string;
  direccion: string;
  fechaInicio: string;
  fechaFin: string;
  // Vacío significa obra sin supervisor.
  supervisorId: string;
  trabajadoresIds: string[];
}
