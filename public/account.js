(() => {
  const $ = (id) => document.getElementById(id),
    modal = $("account"),
    panel = $("panel");
  const deployed = location.origin === "https://7lm.online";
  let current = null,
    page = 0,
    search = "",
    active = false;
  const notice = (t) => ($("message").textContent = t);
  const show = (title, wide = false) => {
    $("title").textContent = title;
    panel.replaceChildren();
    notice("");
    modal.classList.toggle("wide", wide);
    modal.scrollTop = 0;
    if (!modal.open) modal.showModal();
  };
  function add(tag, text = "", cls = "", parent = panel) {
    const item = document.createElement(tag);
    item.className = cls;
    item.textContent = text;
    parent.appendChild(item);
    return item;
  }
  async function api(path, data) {
    const req =
      data === undefined
        ? {}
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          };
    const response = await fetch("/api/" + path, {
      ...req,
      cache: "no-store",
      credentials: "same-origin",
    });
    const body = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(body.error || "تعذّر إتمام الطلب"), {
        status: response.status,
      });
    return body;
  }
  async function run(fn) {
    if (active) return;
    active = true;
    notice("لحظة…");
    try {
      await fn();
      if ($("message").textContent === "لحظة…") notice("");
    } catch (e) {
      if (e.status === 401 && current) {
        current = null;
        login();
      }
      notice(e.status ? e.message : "تعذّر الوصول إلى الخدمة. حاول لاحقًا.");
    } finally {
      active = false;
    }
  }
  function button(text, fn, cls = "btn outline", parent = panel) {
    const btn = add("button", text, cls, parent);
    btn.type = "button";
    btn.onclick = () => run(fn);
    return btn;
  }
  function form(
    label,
    submit,
    fn,
    {
      type = "text",
      placeholder = "",
      value = "",
      maxLength = 254,
      autocomplete = "off",
      required = true,
    } = {},
  ) {
    const f = add("form"),
      id = "field" + panel.children.length;
    add("label", label, "", f).htmlFor = id;
    const input = add("input", "", "", f);
    Object.assign(input, {
      id,
      placeholder,
      type,
      value,
      required,
      maxLength,
      autocomplete,
    });
    if (autocomplete === "one-time-code") input.inputMode = "numeric";
    add("button", submit, "btn primary", f).type = "submit";
    f.onsubmit = (e) => {
      e.preventDefault();
      run(() => fn(input.value.trim()));
    };
    return input;
  }
  function login() {
    show("تسجيل الدخول");
    $("loginText").textContent = "تسجيل الدخول";
    if (!deployed) {
      notice(
        "هذه معاينة للصفحة. تتاح الحسابات والتنزيلات بعد نشر خدمة 7lm.online.",
      );
      return;
    }
    const google = add("a", "الدخول باستخدام Google", "btn outline");
    google.href = "/api/google";
    add("p", "أو استخدم بريدك لاستلام رمز دخول.");
    form(
      "البريد الإلكتروني",
      "أرسل رمز الدخول",
      async (email) => {
        await api("email", { email });
        show("تأكيد البريد");
        add("p", "أرسلنا رمزًا إلى " + email + " صالحًا لعشر دقائق.");
        form(
          "رمز الدخول المكوّن من 8 أرقام",
          "تأكيد الدخول",
          async (code) => {
            await api("verify", { email, code });
            await account();
            if (current?.owner && location.pathname === "/owner")
              await users(0);
          },
          { maxLength: 8, autocomplete: "one-time-code" },
        ).focus();
        button("تغيير البريد أو إعادة الإرسال", login, "plain");
      },
      { type: "email", placeholder: "you@example.com", autocomplete: "email" },
    );
    add(
      "p",
      "يُحفظ بريدك وحالة التفعيل وسجل استخدام الحساب. تظل ملفات الفيديو على جهازك.",
    );
    const why = new URLSearchParams(location.search).get("verify");
    if (why === "mail") notice("لأمان حسابك، أكّد ملكية البريد برمز الدخول.");
    if (why === "google") notice("دخول Google غير متاح حاليًا. استخدم بريدك.");
  }
  function ticket(code, caption) {
    panel.querySelector(".ticket")?.remove();
    const box = add("div", "", "ticket");
    panel.prepend(box);
    add("p", caption, "", box);
    add("code", code, "", box);
    button(
      "نسخ الرمز",
      async () => {
        try {
          await navigator.clipboard.writeText(code);
          notice("تم النسخ");
        } catch {
          notice("حدّد الرمز وانسخه يدويًا");
        }
      },
      "plain",
      box,
    );
    box.scrollIntoView({ block: "nearest" });
  }
  const when = (sec) =>
    new Date((sec + 10800) * 1000).toISOString().slice(0, 10);
  const clock = () => Math.floor(Date.now() / 1000);
  const interval = (a, b) => when(a) + " — " + when(b - 1);
  function group(name, open = false) {
    const d = add("details");
    d.open = open;
    add("summary", name, "", d);
    return d;
  }
  async function account() {
    if (!deployed) return login();
    try {
      current = await api("me");
    } catch (e) {
      if (e.status === 401) {
        current = null;
        return login();
      }
      throw e;
    }
    const u = current;
    $("loginText").textContent = "حسابي";
    show(u.owner ? "حساب المالك" : "اشتراكي");
    add("p", u.email).dir = "ltr";
    const plans = u.periods || [],
      future = plans.filter((p) => p.starts > clock());
    add(
      "p",
      u.lifetime
        ? "تفعيل دائم"
        : u.paid
          ? "اشتراك ساري"
          : future.length
            ? "اشتراك مجدول"
            : plans.length
              ? "انتهى اشتراكك"
              : u.used
                ? "استخدمت التصدير المجاني"
                : "لك تصدير واحد مجاني في التطبيق",
      "kicker",
    );
    if (plans.length) {
      for (const p of plans) {
        const status =
          p.starts > clock() ? "مجدول" : p.ends <= clock() ? "منتهٍ" : "ساري";
        const row = add("p", status + "  ·  ");
        add("bdi", interval(p.starts, p.ends), "range", row);
      }
      add("p", "التواريخ بتوقيت الرياض، وتشمل يوم النهاية.");
    }
    if (u.owner)
      button("إدارة العملاء والاشتراكات", () => users(0), "btn primary");
    button("إنشاء رمز ربط الجهاز", async () =>
      ticket(
        (await api("link", {})).code,
        "أدخله في «ربط الجهاز» داخل التطبيق خلال خمس دقائق. يُستخدم مرة واحدة.",
      ),
    );
    if (!u.lifetime) {
      add(
        "p",
        u.payment ||
          "بعد الدفع المباشر للمالك أدخل رمز الاشتراك المخصص لبريدك.",
        "payment",
      );
      form(
        "رمز الاشتراك",
        u.paid ? "تسجيل التجديد" : "تفعيل الاشتراك",
        async (code) => {
          const r = await api("activate", { code });
          await account();
          notice(
            r.plan?.starts > clock()
              ? "تم استرداد الرمز. يبدأ الاشتراك في " + when(r.plan.starts)
              : "تم تفعيل الاشتراك",
          );
        },
        { maxLength: 50 },
      );
    }
    button("فصل كل الأجهزة", async () => {
      if (
        confirm(
          "سيتم إلغاء أي تصدير جارٍ وستحتاج إلى إعادة الربط. هل تريد المتابعة؟",
        )
      ) {
        await api("unlink", {});
        notice("فُصلت الأجهزة");
      }
    });
    button(
      "تسجيل الخروج",
      async () => {
        await api("logout", {});
        current = null;
        search = "";
        modal.close();
        $("loginText").textContent = "تسجيل الدخول";
      },
      "plain",
    );
  }
  function subscriptionForm() {
    const section = group("إصدار رمز اشتراك أو تجديد");
    const f = add("form", "", "", section);
    function field(name, label, type, value = "", parent = f) {
      const el = add("label", label, "", parent);
      const box = add("input", "", "", el);
      Object.assign(box, {
        type,
        required: true,
        value,
        name,
        autocomplete: "off",
      });
      return box;
    }
    const email = field("customer", "بريد العميل", "email");
    email.placeholder = "name@example.com";
    const dates = add("div", "", "dates", f);
    const start = field(
      "start",
      "أول يوم للاشتراك",
      "date",
      when(clock()),
      dates,
    );
    const end = field(
      "end",
      "آخر يوم للاشتراك",
      "date",
      when(clock() + 29 * 86400),
      dates,
    );
    const redeem = field(
      "redeemBy",
      "آخر يوم لاسترداد الرمز",
      "date",
      end.value,
      dates,
    );
    function limits() {
      end.min = start.value > when(clock()) ? start.value : when(clock());
      if (end.value && end.value < end.min) end.value = end.min;
      redeem.min = when(clock());
      redeem.max = end.value;
      if (redeem.value > redeem.max || !redeem.dataset.custom)
        redeem.value = end.value;
    }
    start.onchange = end.onchange = limits;
    redeem.onchange = () => (redeem.dataset.custom = "1");
    limits();
    add(
      "p",
      "بتوقيت الرياض، ويشمل الاشتراك يوم النهاية كاملًا. يمكن استرداد الرمز مسبقًا، ويبدأ الاشتراك في التاريخ المحدد.",
      "",
      f,
    );
    const b = add("button", "إنشاء رمز بعد استلام المبلغ", "btn primary", f);
    b.type = "submit";
    f.onsubmit = (e) => {
      e.preventDefault();
      const customer = email.value.trim().toLowerCase();
      if (
        !confirm(
          "تأكيد استلام المبلغ وإصدار رمز لـ " +
            customer +
            "؟\nسيُلغى الرمز السابق غير المستخدم لهذا البريد.",
        )
      )
        return;
      run(async () => {
        const r = await api("issue", {
          email: customer,
          start: start.value,
          end: end.value,
          redeemBy: redeem.value,
        });
        const title =
          "رمز " +
          customer +
          " من " +
          when(r.starts) +
          " حتى " +
          when(r.ends - 1) +
          "، وآخر يوم للاسترداد " +
          when(r.claimUntil - 1) +
          ". يظهر الرمز مرة واحدة.";
        try {
          search = customer;
          await users(0);
        } finally {
          ticket(r.code, title);
          modal.scrollTop = 0;
        }
      });
    };
    return (user) => {
      section.open = true;
      email.value = user.email;
      start.value = when(Math.max(clock(), user.last_end || 0));
      end.value = when(Math.max(clock(), user.last_end || 0) + 29 * 86400);
      delete redeem.dataset.custom;
      limits();
      email.focus();
      section.scrollIntoView({ block: "start" });
    };
  }
  function coverPanel() {
    const section = group("صورتا المقارنة في واجهة الموقع");
    const f = add("form", "", "", section);
    f.id = "coverForm";
    add(
      "p",
      "اختر نفس اللقطة قبل التحسين وبعده، بنفس النسب. نقبل JPG أو PNG أو WebP حتى 1.9 ميغابايت لكل صورة. تُنشر الملفات مع بياناتها الأصلية.",
      "",
      f,
    );
    const fields = [
      ["before", "قبل • الأقل دقة على اليسار"],
      ["after", "بعد • الأعلى دقة على اليمين"],
    ].map(([name, caption]) => {
      const label = add("label", caption, "", f),
        input = add("input", "", "", label),
        preview = add("img", "", "", f);
      Object.assign(input, {
        required: true,
        type: "file",
        name,
        accept: "image/jpeg,image/png,image/webp",
      });
      preview.alt = caption;
      preview.hidden = true;
      input.onchange = () => {
        if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
        preview.hidden = true;
        const file = input.files[0];
        if (!file) return;
        if (file.size > 1900000) {
          input.value = "";
          notice("الحد الأقصى لكل صورة 1.9 ميغابايت");
          return;
        }
        preview.src = URL.createObjectURL(file);
        preview.hidden = false;
      };
      return { input, preview };
    });
    async function publish(remove) {
      const res = await fetch("/api/cover", {
        method: "POST",
        headers: remove ? { "X-Frame-Remove": "1" } : {},
        body: remove ? null : new FormData(f),
      });
      const r = await res.json();
      if (!res.ok) throw Object.assign(Error(r.error), { status: res.status });
      f.reset();
      fields.forEach((x) => x.input.onchange());
      window.dispatchEvent(new Event("cover-changed"));
      notice(remove ? "تمت استعادة صورتي النشر" : "تم نشر الصورتين");
    }
    add("button", "نشر المقارنة", "btn primary", f).type = "submit";
    f.onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        await Promise.all(fields.map((x) => x.preview.decode()));
        const [a, b] = fields.map(
          (x) => x.preview.naturalWidth / x.preview.naturalHeight,
        );
        if (Math.abs(a / b - 1) > 0.015) {
          notice("اختر صورتين بنفس نسبة العرض إلى الارتفاع");
          return;
        }
        if (confirm("نشر الصورتين على الموقع؟")) await publish(false);
      });
    };
    button(
      "استعادة صورتي النشر",
      async () => {
        if (confirm("إزالة الصورتين والرجوع للنسخة المرفقة؟"))
          await publish(true);
      },
      "plain",
      section,
    );
  }
  async function users(n) {
    const data = await api("users", { search, page: n });
    page = n;
    show("لوحة المالك", true);
    button("حسابي", account, "plain");
    button("تحديث", () => users(page), "plain");
    const metrics = add("div", "", "metrics");
    for (const [label, key] of [
      ["العملاء", "total"],
      ["اشتراكات سارية", "active"],
      ["رموز معلّقة", "pending"],
      ["موقوفون", "blocked"],
    ]) {
      add(
        "b",
        String(data.stats[key]),
        "",
        add("div", label, "metric", metrics),
      );
    }
    const issue = subscriptionForm();
    const pay = group("تعليمات الدفع والتواصل");
    const payment = form(
      "السعر ووسيلة التواصل التي تظهر للعملاء",
      "حفظ التعليمات",
      async (text) => {
        await api("payment", { text });
        current.payment = text;
        notice("تم حفظ تعليمات الدفع");
      },
      { value: current.payment, maxLength: 500, required: false },
    );
    pay.appendChild(payment.form);
    payment.style.direction = "rtl";
    coverPanel();
    const query = form(
      "البحث ببريد العميل",
      "بحث",
      (v) => {
        search = v;
        return users(0);
      },
      { value: search, required: false },
    );
    query.form.className = "search";
    if (search)
      button(
        "عرض الكل",
        () => {
          search = "";
          return users(0);
        },
        "plain",
      );
    if (!data.rows.length) add("p", "لا توجد حسابات مطابقة");
    for (const u of data.rows) {
      const row = add("div", "", "userrow"),
        head = add("div", "", "row-head", row);
      add("b", u.email, "", head).dir = "ltr";
      const live = u.active_end > clock();
      add(
        "span",
        u.blocked
          ? "موقوف"
          : u.paid
            ? "دائم"
            : live
              ? "ساري حتى " + when(u.active_end - 1)
              : u.scheduled
                ? "مجدول"
                : u.last_end
                  ? "منتهٍ"
                  : u.used
                    ? "استخدم فرصته المجانية"
                    : "استخدام مجاني متاح",
        u.blocked ? "state stopped" : "state",
        head,
      );
      if (u.scheduled)
        add("p", "الاشتراك القادم يبدأ في " + when(u.scheduled), "", row);
      if (u.code_until)
        add(
          "p",
          "رمز معلّق من " +
            when(u.code_start) +
            " إلى " +
            when(u.code_end - 1) +
            "، آخر يوم للاسترداد " +
            when(u.code_until - 1),
          "",
          row,
        );
      function action(label, action) {
        button(
          label,
          async () => {
            if (!confirm(label + "\n" + u.email + "؟")) return;
            await api("manage", { id: u.id, action });
            await users(page);
            notice("تم حفظ التغيير");
          },
          "",
          row,
        );
      }
      if (!u.blocked && !u.paid)
        button(
          live || u.scheduled ? "إصدار تجديد" : "إصدار رمز",
          () => issue(u),
          "",
          row,
        );
      if (u.code_until) action("إلغاء الرمز", "void");
      action(
        u.blocked ? "إعادة الحساب" : "إيقاف الحساب",
        u.blocked ? "resume" : "block",
      );
      if (u.paid || live || u.scheduled)
        action("إلغاء كل الاشتراكات", "revoke");
      if (u.used && !u.paid && !live && !u.scheduled)
        action("إرجاع الاستخدام المجاني", "reset");
      action("فصل الجلسات", "disconnect");
    }
    if (page) button("السابق", () => users(page - 1));
    if (data.more) button("التالي", () => users(page + 1));
    modal.scrollTop = 0;
  }
  const open = () => {
    show("حساب FRAME");
    run(async () => {
      await account();
      if (current?.owner && location.pathname === "/owner") await users(0);
    });
  };
  $("close").onclick = () => modal.close();
  modal.addEventListener("close", () => {
    for (const img of panel.querySelectorAll("#coverForm img"))
      if (img?.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
    panel.replaceChildren();
    if (["/owner", "/account", "/activate"].includes(location.pathname))
      history.replaceState({}, "", "/");
  });
  document
    .querySelectorAll("[data-account]")
    .forEach((b) => (b.onclick = open));
  if (!deployed)
    document.querySelectorAll(".platform").forEach(
      (a) =>
        (a.onclick = (e) => {
          e.preventDefault();
          show("تنزيل FRAME");
          notice(
            "هذه معاينة للموقع. يتطلب التنزيل نشر ملفات التطبيق على 7lm.online.",
          );
        }),
    );
  if (["/owner", "/account", "/activate"].includes(location.pathname)) open();
  if (location.pathname === "/download") $("download").scrollIntoView();
})();
