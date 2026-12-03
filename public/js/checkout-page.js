import { LIVE_MODE } from "./config.js";
import { itemCount, subtotalCents, formatPrice } from "./cart.js";
import { initCart, getCart } from "./cart-store.js";
import { getUser } from "./backend.js";
import {
  validateEmail,
  validateShipping,
  SHIPPING_FIELDS,
} from "./checkout-rules.js";
import { startHeader } from "./site-header.js";

function makeSummaryLine(size, qty) {
  const item = document.createElement("li");
  item.className = "summary-line";
  const image = document.createElement("img");
  image.src = "assets/white-shirt-cutout.svg";
  image.alt = "";
  image.width = 44;
  image.height = 48;
  const copy = document.createElement("span");
  copy.textContent = `White T-shirt · Size ${size} · Quantity ${qty}`;
  item.append(image, copy);
  return item;
}
const SHIPPING_KEY = "standard-issue:shipping";
const form = document.querySelector("#shipping-form");
const summary = document.querySelector("#order-summary");
const message = document.querySelector("#checkout-message");
const emailField = document.querySelector("#email-field");
let handleSubmit = () => {};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  handleSubmit();
});

function showMessage(text, href, linkText) {
  form.remove();
  summary.remove();
  message.hidden = false;
  const paragraph = document.createElement("p");
  const link = document.createElement("a");
  paragraph.textContent = text;
  link.href = href;
  link.textContent = linkText;
  message.replaceChildren(paragraph, link);
}

function renderSummary(cart) {
  const lines = document.querySelector("#summary-lines");
  lines.replaceChildren();
  for (const { size, qty } of cart) {
    lines.append(makeSummaryLine(size, qty));
  }
  const price = formatPrice(subtotalCents(cart));
  document.querySelector("#summary-subtotal").textContent = price;
  document.querySelector("#summary-total").textContent = price;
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
await initCart();
const cart = getCart();
if (!itemCount(cart)) {
  showMessage("Your bag is empty.", "index.html", "Back to the shop");
} else {
  const user = await getUser();
  if (LIVE_MODE && !user) {
    showMessage(
      "Sign in to check out.",
      "account.html?next=checkout.html",
      "Go to sign in",
    );
  } else {
    const guest = !user;
    // Hidden in the HTML so signed-out visitors never see a flash of the form.
    form.hidden = false;
    summary.hidden = false;
    emailField.hidden = !guest;
    renderSummary(cart);
    try {
      const saved = JSON.parse(sessionStorage.getItem(SHIPPING_KEY) ?? "null");
      for (const field of SHIPPING_FIELDS) {
        if (saved?.[field]) form.elements[field].value = saved[field];
      }
    } catch {
      sessionStorage.removeItem(SHIPPING_KEY);
    }
    handleSubmit = () => {
      const input = Object.fromEntries(new FormData(form));
      const result = validateShipping(input);
      const errors = { ...result.errors };
      if (guest) errors.email = validateEmail(input.email);
      for (const field of [...SHIPPING_FIELDS, ...(guest ? ["email"] : [])]) {
        setError(
          form.elements[field],
          document.querySelector(`#${field}-error`),
          errors[field],
        );
      }
      const first = [...SHIPPING_FIELDS, ...(guest ? ["email"] : [])].find(
        (field) => errors[field],
      );
      if (first) {
        form.elements[first].focus();
        return;
      }
      sessionStorage.setItem(SHIPPING_KEY, JSON.stringify(result.value));
      window.location.href = "payment.html";
    };
  }
}
