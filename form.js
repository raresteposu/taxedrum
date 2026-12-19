import {
  validateLead,
  validatePhone,
  validateEmail,
  splitInternationalPhone,
  MAX,
} from "./validation.js";

const form = document.getElementById("lead-form");
const alertBox = document.getElementById("form-alert");
const submitBtn = document.getElementById("submit-btn");
const contactMethodGroup = document.getElementById("contact-method-group");
const contactMethodInputs = [...form.querySelectorAll('input[name="contact_method"]')];
const availabilityField = document.getElementById("availability-field");
const phonePrefix = document.getElementById("phone-prefix");
const phoneInput = document.getElementById("phone");
const phoneHint = document.getElementById("phone-hint");
const emailInput = document.getElementById("email");
const nameInput = document.getElementById("name");
const availabilityInput = document.getElementById("availability");
const messageInput = document.getElementById("message");
const consentInput = document.getElementById("consent");

const FIELD_NAMES = [
  "name",
  "phone",
  "email",
  "contact_method",
  "availability",
  "message",
  "consent",
];
const FIELD_CONTROLS = {
  name: nameInput,
  phone: phoneInput,
  email: emailInput,
  contact_method: contactMethodInputs[0],
  availability: availabilityInput,
  message: messageInput,
  consent: consentInput,
};
const FIELD_ERRORS = {
  name: document.getElementById("name-error"),
  phone: document.getElementById("phone-error"),
  email: document.getElementById("email-error"),
  contact_method: document.getElementById("contact-method-error"),
  availability: document.getElementById("availability-error"),
  message: document.getElementById("message-error"),
  consent: document.getElementById("consent-error"),
};

let submitting = false;
const defaultSubmitLabel = submitBtn.textContent;

form.noValidate = true;

// Show fallback messages from ?eroare=1|2 when redirected without JS previously.
const queryErr = new URLSearchParams(location.search).get("eroare");
if (queryErr) {
  showAlert(
    queryErr === "2"
      ? "Nu am putut salva datele. Încearcă din nou sau sună-ne."
      : "Verifică datele introduse: completează numele, telefonul, emailul, metoda de contact și bifează acordul."
  );
}

function getContactMethod() {
  const checked = contactMethodInputs.find((input) => input.checked);
  return checked ? checked.value : "";
}

function updateAvailabilityVisibility() {
  const isPhone = getContactMethod() === "Telefon";
  availabilityField.hidden = !isPhone;
  if (!isPhone) {
    setFieldError("availability", "");
  }
}

function updatePhoneHint() {
  const prefix = phonePrefix.value;
  if (prefix === "+40") {
    phoneInput.placeholder = "0712 345 678";
    phoneHint.textContent = "9 cifre fără 0 sau 10 cifre cu 0 în față.";
    phoneInput.autocomplete = "tel-national";
  } else if (prefix === "other") {
    phoneInput.placeholder = "+352 621 123 456";
    phoneHint.textContent = "Include prefixul țării cu + la început.";
    phoneInput.autocomplete = "tel";
  } else {
    phoneInput.placeholder = "număr de telefon";
    phoneHint.textContent = `Numărul local pentru ${prefix} (fără prefix).`;
    phoneInput.autocomplete = "tel-national";
  }
}

function stripPrefixDigits(raw, code) {
  const digits = code.slice(1);
  const re = new RegExp(`^(?:\\+|00)${digits}[\\s().-]*`);
  return raw.replace(re, "");
}

function syncInternationalPrefix(minNationalDigits) {
  const raw = phoneInput.value.trim();
  if (!raw || phonePrefix.value === "other") return;
  if (!raw.startsWith("+") && !raw.startsWith("00")) return;

  const split = splitInternationalPhone(raw);
  if (!split) return;
  if (split.prefix === "other") {
    if (split.national.replace(/\D/g, "").length < minNationalDigits + 1) return;
    phonePrefix.value = "other";
    updatePhoneHint();
    return;
  }
  if (split.national.length < minNationalDigits) return;
  phonePrefix.value = split.prefix;
  phoneInput.value = stripPrefixDigits(raw, split.prefix);
  updatePhoneHint();
}

function readFormData() {
  return {
    name: nameInput.value,
    phone_prefix: phonePrefix.value,
    phone: phoneInput.value,
    email: emailInput.value,
    contact_method: getContactMethod(),
    availability: availabilityInput.value,
    message: messageInput.value,
    consent: consentInput.checked ? "1" : "",
  };
}

function showAlert(message) {
  alertBox.textContent = message;
  alertBox.hidden = false;
}

function hideAlert() {
  alertBox.textContent = "";
  alertBox.hidden = true;
}

function setFieldError(field, message) {
  const errEl = FIELD_ERRORS[field];

  if (field === "contact_method") {
    if (message) {
      contactMethodGroup.classList.add("is-invalid");
      for (const input of contactMethodInputs) input.setAttribute("aria-invalid", "true");
      errEl.textContent = message;
      errEl.hidden = false;
    } else {
      contactMethodGroup.classList.remove("is-invalid");
      for (const input of contactMethodInputs) input.removeAttribute("aria-invalid");
      errEl.textContent = "";
      errEl.hidden = true;
    }
    return;
  }

  const control = FIELD_CONTROLS[field];
  const wrapper = control.closest(".field");

  if (message) {
    control.setAttribute("aria-invalid", "true");
    if (wrapper) wrapper.classList.add("is-invalid");
    errEl.textContent = message;
    errEl.hidden = false;
  } else {
    control.removeAttribute("aria-invalid");
    if (wrapper) wrapper.classList.remove("is-invalid");
    errEl.textContent = "";
    errEl.hidden = true;
  }
}

function hasAnyVisibleError() {
  return FIELD_NAMES.some((field) => !FIELD_ERRORS[field].hidden);
}

function maybeHideAlert() {
  if (!hasAnyVisibleError()) hideAlert();
}

function clearAllErrors() {
  for (const field of FIELD_NAMES) setFieldError(field, "");
  hideAlert();
}

function applyErrors(errors, summary) {
  clearAllErrors();

  for (const field of FIELD_NAMES) {
    if (errors[field]) setFieldError(field, errors[field]);
  }

  const count = Object.keys(errors).length;
  showAlert(
    summary ||
      (count === 1
        ? "Corectează câmpul marcat cu roșu și încearcă din nou."
        : `Corectează cele ${count} câmpuri marcate cu roșu și încearcă din nou.`)
  );

  let first = null;
  for (const field of FIELD_NAMES) {
    if (errors[field]) {
      first = FIELD_CONTROLS[field];
      break;
    }
  }
  if (first) {
    first.focus({ preventScroll: true });
    first.scrollIntoView({ behavior: "smooth", block: "center" });
  } else {
    alertBox.focus({ preventScroll: true });
    alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function validateSingleField(field) {
  const data = readFormData();
  if (field === "name") {
    const trimmed = data.name.trim();
    if (!trimmed) setFieldError("name", "Completează numele.");
    else if (trimmed.length > MAX.name)
      setFieldError("name", `Numele este prea lung (maxim ${MAX.name} de caractere).`);
    else setFieldError("name", "");
  } else if (field === "phone") {
    if (!data.phone.trim()) {
      setFieldError("phone", "Completează numărul de telefon.");
      return;
    }
    const res = validatePhone(data.phone_prefix, data.phone);
    setFieldError("phone", res.ok ? "" : res.error);
  } else if (field === "email") {
    if (!data.email.trim()) {
      setFieldError("email", "Completează adresa de email.");
      return;
    }
    const res = validateEmail(data.email);
    setFieldError("email", res.ok ? "" : res.error);
  } else if (field === "contact_method") {
    setFieldError(
      "contact_method",
      data.contact_method ? "" : "Alege cum dorești să fii contactat."
    );
  } else if (field === "consent") {
    setFieldError(
      "consent",
      data.consent === "1"
        ? ""
        : "Confirmă că ai citit Politica de confidențialitate și accepți Termenii și condițiile."
    );
  } else if (field === "message") {
    setFieldError(
      "message",
      data.message.trim().length > MAX.message
        ? `Mesajul este prea lung (maxim ${MAX.message} de caractere).`
        : ""
    );
  } else if (field === "availability") {
    setFieldError("availability", "");
  }
}

function setSubmitting(busy) {
  submitting = busy;
  submitBtn.disabled = busy;
  submitBtn.textContent = busy ? "Se trimite..." : defaultSubmitLabel;
  if (busy) form.setAttribute("aria-busy", "true");
  else form.removeAttribute("aria-busy");
}

phonePrefix.addEventListener("change", () => {
  updatePhoneHint();
  if (phoneInput.value.trim() && !FIELD_ERRORS.phone.hidden) {
    validateSingleField("phone");
    maybeHideAlert();
  }
});

phoneInput.addEventListener("input", () => {
  syncInternationalPrefix(4);
  if (!FIELD_ERRORS.phone.hidden) {
    validateSingleField("phone");
  }
  maybeHideAlert();
});

phoneInput.addEventListener("blur", () => {
  syncInternationalPrefix(1);
  if (phoneInput.value.trim()) {
    validateSingleField("phone");
  }
});

emailInput.addEventListener("input", () => {
  if (!FIELD_ERRORS.email.hidden) {
    validateSingleField("email");
  }
  maybeHideAlert();
});

emailInput.addEventListener("blur", () => {
  if (emailInput.value.trim()) {
    validateSingleField("email");
  }
});

nameInput.addEventListener("input", () => {
  if (!FIELD_ERRORS.name.hidden) {
    validateSingleField("name");
    maybeHideAlert();
  }
});

for (const input of contactMethodInputs) {
  input.addEventListener("change", () => {
    updateAvailabilityVisibility();
    if (!FIELD_ERRORS.contact_method.hidden) {
      validateSingleField("contact_method");
      maybeHideAlert();
    }
  });
}

messageInput.addEventListener("input", () => {
  if (!FIELD_ERRORS.message.hidden) {
    validateSingleField("message");
    maybeHideAlert();
  }
});

availabilityInput.addEventListener("change", () => {
  if (!FIELD_ERRORS.availability.hidden) {
    validateSingleField("availability");
    maybeHideAlert();
  }
});

consentInput.addEventListener("change", () => {
  if (!FIELD_ERRORS.consent.hidden) {
    validateSingleField("consent");
    maybeHideAlert();
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting) return;

  syncInternationalPrefix(1);
  const result = validateLead(readFormData());
  if (!result.ok) {
    applyErrors(result.errors, result.summary);
    return;
  }

  clearAllErrors();
  setSubmitting(true);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const contentType = response.headers.get("content-type") ?? "";
    const data = contentType.includes("application/json") ? await response.json() : null;

    if (response.ok && data && data.ok) {
      window.location.assign(data.redirect || "/merci");
      return;
    }

    if (data && data.errors && Object.keys(data.errors).length > 0) {
      applyErrors(data.errors, data.message);
      setSubmitting(false);
      return;
    }

    showAlert(
      (data && data.message) ||
        "Nu am putut trimite formularul acum. Datele tale au rămas în formular — încearcă din nou sau sună-ne."
    );
    alertBox.focus({ preventScroll: true });
    alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
    setSubmitting(false);
  } catch (err) {
    let msg;
    if (err && err.name === "AbortError") {
      msg = "Serverul răspunde prea greu. Datele tale au rămas în formular — încearcă din nou.";
    } else if (!navigator.onLine) {
      msg = "Nu ai conexiune la internet. Datele tale au rămas în formular — încearcă din nou când revii online.";
    } else {
      msg = "Nu am putut contacta serverul. Datele tale au rămas în formular — încearcă din nou.";
    }
    showAlert(msg);
    alertBox.focus({ preventScroll: true });
    alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
    setSubmitting(false);
  } finally {
    clearTimeout(timeout);
  }
});

window.addEventListener("pageshow", () => {
  updateAvailabilityVisibility();
  setSubmitting(false);
});

updatePhoneHint();
updateAvailabilityVisibility();
