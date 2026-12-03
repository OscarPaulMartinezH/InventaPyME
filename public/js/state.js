/* Estado global de la aplicación (sesión, catálogo y carrito). */

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('u') || 'null');
  } catch {
    return null;
  }
}

export const state = {
  user: readUser(),
  token: localStorage.getItem('t') || '',
  cart: [],
  categories: [],
  products: [],
  filters: { q: '', cat: '', max: '' },
  view: 'catalogo',
  lastReports: [],
};

export function setSession({ token, user }) {
  state.token = token;
  state.user = user;
  localStorage.setItem('t', token);
  localStorage.setItem('u', JSON.stringify(user));
}

export function logout() {
  state.token = '';
  state.user = null;
  state.cart = [];
  localStorage.removeItem('t');
  localStorage.removeItem('u');
}

export const isStaff = () => !!state.user && ['admin', 'empleado'].includes(state.user.rol);
export const isAdmin = () => state.user?.rol === 'admin';
export const isClient = () => state.user?.rol === 'cliente';
export const cartCount = () => state.cart.reduce((total, item) => total + item.n, 0);
export const cartTotal = () => state.cart.reduce((total, item) => total + item.n * Number(item.precio), 0);
