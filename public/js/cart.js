const CART_STORAGE_KEY = 'yummy_desserts_cart_v1';

/**
 * Format integer PKR amount cleanly, e.g. "PKR 2,400".
 */
function formatPKR(amount) {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;
}

/**
 * Escape HTML entities to prevent XSS in rendered strings.
 */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  updateCartBadge();
  renderCartDrawer();
}

function addToCart(product) {
  const cart = getCart();
  const existing = cart.find((item) => item.id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price_pkr: product.price_pkr,
      image_url: product.image_url,
      quantity: 1,
    });
  }
  saveCart(cart);
  showToast(`Added "${product.name}" to your cart`);
}

function updateCartQuantity(productId, delta) {
  const cart = getCart();
  const item = cart.find((entry) => entry.id === productId);
  if (!item) return;

  item.quantity += delta;
  const updated = item.quantity <= 0 ? cart.filter((entry) => entry.id !== productId) : cart;
  saveCart(updated);
}

function removeFromCart(productId) {
  const cart = getCart().filter((entry) => entry.id !== productId);
  saveCart(cart);
}

function clearCart() {
  saveCart([]);
}

function getCartTotals(cart = getCart()) {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price_pkr * item.quantity, 0);
  return { count, subtotal, total: subtotal };
}

function updateCartBadge() {
  const { count } = getCartTotals();
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(count);
  });
}

function showToast(message) {
  let toast = document.getElementById('globalToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'globalToast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2400);
}

function openCartDrawer() {
  renderCartDrawer();
  document.getElementById('cartDrawerBackdrop')?.classList.add('open');
  document.getElementById('cartDrawer')?.classList.add('open');
}

function closeCartDrawer() {
  document.getElementById('cartDrawerBackdrop')?.classList.remove('open');
  document.getElementById('cartDrawer')?.classList.remove('open');
}

function renderCartDrawer() {
  const body = document.getElementById('cartDrawerBody');
  const footer = document.getElementById('cartDrawerFooter');
  if (!body || !footer) return;

  const cart = getCart();
  const { subtotal, total } = getCartTotals(cart);

  if (cart.length === 0) {
    body.innerHTML = `
      <div style="text-align:center; padding: 48px 16px; color: var(--choco-muted);">
        <p style="font-size: 1.05rem; font-weight: 600; margin-bottom: 8px;">Your cart is empty</p>
        <p style="font-size: 0.9rem; margin-bottom: 18px;">Explore our freshly baked cakes, brownies, and treats.</p>
        <a href="/catalogue" class="btn btn-primary btn-sm">Browse Desserts</a>
      </div>
    `;
    footer.innerHTML = '';
    return;
  }

  body.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}">
        <div class="cart-item-info">
          <div class="cart-item-title">${escapeHtml(item.name)}</div>
          <div class="cart-item-price">${formatPKR(item.price_pkr)} each</div>
          <div>
            <span class="qty-controls">
              <button class="qty-btn" type="button" onclick="updateCartQuantity(${item.id}, -1)" aria-label="Decrease quantity">-</button>
              <span>${item.quantity}</span>
              <button class="qty-btn" type="button" onclick="updateCartQuantity(${item.id}, 1)" aria-label="Increase quantity">+</button>
            </span>
            <button class="remove-btn" type="button" onclick="removeFromCart(${item.id})">Remove</button>
          </div>
        </div>
        <div style="font-weight:700; font-size:0.9rem;">${formatPKR(item.price_pkr * item.quantity)}</div>
      </div>
    `
    )
    .join('');

  footer.innerHTML = `
    <div class="summary-row">
      <span>Subtotal</span>
      <span>${formatPKR(subtotal)}</span>
    </div>
    <div class="summary-row">
      <span>Delivery</span>
      <span>Free (Cash on Delivery)</span>
    </div>
    <div class="summary-row summary-total">
      <span>Total</span>
      <span>${formatPKR(total)}</span>
    </div>
    <a href="/checkout" class="btn btn-primary" style="width:100%; margin-top:12px;">Proceed to Checkout</a>
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  renderCartDrawer();

  const menuBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });
  }
});
