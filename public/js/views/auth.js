/* Vistas de inicio de sesión y registro. */

import { api } from '../api.js';
import { setSession } from '../state.js';
import { navigate } from '../router.js';
import { $ } from '../ui/dom.js';
import { icon, setBusy } from '../ui/components.js';
import { toast } from '../ui/toast.js';

function bindPasswordToggles(scope) {
  scope.querySelectorAll('.pw-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const input = button.closest('.pw-wrap')?.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.innerHTML = icon(show ? 'eye-off' : 'eye');
      button.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
  });
}

function showError(selector, message) {
  const box = $(selector);
  if (!box) return;
  box.textContent = message;
  box.hidden = false;
}

export async function login() {
  $('#contenido').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-card card">
        <div class="auth-brand">${icon('box')}<span>InventaPyME</span></div>
        <h1>Bienvenido de nuevo</h1>
        <p>Ingresa para administrar tu inventario y pedidos.</p>
        <form id="login-form" novalidate>
          <div class="field">
            <label for="login-correo">Correo</label>
            <input id="login-correo" name="correo" type="email" autocomplete="email" placeholder="tu@correo.com" required>
          </div>
          <div class="field">
            <label for="login-password">Contraseña</label>
            <div class="pw-wrap">
              <input id="login-password" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required>
              <button type="button" class="icon-btn pw-toggle" aria-label="Mostrar contraseña">${icon('eye')}</button>
            </div>
          </div>
          <p class="form-error" id="login-error" role="alert" hidden></p>
          <button type="submit" class="btn btn-primary btn-block">${icon('arrow-right')} Ingresar</button>
        </form>
        <p class="auth-alt">¿No tienes cuenta? <button type="button" class="link-btn" id="to-registro">Crear cuenta</button></p>
      </div>
    </div>`;

  const form = $('#login-form');
  bindPasswordToggles(form);
  $('#to-registro').addEventListener('click', () => navigate('registro'));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    $('#login-error').hidden = true;
    if (!form.reportValidity()) return;

    const submit = form.querySelector('[type="submit"]');
    setBusy(submit, true, 'Ingresando…');
    try {
      const data = await api('login', 'POST', {
        correo: form.elements.correo.value.trim(),
        password: form.elements.password.value,
      });
      setSession(data);
      toast(`Bienvenido, ${data.user.nombre.split(' ')[0]}`);
      navigate(['admin', 'empleado'].includes(data.user.rol) ? 'panel' : 'catalogo');
    } catch (error) {
      showError('#login-error', error.message);
      form.elements.password.focus();
      form.elements.password.select?.();
    } finally {
      setBusy(submit, false);
    }
  });
}

export async function registro() {
  $('#contenido').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-card card">
        <div class="auth-brand">${icon('box')}<span>InventaPyME</span></div>
        <h1>Crea tu cuenta</h1>
        <p>Regístrate como cliente para hacer pedidos en línea.</p>
        <form id="registro-form" novalidate>
          <div class="field">
            <label for="reg-nombre">Nombre completo</label>
            <input id="reg-nombre" name="nombre" autocomplete="name" placeholder="Ana Martínez" required>
          </div>
          <div class="field">
            <label for="reg-correo">Correo</label>
            <input id="reg-correo" name="correo" type="email" autocomplete="email" placeholder="tu@correo.com" required>
          </div>
          <div class="field">
            <label for="reg-password">Contraseña</label>
            <div class="pw-wrap">
              <input id="reg-password" name="password" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" minlength="8" required>
              <button type="button" class="icon-btn pw-toggle" aria-label="Mostrar contraseña">${icon('eye')}</button>
            </div>
            <p class="hint">Usa al menos 8 caracteres.</p>
          </div>
          <p class="form-error" id="registro-error" role="alert" hidden></p>
          <button type="submit" class="btn btn-primary btn-block">${icon('check')} Registrarme</button>
        </form>
        <p class="auth-alt">¿Ya tienes cuenta? <button type="button" class="link-btn" id="to-login">Iniciar sesión</button></p>
      </div>
    </div>`;

  const form = $('#registro-form');
  bindPasswordToggles(form);
  $('#to-login').addEventListener('click', () => navigate('login'));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    $('#registro-error').hidden = true;
    if (!form.reportValidity()) return;

    const submit = form.querySelector('[type="submit"]');
    setBusy(submit, true, 'Creando cuenta…');
    try {
      await api('registro', 'POST', {
        nombre: form.elements.nombre.value.trim(),
        correo: form.elements.correo.value.trim(),
        password: form.elements.password.value,
      });
      toast('Cuenta creada. Inicia sesión para continuar.');
      navigate('login');
    } catch (error) {
      showError('#registro-error', error.message);
    } finally {
      setBusy(submit, false);
    }
  });
}
