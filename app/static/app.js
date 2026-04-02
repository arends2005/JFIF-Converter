(function () {
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("file-input");
  const dropzoneEmpty = document.getElementById("dropzone-empty");
  const previewArea = document.getElementById("preview-area");
  const previewGrid = document.getElementById("preview-grid");
  const fileSummary = document.getElementById("file-summary");
  const formatEl = document.getElementById("format");
  const widthEl = document.getElementById("width");
  const heightEl = document.getElementById("height");
  const qualityEl = document.getElementById("quality");
  const qualityVal = document.getElementById("quality-val");
  const pngWrap = document.getElementById("png-wrap");
  const qualityWrap = document.getElementById("quality-wrap");
  const pngCompressEl = document.getElementById("png_compress");
  const pngVal = document.getElementById("png-val");
  const convertBtn = document.getElementById("convert-btn");
  const statusEl = document.getElementById("status");

  /** @type {File[]} */
  let files = [];
  /** @type {string[]} */
  let previewUrls = [];

  function setStatus(msg, kind) {
    statusEl.textContent = msg || "";
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function updateFormatUI() {
    const fmt = formatEl.value;
    const showPng = fmt === "png";
    const showQuality =
      fmt === "jpeg" || fmt === "jfif" || fmt === "webp" || fmt === "heic";
    pngWrap.hidden = !showPng;
    qualityWrap.hidden = !showQuality;
  }

  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("image/")) return true;
    return /\.hei[cf]$/i.test(file.name || "");
  }

  function fileKey(file) {
    return `${file.name}|${file.size}|${file.lastModified}`;
  }

  function revokePreviewUrls() {
    previewUrls.forEach((u) => URL.revokeObjectURL(u));
    previewUrls = [];
  }

  function truncate(str, max) {
    if (str.length <= max) return str;
    return str.slice(0, max - 1) + "…";
  }

  function renderPreviews() {
    revokePreviewUrls();
    previewGrid.textContent = "";

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const wrap = document.createElement("div");
      wrap.className = "preview-thumb";

      const frame = document.createElement("div");
      frame.className = "preview-thumb-frame";

      const url = URL.createObjectURL(file);
      previewUrls.push(url);

      const img = document.createElement("img");
      img.alt = "";
      img.src = url;
      img.onerror = function () {
        img.remove();
        const fb = document.createElement("div");
        fb.className = "preview-thumb-fallback";
        const ext = (file.name.split(".").pop() || "?").slice(0, 8);
        fb.textContent = ext.toUpperCase();
        frame.appendChild(fb);
      };

      frame.appendChild(img);
      wrap.appendChild(frame);

      const cap = document.createElement("span");
      cap.className = "preview-caption";
      cap.textContent = truncate(file.name, 28);
      cap.title = file.name;
      wrap.appendChild(cap);

      previewGrid.appendChild(wrap);
    }
  }

  function updateDropzoneView() {
    const has = files.length > 0;
    dropzoneEmpty.hidden = has;
    previewArea.hidden = !has;
    convertBtn.disabled = !has;
    updateConvertButtonLabel();

    if (!has) {
      revokePreviewUrls();
      previewGrid.textContent = "";
      fileSummary.textContent = "";
      return;
    }

    renderPreviews();

    if (files.length === 1) {
      fileSummary.textContent = files[0].name;
    } else {
      fileSummary.textContent = `${files.length} files selected — drop more to add, or click to replace`;
    }
  }

  function updateConvertButtonLabel() {
    const n = files.length;
    if (n <= 1) {
      convertBtn.textContent = "Convert & download";
    } else {
      convertBtn.textContent = `Convert & download (${n} files)`;
    }
  }

  /** @param {File[]} incoming */
  function mergeFiles(incoming) {
    const seen = new Set(files.map(fileKey));
    const out = files.slice();
    for (const f of incoming) {
      if (!isImageFile(f)) continue;
      const k = fileKey(f);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(f);
    }
    return out;
  }

  /** @param {File[]} list */
  function setFilesReplace(list) {
    const next = list.filter(isImageFile);
    if (next.length === 0 && list.length > 0) {
      setStatus("Please choose image files.", "error");
      return;
    }
    files = next;
    setStatus(files.length ? "Ready to convert." : "");
    updateDropzoneView();
  }

  /** @param {File[]} list */
  function setFilesAppend(list) {
    const incoming = list.filter(isImageFile);
    if (incoming.length === 0) return;
    files = mergeFiles(incoming);
    setStatus(files.length ? "Ready to convert." : "");
    updateDropzoneView();
  }

  formatEl.addEventListener("change", updateFormatUI);
  qualityEl.addEventListener("input", () => {
    qualityVal.textContent = qualityEl.value;
  });
  pngCompressEl.addEventListener("input", () => {
    pngVal.textContent = pngCompressEl.value;
  });

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", () => {
    const picked = fileInput.files ? Array.from(fileInput.files) : [];
    setFilesReplace(picked);
    fileInput.value = "";
  });

  ["dragenter", "dragover"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", (e) => {
    const dt = e.dataTransfer;
    if (!dt || !dt.files || dt.files.length === 0) return;
    const incoming = Array.from(dt.files);
    if (files.length === 0) {
      setFilesReplace(incoming);
    } else {
      setFilesAppend(incoming);
    }
  });

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  convertBtn.addEventListener("click", async () => {
    if (files.length === 0) return;
    convertBtn.disabled = true;
    const total = files.length;
    let ok = 0;
    let fail = 0;

    try {
      for (let i = 0; i < total; i++) {
        setStatus(total > 1 ? `Converting ${i + 1} of ${total}…` : "Converting…");

        const fd = new FormData();
        fd.append("file", files[i]);
        fd.append("output_format", formatEl.value);
        const w = widthEl.value.trim();
        const h = heightEl.value.trim();
        if (w) fd.append("width", w);
        if (h) fd.append("height", h);
        fd.append("quality", qualityEl.value);
        fd.append("png_compress", pngCompressEl.value);

        try {
          const res = await fetch("/api/convert", { method: "POST", body: fd });
          if (!res.ok) {
            const text = await res.text();
            throw new Error(text || res.statusText || "Request failed");
          }
          const blob = await res.blob();
          const cd = res.headers.get("Content-Disposition");
          let name = "converted";
          if (cd) {
            const m = /filename="([^"]+)"/.exec(cd);
            if (m) name = m[1];
          }
          triggerDownload(blob, name);
          ok++;
        } catch (err) {
          fail++;
          console.error(err);
          setStatus(
            `Failed on "${files[i].name}": ${err.message || err}`,
            "error"
          );
          break;
        }

        if (total > 1 && i < total - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }

      if (fail === 0 && ok > 0) {
        setStatus(
          ok === 1
            ? "Download started."
            : `Started ${ok} downloads — if the browser blocked some, allow multiple downloads for this site.`,
          "ok"
        );
        if (ok === total) {
          files = [];
          updateDropzoneView();
        }
      }
    } finally {
      convertBtn.disabled = files.length === 0;
    }
  });

  updateFormatUI();
  updateDropzoneView();
})();
