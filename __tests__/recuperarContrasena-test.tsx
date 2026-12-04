/**
 * @archivo recuperarContrasena-test.tsx
 * @proyecto Civil Trace
 * @descripcion Pruebas del feature 010 (D-42): pedir un código al correo y poner una contraseña
 *   nueva desde "¿Olvidaste tu contraseña?".
 * @autor Emilio Manuel Esquivel
 * @fecha 04/12/2026
 * @version 1.0.0
 * @requerimientos RF-03 Iniciar sesión (recuperación de acceso)
 * @historial 04/12/2026 - Emilio Manuel Esquivel - Creación (feature 010)
 */

// 1. Importaciones
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorApi } from '@/conexion/clienteApi';
import PantallaRecuperarContrasena from '@/pantallas/comunes/PantallaRecuperarContrasena';
import * as servicioAutenticacion from '@/servicios/servicioAutenticacion';
import { validarRestablecerContrasena } from '@/utilidades/validacionAutenticacion';

// 3. Constantes del módulo
jest.mock('@/conexion/configuracionApi', () => ({
  URL_API: 'https://api.prueba',
  TIEMPO_ESPERA_API_MS: 1000,
}));

const MEDIDAS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function mostrarPantalla(onRegresar = jest.fn()) {
  await render(
    <SafeAreaProvider initialMetrics={MEDIDAS}>
      <PantallaRecuperarContrasena onRegresar={onRegresar} />
    </SafeAreaProvider>,
  );
  return onRegresar;
}

async function pedirCodigo(correo = 'ana@ejemplo.com') {
  await fireEvent.changeText(screen.getByPlaceholderText('nombre@ejemplo.com'), correo);
  await fireEvent.press(screen.getByText('Enviar código'));
}

// 4. Pruebas
afterEach(() => jest.restoreAllMocks());

describe('Recuperar contraseña (feature 010, D-42)', () => {
  it('CP03-R1-APP pide el código y pone la contraseña nueva', async () => {
    const solicitar = jest
      .spyOn(servicioAutenticacion, 'solicitarRecuperacion')
      .mockResolvedValue();
    const restablecer = jest
      .spyOn(servicioAutenticacion, 'restablecerContrasena')
      .mockResolvedValue();
    const onRegresar = await mostrarPantalla();

    await pedirCodigo(' ana@ejemplo.com ');
    await waitFor(() => expect(solicitar).toHaveBeenCalledWith('ana@ejemplo.com'));
    expect(await screen.findByText(/Si ana@ejemplo.com tiene una cuenta/)).toBeTruthy();
    expect(screen.getByText('Reenviar código en 60 s')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('123456'), '482913');
    const [nueva, confirmacion] = screen.getAllByPlaceholderText('••••••••••••');
    await fireEvent.changeText(nueva, 'NuevaSegura1');
    await fireEvent.changeText(confirmacion, 'NuevaSegura1');
    await fireEvent.press(screen.getByText('Cambiar contraseña'));

    await waitFor(() =>
      expect(restablecer).toHaveBeenCalledWith('ana@ejemplo.com', '482913', 'NuevaSegura1'),
    );
    expect(await screen.findByText('Contraseña actualizada')).toBeTruthy();
    await fireEvent.press(screen.getByText('Iniciar sesión'));
    expect(onRegresar).toHaveBeenCalled();
  });

  it('CP03-R2-APP muestra el error de la API si el código no sirve', async () => {
    jest.spyOn(servicioAutenticacion, 'solicitarRecuperacion').mockResolvedValue();
    jest
      .spyOn(servicioAutenticacion, 'restablecerContrasena')
      .mockRejectedValue(new ErrorApi('Código incorrecto. Te quedan 4 intentos', 400));
    await mostrarPantalla();

    await pedirCodigo();
    await fireEvent.changeText(await screen.findByPlaceholderText('123456'), '000000');
    const [nueva, confirmacion] = screen.getAllByPlaceholderText('••••••••••••');
    await fireEvent.changeText(nueva, 'NuevaSegura1');
    await fireEvent.changeText(confirmacion, 'NuevaSegura1');
    await fireEvent.press(screen.getByText('Cambiar contraseña'));

    expect(await screen.findByText('Código incorrecto. Te quedan 4 intentos')).toBeTruthy();
  });

  it('CP03-R3-APP no pide nada con un correo inválido y permite cambiar de correo', async () => {
    const solicitar = jest
      .spyOn(servicioAutenticacion, 'solicitarRecuperacion')
      .mockResolvedValue();
    await mostrarPantalla();

    await pedirCodigo('no-es-correo');
    expect(await screen.findByText('Correo inválido')).toBeTruthy();
    expect(solicitar).not.toHaveBeenCalled();

    await pedirCodigo('ana@ejemplo.com');
    await fireEvent.press(await screen.findByText('Usar otro correo'));
    expect(screen.getByText('Enviar código')).toBeTruthy();
  });

  it('CP03-R4-APP valida el código de 6 dígitos y las reglas de la contraseña', () => {
    expect(
      validarRestablecerContrasena({
        codigo: '12a456',
        contrasenaNueva: 'debil',
        confirmacion: 'otra',
      }),
    ).toEqual({
      codigo: 'El código tiene 6 dígitos',
      contrasenaNueva: 'La contraseña necesita: mínimo 8 caracteres',
      confirmacion: 'Las contraseñas no coinciden',
    });
    expect(
      validarRestablecerContrasena({
        codigo: '123456',
        contrasenaNueva: 'NuevaSegura1',
        confirmacion: 'NuevaSegura1',
      }),
    ).toEqual({ codigo: undefined, contrasenaNueva: undefined, confirmacion: undefined });
  });
});
