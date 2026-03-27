function formatPrice(value) {
  return `${Number(value || 0).toLocaleString("ru-RU")} ₽`;
}

function isToday(dateStr) {
  const today = new Date();
  const d = new Date(dateStr);
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

function renderStats(orders) {
  const totalOrdersEl = document.getElementById("statTotalOrders");
  const todayOrdersEl = document.getElementById("statTodayOrders");
  const revenueEl = document.getElementById("statRevenue");
  if (!totalOrdersEl || !todayOrdersEl || !revenueEl) return;

  const total = orders.length;
  const todayCount = orders.filter((o) => isToday(o.createdAt)).length;
  const revenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);

  totalOrdersEl.textContent = String(total);
  todayOrdersEl.textContent = String(todayCount);
  revenueEl.textContent = formatPrice(revenue);
}

function toCalendarEvent(order) {
  const [startTime] = String(order.customer.deliveryTime || "").split("-");
  const start = `${order.customer.deliveryDate}T${startTime || "10:00"}:00`;
  return {
    id: String(order.id),
    title: `${order.customer.name} - ${formatPrice(order.total)}`,
    start,
    allDay: false,
  };
}

function renderOrdersTable(orders) {
  const container = document.getElementById("ordersContainer");
  if (!orders.length) {
    container.innerHTML = "<p>Заказов пока нет.</p>";
    return;
  }

  const rows = orders
    .map((order) => {
      const items = order.items
        .map((item) => `<li>${item.name} x${item.quantity} - ${formatPrice(item.price * item.quantity)}</li>`)
        .join("");
      return `
        <tr>
          <td>#${order.id}</td>
          <td><strong>${order.customer.name}</strong><br/>${order.customer.phone}</td>
          <td>${order.customer.deliveryDate}<br/><span class="time-badge">${order.customer.deliveryTime}</span></td>
          <td>${order.customer.address}</td>
          <td><ul class="items-list">${items}</ul></td>
          <td><span class="price-pill">${formatPrice(order.total)}</span></td>
        </tr>
      `;
    })
    .join("");

  container.innerHTML = `
    <table class="orders-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Клиент</th>
          <th>Доставка</th>
          <th>Адрес</th>
          <th>Товары</th>
          <th>Итого</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

async function loadOrders() {
  const response = await fetch("/api/orders");
  if (!response.ok) throw new Error("Failed to load orders");
  return response.json();
}

async function initAdmin() {
  try {
    const orders = await loadOrders();
    renderStats(orders);
    renderOrdersTable(orders);

    const calendarEl = document.getElementById("calendar");
    const calendar = new FullCalendar.Calendar(calendarEl, {
      locale: "ru",
      initialView: "dayGridMonth",
      height: "auto",
      events: orders.map(toCalendarEvent),
      eventClick(info) {
        const order = orders.find((o) => String(o.id) === info.event.id);
        if (!order) return;
        alert(
          `Заказ #${order.id}\n` +
            `Клиент: ${order.customer.name}\n` +
            `Телефон: ${order.customer.phone}\n` +
            `Адрес: ${order.customer.address}\n` +
            `Доставка: ${order.customer.deliveryDate} ${order.customer.deliveryTime}\n` +
            `Итого: ${formatPrice(order.total)}`
        );
      },
    });
    calendar.render();
  } catch (error) {
    const container = document.getElementById("ordersContainer");
    container.innerHTML = "<p>Не удалось загрузить заказы.</p>";
  }
}

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin-login.html";
  });
}

initAdmin();
