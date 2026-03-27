const state = {
  products: [
    {
      id: 1,
      name: "Розы Классик",
      description: "9 красных роз, упаковка и открытка",
      price: 2500,
      category: "roses",
      occasion: "date",
      image:
        "https://placehold.co/800x600/f8e9f1/7b4c61?text=Букет+Роз",
    },
    {
      id: 2,
      name: "Весенний",
      description: "15 тюльпанов в крафт-бумаге",
      price: 1900,
      category: "tulips",
      occasion: "birthday",
      image:
        "https://placehold.co/800x600/f7ecfa/6d4f87?text=Весенний+Букет",
    },
    {
      id: 3,
      name: "Нежность",
      description: "Сборный букет из сезонных цветов",
      price: 3200,
      category: "mixed",
      occasion: "sorry",
      image:
        "https://placehold.co/800x600/ffeef5/9a4a6f?text=Сборный+Букет",
    },
    {
      id: 4,
      name: "Белые розы",
      description: "11 белых роз в ленте",
      price: 2900,
      category: "roses",
      occasion: "birthday",
      image:
        "https://placehold.co/800x600/f2f6ff/4f6280?text=Белые+Розы",
    },
    {
      id: 5,
      name: "Ласковый май",
      description: "Тюльпаны и эустома",
      price: 3400,
      category: "mixed",
      occasion: "date",
      image:
        "https://placehold.co/800x600/f2fff5/4f7a5f?text=Ласковый+Май",
    },
  ],
  cart: [],
  favorites: [],
  filters: {
    category: "",
    priceRange: "",
    occasion: "",
  },
};

const deliveryByDistrict = {
  center: 200,
  north: 300,
  south: 350,
  suburb: 500,
};

const productsEl = document.getElementById("products");
const cartCountEl = document.getElementById("cartCount");
const districtSelect = document.getElementById("district");
const orderForm = document.getElementById("orderForm");
const resultBox = document.getElementById("result");
const phoneInput = document.getElementById("phone");
const deliveryDateInput = document.getElementById("deliveryDate");

const filterCategoryEl = document.getElementById("filterCategory");
const filterPriceEl = document.getElementById("filterPrice");
const filterOccasionEl = document.getElementById("filterOccasion");
const fallbackImage = "https://placehold.co/800x600/f8e9f1/7b4c61?text=Букет";
const checkoutItemsEl = document.getElementById("checkoutItems");
const checkoutSubtotalEl = document.getElementById("checkoutSubtotal");
const checkoutDeliveryEl = document.getElementById("checkoutDelivery");
const checkoutTotalEl = document.getElementById("checkoutTotal");
const modalEl = document.getElementById("checkoutModal");
const closeModalBtn = document.getElementById("closeCheckoutModal");
const openCheckoutButtons = document.querySelectorAll(".open-checkout");
const quickAddressInput = document.getElementById("quickAddress");
const applyQuickAddressBtn = document.getElementById("applyQuickAddress");
const addressInput = document.getElementById("address");
const deliveryMapEl = document.getElementById("deliveryMap");
const successModalEl = document.getElementById("successModal");
const orderSuccessTextEl = document.getElementById("orderSuccessText");
const successCloseBtn = document.getElementById("successCloseBtn");

let deliveryMap;
let deliveryPlacemark;

function parseSimpleAddressFromText(text) {
  if (!text) return "";
  const parts = text
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter(
      (p) =>
        !/россия|федеральный округ|область|край|республика|городской округ|район|\b\d{6}\b/i.test(
          p
        )
    );

  const city =
    parts.find((p) => /(коломна|москва|санкт-петербург|г\.\s*[А-ЯЁ])/i.test(p)) || "";
  const street =
    parts.find(
      (p) =>
        /(улиц|ул\.|проспект|пр-?кт|переул|пер\.|шоссе|бульвар|набере|площад|проезд|аллея|тупик)/i.test(
          p
        )
    ) || "";
  const house =
    parts.find((p) => /(^|\s)(дом|д\.)\s*\d+|\b\d+[а-яa-z0-9\-\/]*\b/i.test(p)) || "";

  if (city && street && house) return `${city}, ${street}, ${house}`;
  if (city && street) return `${city}, ${street}`;
  if (street && house) return `${street}, ${house}`;
  if (city) return city;
  if (street) return street;
  return "";
}

function compactAddressFromYandexGeoObject(geoObject) {
  if (!geoObject) return "";
  const meta = geoObject.properties?.get("metaDataProperty")?.GeocoderMetaData;
  const components = meta?.Address?.Components || [];

  const getByKinds = (kinds) =>
    components.find((c) => kinds.includes(c.kind))?.name?.trim() || "";

  const street = getByKinds(["street"]);
  const house = getByKinds(["house"]);
  const city = getByKinds(["locality", "province"]);

  if (city && street && house) return `${city}, ${street}, ${house}`;
  if (city && street) return `${city}, ${street}`;
  if (street && house) return `${street}, ${house}`;
  if (city) return city;

  return parseSimpleAddressFromText(geoObject.getAddressLine() || "");
}

function compactAddressFromNominatim(data) {
  const address = data?.address || {};
  const road = address.road || address.pedestrian || address.footway || "";
  const house = address.house_number || "";
  const city = address.city || address.town || address.village || "";

  if (city && road && house) return `${city}, ${road}, ${house}`;
  if (city && road) return `${city}, ${road}`;
  if (road && house) return `${road}, ${house}`;
  if (city) return city;

  return parseSimpleAddressFromText(data?.display_name || "");
}

function formatPrice(value) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

function getTotal() {
  return state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function getDeliveryPrice() {
  return deliveryByDistrict[districtSelect.value] || 0;
}

function addToCart(product) {
  const item = state.cart.find((i) => i.id === product.id);
  if (item) {
    item.quantity += 1;
  } else {
    state.cart.push({ ...product, quantity: 1 });
  }
  renderCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter((item) => item.id !== id);
  renderCart();
}

function changeQuantity(id, delta) {
  const item = state.cart.find((i) => i.id === id);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) {
    removeFromCart(id);
    return;
  }
  renderCart();
}

function toggleFavorite(id) {
  if (state.favorites.includes(id)) {
    state.favorites = state.favorites.filter((f) => f !== id);
  } else {
    state.favorites.push(id);
  }
  renderProducts();
}

function inPriceRange(product) {
  if (!state.filters.priceRange) return true;
  if (state.filters.priceRange === "low") return product.price < 2000;
  if (state.filters.priceRange === "mid") return product.price >= 2000 && product.price <= 3000;
  return product.price > 3000;
}

function filterProducts() {
  return state.products.filter((p) => {
    if (state.filters.category && p.category !== state.filters.category) return false;
    if (state.filters.occasion && p.occasion !== state.filters.occasion) return false;
    if (!inPriceRange(p)) return false;
    return true;
  });
}

function renderProducts() {
  const filtered = filterProducts();
  if (filtered.length === 0) {
    productsEl.innerHTML = "<p>По выбранным фильтрам букетов не найдено.</p>";
    return;
  }

  productsEl.innerHTML = filtered
    .map((product) => {
      const isFavorite = state.favorites.includes(product.id);
      return `
        <article class="card">
          <img src="${product.image}" alt="${product.name}" onerror="this.onerror=null;this.src='${fallbackImage}';" />
          <h3>${product.name}</h3>
          <p>${product.description}</p>
          <div class="price">${formatPrice(product.price)}</div>
          <div class="card-actions">
            <button class="btn btn-primary add-to-cart-btn" data-id="${product.id}" type="button">В корзину</button>
            <button class="btn-icon ${isFavorite ? "active" : ""} favorite-btn" data-id="${product.id}" type="button" aria-label="В избранное">❤️</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderCart() {
  const cartCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  cartCountEl.textContent = String(cartCount);
  renderCheckoutSummary();
}

function renderCheckoutSummary() {
  if (state.cart.length === 0) {
    checkoutItemsEl.innerHTML = "<p>Добавьте букет из каталога, чтобы увидеть итог.</p>";
  } else {
    checkoutItemsEl.innerHTML = state.cart
      .map(
        (item) => `
        <div class="checkout-item">
          <div>
            <span>Букет "${item.name}"</span>
            <div class="checkout-line-price">${formatPrice(item.price * item.quantity)}</div>
          </div>
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-id="${item.id}" data-delta="-1">-</button>
            <span>${item.quantity}</span>
            <button type="button" class="qty-btn" data-id="${item.id}" data-delta="1">+</button>
            <button type="button" class="btn-icon remove-btn" data-id="${item.id}" aria-label="Удалить из корзины">🗑️</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  const subtotal = getTotal();
  const delivery = getDeliveryPrice();
  checkoutSubtotalEl.textContent = formatPrice(subtotal);
  checkoutDeliveryEl.textContent = formatPrice(delivery);
  checkoutTotalEl.textContent = formatPrice(subtotal + delivery);
}

function maskPhone(value) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  const normalized = digits.startsWith("8") ? `7${digits.slice(1)}` : digits;
  const d = normalized.startsWith("7") ? normalized : `7${normalized}`;
  const p1 = d.slice(1, 4);
  const p2 = d.slice(4, 7);
  const p3 = d.slice(7, 9);
  const p4 = d.slice(9, 11);

  let result = "+7";
  if (p1) result += ` (${p1}`;
  if (p1.length === 3) result += ")";
  if (p2) result += ` ${p2}`;
  if (p3) result += `-${p3}`;
  if (p4) result += `-${p4}`;
  return result;
}

function openCheckoutModal() {
  modalEl.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.ymaps) {
    window.ymaps.ready(() => {
      initDeliveryMap();
      if (deliveryMap && deliveryMap.container) {
        deliveryMap.container.fitToViewport();
      }
    });
  }
}

function closeCheckoutModal() {
  modalEl.classList.add("hidden");
  document.body.style.overflow = "";
}

function openSuccessModal(message) {
  orderSuccessTextEl.textContent = message;
  successModalEl.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeSuccessModal() {
  successModalEl.classList.add("hidden");
  document.body.style.overflow = "";
}

async function fillAddressByCoordinates(lat, lon) {
  const fallbackAddress = "Не удалось определить адрес, уточните вручную";
  if (!window.ymaps || !window.ymaps.geocode) {
    // Fallback to OSM reverse geocoder if Yandex geocoder unavailable.
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=ru`
      );
      const data = await response.json();
      const resolved = compactAddressFromNominatim(data);
      if (resolved) {
        quickAddressInput.value = resolved;
        addressInput.value = resolved;
        return;
      }
    } catch {
      // no-op
    }
    quickAddressInput.value = fallbackAddress;
    addressInput.value = "";
    return;
  }

  try {
    // In different Yandex contexts coords may come as [lat, lon] or [lon, lat].
    const attempts = [
      [lat, lon],
      [lon, lat],
    ];

    for (const coords of attempts) {
      const result = await window.ymaps.geocode(coords, { results: 1 });
      const firstGeoObject = result.geoObjects.get(0);
      const resolvedAddress = compactAddressFromYandexGeoObject(firstGeoObject);
      if (resolvedAddress) {
        quickAddressInput.value = resolvedAddress;
        addressInput.value = resolvedAddress;
        return;
      }
    }

    // Fallback to OSM reverse geocoder.
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=ru`
      );
      const data = await response.json();
      const resolved = compactAddressFromNominatim(data);
      if (resolved) {
        quickAddressInput.value = resolved;
        addressInput.value = resolved;
        return;
      }
    } catch {
      // no-op
    }
    quickAddressInput.value = fallbackAddress;
    addressInput.value = "";
  } catch {
    // Fallback to OSM reverse geocoder.
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=ru`
      );
      const data = await response.json();
      const resolved = compactAddressFromNominatim(data);
      if (resolved) {
        quickAddressInput.value = resolved;
        addressInput.value = resolved;
        return;
      }
    } catch {
      // no-op
    }
    quickAddressInput.value = fallbackAddress;
    addressInput.value = "";
  }
}

function initDeliveryMap() {
  if (!window.ymaps || !deliveryMapEl) return;
  if (deliveryMap) return;

  const kolomnaCoords = [55.0998, 38.7783]; // [lat, lon]

  deliveryMap = new window.ymaps.Map(
    "deliveryMap",
    {
      center: kolomnaCoords,
      zoom: 13,
      controls: ["zoomControl", "geolocationControl", "typeSelector"],
    },
    {
      suppressMapOpenBlock: true,
    }
  );

  deliveryPlacemark = new window.ymaps.Placemark(
    kolomnaCoords,
    {},
    {
      preset: "islands#blueIcon",
      draggable: true,
    }
  );
  deliveryMap.geoObjects.add(deliveryPlacemark);

  deliveryMap.events.add("click", (event) => {
    const coords = event.get("coords"); // [lat, lon]
    deliveryPlacemark.geometry.setCoordinates(coords);
    fillAddressByCoordinates(coords[0], coords[1]);
  });

  deliveryPlacemark.events.add("dragend", () => {
    const coords = deliveryPlacemark.geometry.getCoordinates(); // [lat, lon]
    fillAddressByCoordinates(coords[0], coords[1]);
  });
}

async function applyTypedAddress() {
  const query = quickAddressInput.value.trim();
  if (!query) return;

  if (!window.ymaps || !window.ymaps.geocode) {
    addressInput.value = query;
    return;
  }

  try {
    const result = await window.ymaps.geocode(query, { results: 1 });
    const firstGeoObject = result.geoObjects.get(0);

    if (!firstGeoObject) {
      addressInput.value = query;
      return;
    }

    const coords = firstGeoObject.geometry.getCoordinates(); // [lat, lon]
    const resolvedAddress = compactAddressFromYandexGeoObject(firstGeoObject) || query;

    if (deliveryPlacemark) {
      deliveryPlacemark.geometry.setCoordinates(coords);
    }
    if (deliveryMap) {
      deliveryMap.setCenter(coords, 15, { duration: 250 });
    }

    quickAddressInput.value = resolvedAddress;
    addressInput.value = resolvedAddress;
  } catch {
    // Fallback to OSM search geocoder.
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ru&q=${encodeURIComponent(query)}`
      );
      const data = await response.json();
      const first = Array.isArray(data) ? data[0] : null;
      if (first) {
        const lat = Number(first.lat);
        const lon = Number(first.lon);
        const resolvedAddress = compactAddressFromNominatim(first) || query;
        if (deliveryPlacemark) {
          deliveryPlacemark.geometry.setCoordinates([lat, lon]);
        }
        if (deliveryMap) {
          deliveryMap.setCenter([lat, lon], 15, { duration: 250 });
        }
        quickAddressInput.value = resolvedAddress;
        addressInput.value = resolvedAddress;
        return;
      }
    } catch {
      // no-op
    }
    addressInput.value = query;
  }
}

productsEl.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const productId = Number(target.dataset.id);
  if (!productId) return;

  const product = state.products.find((p) => p.id === productId);
  if (!product) return;

  if (target.classList.contains("add-to-cart-btn")) addToCart(product);
  if (target.classList.contains("favorite-btn")) toggleFavorite(productId);
});

checkoutItemsEl.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const id = Number(target.dataset.id);
  if (!id) return;

  if (target.classList.contains("qty-btn")) {
    const delta = Number(target.dataset.delta || 0);
    changeQuantity(id, delta);
  }
  if (target.classList.contains("remove-btn")) {
    removeFromCart(id);
  }
});

filterCategoryEl.addEventListener("change", () => {
  state.filters.category = filterCategoryEl.value;
  renderProducts();
});

filterPriceEl.addEventListener("change", () => {
  state.filters.priceRange = filterPriceEl.value;
  renderProducts();
});

filterOccasionEl.addEventListener("change", () => {
  state.filters.occasion = filterOccasionEl.value;
  renderProducts();
});

districtSelect.addEventListener("change", renderCart);
phoneInput.addEventListener("input", () => {
  phoneInput.value = maskPhone(phoneInput.value);
});
openCheckoutButtons.forEach((button) => {
  button.addEventListener("click", openCheckoutModal);
});

closeModalBtn.addEventListener("click", closeCheckoutModal);
successCloseBtn.addEventListener("click", closeSuccessModal);
modalEl.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.dataset.closeModal === "true") closeCheckoutModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modalEl.classList.contains("hidden")) closeCheckoutModal();
});

applyQuickAddressBtn.addEventListener("click", async () => {
  await applyTypedAddress();
  districtSelect.focus();
});

quickAddressInput.addEventListener("keydown", async (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  await applyTypedAddress();
  districtSelect.focus();
});

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(orderForm);
  if (state.cart.length === 0) {
    resultBox.classList.remove("hidden");
    resultBox.textContent = "Добавьте хотя бы один букет в корзину перед оформлением.";
    return;
  }

  const order = {
    items: state.cart,
    subtotal: getTotal(),
    deliveryPrice: getDeliveryPrice(),
    total: getTotal() + getDeliveryPrice(),
    customer: {
      name: formData.get("customerName"),
      phone: formData.get("phone"),
      district: formData.get("district"),
      address: formData.get("address"),
      deliveryDate: formData.get("deliveryDate"),
      deliveryTime: formData.get("deliveryTime"),
      cardText: formData.get("cardText"),
      comment: formData.get("comment"),
      noCall: Boolean(formData.get("noCall")),
    },
    createdAt: new Date().toISOString(),
  };

  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Не удалось оформить заказ.");
    }

    resultBox.classList.remove("hidden");
    resultBox.textContent =
      `Заказ #${data.id} принят, ${order.customer.name}. ` +
      `К оплате: ${formatPrice(order.total)}.`;
    orderSuccessTextEl.textContent =
      `Спасибо, ${order.customer.name}! Заказ #${data.id} принят. ` +
      `Итог к оплате: ${formatPrice(order.total)}.`;
    closeCheckoutModal();
    openSuccessModal(orderSuccessTextEl.textContent);

    state.cart = [];
    orderForm.reset();
    renderCart();
  } catch (error) {
    resultBox.classList.remove("hidden");
    resultBox.textContent = "Ошибка оформления заказа. Попробуйте снова.";
  }
});

renderProducts();
renderCart();

const today = new Date();
deliveryDateInput.min = today.toISOString().split("T")[0];
