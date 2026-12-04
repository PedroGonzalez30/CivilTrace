/**
 * @archivo retroalimentacionTerceraRevision-test.tsx
 * @proyecto Civil Trace
 * @descripcion Pruebas del feature 009 en la app: asterisco en obligatorios, "Sin datos" en las
 *   métricas, orden y aviso "Nueva actividad" en las obras del supervisor, editar obra, editar
 *   actividad y notificaciones locales.
 * @autor Emilio Manuel Esquivel
 * @fecha 03/12/2026
 * @version 1.0.0
 * @requerimientos RF-07 Modificar actividad, CP08 obra, CP09 obras asignadas, CP10 actividad
 * @historial 03/12/2026 - Emilio Manuel Esquivel - Creación (feature 009)
 */

// 1. Importaciones
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notificaciones from 'expo-notifications';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CampoTexto from '@/componentes/CampoTexto';
import TarjetaMetrica from '@/componentes/TarjetaMetrica';
import * as clienteApi from '@/conexion/clienteApi';
import { revisarAvisos } from '@/hooks/useNotificacionesLocales';
import PantallaAgregarObra from '@/pantallas/dueno/PantallaAgregarObra';
import PantallaAgregarActividad from '@/pantallas/supervisor/PantallaAgregarActividad';
import PantallaEscogerObra, { ordenarObras } from '@/pantallas/supervisor/PantallaEscogerObra';
import { guardarObrasVistas, tieneActividadNueva } from '@/servicios/local/servicioAvisosLocales';
import * as actividades from '@/servicios/servicioActividades';
import * as asistencia from '@/servicios/servicioAsistencia';
import * as empresa from '@/servicios/servicioEmpresa';
import * as obras from '@/servicios/servicioObras';
import type { ActividadDetalle } from '@/tipos/actividad';
import type { ObraSupervisada } from '@/tipos/asistencia';
import { RolUsuario, type SesionAutenticacion } from '@/tipos/autenticacion';
import type { Obra } from '@/tipos/obra';

// 3. Constantes del módulo
jest.mock('@/conexion/configuracionApi', () => ({
  URL_API: 'https://api.prueba',
  TIEMPO_ESPERA_API_MS: 1000,
}));

const MEDIDAS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const Pila = createNativeStackNavigator();
const enPila = (elemento: ReactElement) => (
  <SafeAreaProvider initialMetrics={MEDIDAS}>
    <NavigationContainer>
      <Pila.Navigator screenOptions={{ headerShown: false }}>
        <Pila.Screen name="Prueba">{() => elemento}</Pila.Screen>
      </Pila.Navigator>
    </NavigationContainer>
  </SafeAreaProvider>
);

const SESION_SUPERVISOR: SesionAutenticacion = {
  token: 'tkn',
  tokenRefresco: 'ref',
  venceEn: Date.now() + 600_000,
  usuario: {
    id: 'maria',
    nombre: 'María Castro',
    correo: 'maria@ejemplo.com',
    rol: RolUsuario.SUPERVISOR,
    empresaId: 'e1',
    empresa: 'Todo Concreto',
  },
};

const OBRA_VIEJA: ObraSupervisada = {
  id: 'vieja',
  nombre: 'Hospital',
  descripcion: 'Hospital general',
  direccion: 'Reforma',
  fechaInicio: '2026-01-01',
  fechaFinal: '2026-12-20',
  creadaEn: '2026-01-01T10:00:00.000Z',
  ultimaEvidenciaEn: '2026-12-01T18:00:00.000Z',
};
const OBRA_NUEVA: ObraSupervisada = {
  id: 'nueva',
  nombre: 'Escuela',
  descripcion: 'Escuela primaria',
  direccion: 'Centro',
  fechaInicio: '2026-11-01',
  fechaFinal: '2027-06-30',
  creadaEn: '2026-11-01T10:00:00.000Z',
  ultimaEvidenciaEn: null,
};

const OBRA: Obra = {
  id: 'o1',
  nombre: 'Hospital',
  resumen: 'Hospital general',
  descripcion: 'Construcción del hospital general',
  direccion: 'Avenida Reforma 100',
  fechaInicio: '01/01/2026',
  fechaFinal: '31/12/2028',
  supervisor: 'María Castro',
  cliente: 'Ramón',
  supervisorId: 'maria',
  correoCliente: 'ramon@ejemplo.com',
};

const ACTIVIDAD: ActividadDetalle = {
  id: 'a1',
  nombre: 'Colocar loseta',
  descripcion: 'Baño del segundo piso',
  estado: 'ACTIVA',
  fechaInicio: '02/10/2026',
  fechaEntrega: '27/10/2026',
  fechaTerminada: null,
  responsable: 'Ana Sánchez',
  responsableId: 'ana',
  supervisor: 'María Castro',
  enRevision: false,
  avances: [],
  bloqueada: false,
};

// 4. Pruebas
afterEach(() => jest.restoreAllMocks());

describe('Campos obligatorios', () => {
  it('CP00-F1-APP la etiqueta lleva asterisco solo si el campo es obligatorio', async () => {
    await render(
      <>
        <CampoTexto etiqueta="Nombre" esObligatorio />
        <CampoTexto etiqueta="Teléfono" />
      </>,
    );
    expect(screen.getByText('Nombre *')).toBeTruthy();
    expect(screen.getByText('Teléfono')).toBeTruthy();
    expect(screen.getAllByLabelText('obligatorio')).toHaveLength(1);
  });
});

describe('Métricas', () => {
  it('CP20-F1-APP "Sin datos" se muestra en la tarjeta sin el formato de porcentaje', async () => {
    await render(
      <TarjetaMetrica
        titulo="Evidencias aceptadas"
        valor="Sin datos"
        colorValor="#000"
        segmentos={[{ cantidad: 0, color: '#0f0', etiqueta: 'aceptadas' }]}
      />,
    );
    expect(screen.getByText('Sin datos')).toBeTruthy();
    expect(screen.getByLabelText('Evidencias aceptadas: Sin datos')).toBeTruthy();
  });
});

describe('Obras del supervisor', () => {
  it('CP09-F1-APP ordena por más recientes o por días restantes', () => {
    expect(ordenarObras([OBRA_VIEJA, OBRA_NUEVA], 'recientes').map((o) => o.id)).toEqual([
      'nueva',
      'vieja',
    ]);
    expect(ordenarObras([OBRA_NUEVA, OBRA_VIEJA], 'diasRestantes').map((o) => o.id)).toEqual([
      'vieja',
      'nueva',
    ]);
  });

  it('CP09-F2-APP hay actividad nueva si la última evidencia es posterior a la vista', () => {
    expect(tieneActividadNueva(null, undefined)).toBe(false);
    expect(tieneActividadNueva('2026-12-01T18:00:00.000Z', undefined)).toBe(true);
    expect(tieneActividadNueva('2026-12-01T18:00:00.000Z', '2026-12-01T18:00:00.000Z')).toBe(false);
    expect(tieneActividadNueva('2026-12-02T18:00:00.000Z', '2026-12-01T18:00:00.000Z')).toBe(true);
  });

  it('CP09-F3-APP muestra "Nueva actividad" y al abrir la obra deja de mostrarlo', async () => {
    await guardarObrasVistas('maria', { vieja: '2026-11-30T00:00:00.000Z' });
    jest.spyOn(asistencia, 'listarMisObras').mockResolvedValue([OBRA_VIEJA, OBRA_NUEVA]);
    const onElegirObra = jest.fn();
    await render(
      enPila(
        <PantallaEscogerObra sesion={SESION_SUPERVISOR} onElegirObra={onElegirObra} conAvisos />,
      ),
    );

    expect(await screen.findByText('Nueva actividad')).toBeTruthy();
    // Más recientes primero: la Escuela antes que el Hospital.
    const nombres = screen.getAllByText(/^(Escuela|Hospital)$/).map((nodo) => nodo.props.children);
    expect(nombres).toEqual(['Escuela', 'Hospital']);

    await fireEvent.press(screen.getByText('Hospital'));
    expect(onElegirObra).toHaveBeenCalledWith(OBRA_VIEJA);
    await waitFor(() => expect(screen.queryByText('Nueva actividad')).toBeNull());

    await fireEvent.press(screen.getByText('Días restantes'));
    const ordenFinal = screen
      .getAllByText(/^(Escuela|Hospital)$/)
      .map((nodo) => nodo.props.children);
    expect(ordenFinal).toEqual(['Hospital', 'Escuela']);
  });
});

describe('Editar obra', () => {
  it('CP08-F1-APP el formulario llega con los datos de la obra y guarda los cambios', async () => {
    jest.spyOn(empresa, 'obtenerPersonalEmpresa').mockResolvedValue({
      supervisores: [{ id: 'maria', nombre: 'María Castro' }],
      trabajadores: [],
    } as never);
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const onAgregar = jest.fn().mockResolvedValue('ENVIADO');
    const onEditada = jest.fn();
    await render(
      enPila(
        <PantallaAgregarObra
          tokenAcceso="tkn"
          obraEditada={OBRA}
          onAgregar={onAgregar}
          onEditada={onEditada}
          onIrAlPanelPrincipal={jest.fn()}
        />,
      ),
    );

    expect(screen.getByText('Editar obra')).toBeTruthy();
    expect(screen.getByDisplayValue('Hospital')).toBeTruthy();
    expect(screen.queryByText('Trabajadores')).toBeNull();
    await fireEvent.changeText(screen.getByDisplayValue('Hospital'), 'Hospital regional');
    await fireEvent.press(screen.getByText('Guardar cambios'));

    await waitFor(() =>
      expect(onAgregar).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Hospital regional',
          supervisorId: 'maria',
          correoCliente: 'ramon@ejemplo.com',
          fechaInicio: '01/01/2026',
        }),
      ),
    );
    expect(alerta).toHaveBeenCalledWith(
      'Obra actualizada',
      'Se envió el enlace del portal al nuevo correo del cliente.',
    );
    expect(onEditada).toHaveBeenCalled();
  });
});

describe('Editar actividad (RF-07)', () => {
  it('CP10-F1-APP carga la actividad, cambia el nombre y llama a editarActividad', async () => {
    jest.spyOn(obras, 'listarTrabajadoresDeObra').mockResolvedValue({
      asignados: [{ id: 'ana', nombre: 'Ana Sánchez', oficio: null }],
      disponibles: [],
    });
    jest.spyOn(actividades, 'obtenerDetalleActividad').mockResolvedValue(ACTIVIDAD);
    const editar = jest.spyOn(actividades, 'editarActividad').mockResolvedValue(ACTIVIDAD);
    const onAgregada = jest.fn();
    await render(
      enPila(
        <PantallaAgregarActividad
          tokenAcceso="tkn"
          idObra="o1"
          idActividad="a1"
          obraNombre=""
          onRegresar={jest.fn()}
          onAgregada={onAgregada}
        />,
      ),
    );

    expect(await screen.findByDisplayValue('Colocar loseta')).toBeTruthy();
    expect(screen.getByText('Editar actividad')).toBeTruthy();
    expect(screen.getByText('Ana Sánchez')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('Colocar loseta'), 'Colocar azulejo');
    await fireEvent.press(screen.getByText('Guardar cambios'));

    await waitFor(() =>
      expect(editar).toHaveBeenCalledWith(
        'tkn',
        'o1',
        'a1',
        expect.objectContaining({
          nombre: 'Colocar azulejo',
          responsableId: 'ana',
          fechaEntrega: '27/10/2026',
        }),
      ),
    );
    expect(onAgregada).toHaveBeenCalled();
  });

  it('CP10-F2-APP el servicio manda PATCH a la actividad', async () => {
    const llamar = jest
      .spyOn(clienteApi, 'llamarApi')
      .mockResolvedValue({ actividad: { ...ACTIVIDAD, fechaEntrega: '2026-10-27' } });

    await actividades.editarActividad('tkn', 'o1', 'a1', {
      nombre: 'Colocar azulejo',
      responsableId: 'ana',
      descripcion: '',
      fechaInicio: '',
      fechaEntrega: '27/10/2026',
    });

    expect(llamar).toHaveBeenCalledWith(
      '/obras/o1/actividades/a1',
      expect.objectContaining({
        metodo: 'PATCH',
        cuerpo: expect.objectContaining({ nombre: 'Colocar azulejo', fechaEntrega: '2026-10-27' }),
      }),
    );
  });
});

describe('Notificaciones locales', () => {
  it('CP21-F1-APP la primera consulta no avisa; las siguientes muestran cada aviso', async () => {
    const llamar = jest
      .spyOn(clienteApi, 'llamarApi')
      .mockResolvedValueOnce({ ahora: '2026-12-03T10:00:00.000Z', avisos: [] })
      .mockResolvedValueOnce({
        ahora: '2026-12-03T10:01:00.000Z',
        avisos: [
          {
            id: 'evidencia:1',
            tipo: 'EVIDENCIA_NUEVA',
            titulo: 'Nueva actividad en Hospital',
            mensaje: 'Ana Sánchez subió una evidencia de «Colocar loseta».',
            obraId: 'o1',
            actividadId: 'a1',
            fecha: '2026-12-03T10:00:30.000Z',
          },
        ],
      });
    const mostrar = jest.mocked(Notificaciones.scheduleNotificationAsync);
    mostrar.mockClear();

    expect(await revisarAvisos('tkn', 'usuario-avisos')).toBe(0);
    expect(llamar).toHaveBeenLastCalledWith('/notificaciones', { tokenAcceso: 'tkn' });

    expect(await revisarAvisos('tkn', 'usuario-avisos')).toBe(1);
    expect(llamar).toHaveBeenLastCalledWith(
      `/notificaciones?desde=${encodeURIComponent('2026-12-03T10:00:00.000Z')}`,
      { tokenAcceso: 'tkn' },
    );
    expect(mostrar).toHaveBeenCalledWith({
      content: expect.objectContaining({ title: 'Nueva actividad en Hospital' }),
      trigger: null,
    });
  });
});
