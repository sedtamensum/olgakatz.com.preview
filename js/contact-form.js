/* Contact form. PREVIEW VERSION: entries are kept in the preview artifact's own
   database so test submissions can be read back. On the real host, the save step
   is replaced by the host's form handler; validation and the thank-you stay. */
{
  const form = document.getElementById("contact-form");
  const thanks = document.getElementById("thanks");
  const f = {
    name: document.getElementById("f-name"),
    phone: document.getElementById("f-phone"),
    email: document.getElementById("f-email"),
  };
  const err = id => document.getElementById(id);

  // Optional storage (preview only). Never blocks the visitor.
  let dbReady = null;
  try {
    if (window.claude && typeof window.claude.use === "function") {
      dbReady = Promise.all([window.claude.use("db"), window.claude.use("user")]).catch(() => [null, null]);
    }
  } catch (e) { dbReady = null; }

  async function save(entry) {
    if (!dbReady) return;
    const timeout = new Promise(r => setTimeout(() => r([null, null]), 10000));
    const [db, user] = await Promise.race([dbReady, timeout]);
    if (!db || !user) return;
    const id = await user.id();
    const ref = db.doc("submissions/" + id);
    let entries = [];
    try {
      const snap = await ref.get();
      const data = snap && typeof snap.data === "function" ? snap.data() : snap;
      if (data && Array.isArray(data.entries)) entries = data.entries;
    } catch (e) { /* first entry */ }
    entries.push(entry);
    await ref.set({ entries });
  }

  function localStamp() {
    const d = new Date(), p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function setErr(input, box, msg) {
    err(box).textContent = msg;
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const name = f.name.value.trim();
    const phone = f.phone.value.trim();
    const email = f.email.value.trim();
    const m = form.querySelector('input[name="method"]:checked');
    const method = m ? m.value : "";
    const digits = phone.replace(/\D/g, "");

    const okName = setErr(f.name, "e-name", name ? "" : "Please enter your name.");
    const okMethod = setErr(null, "e-method", method ? "" : "Please choose how we should contact you.");
    let phoneMsg = "";
    if ((method === "call" || method === "text") && !phone) phoneMsg = "Please enter a phone number so we can call or text you.";
    else if (phone && (digits.length < 10 || digits.length > 11)) phoneMsg = "Please enter a 10-digit phone number, for example (215) 555-0123.";
    const okPhone = setErr(f.phone, "e-phone", phoneMsg);
    let emailMsg = "";
    if (method === "email" && !email) emailMsg = "Please enter an email address so we can write to you.";
    else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) emailMsg = "Please check the email address, for example name@example.com.";
    const okEmail = setErr(f.email, "e-email", emailMsg);

    if (!(okName && okMethod && okPhone && okEmail)) {
      const first = !okName ? f.name : !okPhone ? f.phone : !okEmail ? f.email : form.querySelector('input[name="method"]');
      first.focus();
      return;
    }

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Sending…";
    try { await save({ name, phone, email, method, sent: localStamp() }); } catch (e) { /* preview storage is optional */ }
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus();
  });
}
