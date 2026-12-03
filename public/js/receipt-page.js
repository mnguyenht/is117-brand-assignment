import { PRICE_CENTS, formatPrice } from "./cart.js";
import {
  validateEmail,
  validateShipping,
  SHIPPING_FIELDS,
} from "./checkout-rules.js";
import { saveLocalOrder, orderReference } from "./local-orders.js";
import { startHeader } from "./site-header.js";

const form = document.querySelector("#receipt-form");
const quantity = document.querySelector("#quantity");
const button = document.querySelector("#place-order");
function chosenSize() {
  return form.elements.size.value;
}
function validQuantity() {
  const value = Number(quantity.value);
  return Number.isInteger(value) && value >= 1 && value <= 10 ? value : null;
}
function updateTotal() {
  const qty = validQuantity() ?? 1;
  const total = formatPrice(PRICE_CENTS * qty);
  const size = chosenSize();
  document.querySelector("#receipt-line").textContent =
    `White T-shirt · ${size ? `Size ${size}` : "Pick a size"} × ${qty}`;
  document.querySelector("#receipt-subtotal").textContent = total;
  document.querySelector("#receipt-total").textContent = total;
  button.textContent = `Place demo order · ${total}`;
}
function setError(control, error, text) {
  if (text) {
    error.textContent = text;
    error.hidden = false;
    control.setAttribute("aria-invalid", "true");
    control.setAttribute("aria-describedby", error.id);
  } else {
    error.hidden = true;
    control.removeAttribute("aria-invalid");
    control.removeAttribute("aria-describedby");
  }
}
startHeader();
updateTotal();
form.addEventListener("change", updateTotal);
form.addEventListener("input", updateTotal);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = Object.fromEntries(new FormData(form));
  const shipping = validateShipping(input);
  const errors = { ...shipping.errors, email: validateEmail(input.email) };
  const size = chosenSize();
  const qty = validQuantity();
  setError(
    form.elements.size[0],
    document.querySelector("#size-error"),
    size ? "" : "Please pick a shirt size.",
  );
  setError(
    quantity,
    document.querySelector("#quantity-error"),
    qty ? "" : "Choose a quantity from 1 to 10.",
  );
  for (const field of [...SHIPPING_FIELDS, "email"])
    setError(
      form.elements[field],
      document.querySelector(`#${field}-error`),
      errors[field],
    );
  const first = !size
    ? form.elements.size[0]
    : !qty
      ? quantity
      : [...SHIPPING_FIELDS, "email"]
          .map((field) => form.elements[field])
          .find((control) => control.getAttribute("aria-invalid") === "true");
  if (first) {
    first.focus();
    return;
  }
  const alert = document.querySelector("#receipt-alert");
  alert.hidden = true;
  try {
    const order = saveLocalOrder([{ size, qty }], shipping.value);
    const total = formatPrice(order.subtotal_cents);
    form.hidden = true;
    const stamp = document.querySelector("#receipt-confirmation");
    document.querySelector("#receipt-reference").textContent =
      `Reference ${orderReference(order)}`;
    document.querySelector("#receipt-confirmed-total").textContent = total;
    const link = document.querySelector("#receipt-order-link");
    link.href = `order.html?id=${encodeURIComponent(order.id)}`;
    stamp.hidden = false;
    stamp.focus();
  } catch (error) {
    alert.textContent = error.message;
    alert.hidden = false;
    alert.focus();
  }
});
