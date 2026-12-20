"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const { sections, analyses, commit } = window.OPIF;
  const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
  const escape = (value) =>
    String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const greek = /\p{Script=Greek}/u;
  const storage = {
    read(key, fallback) {
      try {
        return JSON.parse(localStorage.getItem("opif." + key)) ?? fallback;
      } catch {
        return fallback;
      }
    },
    write(key, value) {
      try {
        localStorage.setItem("opif." + key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
  };
  let s, selected, toastTimer;
  const marks = new Set(storage.read("marks", []));
  let scale = storage.read("size", 100),
    night = storage.read("night", false);
  function preferences() {
    document.documentElement.classList.toggle("night", night);
    document.documentElement.style.setProperty("--scale", scale / 100);
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    toastTimer = setTimeout(() => ($("toast").textContent = ""), 2700);
  }
  function modal(title, html) {
    hidePreview();
    $("modalHeading").textContent = title;
    $("content").innerHTML = html;
    if (!$("modal").open) $("modal").showModal();
    $("modal").scrollTop = 0;
  }
  $("dismiss").onclick = () => $("modal").close();
  $("modal").onclick = (e) => {
    const rect = $("modal").getBoundingClientRect();
    if (
      e.target === $("modal") &&
      (e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom)
    )
      $("modal").close();
  };
  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      if ($("modal").open) $("modal").close();
      toast(label);
    } catch {
      modal("Copy manually", '<label>Select and copy this text<input readonly id="manual"></label>');
      $("manual").value = text;
      $("manual").select();
    }
  }
  const pos = {
    ADJ: "Adjective",
    ADP: "Adposition",
    ADV: "Adverb",
    AUX: "Auxiliary",
    CCONJ: "Coordinating conjunction",
    DET: "Determiner",
    INTJ: "Interjection",
    NOUN: "Noun",
    NUM: "Numeral",
    PART: "Particle",
    PRON: "Pronoun",
    PUNCT: "Punctuation",
    SCONJ: "Subordinating conjunction",
    VERB: "Verb",
  };
  const rel = {
    acl: "Adnominal clause",
    advcl: "Adverbial clause",
    advmod: "Adverbial modifier",
    amod: "Adjectival modifier",
    appos: "Apposition",
    case: "Case marker",
    cc: "Coordinating conjunction",
    ccomp: "Clausal complement",
    conj: "Conjunct",
    cop: "Copula",
    csubj: "Clausal subject",
    det: "Determiner",
    iobj: "Indirect object",
    mark: "Marker",
    nmod: "Nominal modifier",
    nsubj: "Subject",
    nummod: "Numeric modifier",
    obj: "Object",
    obl: "Oblique nominal",
    punct: "Punctuation",
    root: "Sentence root",
    vocative: "Vocative",
    xcomp: "Open clausal complement",
  };
  const values = {
    Acc: "accusative",
    Dat: "dative",
    Gen: "genitive",
    Nom: "nominative",
    Voc: "vocative",
    Fem: "feminine",
    Masc: "masculine",
    Neut: "neuter",
    Sing: "singular",
    Plur: "plural",
    Dual: "dual",
    Cmp: "comparative",
    Sup: "superlative",
    Imp: "imperative",
    Ind: "indicative",
    Opt: "optative",
    Sub: "subjunctive",
    Inf: "infinitive",
    Part: "participle",
    Act: "active",
    Mid: "middle",
    Pass: "passive",
    1: "1st person",
    2: "2nd person",
    3: "3rd person",
    Pres: "present",
    Past: "past",
    Fut: "future",
    Pqp: "pluperfect",
  };
  const tens = {
    a: "aorist",
    f: "future",
    i: "imperfect",
    l: "pluperfect",
    p: "present",
    r: "perfect",
  };
  const mk = {
    aor: "aorist",
    fut: "future",
    imperf: "imperfect",
    perf: "perfect",
    plup: "pluperfect",
    pres: "present",
    act: "active",
    mid: "middle",
    mp: "middle/passive",
    pass: "passive",
    imperat: "imperative",
    ind: "indicative",
    inf: "infinitive",
    opt: "optative",
    part: "participle",
    subj: "subjunctive",
    pl: "plural",
    sg: "singular",
    masc: "masculine",
    fem: "feminine",
    neut: "neuter",
    gen: "genitive",
    acc: "accusative",
    dat: "dative",
    voc: "vocative",
    nom: "nominative",
    comp: "comparative",
  };
  const cap = (str) => str.charAt(0).toUpperCase() + str.slice(1);
  function morphology(t) {
    const f = Object.fromEntries(
      (t.feats || "")
        .split("|")
        .filter(Boolean)
        .map((x) => x.split("=")),
    );
    const tense = (t.tag?.startsWith("v") && tens[t.tag[3]]) || values[f.Tense];
    const first = [tense, values[f.Voice], values[f.Mood], values[f.VerbForm]]
      .filter(Boolean)
      .join(" ");
    const second = [f.Person, f.Case, f.Gender, f.Number, f.Degree]
      .map((x) => values[x])
      .filter(Boolean)
      .join(" ");
    const lines = [first || pos[t.pos] || t.pos, second].filter(Boolean);
    return lines.map((x) => escape(cap(x))).join("<br>");
  }
  // A transient preview leaves the pinned selection and parallel text untouched.
  const preview = $("wordPreview");
  let previewOwner, hideTimer;
  function hidePreview() {
    clearTimeout(hideTimer);
    preview.hidden = true;
    previewOwner?.removeAttribute("aria-describedby");
    previewOwner = null;
  }
  function delayHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hidePreview, 140);
  }
  function showPreview(word, t) {
    hidePreview();
    const head = s.tokens.find((w) => w.id === t.head);
    const relation =
      escape(rel[t.rel] || t.rel) +
      (head ? ' → <span lang="grc">' + escape(head.form) + "</span> (" + head.posn + ")" : "");
    preview.innerHTML =
      '<div class="previewTitle"><span>Lemma</span> <b lang="grc">' +
      escape(t.lemma || "—") +
      "</b></div>" +
      '<div class="previewGloss">' +
      escape(t.gloss || "No dictionary entry") +
      "</div>" +
      "<small>Gloss · Perseus / Logeion</small>" +
      '<div class="previewParse">' +
      morphology(t).replace("<br>", " · ") +
      "</div>" +
      "<div>" +
      relation +
      " <code>" +
      escape(t.rel) +
      "</code></div>" +
      "<small>Automatic parse · Stanza</small>";
    previewOwner = word;
    word.setAttribute("aria-describedby", "wordPreview");
    preview.hidden = false;
    preview.scrollTop = 0;
    const rect = word.getBoundingClientRect();
    const gap = 9;
    const left = Math.max(
      gap,
      Math.min(
        innerWidth - preview.offsetWidth - gap,
        rect.left + (rect.width - preview.offsetWidth) / 2,
      ),
    );
    const top = rect.top - preview.offsetHeight - gap;
    const below = rect.bottom + gap;
    preview.style.left = left + "px";
    preview.style.top =
      Math.max(gap, top >= gap || below + preview.offsetHeight > innerHeight - gap ? top : below) +
      "px";
  }
  function bindPreview(word, t) {
    word.onpointerenter = (e) => {
      if (e.pointerType === "mouse" || e.pointerType === "pen") showPreview(word, t);
    };
    word.onpointerleave = () => {
      if (previewOwner === word) delayHide();
    };
    word.onfocus = () => {
      if (word.matches(":focus-visible")) showPreview(word, t);
    };
    word.onblur = () => {
      if (previewOwner === word) hidePreview();
    };
  }
  preview.onpointerenter = () => clearTimeout(hideTimer);
  preview.onpointerleave = delayHide;
  document.addEventListener(
    "scroll",
    (e) => {
      if (e.target !== preview) hidePreview();
    },
    true,
  );
  window.addEventListener("resize", hidePreview);

  // Governor IDs are absolute TF slots. Labels show positions within the sentence.
  let treeMode = true;
  function dependencyRows(tokens, t) {
    const byId = new Map(tokens.map((w) => [w.id, w]));
    const children = new Map();
    for (const w of tokens) {
      if (!children.has(w.head)) children.set(w.head, []);
      children.get(w.head).push(w);
    }
    function row(w) {
      const head = byId.get(w.head);
      const role = escape(rel[w.rel] || w.rel);
      const form = '<span lang="grc">' + escape(w.form) + "</span>";
      const label = greek.test(w.form)
        ? '<button data-word="' +
          w.id +
          '" aria-label="Inspect ' +
          escape(w.form) +
          " · token " +
          w.posn +
          '">' +
          form +
          "</button>"
        : form;
      const link = head
        ? '<span class="depHead">→ <span lang="grc">' +
          escape(head.form) +
          "</span> <small>" +
          head.posn +
          "</small></span>"
        : '<span class="depHead">Root</span>';
      return (
        '<div class="depRow" data-slot="' +
        w.id +
        '" data-head="' +
        w.head +
        '"' +
        (w.id === t.id ? ' aria-current="true"' : "") +
        ">" +
        '<span class="depNum">' +
        w.posn +
        '</span><span class="depWord">' +
        label +
        " <small>" +
        escape(w.pos) +
        "</small></span>" +
        '<span class="depRel"><code>' +
        escape(w.rel) +
        "</code> " +
        role +
        "</span>" +
        link +
        "</div>"
      );
    }
    function branch(w) {
      const kids = children.get(w.id);
      return "<li>" + row(w) + (kids ? "<ul>" + kids.map(branch).join("") + "</ul>" : "") + "</li>";
    }
    return treeMode
      ? '<ul class="branches">' + children.get(0).map(branch).join("") + "</ul>"
      : tokens.map(row).join("");
  }

  function buildParses(t) {
    const sentences = new Map();
    for (const w of s.tokens) {
      if (!sentences.has(w.sent)) sentences.set(w.sent, []);
      sentences.get(w.sent).push(w);
    }
    $("parses").innerHTML =
      '<div class="parseTools"><h4>Sentence dependencies</h4><div class="switch" role="group" aria-label="Dependency order">' +
      '<button id="treeMode">Tree</button><button id="textMode">Word order</button></div></div>' +
      '<p class="parseHelp">Automatic · Stanza. Numbers show token positions. Each arrow points to the head.</p>' +
      Array.from(sentences, ([num, words]) => {
        const text = words
          .map((w) => w.form + w.after)
          .join("")
          .trim();
        const excerpt = text.length > 62 ? text.slice(0, 62) + "…" : text;
        return (
          '<details class="sentence" data-sentence="' +
          num +
          '"' +
          (num === t.sent ? " open" : "") +
          ">" +
          "<summary><strong>Sentence " +
          num +
          '</strong> <span lang="grc">' +
          escape(excerpt) +
          "</span> <small>" +
          words.length +
          " tokens</small></summary>" +
          '<div class="depList" tabindex="0" role="region" aria-label="Dependencies of sentence ' +
          num +
          '"></div></details>'
        );
      }).join("");
    function draw(details) {
      const frame = details.querySelector(".depList");
      const tokens = sentences.get(Number(details.dataset.sentence));
      const warning = tokens.some((w) => greek.test(w.form))
        ? ""
        : '<p class="note">This automatic segment contains no Greek words. Check the sentence boundary against the source.</p>';
      frame.innerHTML = warning + dependencyRows(tokens, t);
      for (const button of frame.querySelectorAll("button[data-word]")) {
        bindPreview(
          button,
          tokens.find((w) => w.id === Number(button.dataset.word)),
        );
      }
      const active = frame.querySelector('[aria-current="true"]');
      // Nested tree nodes have different offset parents. Measure within the scroll area.
      frame.scrollTop = 0;
      frame.scrollLeft = 0;
      if (active) {
        const row = active.getBoundingClientRect(),
          box = frame.getBoundingClientRect();
        frame.scrollTop = row.top - box.top - (frame.clientHeight - row.height) / 2;
        frame.scrollLeft = Math.max(0, row.right - box.right + 8);
      }
    }
    const groups = $("parses").querySelectorAll(".sentence");
    function order(tree) {
      treeMode = tree;
      $("treeMode").setAttribute("aria-pressed", String(tree));
      $("textMode").setAttribute("aria-pressed", String(!tree));
      for (const d of groups) {
        if (d.open) draw(d);
        else d.querySelector(".depList").replaceChildren();
      }
    }
    for (const d of groups)
      d.ontoggle = () => {
        if (d.open && !d.querySelector(".depRow")) draw(d);
      };
    $("treeMode").onclick = () => order(true);
    $("textMode").onclick = () => order(false);
    $("parses").onclick = (e) => {
      const button = e.target.closest("[data-word]");
      if (!button) return;
      const next = s.tokens.find((w) => w.id === Number(button.dataset.word));
      inspect(next, true);
      showDetails(next, "parse");
      const current = $("parses").querySelector('[aria-current="true"] button');
      current?.focus({ preventScroll: true });
    };
    order(treeMode);
  }

  function showDetails(t, mode) {
    hidePreview();
    const study = $("study"),
      extra = $("extra");
    const open = $(mode).getAttribute("aria-expanded") !== "true";
    for (const id of ["more", "parse"])
      $(id).setAttribute("aria-expanded", String(open && mode === id));
    extra.hidden = !open;
    if (!open) {
      extra.replaceChildren();
      return;
    }
    // A long parse uses ordinary page scrolling, even on a phone.
    study.classList.remove("dock");
    study.scrollTop = 0;
    extra.innerHTML = options(t, analyses[t.form] || [], mode === "more");
    buildParses(t);
    $(mode).scrollIntoView({ block: "start" });
  }

  function options(t, choices, includeAlternatives) {
    const describe = (x) =>
      []
        .concat(x)
        .map((y) => mk[y] || y)
        .join("/");
    const list = choices
      .map((a) => {
        const summary = [
          "pos",
          "tense",
          "voice",
          "mood",
          "person",
          "case",
          "gender",
          "number",
          "degree",
          "dialects",
        ]
          .filter((k) => a[k])
          .map((k) => describe(a[k]))
          .join(" · ");
        return (
          '<div class="candidate"><b lang="grc">' +
          escape(a.lem_full_uc || a.lem_base_uc || "—") +
          "</b><div>" +
          escape(cap(summary)) +
          "<br><code>" +
          escape(a.morph) +
          "</code></div></div>"
        );
      })
      .join("");
    const note =
      s.ref === "1" && t.form === "νομισθέντα"
        ? '<p class="note"><b>Reading note.</b> In <span lang="grc">τὰ νομισθέντα</span>, the Greek uses a passive participle. Yonge gives the lawgivers an active role in “what they considered”. Compare the article <span lang="grc">τὰ</span> with the number and gender of the possible readings below.</p>'
        : "";
    return (
      (includeAlternatives
        ? note +
          "<p>Automatic form analyses from Morpheus via Morphkit. A row can include several cases or genders. Context may rule out some readings.</p>" +
          (list || "<p>No candidate analysis is available for this form.</p>")
        : "") +
      "<h3>Stanza output</h3><code>" +
      escape([t.lemma, t.pos, t.tag, t.feats, t.rel].filter(Boolean).join(" · ")) +
      "</code>" +
      "<p>Sentence " +
      t.sent +
      " · token " +
      t.posn +
      " · Text-Fabric slot " +
      t.id +
      " · governor " +
      (t.head ? "slot " + t.head : "root") +
      '</p><div id="parses"></div>'
    );
  }
  function reset() {
    hidePreview();
    $("greek").querySelector("[aria-pressed=true]")?.setAttribute("aria-pressed", "false");
    $("translation").classList.remove("active");
    $("study").classList.remove("dock");
    $("study").hidden = true;
    $("analysis").replaceChildren();
    $("hint").hidden = false;
    selected = null;
  }
  function inspect(t, initial = false) {
    if (!t) return;
    reset();
    selected = t;
    const word = $("w" + t.id);
    word.setAttribute("aria-pressed", "true");
    $("translation").classList.add("active");
    $("study").hidden = false;
    $("hint").hidden = true;
    const head = s.tokens.find((w) => w.id === t.head);
    const choices = analyses[t.form] || [];
    const headText = head
      ? '<span class="label">Head</span>' +
        (greek.test(head.form)
          ? '<button class="head" id="head" lang="grc">' + escape(head.form) + "</button>"
          : "<span>" + escape(head.form) + " (slot " + head.id + ")</span>")
      : "Sentence root";
    $("analysis").innerHTML =
      '<div class="columns"><div><h2 class="form" lang="grc">' +
      escape(t.form) +
      "</h2>" +
      '<span class="label">Lemma</span><span class="lemma" lang="grc">' +
      escape(t.lemma || "—") +
      "</span>" +
      '<p class="gloss"><span class="label">Gloss</span>' +
      escape(t.gloss || "No dictionary entry") +
      "</p></div>" +
      '<div><h3 class="eyebrow">Morphology</h3><div class="morph">' +
      morphology(t) +
      "</div></div>" +
      '<div><h3 class="eyebrow">' +
      icon("nodes") +
      'Dependency</h3><div class="morph">' +
      headText +
      "</div>" +
      '<div class="relation">' +
      escape(head ? rel[t.rel] || t.rel : "No governor") +
      " <code>(" +
      escape(t.rel) +
      ")</code></div></div></div>" +
      '<div class="studyBar"><button id="more" aria-controls="extra" aria-expanded="false">' +
      (choices.length ? "Possible analyses (" + choices.length + ")" : "Analysis details") +
      icon("down") +
      "</button>" +
      '<button id="parse" aria-controls="extra" aria-expanded="false">' +
      icon("nodes") +
      "Sentence parse" +
      icon("down") +
      "</button>" +
      '<button class="auto" id="auto">' +
      icon("info") +
      'Automatic analysis · Stanza</button></div><div hidden id="extra"></div>';
    if ($("head")) {
      bindPreview($("head"), head);
      $("head").onclick = () => inspect(head);
    }
    $("auto").onclick = methods;
    $("more").onclick = () => showDetails(t, "more");
    $("parse").onclick = () => showDetails(t, "parse");
    $("study").scrollTop = 0;
    if (!initial) {
      $("announce").textContent = t.form + " · " + t.lemma + " · " + (t.gloss || "");
      if (
        $("study").getBoundingClientRect().bottom > innerHeight - 8 ||
        matchMedia("(max-width:760px)").matches
      ) {
        $("study").classList.add("dock");
      }
      const top = $("picker").closest(".bar").getBoundingClientRect().bottom;
      const bottom = $("study").getBoundingClientRect().top;
      const box = word.getBoundingClientRect();
      if (box.top < top + 8 || box.bottom > bottom - 14)
        window.scrollBy(0, box.top - (Math.min(top, 80) + bottom) / 2);
    }
  }
  function closeStudy() {
    const origin = selected && $("w" + selected.id);
    reset();
    origin?.focus({ preventScroll: true });
    hidePreview();
  }
  $("closeStudy").onclick = closeStudy;
  function showMark() {
    $("save").setAttribute("aria-pressed", String(marks.has(s.ref)));
    $("save").title = marks.has(s.ref) ? "Remove bookmark" : "Bookmark this section";
  }
  function sectionNumber() {
    const match = location.hash.match(/^#opif-(\d+)$/);
    const num = match && Number(match[1]);
    return num >= 1 && num <= sections.length ? num : null;
  }
  function render() {
    const num = sectionNumber();
    if (location.hash && !num) {
      history.replaceState(null, "", "#opif-1");
      toast("Unknown section. Showing §1.");
    }
    s = sections[(num ?? 1) - 1];
    const n = Number(s.ref);
    reset();
    document.title = "De opificio mundi §" + n + " · Philo of Alexandria";
    $("secName").textContent = "Section " + n;
    $("total").textContent = "of " + sections.length;
    $("prev").disabled = n === 1;
    $("next").disabled = n === sections.length;
    $("cite").querySelector("span").textContent = "Philo, Opif. §" + n;
    document.querySelectorAll(".ref").forEach((el) => (el.textContent = "§ " + n));
    $("greek").replaceChildren();
    for (const t of s.tokens) {
      if (greek.test(t.form)) {
        const word = document.createElement("button");
        word.id = "w" + t.id;
        word.textContent = t.form;
        word.setAttribute("aria-pressed", "false");
        bindPreview(word, t);
        word.onclick = () => inspect(t);
        $("greek").append(word);
      } else $("greek").append(t.form);
      $("greek").append(t.after);
    }
    $("english").textContent = s.english;
    const overlap = [105, 106].includes(n) ? 105 : [171, 172].includes(n) ? 171 : 0;
    $("warning").hidden = !overlap;
    if (overlap) {
      const other = n === overlap ? n + 1 : n - 1;
      $("warning").innerHTML =
        "<b>Section boundary.</b> The end of Greek §" +
        overlap +
        " continues into English §" +
        (overlap + 1) +
        '. <a href="#opif-' +
        other +
        '">Compare §' +
        other +
        " →</a>";
    }
    showMark();
    if (n === 1)
      inspect(
        s.tokens.find((t) => t.form === "νομισθέντα"),
        true,
      );
    window.scrollTo(0, 0);
    $("announce").textContent = "De opificio mundi, section " + n;
  }
  function go(n) {
    if (!Number.isInteger(n) || n < 1 || n > sections.length) return;
    if ($("modal").open) $("modal").close();
    if (location.hash === "#opif-" + n) render();
    else location.hash = "opif-" + n;
  }
  // The fragment changes before the hashchange event renders the new section.
  function move(delta) {
    go((sectionNumber() ?? 1) + delta);
  }
  $("prev").onclick = () => move(-1);
  $("next").onclick = () => move(1);
  window.addEventListener("hashchange", render);
  window.addEventListener("keydown", (e) => {
    if ($("modal").open || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.key === "Escape" && previewOwner) return hidePreview();
    if (e.key === "Escape" && selected) closeStudy();
    if (e.target.closest?.(".depList") && ["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    if (e.key === "ArrowLeft") move(-1);
    if (e.key === "ArrowRight") move(1);
  });
  $("picker").onclick = () => {
    modal(
      "Go to section",
      '<form id="jump" class="row"><input id="number" autofocus type="number" min="1" max="' +
        sections.length +
        '" step="1" required placeholder="Enter section number (1–' +
        sections.length +
        ')" aria-label="Section number"><button type="submit">Go</button></form><div class="grid">' +
        sections
          .map(
            (x) =>
              '<button data-ref="' +
              x.ref +
              '" ' +
              (x === s ? 'class="current" aria-current="true"' : "") +
              ">" +
              x.ref +
              "</button>",
          )
          .join("") +
        "</div>",
    );
    $("jump").onsubmit = (e) => {
      e.preventDefault();
      go($("number").valueAsNumber);
    };
    $("content").querySelector(".current").scrollIntoView({ block: "center" });
    $("number").focus({ preventScroll: true });
  };
  $("content").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ref]");
    if (b) go(Number(b.dataset.ref));
  });
  $("save").onclick = () => {
    if (marks.has(s.ref)) marks.delete(s.ref);
    else marks.add(s.ref);
    const stored = storage.write("marks", [...marks]);
    showMark();
    toast(
      (marks.has(s.ref) ? "Section bookmarked" : "Bookmark removed") +
        (stored ? "" : " for this session"),
    );
  };
  $("saved").onclick = () =>
    modal(
      "Bookmarks",
      marks.size
        ? sections
            .filter((x) => marks.has(x.ref))
            .map(
              (x) =>
                '<button class="jump" data-ref="' +
                x.ref +
                '">§ ' +
                x.ref +
                " · " +
                escape(x.english.slice(0, 50)) +
                "…</button>",
            )
            .join("")
        : "<p>Use the bookmark beside Copy link to save a section in this browser.</p>",
    );
  $("copy").onclick = () => {
    const hash = "#opif-" + s.ref;
    if (location.protocol === "file:") {
      modal(
        "Section link",
        '<p>This copy is on your device. A local file path only works here. Open the published reader to copy a public URL, or append this fragment to its address.</p><input id="fragment" readonly value="' +
          hash +
          '"><button id="local">Copy fragment</button>',
      );
      $("local").onclick = () => copy(hash, "Section fragment copied");
      return;
    }
    const url = new URL(location.href);
    url.hash = hash;
    copy(url.href, "Section link copied");
  };
  $("settings").onclick = () => {
    modal(
      "Reading settings",
      '<h3>Text size</h3><div class="row"><button id="smaller" aria-label="Smaller text">A−</button><output id="size"></output><button id="larger" aria-label="Larger text">A+</button></div><h3>Appearance</h3><button id="day">Paper</button> <button id="night">Night</button><h3>Navigation</h3><p>Use ← and → to move between sections. Select a Greek word to inspect it. Press Esc to close its analysis.</p>',
    );
    function update() {
      preferences();
      $("size").textContent = scale + "%";
      $("smaller").disabled = scale <= 80;
      $("larger").disabled = scale >= 150;
      $("night").setAttribute("aria-pressed", String(night));
      $("day").setAttribute("aria-pressed", String(!night));
    }
    $("smaller").onclick = () => {
      scale -= 10;
      storage.write("size", scale);
      update();
    };
    $("larger").onclick = () => {
      scale += 10;
      storage.write("size", scale);
      update();
    };
    $("night").onclick = () => {
      night = true;
      storage.write("night", true);
      update();
    };
    $("day").onclick = () => {
      night = false;
      storage.write("night", false);
      update();
    };
    update();
  };
  function methods() {
    modal(
      "How to read the analysis",
      "<p><b>Stanza</b> supplies one contextual prediction for the lemma, morphology and dependency. Its Ancient Greek Perseus model can make mistakes. Choose the underlined head to follow a dependency. A root has no head.</p>" +
        "<p>The tense name comes from the Greek XPOS tag where available. Other features use Universal Dependencies. Open Sentence parse for the original tags and each dependency tree in this section. The selected word is highlighted. Word order lists the same tokens in sequence. Sentence boundaries are automatic and can split a quotation or citation.</p>" +
        "<p><b>Morpheus</b> supplies possible readings of an isolated form. Morphkit groups these into rows. They can differ from Stanza or include readings unsuited to this context.</p>" +
        "<p><b>Gloss</b> gives a short dictionary definition from Perseus and Logeion, looked up by lemma. The meaning in context can differ.</p>" +
        '<p>For example, in §1, compare the passive participle <span lang="grc">νομισθέντα</span> with Yonge’s active wording “what they considered”. The English shading covers the whole section.</p>',
    );
  }
  function editions() {
    const base =
      "https://github.com/OpenGreekAndLatin/First1KGreek/blob/" +
      commit +
      "/data/tlg0018/tlg001/tlg0018.tlg001.1st1K-";
    const citation =
      "Philo of Alexandria, De opificio mundi §" +
      s.ref +
      ". Greek ed. Leopold Cohn (1896), trans. Charles Duke Yonge (1854). First1KGreek. " +
      s.gr +
      " / " +
      s.en;
    modal(
      "Sources & data",
      "<h3>Philo, De opificio mundi §" +
        s.ref +
        "</h3>" +
        '<p><b>Greek</b> · Leopold Cohn, ed., <i>Philonis Alexandri Opera quae supersunt</i>, vol. 1 (Berlin, Reimer, 1896). <a href="' +
        base +
        'grc1.xml" target="_blank" rel="noopener">Greek TEI ↗</a></p><code>' +
        s.gr +
        "</code>" +
        '<p><b>English</b> · Charles Duke Yonge, trans., <i>The Works of Philo Judaeus</i>, vol. 1 (London, Henry G. Bohn, 1854). <a href="' +
        base +
        'eng1.xml" target="_blank" rel="noopener">English TEI ↗</a></p><code>' +
        s.en +
        "</code>" +
        '<button id="copyCite">Copy citation</button>' +
        "<h3>Section alignment</h3><p>Each pair shares a section number. The boundaries and wording can differ. The reader makes no sentence or word links across languages. Compare §§105–106 or §§171–172.</p>" +
        "<p>University of Leipzig and Open Greek and Latin, First1KGreek, revision " +
        commit.slice(0, 10) +
        '. Digital editions include corrections. The English numbering follows the Scholer edition according to the TEI header. Text normalized and segmented by philo2tf, with notes and headings omitted. <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>' +
        "<h3>Research files</h3><p>This treatise only. Includes source XML, Text-Fabric features, CoNLL-U, alignment table, credits and checksums.</p>" +
        '<a class="action" href="data/opif-corpus.zip" download>' +
        icon("dl") +
        'Download corpus</a> <button id="explain">Analysis methods</button>',
    );
    $("copyCite").onclick = () => copy(citation, "Citation copied");
    $("explain").onclick = methods;
  }
  for (const id of ["sources", "cohn", "yonge", "cite", "alignment", "quick"]) $(id).onclick = editions;
  const bar = $("picker").closest(".bar");
  const checkScroll = () => bar.classList.toggle("pinned", bar.getBoundingClientRect().top <= 0);
  window.addEventListener("scroll", checkScroll, { passive: true });
  window.addEventListener("resize", checkScroll);
  preferences();
  render();
  checkScroll();
})();
