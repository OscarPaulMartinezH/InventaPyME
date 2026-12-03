/* Registro de vistas y navegación entre ellas. */

import { state } from './state.js';

const registry = new Map();
let render = () => {};

export function register(name, view) {
  registry.set(name, view);
}

export function getView(name) {
  return registry.get(name);
}

export function setRenderer(fn) {
  render = fn;
}

export function navigate(name) {
  state.view = name;
  render();
  try {
    window.scrollTo({ top: 0 });
  } catch {
    /* entorno sin scroll */
  }
}
