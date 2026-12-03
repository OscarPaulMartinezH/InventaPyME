/* Administración de usuarios y roles (solo administradores). */

import { api } from '../api.js';
import { state } from '../state.js';
import { navigate } from '../router.js';
import { $, esc, initials } from '../ui/dom.js';
import { icon, table, ROLE_LABELS, setBusy } from '../ui/components.js';
import { toast } from '../ui/toast.js';

const ROLES = ['admin', 'empleado', 'cliente'];

export async function usuarios() {
  const users = await api('usuarios');
  const activeCount = users.filter((user) => Boolean(user.activo)).length;

  const rows = users.map((user) => {
    const isSelf = user.id === state.user?.id;
    const roleOptions = ROLES
      .map((role) => `<option value="${role}" ${role === user.rol ? 'selected' : ''}>${ROLE_LABELS[role]}</option>`)
      .join('');

    const roleSelect = `<select class="role-select" data-role="${user.id}" ${isSelf ? 'disabled' : ''} aria-label="Rol de ${esc(user.nombre)}">${roleOptions}</select>`;
    const activeSwitch = `<label class="switch">
      <input type="checkbox" data-active="${user.id}" ${user.activo ? 'checked' : ''} ${isSelf ? 'disabled' : ''} aria-label="Cuenta activa de ${esc(user.nombre)}">
      <span></span>
    </label>`;
    const action = isSelf
      ? '<span class="badge badge-neutral">Tu cuenta</span>'
      : `<button type="button" class="btn btn-secondary btn-sm" data-save="${user.id}">${icon('check')} Guardar</button>`;

    return [
      `<div class="user-cell">
        <span class="avatar avatar-sm" aria-hidden="true">${esc(initials(user.nombre))}</span>
        <div><strong>${esc(user.nombre)}</strong><p class="muted small">${esc(user.correo)}</p></div>
      </div>`,
      roleSelect,
      activeSwitch,
      action,
    ];
  });

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Usuarios</h1><p>Administra roles y el acceso de tu equipo.</p></div>
      <div class="page-actions">
        <span class="badge badge-neutral">${users.length} usuario${users.length === 1 ? '' : 's'}</span>
        <span class="badge badge-success">${activeCount} activo${activeCount === 1 ? '' : 's'}</span>
      </div>
    </div>
    <section id="users-table">
      ${table({
        columns: [
          { label: 'Usuario' },
          { label: 'Rol' },
          { label: 'Activo' },
          { label: 'Acciones' },
        ],
        rows,
        empty: 'No hay usuarios registrados.',
      })}
    </section>`;

  $('#users-table').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-save]');
    if (!button) return;

    const id = button.dataset.save;
    const roleSelect = $(`[data-role="${id}"]`);
    const activeSwitch = $(`[data-active="${id}"]`);
    if (!roleSelect || !activeSwitch) return;

    setBusy(button, true, 'Guardando…');
    try {
      await api(`usuarios/${id}`, 'PUT', {
        rol: roleSelect.value,
        activo: activeSwitch.checked,
      });
      toast('Usuario actualizado');
      navigate('usuarios');
    } catch (error) {
      toast(error.message, 'error');
      setBusy(button, false);
    }
  });
}
