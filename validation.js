export const MAX = {
  name: 100,
  phone: 30,
  email: 200,
  availability: 40,
  message: 1000,
  source: 300,
};

export const AVAILABILITY_MODES = ["oricand", "custom"];
export const AVAILABILITY_DAYS = ["Luni-Vineri", "Luni-Duminică"];
export const AVAILABILITY_FROM_HOURS = [
  "06:00",
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
];
export const AVAILABILITY_TO_HOURS = [
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
  "22:00",
];

export const CONTACT_METHODS = ["Telefon", "Mesaje", "Email"];

export const DEFAULT_PHONE_PREFIX = "+40";

export const PHONE_PREFIXES = [
  { code: "+40", label: "RO +40" },
  { code: "+373", label: "MD +373" },
  { code: "+36", label: "HU +36" },
  { code: "+359", label: "BG +359" },
  { code: "+49", label: "DE +49" },
  { code: "+39", label: "IT +39" },
  { code: "+34", label: "ES +34" },
  { code: "+44", label: "UK +44" },
  { code: "+33", label: "FR +33" },
  { code: "+43", label: "AT +43" },
  { code: "+32", label: "BE +32" },
  { code: "+31", label: "NL +31" },
  { code: "+41", label: "CH +41" },
  { code: "+48", label: "PL +48" },
  { code: "+420", label: "CZ +420" },
  { code: "+421", label: "SK +421" },
  { code: "+30", label: "GR +30" },
  { code: "+353", label: "IE +353" },
  { code: "+45", label: "DK +45" },
  { code: "+46", label: "SE +46" },
  { code: "+47", label: "NO +47" },
  { code: "+351", label: "PT +351" },
  { code: "+380", label: "UA +380" },
  { code: "+381", label: "RS +381" },
  { code: "+90", label: "TR +90" },
  { code: "+1", label: "US +1" },
];

const PREFIX_SET = new Set(PHONE_PREFIXES.map((p) => p.code));
const SORTED_PREFIXES = [...PHONE_PREFIXES]
  .map((p) => p.code)
  .sort((a, b) => b.length - a.length);

// Excludes +39 (IT) and +36 (HU) where leading 0 can be part of the subscriber/carrier code.
const DROP_TRUNK_ZERO = new Set([
  "+40",
  "+373",
  "+49",
  "+44",
  "+33",
  "+43",
  "+32",
  "+31",
  "+41",
  "+359",
  "+353",
  "+46",
  "+380",
  "+381",
  "+90",
]);

function formatDigits(n) {
  if (n === 1) return "1 cifră";
  return n >= 20 ? `${n} de cifre` : `${n} cifre`;
}

export function splitInternationalPhone(rawNumber) {
  const compact = String(rawNumber ?? "").trim().replace(/[\s().-]/g, "");
  let intl = null;
  if (compact.startsWith("+")) {
    intl = compact;
  } else if (compact.startsWith("00") && compact.length > 2) {
    intl = "+" + compact.slice(2);
  } else {
    return null;
  }

  for (const code of SORTED_PREFIXES) {
    if (intl.startsWith(code)) {
      return { prefix: code, national: intl.slice(code.length) };
    }
  }
  return { prefix: "other", national: intl };
}

export function validatePhone(rawPrefix, rawNumber) {
  const raw = String(rawNumber ?? "").trim();
  if (!raw) return { ok: true, value: "" };

  if (/[a-zA-Z\u00C0-\u024F]/.test(raw)) {
    return { ok: false, error: "Numărul de telefon nu poate conține litere." };
  }
  if (!/^\+?[0-9\s().-]+$/.test(raw)) {
    return {
      ok: false,
      error: "Numărul de telefon poate conține doar cifre, spații și cratime.",
    };
  }
  if (raw.length > MAX.phone) {
    return {
      ok: false,
      error: `Numărul de telefon este prea lung (maxim ${MAX.phone} de caractere).`,
    };
  }

  const prefix = String(rawPrefix ?? "").trim() || DEFAULT_PHONE_PREFIX;
  if (prefix !== "other" && !PREFIX_SET.has(prefix)) {
    return { ok: false, error: "Selectează un prefix de țară valid." };
  }

  const split = splitInternationalPhone(raw);

  if (prefix === "other" || (split && split.prefix === "other")) {
    let intl = raw.replace(/[\s().-]/g, "");
    if (intl.startsWith("00")) intl = "+" + intl.slice(2);
    if (!intl.startsWith("+")) {
      return {
        ok: false,
        error: "Include prefixul țării cu + la început (de ex. +41 79 123 45 67).",
      };
    }
    const digits = intl.slice(1);
    if (!digits || digits.startsWith("0") || !/^[0-9]+$/.test(digits)) {
      return {
        ok: false,
        error: "Prefixul țării trebuie să înceapă cu o cifră de la 1 la 9 (după +).",
      };
    }
    if (digits.length < 7) {
      return {
        ok: false,
        error: `Numărul internațional este prea scurt (ai introdus ${formatDigits(digits.length)}, minim 7 cifre cu prefix).`,
      };
    }
    if (digits.length > 15) {
      return {
        ok: false,
        error: `Numărul internațional este prea lung (ai introdus ${formatDigits(digits.length)}, maxim 15 cifre cu prefix).`,
      };
    }
    return { ok: true, value: "+" + digits };
  }

  const effectivePrefix = split ? split.prefix : prefix;
  const national = split ? split.national : raw.replace(/[\s().-]/g, "");

  if (!national) {
    return {
      ok: false,
      error: `Introdu numărul de telefon după prefixul ${effectivePrefix}.`,
    };
  }

  if (effectivePrefix === "+40") {
    if (national.startsWith("0")) {
      if (national.length !== 10) {
        return {
          ok: false,
          error: `Numărul pentru +40 cu 0 în față trebuie să aibă 10 cifre (ai introdus ${formatDigits(national.length)}).`,
        };
      }
      if (national[1] === "0") {
        return {
          ok: false,
          error: "Numărul pentru +40 nu poate începe cu 00.",
        };
      }
      return { ok: true, value: "+40" + national.slice(1) };
    }
    if (national.length !== 9) {
      return {
        ok: false,
        error: `Numărul pentru +40 trebuie să aibă 9 cifre fără 0, sau 10 cu 0 în față (ai introdus ${formatDigits(national.length)}).`,
      };
    }
    return { ok: true, value: "+40" + national };
  }

  if (effectivePrefix === "+1") {
    if (national.length !== 10) {
      return {
        ok: false,
        error: `Numărul pentru +1 trebuie să aibă 10 cifre (ai introdus ${formatDigits(national.length)}).`,
      };
    }
    return { ok: true, value: "+1" + national };
  }

  const normalizedNational =
    DROP_TRUNK_ZERO.has(effectivePrefix) && national.startsWith("0")
      ? national.slice(1)
      : national;
  const maxNational = 15 - (effectivePrefix.length - 1);

  if (normalizedNational.length < 6) {
    return {
      ok: false,
      error: `Numărul pentru ${effectivePrefix} este prea scurt (ai introdus ${formatDigits(normalizedNational.length)}, minim 6 cifre).`,
    };
  }
  if (normalizedNational.length > maxNational) {
    return {
      ok: false,
      error: `Numărul pentru ${effectivePrefix} este prea lung (ai introdus ${formatDigits(normalizedNational.length)}, maxim ${maxNational} cifre).`,
    };
  }

  return { ok: true, value: effectivePrefix + normalizedNational };
}

export function validateEmail(rawEmail) {
  const email = String(rawEmail ?? "").trim();
  if (!email) return { ok: true, value: "" };

  if (email.length > MAX.email) {
    return {
      ok: false,
      error: `Adresa de email este prea lungă (maxim ${MAX.email} de caractere).`,
    };
  }
  if (/\s/.test(email)) {
    return { ok: false, error: "Adresa de email nu poate conține spații." };
  }
  const atIndex = email.indexOf("@");
  if (atIndex === -1) {
    return {
      ok: false,
      error: "Adresa de email trebuie să conțină simbolul @ (de ex. nume@exemplu.ro).",
    };
  }
  const parts = email.split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      ok: false,
      error: "Introdu o adresă de email completă (de ex. nume@exemplu.ro).",
    };
  }
  const [local, domain] = parts;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return {
      ok: false,
      error: "Partea dinainte de @ are puncte puse greșit.",
    };
  }
  if (!domain.includes(".")) {
    return {
      ok: false,
      error: "Domeniul emailului trebuie să conțină un punct (de ex. exemplu.ro).",
    };
  }
  const labels = domain.split(".");
  for (const label of labels) {
    if (!label || !/^[a-zA-Z0-9-]+$/.test(label) || label.startsWith("-") || label.endsWith("-")) {
      return {
        ok: false,
        error: "Domeniul emailului nu este valid (de ex. exemplu.ro).",
      };
    }
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-zA-Z]{2,}$/.test(tld)) {
    return {
      ok: false,
      error: "Terminația adresei de email trebuie să aibă cel puțin 2 litere (de ex. .ro, .com).",
    };
  }
  return { ok: true, value: email };
}

export function validateAvailability({ mode, days, from, to }) {
  const m = String(mode ?? "").trim() || "oricand";
  if (!AVAILABILITY_MODES.includes(m)) {
    return { ok: false, error: "Alege o opțiune validă pentru intervalul de contact." };
  }
  if (m === "oricand") {
    return { ok: true, value: "" };
  }
  const d = String(days ?? "").trim();
  const f = String(from ?? "").trim();
  const t = String(to ?? "").trim();
  if (!AVAILABILITY_DAYS.includes(d)) {
    return { ok: false, error: "Alege zilele disponibile (Luni-Vineri sau Luni-Duminică)." };
  }
  if (!AVAILABILITY_FROM_HOURS.includes(f) || !AVAILABILITY_TO_HOURS.includes(t)) {
    return { ok: false, error: "Selectează un interval orar valid." };
  }
  if (f >= t) {
    return { ok: false, error: "Ora de final trebuie să fie după ora de început." };
  }
  return { ok: true, value: `${d}, ${f}-${t}` };
}

export function validateLead(input) {
  const errors = {};
  const name = String(input?.name ?? "").trim();
  const phonePrefix = String(input?.phone_prefix ?? DEFAULT_PHONE_PREFIX).trim() || DEFAULT_PHONE_PREFIX;
  const phoneRaw = String(input?.phone ?? "").trim();
  const emailRaw = String(input?.email ?? "").trim();
  const contactMethod = String(input?.contact_method ?? "").trim();
  const message = String(input?.message ?? "").trim();
  const consent = String(input?.consent ?? "").trim();

  if (!name) {
    errors.name = "Completează numele.";
  } else if (name.length > MAX.name) {
    errors.name = `Numele este prea lung (maxim ${MAX.name} de caractere).`;
  }

  let phoneValue = "";
  if (!phoneRaw) {
    errors.phone = "Completează numărul de telefon.";
  } else {
    const phoneRes = validatePhone(phonePrefix, phoneRaw);
    if (!phoneRes.ok) errors.phone = phoneRes.error;
    else phoneValue = phoneRes.value;
  }

  let emailValue = "";
  if (!emailRaw) {
    errors.email = "Completează adresa de email.";
  } else {
    const emailRes = validateEmail(emailRaw);
    if (!emailRes.ok) errors.email = emailRes.error;
    else emailValue = emailRes.value;
  }

  if (!contactMethod) {
    errors.contact_method = "Alege cum dorești să fii contactat.";
  } else if (!CONTACT_METHODS.includes(contactMethod)) {
    errors.contact_method = "Alege o metodă de contact validă.";
  }

  let effectiveAvailability = "";
  if (contactMethod === "Telefon") {
    const availRes = validateAvailability({
      mode: input?.availability_mode,
      days: input?.availability_days,
      from: input?.availability_from,
      to: input?.availability_to,
    });
    if (!availRes.ok) errors.availability = availRes.error;
    else effectiveAvailability = availRes.value;
  }

  if (message.length > MAX.message) {
    errors.message = `Mesajul este prea lung (maxim ${MAX.message} de caractere).`;
  }

  if (consent !== "1") {
    errors.consent = "Confirmă că ai citit Politica de confidențialitate și accepți Termenii și condițiile.";
  }

  const count = Object.keys(errors).length;
  if (count > 0) {
    const summary =
      count === 1
        ? "Corectează câmpul cu eroare marcat mai jos și încearcă din nou."
        : `Corectează cele ${count} câmpuri cu eroare marcate mai jos și încearcă din nou.`;
    return { ok: false, errors, summary };
  }

  return {
    ok: true,
    errors: {},
    summary: "",
    lead: {
      name,
      phone: phoneValue,
      email: emailValue,
      contact_method: contactMethod,
      availability: effectiveAvailability,
      message,
    },
  };
}
