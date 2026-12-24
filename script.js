// Techora: cart, product details, shop filters
// Replace with the store's WhatsApp number, with country code and no "+" or spaces.
const WHATSAPP_NUMBER = "201000000000";
const STORAGE_KEY = "techora-cart";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const cartBackdrop = $("#cart-backdrop");
const productBackdrop = $("#product-backdrop");
const cartItemsContainer = $("#cart-items");
const cartCount = $("#cart-count");
const cartTotal = $("#cart-total");
const cartSubtitle = $("#cart-subtitle");
const checkoutForm = $("#checkout-form");
const checkoutButton = $("#checkout-button");
const toast = $("#toast-message");

let cart = loadCart();
let selectedProduct = null;
let toastTimer;

/* ---------- helpers ---------- */
function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function persistCart() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ }
  renderCart();
}

const money = n => "$" + (Number.isInteger(n) ? n : n.toFixed(2));
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Product data comes from the card's data attributes:
// data-name, data-price, data-category, data-image, data-rate, data-reviews
function getProduct(card) {
  const d = card.dataset;
  return {
    id: d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title: d.name,
    price: Number(d.price) || 0,
    category: d.category,
    image: d.image,
    rate: d.rate,
    reviews: d.reviews,
  };
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function openModal(el) {
  el.classList.add("active");
  el.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function closeModal(el) {
  el.classList.remove("active");
  el.setAttribute("aria-hidden", "true");
  if (!$(".modal-backdrop.active")) document.body.classList.remove("modal-open");
}

/* ---------- cart ---------- */
function addProduct(product) {
  const existing = cart.find(item => item.id === product.id);
  if (existing) existing.quantity += 1;
  else cart.push({ ...product, quantity: 1 });
  persistCart();
  cartCount.classList.remove("bump");
  void cartCount.offsetWidth; // restart the animation
  cartCount.classList.add("bump");
  showToast(`${product.title} added to cart`);
}

function resetCheckoutForm() {
  checkoutForm.hidden = true;
  checkoutButton.textContent = "Checkout";
}

function renderCart() {
  const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  cartCount.textContent = totalQuantity;
  cartCount.classList.toggle("has-items", totalQuantity > 0);
  cartTotal.textContent = money(totalPrice);
  cartSubtitle.textContent = totalQuantity
    ? `${totalQuantity} ${totalQuantity === 1 ? "item" : "items"} in your cart`
    : "Your selected products";

  if (!cart.length) {
    cartItemsContainer.innerHTML = '<p class="empty-cart">Your cart is empty.</p>';
    resetCheckoutForm();
    return;
  }

  cartItemsContainer.innerHTML = cart.map(item => `
    <article class="cart-row">
      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}">
      <div class="cart-row-info">
        <h3>${escapeHtml(item.title)}</h3>
        <strong>${money(item.price)}</strong>
        <div class="quantity-controls">
          <button type="button" data-cart-action="decrease" data-id="${item.id}" aria-label="Decrease quantity">&minus;</button>
          <span>${item.quantity}</span>
          <button type="button" data-cart-action="increase" data-id="${item.id}" aria-label="Increase quantity">+</button>
          <button type="button" class="remove-item" data-cart-action="remove" data-id="${item.id}">Remove</button>
        </div>
      </div>
    </article>
  `).join("");
}

cartItemsContainer.addEventListener("click", event => {
  const button = event.target.closest("[data-cart-action]");
  if (!button) return;
  const index = cart.findIndex(p => p.id === button.dataset.id);
  if (index === -1) return;

  const action = button.dataset.cartAction;
  if (action === "increase") cart[index].quantity += 1;
  if (action === "decrease") cart[index].quantity -= 1;
  if (action === "remove" || cart[index].quantity <= 0) cart.splice(index, 1);
  persistCart();
});

checkoutButton.addEventListener("click", () => {
  if (!cart.length) {
    showToast("Your cart is empty");
    return;
  }
  // Step 1: ask for the customer's details. Step 2: send the order on WhatsApp.
  if (checkoutForm.hidden) {
    checkoutForm.hidden = false;
    checkoutButton.textContent = "Send order on WhatsApp";
    checkoutForm.elements.name.focus();
    return;
  }
  if (!checkoutForm.reportValidity()) return;

  const { name, phone, address } = checkoutForm.elements;
  const lines = cart.map(i => `- ${i.title} x ${i.quantity} = ${money(i.price * i.quantity)}`);
  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const message = [
    "Hello Techora, I want to order:",
    ...lines,
    `Total: ${money(total)}`,
    "",
    `Name: ${name.value.trim()}`,
    `Phone: ${phone.value.trim()}`,
    `Address: ${address.value.trim()}`,
  ].join("\n");

  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
});

/* ---------- product details ---------- */
const CATEGORY_INFO = {
  watches: ["Tracks your health, workouts and notifications from your wrist.", ["All-day battery life", "Heart rate and sleep tracking", "Water resistant"]],
  audio: ["Clear, deep sound built for music, calls and movies.", ["Wireless Bluetooth connection", "Long playtime on one charge", "Comfortable for daily use"]],
  phones: ["A fast, smooth phone with a sharp display and a great camera.", ["Bright, smooth display", "All-day battery", "Fast charging"]],
  cameras: ["Capture sharp photos and memories, wherever you are.", ["High-quality sensor", "Easy to carry", "Simple to use"]],
  accessories: ["A practical everyday accessory that works with all your devices.", ["Compact and durable", "Works with most devices", "Plug and play"]],
};

function openDetails(card) {
  selectedProduct = getProduct(card);
  const p = selectedProduct;
  const [description, points] = CATEGORY_INFO[p.category] || ["A great everyday tech product.", []];

  $("#detail-image").src = p.image;
  $("#detail-image").alt = p.title;
  $("#detail-category").textContent = p.category.toUpperCase();
  $("#detail-title").textContent = p.title;
  $("#detail-rating").innerHTML = `<span class="star">&#9733;</span> ${escapeHtml(p.rate)} &middot; ${escapeHtml(p.reviews)} reviews`;
  $("#detail-price").textContent = money(p.price);
  $("#detail-description").textContent = description;
  $("#detail-points").innerHTML = points.map(t => `<li>${t}</li>`).join("");
  openModal(productBackdrop);
}

$("#detail-add").addEventListener("click", () => {
  if (!selectedProduct) return;
  addProduct(selectedProduct);
  closeModal(productBackdrop);
});

/* ---------- global click handling ---------- */
document.addEventListener("click", event => {
  const addBtn = event.target.closest(".add-to-cart");
  if (addBtn) {
    const card = addBtn.closest(".product-card");
    if (card) addProduct(getProduct(card));
    return;
  }

  const viewTrigger = event.target.closest("[data-view]");
  if (viewTrigger) {
    const card = viewTrigger.closest(".product-card");
    if (card) openDetails(card);
    return;
  }

  const cartTrigger = event.target.closest("[data-open-cart]");
  if (cartTrigger) {
    event.preventDefault();
    const menu = $("#menu-toggle");
    if (menu) menu.checked = false;
    renderCart();
    openModal(cartBackdrop);
    return;
  }

  const closeTrigger = event.target.closest("[data-close]");
  if (closeTrigger) {
    closeModal(closeTrigger.dataset.close === "cart" ? cartBackdrop : productBackdrop);
    return;
  }

  if (event.target === cartBackdrop || event.target === productBackdrop) closeModal(event.target);
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") $$(".modal-backdrop.active").forEach(closeModal);
});

// Close the mobile menu after choosing a link
$$(".nav-links a").forEach(link => link.addEventListener("click", () => {
  const menu = $("#menu-toggle");
  if (menu) menu.checked = false;
}));

// A product image that is missing shows a neutral grey box instead of a broken icon
document.addEventListener("error", event => {
  if (event.target.tagName === "IMG") event.target.style.visibility = "hidden";
}, true);

/* ---------- shop filters (category + max price) ---------- */
const shopGrid = $("#shop-grid");

if (shopGrid) {
  const cards = $$(".product-card", shopGrid);
  const filterButtons = $$(".category-filter");
  const priceRange = $("#price-range");
  const priceValue = $("#price-value");
  const shopCount = $("#shop-count");
  const shopEmpty = $("#shop-empty");
  const validCategories = filterButtons.map(b => b.dataset.filter);

  const state = { category: "all", maxPrice: Number(priceRange.max) };

  // Keep the category counts in sync with the products on the page
  filterButtons.forEach(button => {
    const key = button.dataset.filter;
    const total = key === "all" ? cards.length : cards.filter(c => c.dataset.category === key).length;
    button.querySelector(".count").textContent = total;
  });

  function applyFilters() {
    let visible = 0;
    cards.forEach(card => {
      const show = (state.category === "all" || card.dataset.category === state.category)
        && Number(card.dataset.price) <= state.maxPrice;
      card.hidden = !show;
      if (show) visible += 1;
    });

    filterButtons.forEach(button => {
      const active = button.dataset.filter === state.category;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    priceValue.textContent = money(state.maxPrice);
    shopCount.textContent = `Showing ${visible} ${visible === 1 ? "product" : "products"}`;
    shopEmpty.hidden = visible > 0;
    shopGrid.hidden = visible === 0;
  }

  function setCategory(category, updateUrl = true) {
    state.category = validCategories.includes(category) ? category : "all";
    if (updateUrl) {
      const url = new URL(window.location.href);
      if (state.category === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", state.category);
      history.replaceState(null, "", url);
    }
    applyFilters();
  }

  filterButtons.forEach(button => button.addEventListener("click", () => setCategory(button.dataset.filter)));

  priceRange.addEventListener("input", () => {
    state.maxPrice = Number(priceRange.value);
    applyFilters();
  });

  $("#reset-filters").addEventListener("click", () => {
    priceRange.value = priceRange.max;
    state.maxPrice = Number(priceRange.max);
    setCategory("all");
  });

  // Header links (Shop / Watches / Audio) filter in place when we are already on the shop page
  $$("[data-filter-link]").forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    setCategory(link.dataset.filterLink);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }));

  setCategory(new URLSearchParams(window.location.search).get("category") || "all", false);
}

/* ---------- newsletter (front-end only) ---------- */
const newsletterForm = $(".newsletter-form");
if (newsletterForm) {
  newsletterForm.addEventListener("submit", event => {
    event.preventDefault();
    const input = newsletterForm.querySelector('input[type="email"]');
    if (!input.value.trim() || !input.checkValidity()) {
      input.reportValidity();
      return;
    }
    showToast("Thanks! You're on the list.");
    input.value = "";
  });
}

renderCart();
