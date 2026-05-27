(function () {
  "use strict";

  const dropZone        = document.getElementById("dropZone");
  const dropBody        = document.getElementById("dropZoneBody");
  const fileInput       = document.getElementById("fileInput");
  const comparison      = document.getElementById("comparison");
  const controls        = document.getElementById("controls");
  const scaleBtn        = document.getElementById("scaleBtn");
  const scaleFactor     = document.getElementById("scaleFactor");
  const beforeImg       = document.getElementById("beforeImg");
  const beforeMeta      = document.getElementById("beforeMeta");
  const afterFrame      = document.getElementById("afterFrame");
  const afterImg        = document.getElementById("afterImg");
  const afterPlaceholder = document.getElementById("afterPlaceholder");
  const afterMeta       = document.getElementById("afterMeta");
  const afterActions    = document.getElementById("afterActions");
  const downloadBtn     = document.getElementById("downloadBtn");
  const errorBanner     = document.getElementById("errorBanner");

  // image/jpg is non-standard but macOS Finder commonly reports it
  const ACCEPTED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
  const ACCEPTED_EXTS  = new Set(["jpg", "jpeg", "png", "webp"]);
  const MAX_BYTES = 25 * 1024 * 1024;

  let currentFilename = null;

  // ── Drag & drop ────────────────────────────────────────────
  dropZone.addEventListener("dragenter", onDragOver);
  dropZone.addEventListener("dragover",  onDragOver);
  dropZone.addEventListener("dragleave", onDragLeave);
  dropZone.addEventListener("drop",      onDrop);

  function onDragOver(e) {
    e.preventDefault();
    dropZone.classList.add("drop-zone--active");
  }

  function onDragLeave(e) {
    if (!dropZone.contains(e.relatedTarget)) {
      dropZone.classList.remove("drop-zone--active");
    }
  }

  function onDrop(e) {
    e.preventDefault();
    dropZone.classList.remove("drop-zone--active");
    handleFiles(e.dataTransfer.files);
  }

  // ── Click to browse ─────────────────────────────────────────
  dropZone.addEventListener("click", function (e) {
    // Label already opens the dialog via its for= attribute — don't double-trigger
    if (e.target.closest("label") || e.target === fileInput) return;
    fileInput.click();
  });

  dropZone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", function () {
    handleFiles(fileInput.files);
    fileInput.value = "";
  });

  // ── Validation ───────────────────────────────────────────────
  function handleFiles(files) {
    if (!files || !files.length) return;
    const file = files[0];

    const ext = file.name.split(".").pop().toLowerCase();
    if (!ACCEPTED_TYPES.has(file.type) && !ACCEPTED_EXTS.has(ext)) {
      showError("Unsupported format — please upload a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      showError("File exceeds the 25 MB limit.");
      return;
    }

    hideError();
    uploadFile(file);
  }

  // ── Upload ───────────────────────────────────────────────────
  function uploadFile(file) {
    showSpinner();

    const form = new FormData();
    form.append("file", file);

    fetch("/upload", { method: "POST", body: form })
      .then(function (res) {
        return res.json().then(function (body) { return { ok: res.ok, body: body }; });
      })
      .then(function (result) {
        hideSpinner();
        if (!result.ok) {
          showError(result.body.error || "Upload failed — please try again.");
          return;
        }
        showUploadResult(file, result.body);
      })
      .catch(function () {
        hideSpinner();
        showError("Network error — please check your connection and try again.");
      });
  }

  function showUploadResult(file, data) {
    currentFilename = data.filename;

    beforeImg.src = data.url;
    beforeImg.alt = file.name;

    const rawType = file.type === "image/jpg" ? "image/jpeg" : file.type;
    const fmt = (rawType.split("/")[1] || "").toUpperCase();

    beforeMeta.innerHTML =
      "<dt>Size</dt><dd>"       + fmtBytes(data.size_bytes) + "</dd>" +
      "<dt>Dimensions</dt><dd>" + data.width + " × " + data.height + "</dd>" +
      "<dt>Format</dt><dd>"     + fmt + "</dd>";

    // reset after pane for new upload
    afterImg.hidden = true;
    afterImg.src = "";
    afterPlaceholder.hidden = false;
    afterFrame.classList.add("pane__frame--placeholder");
    afterMeta.innerHTML = "";
    afterActions.hidden = true;

    controls.hidden = false;
    comparison.hidden = false;
    comparison.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ── Scale ────────────────────────────────────────────────────
  scaleBtn.addEventListener("click", function () {
    if (!currentFilename) return;

    scaleBtn.disabled = true;
    scaleBtn.textContent = "Scaling…";
    hideError();

    fetch("/scale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: currentFilename, factor: parseFloat(scaleFactor.value) }),
    })
      .then(function (res) {
        return res.json().then(function (body) { return { ok: res.ok, body: body }; });
      })
      .then(function (result) {
        scaleBtn.disabled = false;
        scaleBtn.textContent = "Scale Up";
        if (!result.ok) { showError(result.body.error || "Scale failed"); return; }
        showScaleResult(result.body);
      })
      .catch(function () {
        scaleBtn.disabled = false;
        scaleBtn.textContent = "Scale Up";
        showError("Network error during scaling — please try again.");
      });
  });

  function showScaleResult(data) {
    afterImg.src = data.url;
    afterImg.hidden = false;
    afterPlaceholder.hidden = true;
    afterFrame.classList.remove("pane__frame--placeholder");

    afterMeta.innerHTML =
      "<dt>Size</dt><dd>"       + fmtBytes(data.size_bytes) + "</dd>" +
      "<dt>Dimensions</dt><dd>" + data.width + " × " + data.height + "</dd>";

    downloadBtn.href = data.url;
    downloadBtn.download = data.filename;
    afterActions.hidden = false;
  }

  // ── Helpers ──────────────────────────────────────────────────
  function showError(msg) {
    errorBanner.textContent = msg;
    errorBanner.hidden = false;
  }

  function hideError() {
    errorBanner.hidden = true;
  }

  function showSpinner() {
    if (dropBody.querySelector(".spinner")) return;
    dropZone.style.pointerEvents = "none";
    const s = document.createElement("div");
    s.className = "spinner";
    dropBody.appendChild(s);
  }

  function hideSpinner() {
    const s = dropBody.querySelector(".spinner");
    if (s) s.remove();
    dropZone.style.pointerEvents = "";
  }

  function fmtBytes(n) {
    if (n < 1024)        return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(2) + " MB";
  }
})();
