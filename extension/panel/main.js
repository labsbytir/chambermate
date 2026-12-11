"use strict";
(() => {
  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/api-version.js
  var OPENCHAMBER_SDK_CHANNEL = "openchamber.sdk";
  var OPENCHAMBER_SDK_API_VERSION = 1;

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/scrollbar-style.js
  var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
  var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
  function installGuestScrollbarActivity(doc) {
    const root = doc.documentElement;
    if (root.hasAttribute("data-oc-scrollbar-activity")) return;
    root.setAttribute("data-oc-scrollbar-activity", "");
    const timers = /* @__PURE__ */ new WeakMap();
    doc.addEventListener(
      "scroll",
      (event) => {
        const target = event.target === doc ? root : event.target;
        if (!(target instanceof Element)) return;
        if (!target.hasAttribute("data-oc-scrolling"))
          target.setAttribute("data-oc-scrolling", "");
        const pending = timers.get(target);
        if (pending !== void 0) clearTimeout(pending);
        timers.set(
          target,
          setTimeout(() => {
            timers.delete(target);
            target.removeAttribute("data-oc-scrolling");
          }, 1e3)
        );
      },
      { capture: true, passive: true }
    );
  }
  var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/workspace.js
  var GUEST_STORAGE_KEY_MAX = 128;
  var GUEST_STORAGE_VALUE_BYTES = 65536;

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/shells.js
  var GUEST_SHELL_ID_MAX = 128;
  var GUEST_SHELL_OUTPUT_TAIL_MAX = 65536;

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/microphone.js
  var GUEST_MICROPHONE_SAMPLE_RATE_MIN = 8e3;
  var GUEST_MICROPHONE_SAMPLE_RATE_MAX = 192e3;
  var GUEST_MICROPHONE_OPEN_TIMEOUT_MS = 12e4;
  var createSampleQueue = (capacity) => {
    const chunks = [];
    let offset = 0;
    let queued = 0;
    return {
      push: (samples) => {
        chunks.push(samples);
        queued += samples.length;
        while (queued - offset > capacity && chunks.length > 1) {
          const dropped = chunks.shift();
          queued -= dropped?.length ?? 0;
          offset = 0;
        }
      },
      pull: (out) => {
        let written = 0;
        while (written < out.length && chunks.length > 0) {
          const head = chunks[0];
          const count = Math.min(out.length - written, head.length - offset);
          out.set(head.subarray(offset, offset + count), written);
          written += count;
          offset += count;
          if (offset >= head.length) {
            chunks.shift();
            queued -= head.length;
            offset = 0;
          }
        }
        out.fill(0, written);
      },
      clear: () => {
        chunks.length = 0;
        offset = 0;
        queued = 0;
      },
      get size() {
        return queued - offset;
      },
    };
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/status-controls.js
  var GUEST_STATUS_CONTROLS_MAX = 4;
  var GUEST_STATUS_CONTROL_ID = /^[a-z][a-z0-9-]{0,39}$/;
  var GUEST_STATUS_CONTROL_LABEL_MAX = 60;
  var GUEST_STATUS_CONTROL_OPTIONS_MAX = 16;
  var GUEST_STATUS_CONTROL_VALUE_MAX = 80;
  var isControlObject = (value) =>
    Object(value) === value && !Array.isArray(value);
  var hasOnlyKeys = (value, keys) =>
    Object.keys(value).every((key) => keys.includes(key));
  var isLabel = (value) =>
    String(value) === value &&
    value.length >= 1 &&
    value.length <= GUEST_STATUS_CONTROL_LABEL_MAX;
  var isValue = (value) =>
    String(value) === value &&
    value.length >= 1 &&
    value.length <= GUEST_STATUS_CONTROL_VALUE_MAX;
  var isGuestStatusControls = (controls) => {
    if (!Array.isArray(controls) || controls.length > GUEST_STATUS_CONTROLS_MAX)
      return false;
    const ids = /* @__PURE__ */ new Set();
    for (const control of controls) {
      if (
        !isControlObject(control) ||
        !GUEST_STATUS_CONTROL_ID.test(control.id) ||
        !isLabel(control.label)
      )
        return false;
      if (
        control.disabled !== void 0 &&
        control.disabled !== true &&
        control.disabled !== false
      )
        return false;
      if (ids.has(control.id)) return false;
      ids.add(control.id);
      if (control.kind === "button") {
        if (!hasOnlyKeys(control, ["kind", "id", "label", "disabled"]))
          return false;
        continue;
      }
      if (
        control.kind !== "select" ||
        !hasOnlyKeys(control, [
          "kind",
          "id",
          "label",
          "value",
          "options",
          "disabled",
        ])
      )
        return false;
      if (
        !isValue(control.value) ||
        !Array.isArray(control.options) ||
        control.options.length < 1 ||
        control.options.length > GUEST_STATUS_CONTROL_OPTIONS_MAX
      )
        return false;
      const values = /* @__PURE__ */ new Set();
      for (const option of control.options) {
        if (
          !isControlObject(option) ||
          !hasOnlyKeys(option, ["value", "label"]) ||
          !isValue(option.value) ||
          !isLabel(option.label) ||
          values.has(option.value)
        )
          return false;
        values.add(option.value);
      }
      if (!values.has(control.value)) return false;
    }
    return true;
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/manifest.js
  var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
  var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
  var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/session-events.js
  var GUEST_SESSION_EVENT_TYPES = [
    "turn-finished",
    "turn-failed",
    "permission-asked",
    "question-asked",
    "turn-started",
    "session-created",
    "session-archived",
    "session-deleted",
  ];
  var SESSION_EVENTS_IDLE_MS = 10 * 6e4;
  var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-host.js
  var SERVICE_SCHEDULE_IDLE_MS = 10 * 6e4;
  var MENTIONS_IDLE_MS = 10 * 6e4;

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/file-editor.js
  var GUEST_FILE_EDITOR_CONTENT_MAX = 2e7;
  var GUEST_FILE_EDITOR_VERSION_MAX = 256;
  var fileEditorPayloadSize = (value) =>
    "bytes" in value ? value.bytes.byteLength : value.content.length;
  var sameFileEditorDocument = (left, right) => {
    if (left.path !== right.path || left.readOnly !== right.readOnly)
      return false;
    if (left.encoding === "text" || right.encoding === "text") {
      return (
        left.encoding === "text" &&
        right.encoding === "text" &&
        left.content === right.content
      );
    }
    if (left.bytes.byteLength !== right.bytes.byteLength) return false;
    for (let index = 0; index < left.bytes.byteLength; index += 1) {
      if (left.bytes[index] !== right.bytes[index]) return false;
    }
    return true;
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/popover.js
  var GUEST_POPOVER_ID = /^[A-Za-z0-9_-]{1,80}$/;
  var GUEST_POPOVER_COORDINATE_MAX = 1e5;
  var GUEST_POPOVER_WIDTH_MIN = 160;
  var GUEST_POPOVER_WIDTH_MAX = 640;
  var GUEST_POPOVER_HEIGHT_MIN = 48;
  var GUEST_POPOVER_HEIGHT_MAX = 480;
  var GUEST_POPOVER_DATA_MAX = 16e3;
  var GUEST_POPOVER_DATA_DEPTH_MAX = 32;
  var GUEST_POPOVER_SIDES = ["left", "right", "top", "bottom"];
  var hasBoundedJsonTree = (
    value,
    depth = 0,
    budget = { remaining: GUEST_POPOVER_DATA_MAX }
  ) => {
    if (--budget.remaining < 0 || depth >= GUEST_POPOVER_DATA_DEPTH_MAX)
      return false;
    if (value === null) return true;
    const children = Array.isArray(value)
      ? value
      : Object(value) === value
        ? Object.values(value)
        : [];
    for (const item of children) {
      if (!hasBoundedJsonTree(item, depth + 1, budget)) return false;
    }
    return true;
  };
  var isFiniteJson = (value) => {
    if (value === null || value === true || value === false) return true;
    if (Array.isArray(value))
      return (
        Object.keys(value).every(
          (key) => /^(0|[1-9]\d*)$/.test(key) && Number(key) < value.length
        ) && value.every(isFiniteJson)
      );
    if (Object(value) === value) {
      const prototype = Object.getPrototypeOf(value);
      return (
        (prototype === null || prototype === Object.prototype) &&
        Object.values(value).every(isFiniteJson)
      );
    }
    return String(value) === value || Number.isFinite(value);
  };
  var isGuestPopoverRequest = (request) => {
    try {
      if (
        String(request.id) !== request.id ||
        !GUEST_POPOVER_ID.test(request.id) ||
        !Number.isFinite(request.anchor.x) ||
        Math.abs(request.anchor.x) > GUEST_POPOVER_COORDINATE_MAX ||
        !Number.isFinite(request.anchor.y) ||
        Math.abs(request.anchor.y) > GUEST_POPOVER_COORDINATE_MAX ||
        !Number.isFinite(request.anchor.width) ||
        !Number.isFinite(request.anchor.height) ||
        request.anchor.width <= 0 ||
        request.anchor.height <= 0 ||
        request.anchor.width > GUEST_POPOVER_COORDINATE_MAX ||
        request.anchor.height > GUEST_POPOVER_COORDINATE_MAX ||
        !Number.isInteger(request.width) ||
        request.width < GUEST_POPOVER_WIDTH_MIN ||
        request.width > GUEST_POPOVER_WIDTH_MAX ||
        !Number.isInteger(request.height) ||
        request.height < GUEST_POPOVER_HEIGHT_MIN ||
        request.height > GUEST_POPOVER_HEIGHT_MAX ||
        (request.side !== void 0 &&
          !GUEST_POPOVER_SIDES.includes(request.side)) ||
        (request.focus !== void 0 &&
          request.focus !== true &&
          request.focus !== false) ||
        !hasBoundedJsonTree(request.data) ||
        !isFiniteJson(request.data)
      )
        return false;
      return JSON.stringify(request.data).length <= GUEST_POPOVER_DATA_MAX;
    } catch {
      return false;
    }
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/navigation.js
  var GUEST_COMMIT_SHA = /^[0-9a-f]{7,64}$/i;
  var isGuestCommitSha = (value) => GUEST_COMMIT_SHA.test(value);
  var GUEST_WALKTHROUGH_BASE_MAX = 255;
  var guestNavigationCalls = (request, nextId2, refuse) => ({
    openSurface: (surfaceId, options) =>
      request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "open-surface",
        id: nextId2(),
        payload: options === void 0 ? { surfaceId } : { surfaceId, options },
      }),
    openCommit: (sha) =>
      isGuestCommitSha(sha)
        ? request({
            channel: OPENCHAMBER_SDK_CHANNEL,
            v: OPENCHAMBER_SDK_API_VERSION,
            type: "open-commit",
            id: nextId2(),
            payload: { sha },
          })
        : refuse("Commit id must be 7 to 64 hex characters."),
    openWalkthrough: ({ base }) => {
      const trimmed = base.trim();
      if (!trimmed || trimmed.length > GUEST_WALKTHROUGH_BASE_MAX)
        return refuse(
          `Base must contain 1 to ${GUEST_WALKTHROUGH_BASE_MAX} characters.`
        );
      return request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "open-walkthrough",
        id: nextId2(),
        payload: { base: trimmed },
      });
    },
  });

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/contract.js
  var GUEST_BLOCK_ANSWER_MAX = 2e3;
  var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
  var isStartSessionResult = (value) => Boolean(value && "sessionId" in value);
  var isPromptResult = (value) =>
    Boolean(value && "sent" in value && !("sessionId" in value));
  var GUEST_TOAST_MAX = 500;
  var GUEST_CLIPBOARD_TEXT_MAX = 32e3;
  var GUEST_COMPOSE_TEXT_MAX = 16e3;
  var GUEST_ATTACH_ID_MAX = 128;
  var GUEST_ATTACH_TITLE_MAX = 200;
  var GUEST_ATTACH_URL_MAX = 2e3;
  var GUEST_ATTACH_TEXT_MAX = 16e3;
  var GUEST_ATTACH_AUTHOR_MAX = 80;
  var GUEST_ATTACH_BRANCH_MAX = 200;
  var GUEST_ATTACH_DATA_MAX = 16e3;
  var GUEST_REQUEST_PATH_MAX = 2e3;
  var GUEST_REQUEST_TIMEOUT_MS = 2e4;
  var GUEST_FILE_PATH_MAX = 1024;
  var GUEST_FILE_CONTENT_MAX = 2e6;
  var GUEST_GENERATE_PROMPT_MAX = 64e3;
  var GUEST_GENERATE_SYSTEM_MAX = 8e3;
  var GUEST_GENERATE_OUTPUT_TOKENS_MAX = 4e3;
  var GUEST_GENERATE_TIMEOUT_MS = 96e4;
  var GUEST_GENERATE_LATE_KEEP_MS = 60 * 6e4;
  var GUEST_BADGE_MAX = 999;
  var GUEST_FRAME_HEIGHT_MAX = 1e4;
  var GUEST_RESOLVE_ERROR_MAX = 500;
  var HOST_REQUEST_ERROR_CODES = [
    "HOST_UNAVAILABLE",
    "HOST_TIMEOUT",
    "HOST_REJECTED",
    "DISCONNECTED",
    "DISABLED",
    "BAD_PATH",
    "NO_INTEGRATION",
    "NO_SERVICE",
    "SERVICE_FAILED",
    "REQUEST_FAILED",
    "RESPONSE_TOO_LARGE",
    "NO_SESSION",
    "SESSION_BUSY",
    "NOT_GRANTED",
    "NO_DIRECTORY",
    "NOT_FOUND",
    "FILE_TOO_LARGE",
    "DENIED",
    "NO_MODEL",
    "MODEL_FAILED",
    "UNSUPPORTED",
  ];
  var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
  var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
  var isHostRequestErrorCode = (value) => hostRequestErrorCodeSet.has(value);
  var resolveHostRequestErrorCode = (value) =>
    value && isHostRequestErrorCode(value) ? value : "HOST_REJECTED";
  var isJsonValue = (value) => {
    if (value === void 0) return false;
    if (value === null || value === true || value === false) return true;
    if (String(value) === value) return true;
    if (Number(value) === value) return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(isJsonValue);
    if (Object(value) === value) return Object.values(value).every(isJsonValue);
    return false;
  };
  var isAttachData = (value) =>
    isJsonValue(value) && JSON.stringify(value).length <= GUEST_ATTACH_DATA_MAX;
  var clampBranch = (value) =>
    value?.trim().slice(0, GUEST_ATTACH_BRANCH_MAX) ?? "";
  var clampAttachRequest = (request) => {
    const id = request.id.trim().slice(0, GUEST_ATTACH_ID_MAX);
    const title = request.title.trim().slice(0, GUEST_ATTACH_TITLE_MAX);
    const url = request.url.trim().slice(0, GUEST_ATTACH_URL_MAX);
    const text = request.text?.trim().slice(0, GUEST_ATTACH_TEXT_MAX);
    const author = request.author?.trim().slice(0, GUEST_ATTACH_AUTHOR_MAX);
    const kind = request.kind === "pull" ? "pull" : "issue";
    const next = {
      providerId: request.providerId.trim(),
      id,
      title: title || id,
      url,
      kind,
    };
    if (text) {
      next.text = text;
    }
    if (author) {
      next.author = author;
    }
    if (kind === "pull") {
      const head = clampBranch(request.branches?.head);
      const base = clampBranch(request.branches?.base);
      if (head && base) {
        next.branches = { head, base };
      }
    }
    if (isAttachData(request.data)) {
      next.data = request.data;
    }
    return next;
  };
  var clampStartSessionRequest = (request) => {
    const next = clampAttachRequest(request);
    if (request.projectId) next.projectId = request.projectId;
    if (request.navigation) next.navigation = request.navigation;
    if (request.worktree) {
      next.worktree = request.worktree;
    }
    return next;
  };
  var clampPromptRequest = (request) => {
    const next = {
      text: request.text.trim().slice(0, GUEST_COMPOSE_TEXT_MAX),
    };
    if (request.send) {
      next.send = true;
    }
    return next;
  };
  var clampBadgeCount = (count) => {
    if (count === null || !Number.isFinite(count)) return null;
    return Math.min(GUEST_BADGE_MAX, Math.max(0, Math.round(count)));
  };
  var clampFrameHeight = (height) => {
    if (!Number.isFinite(height)) return 0;
    return Math.min(GUEST_FRAME_HEIGHT_MAX, Math.max(0, Math.ceil(height)));
  };
  var isGuestFilePath = (value) =>
    value.length > 0 &&
    value.length <= GUEST_FILE_PATH_MAX &&
    !value.includes("\0") &&
    !value.includes("\\");
  var isGuestRequestPath = (value) => {
    if (
      !value.startsWith("/") ||
      value.includes("\0") ||
      value.includes("\\") ||
      value.includes("://")
    ) {
      return false;
    }
    if (value.length > GUEST_REQUEST_PATH_MAX) {
      return false;
    }
    const segments = value.split("/");
    return !segments.some((segment) => segment === "." || segment === "..");
  };
  var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
  var isServiceStatusResult = (value) =>
    Boolean(
      value &&
      "status" in value &&
      serviceStatusSet.has(String(value.status)) &&
      !("body" in value)
    );
  var isFileReadResult = (value) =>
    Boolean(
      value && "content" in value && String(value.content) === value.content
    );
  var isFileWriteResult = (value) =>
    Boolean(value && "written" in value && value.written === true);
  var isFileListResult = (value) =>
    Boolean(value && "entries" in value && Array.isArray(value.entries));
  var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
  var isFileStatResult = (value) =>
    Boolean(
      value &&
      "kind" in value &&
      "size" in value &&
      fileStatKindSet.has(String(value.kind)) &&
      Number.isFinite(value.size)
    );
  var isGenerateResult = (value) =>
    Boolean(
      value &&
      "text" in value &&
      String(value.text) === value.text &&
      !("status" in value)
    );
  var HOST_PUSH_TYPES = /* @__PURE__ */ new Set([
    "workspace",
    "shells",
    "ready",
    "directory",
    "session",
    "connection",
    "settings",
    "session-lifecycle",
    "item",
    "resolve",
    "action",
    "service-event",
    "status-control-event",
    "popover-closed",
    "file-open",
    "file-snapshot",
    "file-saved",
    "generate-late",
    "microphone-audio",
    "microphone-ended",
  ]);
  var asWireRecord = (data) => (Object(data) === data ? data : null);
  var isNonEmptyString = (value) => String(value) === value && value.length > 0;
  var readResultMessage = (wire) => {
    if (!isNonEmptyString(wire.id)) return null;
    if (wire.ok === true) {
      const message = {
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "result",
        id: wire.id,
        ok: true,
      };
      if (Object(wire.payload) === wire.payload) {
        message.payload = wire.payload;
      }
      return message;
    }
    if (wire.ok === false && isNonEmptyString(wire.error)) {
      return {
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "result",
        id: wire.id,
        ok: false,
        error: wire.error,
        code: resolveHostRequestErrorCode(
          isNonEmptyString(wire.code) ? wire.code : void 0
        ),
      };
    }
    return null;
  };
  var readHostMessage = (data) => {
    const wire = asWireRecord(data);
    if (
      !wire ||
      wire.channel !== OPENCHAMBER_SDK_CHANNEL ||
      wire.v !== OPENCHAMBER_SDK_API_VERSION
    )
      return null;
    if (wire.type === "result") return readResultMessage(wire);
    if (
      !HOST_PUSH_TYPES.has(String(wire.type)) ||
      Object(wire.payload) !== wire.payload
    )
      return null;
    return wire;
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/session-links.js
  var guestSessionLinkCalls = (
    request,
    nextId2,
    refuse,
    hostSupportsTargets
  ) => {
    const envelope = {
      channel: OPENCHAMBER_SDK_CHANNEL,
      v: OPENCHAMBER_SDK_API_VERSION,
    };
    const badTarget = (sessionId) =>
      sessionId !== void 0 && (!sessionId.trim() || sessionId.length > 1024);
    const unsupported = () =>
      refuse(
        "UNSUPPORTED",
        "This OpenChamber cannot target a session or remove a link."
      );
    return {
      sessionLink: (payload) => {
        if (badTarget(payload.sessionId))
          return refuse(
            "HOST_REJECTED",
            "Identity must contain 1 to 1024 characters."
          );
        if (payload.sessionId !== void 0 && !hostSupportsTargets())
          return unsupported();
        return request({
          ...envelope,
          type: "session-link",
          id: nextId2(),
          payload: {
            ...clampAttachRequest(payload),
            sessionId: payload.sessionId,
          },
        });
      },
      sessionUnlink: ({ url, sessionId }) => {
        if (badTarget(sessionId))
          return refuse(
            "HOST_REJECTED",
            "Identity must contain 1 to 1024 characters."
          );
        if (!hostSupportsTargets()) return unsupported();
        const address = url.trim().slice(0, GUEST_ATTACH_URL_MAX);
        if (!address) return refuse("BAD_PATH", "A link URL is required.");
        return request({
          ...envelope,
          type: "session-unlink",
          id: nextId2(),
          payload: { url: address, sessionId },
        });
      },
    };
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-bytes.js
  var GUEST_SERVICE_BYTES_MAX = 67108864;
  var GUEST_SERVICE_BYTES_TIMEOUT_MS = 3e5;
  var isGuestRequestResult = (value) =>
    Boolean(
      value &&
      "status" in value &&
      "body" in value &&
      Number.isInteger(value.status)
    );
  var isGuestServiceBytesResult = (value) =>
    Boolean(
      value &&
      "status" in value &&
      "bytes" in value &&
      Number.isInteger(value.status) &&
      value.bytes instanceof Uint8Array
    );
  var guestServiceRequestCall = (
    send,
    nextId2,
    refuse,
    rejectBadPath2,
    hostMovesBytes
  ) => {
    async function serviceRequest(payload) {
      if (!isGuestRequestPath(payload.path)) return rejectBadPath2();
      const wantsBytes = payload.responseType === "bytes";
      const binary = payload.bytes !== void 0 || wantsBytes;
      if (binary && !hostMovesBytes()) {
        return refuse(
          "UNSUPPORTED",
          "This OpenChamber cannot move bytes between a panel and its service."
        );
      }
      if (payload.bytes !== void 0) {
        if (
          !(payload.bytes instanceof Uint8Array) ||
          payload.body !== void 0 ||
          payload.method === "GET"
        ) {
          return refuse(
            "HOST_REJECTED",
            "Send bytes as a Uint8Array, without a body, on a method other than GET."
          );
        }
        if (payload.bytes.byteLength > GUEST_SERVICE_BYTES_MAX) {
          return refuse(
            "FILE_TOO_LARGE",
            `Bytes are over ${GUEST_SERVICE_BYTES_MAX}.`
          );
        }
      }
      const message = {
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "service-request",
        id: nextId2(),
        payload,
      };
      const result = await (binary
        ? send(message, GUEST_SERVICE_BYTES_TIMEOUT_MS)
        : send(message));
      if (wantsBytes) {
        if (isGuestServiceBytesResult(result)) return result;
      } else if (isGuestRequestResult(result)) {
        return result;
      }
      return refuse("HOST_REJECTED", "Host service request result was empty.");
    }
    return serviceRequest;
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/project-icon.js
  var isGuestProjectIcon = (value) => {
    if (!value || Object(value) !== value) return false;
    const icon2 = value;
    if (icon2.kind === "image") {
      const mime = String(icon2.mime);
      const dataUrl = String(icon2.dataUrl);
      const background =
        icon2.background === null ? null : String(icon2.background);
      return (
        mime === icon2.mime &&
        mime.length > 0 &&
        dataUrl === icon2.dataUrl &&
        dataUrl.startsWith("data:") &&
        (background === null || background === icon2.background)
      );
    }
    if (icon2.kind === "symbol") {
      const symbol = String(icon2.symbol);
      const color = icon2.color === null ? null : String(icon2.color);
      return (
        symbol === icon2.symbol &&
        symbol.length > 0 &&
        (color === null || color === icon2.color)
      );
    }
    return false;
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/workspace-client.js
  var guestWorkspaceCalls = (send, nextId2, requireIdentity, refuse) => {
    const envelope = {
      channel: OPENCHAMBER_SDK_CHANNEL,
      v: OPENCHAMBER_SDK_API_VERSION,
    };
    const readWorkspace = async (query) => {
      if (query.kind !== "projects") requireIdentity(query.projectId);
      const result = await send({
        ...envelope,
        type: "workspace-read",
        id: nextId2(),
        payload: query,
      });
      if (
        !result ||
        !("kind" in result) ||
        !("state" in result) ||
        result.kind !== query.kind
      )
        return refuse("Host did not return workspace data.");
      return result;
    };
    return {
      listProjects: async () => {
        const result = await readWorkspace({ kind: "projects" });
        if (result.kind !== "projects") return refuse("Expected projects.");
        return result;
      },
      getProjectIcon: async (projectId) => {
        requireIdentity(projectId);
        const result = await send({
          ...envelope,
          type: "project-icon",
          id: nextId2(),
          payload: { projectId },
        });
        if (!isGuestProjectIcon(result))
          return refuse("Host did not return a project icon.");
        return result;
      },
      listWorktrees: async (projectId) => {
        const result = await readWorkspace({ kind: "worktrees", projectId });
        if (result.kind !== "worktrees") return refuse("Expected worktrees.");
        return result;
      },
      listSessions: async (projectId) => {
        const result = await readWorkspace({ kind: "sessions", projectId });
        if (result.kind !== "sessions") return refuse("Expected sessions.");
        return result;
      },
    };
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/host.js
  var isKeyEvent = (event) =>
    "key" in event && "metaKey" in event && "ctrlKey" in event;
  var isSaveShortcut = (event) =>
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "s";
  var HostRequestError = class extends Error {
    code;
    constructor(code, message) {
      super(message);
      this.name = "HostRequestError";
      this.code = code;
    }
  };
  var rejectBadPath = () =>
    Promise.reject(
      new HostRequestError(
        "BAD_PATH",
        'Request path must start with "/" and stay on the declared origin.'
      )
    );
  var rejectBadFilePath = () =>
    Promise.reject(
      new HostRequestError(
        "BAD_PATH",
        `File path must be 1 to ${GUEST_FILE_PATH_MAX} characters without NUL or backslash.`
      )
    );
  var deviceStorageScope = (options) => {
    if (options === void 0) return void 0;
    if (
      Object(options) !== options ||
      Array.isArray(options) ||
      (options.scope !== void 0 &&
        options.scope !== "instance" &&
        options.scope !== "device")
    ) {
      throw new HostRequestError(
        "HOST_REJECTED",
        'Storage scope must be "instance" or "device".'
      );
    }
    return options.scope === "device" ? "device" : void 0;
  };
  var nextId = (n) => {
    n.value += 1;
    return `oc-${n.value}`;
  };
  var connectHost = (options = {}) => {
    const target = options.target ?? ("window" in globalThis ? window : null);
    if (!target) {
      throw new HostRequestError(
        "HOST_UNAVAILABLE",
        "No window. connectHost runs in a browser frame."
      );
    }
    const acceptSource =
      options.acceptSource ?? ((source) => source === target.parent);
    const requestTimeoutMs =
      options.requestTimeoutMs ?? GUEST_REQUEST_TIMEOUT_MS;
    const readyListeners = /* @__PURE__ */ new Set();
    const directoryListeners = /* @__PURE__ */ new Set();
    const sessionListeners = /* @__PURE__ */ new Set();
    const lifecycleListeners = /* @__PURE__ */ new Set();
    const connectionListeners = /* @__PURE__ */ new Set();
    const settingsListeners = /* @__PURE__ */ new Set();
    const itemListeners = /* @__PURE__ */ new Set();
    const blockListeners = /* @__PURE__ */ new Set();
    const serviceEventListeners = /* @__PURE__ */ new Set();
    const statusControlListeners = /* @__PURE__ */ new Set();
    const popoverClosedListeners = /* @__PURE__ */ new Set();
    const lateGenerateListeners = /* @__PURE__ */ new Set();
    const unclaimedLateGenerate = [];
    let resolveHandler = null;
    let actionHandler = null;
    const fileOpenListeners = /* @__PURE__ */ new Set();
    const fileSavedListeners = /* @__PURE__ */ new Set();
    let fileSnapshotHandler = null;
    let lastFile = null;
    let saveShortcutInstalled = false;
    const pending = /* @__PURE__ */ new Map();
    const workspaceListeners = /* @__PURE__ */ new Map();
    const shellsListeners = /* @__PURE__ */ new Map();
    let disposed = false;
    const ids = { value: 0 };
    let lastReady = null;
    let lastLifecycle = null;
    let popoverPointerActive = false;
    let popoverFocusActive = false;
    let popoverActivityReported = null;
    let microphone = null;
    const lifecycleFromSession = (session) => {
      if (!session) return null;
      return {
        sessionId: session.id,
        phase: session.busy ? "started" : "completed",
      };
    };
    const post = (message) => {
      target.parent.postMessage(message, "*");
    };
    const listenForLateGenerate = () => {
      if (
        disposed ||
        target.parent === target ||
        lateGenerateListeners.size === 0 ||
        lastReady?.features?.lateGenerateResults !== true
      )
        return;
      post({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "generate-late-listen",
      });
    };
    const emit = (listeners, value) => {
      for (const listener of listeners) {
        try {
          listener(value);
        } catch (error) {
          console.error(error);
        }
      }
    };
    const onMessage = (event) => {
      if (!(event instanceof MessageEvent)) return;
      if (!acceptSource(event.source)) return;
      const message = readHostMessage(event.data);
      if (!message) return;
      if (message.type === "workspace") {
        const listener = workspaceListeners.get(message.payload.subscriptionId);
        if (listener) emit([listener], message.payload.snapshot);
        return;
      }
      if (message.type === "shells") {
        const listener = shellsListeners.get(message.payload.subscriptionId);
        if (listener) emit([listener], message.payload.snapshot);
        return;
      }
      if (message.type === "microphone-audio") {
        microphone?.queue.push(message.payload.samples);
        return;
      }
      if (message.type === "microphone-ended") {
        const open = microphone;
        if (!open) return;
        microphone = null;
        open.release();
        emit(open.endedListeners, message.payload.reason);
        return;
      }
      if (message.type === "ready") {
        lastReady = message.payload;
        lastLifecycle = lifecycleFromSession(message.payload.session);
        emit(readyListeners, message.payload);
        emit(directoryListeners, message.payload.directory);
        emit(sessionListeners, message.payload.session);
        if (lastLifecycle) {
          emit(lifecycleListeners, lastLifecycle);
        }
        emit(connectionListeners, message.payload.connection);
        emit(settingsListeners, message.payload.settings);
        emit(itemListeners, message.payload.item);
        if (message.payload.block) emit(blockListeners, message.payload.block);
        listenForLateGenerate();
        return;
      }
      if (message.type === "service-event") {
        emit(serviceEventListeners, message.payload);
        return;
      }
      if (message.type === "generate-late") {
        if (lateGenerateListeners.size === 0)
          unclaimedLateGenerate.push(message.payload);
        else emit(lateGenerateListeners, message.payload);
        return;
      }
      if (message.type === "directory") {
        if (lastReady) {
          lastReady = { ...lastReady, directory: message.payload.directory };
        }
        emit(directoryListeners, message.payload.directory);
        return;
      }
      if (message.type === "session") {
        if (lastReady) {
          lastReady = { ...lastReady, session: message.payload.session };
        }
        if (!message.payload.session) {
          lastLifecycle = null;
        } else if (lastLifecycle?.sessionId !== message.payload.session.id) {
          lastLifecycle = lifecycleFromSession(message.payload.session);
        }
        emit(sessionListeners, message.payload.session);
        return;
      }
      if (message.type === "session-lifecycle") {
        lastLifecycle = message.payload;
        emit(lifecycleListeners, message.payload);
        return;
      }
      if (message.type === "connection") {
        if (lastReady) {
          lastReady = { ...lastReady, connection: message.payload.connection };
        }
        emit(connectionListeners, message.payload.connection);
        return;
      }
      if (message.type === "settings") {
        if (lastReady) {
          lastReady = { ...lastReady, settings: message.payload.settings };
        }
        emit(settingsListeners, message.payload.settings);
        return;
      }
      if (message.type === "item") {
        if (lastReady) {
          lastReady = { ...lastReady, item: message.payload.item };
        }
        emit(itemListeners, message.payload.item);
        const receipt = event.ports[0];
        receipt?.postMessage(null);
        receipt?.close();
        return;
      }
      if (message.type === "status-control-event") {
        emit(statusControlListeners, message.payload);
        return;
      }
      if (message.type === "popover-closed") {
        emit(popoverClosedListeners, message.payload);
        return;
      }
      if (message.type === "action") {
        const answer = (payload) => {
          if (!disposed)
            post({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "action-result",
              id: message.id,
              payload,
            });
        };
        const handler = actionHandler;
        if (!handler) {
          answer({
            ok: false,
            error: "This extension does not handle background actions.",
          });
          return;
        }
        Promise.resolve()
          .then(() => handler(message.payload))
          .then(
            () => answer({ ok: true }),
            (error) => {
              const text = (
                error instanceof Error ? error.message : String(error)
              ).trim();
              answer({
                ok: false,
                error: (text || "Action failed.").slice(
                  0,
                  GUEST_RESOLVE_ERROR_MAX
                ),
              });
            }
          );
        return;
      }
      if (message.type === "file-open") {
        const next = message.payload;
        if (lastFile && sameFileEditorDocument(lastFile, next)) return;
        lastFile = next;
        emit(fileOpenListeners, message.payload);
        return;
      }
      if (message.type === "file-saved") {
        emit(fileSavedListeners, message.payload.version);
        return;
      }
      if (message.type === "file-snapshot") {
        const answer = (payload) => {
          if (!disposed)
            post({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "file-snapshot-result",
              id: message.id,
              payload,
            });
        };
        const fail = (text) =>
          answer({
            error: (text.trim() || "Could not read the edited file.").slice(
              0,
              GUEST_RESOLVE_ERROR_MAX
            ),
          });
        const handler = fileSnapshotHandler;
        if (!handler) {
          fail("This extension does not edit files.");
          return;
        }
        Promise.resolve()
          .then(() => handler(message.payload.purpose))
          .then(
            (snapshot) => {
              if (
                fileEditorPayloadSize(snapshot) > GUEST_FILE_EDITOR_CONTENT_MAX
              ) {
                fail(
                  `The file is over ${GUEST_FILE_EDITOR_CONTENT_MAX} ${"bytes" in snapshot ? "bytes" : "characters"}.`
                );
                return;
              }
              if (snapshot.version.length > GUEST_FILE_EDITOR_VERSION_MAX) {
                fail(
                  `The snapshot version is over ${GUEST_FILE_EDITOR_VERSION_MAX} characters.`
                );
                return;
              }
              answer({
                snapshot:
                  "bytes" in snapshot
                    ? { bytes: snapshot.bytes, version: snapshot.version }
                    : { content: snapshot.content, version: snapshot.version },
              });
            },
            (error) =>
              fail(error instanceof Error ? error.message : String(error))
          );
        return;
      }
      if (message.type === "resolve") {
        const answer = (payload) => {
          post({
            channel: OPENCHAMBER_SDK_CHANNEL,
            v: OPENCHAMBER_SDK_API_VERSION,
            type: "resolve-result",
            id: message.id,
            payload,
          });
        };
        const handler = resolveHandler;
        if (!handler) {
          answer({ error: "This extension does not resolve commands." });
          return;
        }
        Promise.resolve()
          .then(() => handler(message.payload))
          .then(
            (item) => answer({ item: item ? clampAttachRequest(item) : null }),
            (error) => {
              const text = (
                error instanceof Error ? error.message : String(error)
              ).trim();
              answer({
                error: (text || "Command failed.").slice(
                  0,
                  GUEST_RESOLVE_ERROR_MAX
                ),
              });
            }
          );
        return;
      }
      const waiter = pending.get(message.id);
      if (!waiter) return;
      clearTimeout(waiter.timer);
      pending.delete(message.id);
      if (message.ok) {
        waiter.resolve(message.payload);
        return;
      }
      waiter.reject(new HostRequestError(message.code, message.error));
    };
    target.addEventListener("message", onMessage);
    post({
      channel: OPENCHAMBER_SDK_CHANNEL,
      v: OPENCHAMBER_SDK_API_VERSION,
      type: "hello",
    });
    const send = (message, timeoutMs = requestTimeoutMs) => {
      if (disposed || target.parent === target) {
        return Promise.reject(
          new HostRequestError(
            "HOST_UNAVAILABLE",
            "No host frame. This page is not in an iframe."
          )
        );
      }
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(message.id);
          reject(
            new HostRequestError("HOST_TIMEOUT", "Host did not answer in time.")
          );
        }, timeoutMs);
        pending.set(message.id, { resolve, reject, timer });
        post(message);
      });
    };
    const request = (message) => send(message).then(() => void 0);
    const envelope = {
      channel: OPENCHAMBER_SDK_CHANNEL,
      v: OPENCHAMBER_SDK_API_VERSION,
    };
    const notify = (message) => {
      if (!disposed && target.parent !== target) post(message);
    };
    const requestFileSave = () => notify({ ...envelope, type: "file-save" });
    const postMicrophoneClose = () => {
      if (!disposed && target.parent !== target)
        post({ ...envelope, type: "microphone-close", id: nextId(ids) });
    };
    const openMicrophone = async () => {
      if (microphone)
        throw new HostRequestError(
          "HOST_REJECTED",
          "The microphone is already open in this frame."
        );
      if (lastReady?.features?.microphone !== true) {
        throw new HostRequestError(
          "UNSUPPORTED",
          "This OpenChamber cannot share the microphone with extensions."
        );
      }
      const AudioContextCtor = globalThis.AudioContext;
      if (typeof AudioContextCtor !== "function")
        throw new HostRequestError(
          "UNSUPPORTED",
          "This frame has no Web Audio."
        );
      const context = new AudioContextCtor();
      if (
        context.sampleRate < GUEST_MICROPHONE_SAMPLE_RATE_MIN ||
        context.sampleRate > GUEST_MICROPHONE_SAMPLE_RATE_MAX
      ) {
        void context.close().catch(() => void 0);
        throw new HostRequestError(
          "UNSUPPORTED",
          `Audio at ${context.sampleRate} Hz is not supported.`
        );
      }
      const resumed =
        context.state === "suspended"
          ? context.resume().catch(() => void 0)
          : void 0;
      const queue = createSampleQueue(Math.round(context.sampleRate / 4));
      const processor = context.createScriptProcessor(1024, 1, 1);
      processor.onaudioprocess = (event) =>
        queue.pull(event.outputBuffer.getChannelData(0));
      const destination = context.createMediaStreamDestination();
      processor.connect(destination);
      const endedListeners = /* @__PURE__ */ new Set();
      const open = {
        queue,
        endedListeners,
        release: () => {
          processor.onaudioprocess = null;
          processor.disconnect();
          queue.clear();
          for (const track of destination.stream.getTracks()) track.stop();
          void context.close().catch(() => void 0);
        },
      };
      microphone = open;
      try {
        const result = await send(
          {
            ...envelope,
            type: "microphone-open",
            id: nextId(ids),
            payload: { sampleRate: context.sampleRate },
          },
          GUEST_MICROPHONE_OPEN_TIMEOUT_MS
        );
        if (!result || !("opened" in result) || result.opened !== true) {
          throw new HostRequestError(
            "HOST_REJECTED",
            "Host did not open the microphone."
          );
        }
        await resumed;
        if (microphone !== open)
          throw new HostRequestError(
            "DISCONNECTED",
            "The microphone closed while it was opening."
          );
      } catch (error) {
        if (microphone === open) microphone = null;
        open.release();
        postMicrophoneClose();
        throw error;
      }
      return {
        stream: destination.stream,
        close: () => {
          if (microphone !== open) return;
          microphone = null;
          open.release();
          postMicrophoneClose();
        },
        onEnded: (listener) => {
          endedListeners.add(listener);
          return () => {
            endedListeners.delete(listener);
          };
        },
      };
    };
    const onSaveShortcut = (event) => {
      if (!isKeyEvent(event) || !isSaveShortcut(event)) return;
      event.preventDefault();
      requestFileSave();
    };
    const onPopoverEscape = (event) => {
      if (
        !isKeyEvent(event) ||
        event.key !== "Escape" ||
        lastReady?.surface !== "popover" ||
        !lastReady.popover
      )
        return;
      event.preventDefault();
      void closePopover(lastReady.popover.id, "escape").catch(() => void 0);
    };
    const reportPopoverActivity = () => {
      const popover =
        lastReady?.surface === "popover" ? lastReady.popover : void 0;
      if (!popover) return;
      const active2 = popoverPointerActive || popoverFocusActive;
      if (popoverActivityReported === active2) return;
      popoverActivityReported = active2;
      void setPopoverAnchorActive(popover.id, active2).catch(() => void 0);
    };
    const onPopoverPointerOver = () => {
      if (lastReady?.surface !== "popover" || popoverPointerActive) return;
      popoverPointerActive = true;
      reportPopoverActivity();
    };
    const onPopoverPointerOut = (event) => {
      if (
        lastReady?.surface !== "popover" ||
        event.relatedTarget !== null ||
        !popoverPointerActive
      )
        return;
      popoverPointerActive = false;
      reportPopoverActivity();
    };
    const onPopoverFocus = () => {
      if (lastReady?.surface !== "popover" || popoverFocusActive) return;
      popoverFocusActive = true;
      reportPopoverActivity();
    };
    const onPopoverBlur = () => {
      if (lastReady?.surface !== "popover" || !popoverFocusActive) return;
      popoverFocusActive = false;
      reportPopoverActivity();
    };
    const requireIdentity = (value, maximum = 1024) => {
      if (!value.trim() || value.length > maximum)
        throw new HostRequestError(
          "HOST_REJECTED",
          `Identity must contain 1 to ${maximum} characters.`
        );
    };
    const subscribeWorkspace = async (query, listener) => {
      if (query.kind !== "projects") requireIdentity(query.projectId);
      const subscriptionId = nextId(ids);
      workspaceListeners.set(subscriptionId, listener);
      try {
        await request({
          ...envelope,
          type: "workspace-subscribe",
          id: nextId(ids),
          payload: { subscriptionId, query },
        });
      } catch (error) {
        workspaceListeners.delete(subscriptionId);
        if (!disposed)
          post({
            ...envelope,
            type: "workspace-unsubscribe",
            id: nextId(ids),
            payload: { subscriptionId },
          });
        throw error;
      }
      return () => {
        if (!workspaceListeners.delete(subscriptionId) || disposed) return;
        post({
          ...envelope,
          type: "workspace-unsubscribe",
          id: nextId(ids),
          payload: { subscriptionId },
        });
      };
    };
    const subscribeShells = async (scope, listener) => {
      if (scope.kind === "session") requireIdentity(scope.sessionId);
      if (scope.kind === "project") requireIdentity(scope.projectId);
      const subscriptionId = nextId(ids);
      shellsListeners.set(subscriptionId, listener);
      try {
        await request({
          ...envelope,
          type: "shells-subscribe",
          id: nextId(ids),
          payload: { subscriptionId, scope },
        });
      } catch (error) {
        shellsListeners.delete(subscriptionId);
        if (!disposed)
          post({
            ...envelope,
            type: "shells-unsubscribe",
            id: nextId(ids),
            payload: { subscriptionId },
          });
        throw error;
      }
      return () => {
        if (!shellsListeners.delete(subscriptionId) || disposed) return;
        post({
          ...envelope,
          type: "shells-unsubscribe",
          id: nextId(ids),
          payload: { subscriptionId },
        });
      };
    };
    const storage = async (payload) => {
      if (
        "key" in payload &&
        (payload.key.length === 0 || payload.key.length > GUEST_STORAGE_KEY_MAX)
      ) {
        throw new HostRequestError(
          "HOST_REJECTED",
          "Storage key must contain 1 to 128 characters."
        );
      }
      if (payload.op === "set" && !isJsonValue(payload.value)) {
        throw new HostRequestError(
          "HOST_REJECTED",
          "Storage values must be JSON."
        );
      }
      if (
        payload.op === "set" &&
        new TextEncoder().encode(JSON.stringify(payload.value)).length >
          GUEST_STORAGE_VALUE_BYTES
      ) {
        throw new HostRequestError(
          "HOST_REJECTED",
          "Storage value exceeds 64 KiB."
        );
      }
      if (
        payload.scope === "device" &&
        lastReady?.features?.deviceStorage !== true
      ) {
        throw new HostRequestError(
          "UNSUPPORTED",
          "This host does not support device storage."
        );
      }
      const result = await send({
        ...envelope,
        type: "storage",
        id: nextId(ids),
        payload,
      });
      if (!result || !("storage" in result) || result.op !== payload.op)
        throw new HostRequestError(
          "HOST_REJECTED",
          "Host did not return storage data."
        );
      return result;
    };
    const closePopover = (id, reason) =>
      lastReady?.features?.popovers !== true &&
      !(lastReady?.surface === "popover" && lastReady.popover?.id === id)
        ? Promise.reject(
            new HostRequestError(
              "UNSUPPORTED",
              "This host does not support popovers."
            )
          )
        : request({
            ...envelope,
            type: "popover-close",
            id: nextId(ids),
            payload: reason ? { id, reason } : { id },
          });
    const setPopoverAnchorActive = (id, active2) =>
      lastReady?.features?.popovers !== true &&
      !(lastReady?.surface === "popover" && lastReady.popover?.id === id)
        ? Promise.reject(
            new HostRequestError(
              "UNSUPPORTED",
              "This host does not support popovers."
            )
          )
        : request({
            ...envelope,
            type: "popover-anchor",
            id: nextId(ids),
            payload: { id, active: active2 },
          });
    target.addEventListener("keydown", onPopoverEscape, true);
    target.addEventListener("pointerover", onPopoverPointerOver);
    target.addEventListener("pointermove", onPopoverPointerOver);
    target.addEventListener("pointerout", onPopoverPointerOut);
    target.addEventListener("focus", onPopoverFocus);
    target.addEventListener("blur", onPopoverBlur);
    return {
      onAction: (handler) => {
        actionHandler = handler;
        return () => {
          if (actionHandler === handler) actionHandler = null;
        };
      },
      ...guestWorkspaceCalls(
        send,
        () => nextId(ids),
        requireIdentity,
        (message) =>
          Promise.reject(new HostRequestError("HOST_REJECTED", message))
      ),
      onProjects: (listener) =>
        subscribeWorkspace({ kind: "projects" }, (snapshot) => {
          if (snapshot.kind === "projects") listener(snapshot);
        }),
      onWorktrees: (projectId, listener) =>
        subscribeWorkspace({ kind: "worktrees", projectId }, (snapshot) => {
          if (snapshot.kind === "worktrees") listener(snapshot);
        }),
      onSessions: (projectId, listener) =>
        subscribeWorkspace({ kind: "sessions", projectId }, (snapshot) => {
          if (snapshot.kind === "sessions") listener(snapshot);
        }),
      onRunningShells: (scope, listener) => subscribeShells(scope, listener),
      readShellOutput: async (shellId, options2) => {
        requireIdentity(shellId, GUEST_SHELL_ID_MAX);
        const cursor = options2?.cursor;
        if (cursor !== void 0 && (!Number.isInteger(cursor) || cursor < 0)) {
          throw new HostRequestError(
            "HOST_REJECTED",
            "Shell output cursor must be a non-negative integer."
          );
        }
        const tailBytes = options2?.tailBytes;
        if (
          tailBytes !== void 0 &&
          (!Number.isInteger(tailBytes) ||
            tailBytes < 1 ||
            tailBytes > GUEST_SHELL_OUTPUT_TAIL_MAX)
        ) {
          throw new HostRequestError(
            "HOST_REJECTED",
            `Shell output tailBytes must be an integer between 1 and ${GUEST_SHELL_OUTPUT_TAIL_MAX}.`
          );
        }
        const result = await send({
          ...envelope,
          type: "shell-output",
          id: nextId(ids),
          payload: { shellId, cursor, tailBytes },
        });
        const output = result;
        if (
          !output ||
          typeof output.output !== "string" ||
          !Number.isFinite(output.cursor)
        ) {
          throw new HostRequestError(
            "HOST_REJECTED",
            "Host did not return shell output."
          );
        }
        return output;
      },
      stopShell: async (shellId) => {
        requireIdentity(shellId, GUEST_SHELL_ID_MAX);
        const result = await send({
          ...envelope,
          type: "shell-stop",
          id: nextId(ids),
          payload: { shellId },
        });
        if (result?.stopped !== true)
          throw new HostRequestError(
            "HOST_REJECTED",
            "Host did not stop the shell."
          );
        return { stopped: true };
      },
      openSession: async (sessionId, options2) => {
        requireIdentity(sessionId);
        await request({
          ...envelope,
          type: "open-session",
          id: nextId(ids),
          payload: { sessionId, messageId: options2?.messageId },
        });
      },
      storage: {
        get: async (key, options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "get", key };
          if (scope) payload.scope = scope;
          const result = await storage(payload);
          return result.op === "get" && result.found ? result.value : void 0;
        },
        set: async (key, value, options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "set", key, value };
          if (scope) payload.scope = scope;
          await storage(payload);
        },
        delete: async (key, options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "delete", key };
          if (scope) payload.scope = scope;
          await storage(payload);
        },
        keys: async (options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "keys" };
          if (scope) payload.scope = scope;
          const result = await storage(payload);
          if (result.op !== "keys")
            throw new HostRequestError(
              "HOST_REJECTED",
              "Expected storage keys."
            );
          return result.keys;
        },
      },
      onReady: (listener) => {
        readyListeners.add(listener);
        if (lastReady) listener(lastReady);
        return () => {
          readyListeners.delete(listener);
        };
      },
      onDirectory: (listener) => {
        directoryListeners.add(listener);
        if (lastReady) listener(lastReady.directory);
        return () => {
          directoryListeners.delete(listener);
        };
      },
      onSession: (listener) => {
        sessionListeners.add(listener);
        if (lastReady) listener(lastReady.session);
        return () => {
          sessionListeners.delete(listener);
        };
      },
      onSessionLifecycle: (listener) => {
        lifecycleListeners.add(listener);
        if (lastLifecycle) listener(lastLifecycle);
        return () => {
          lifecycleListeners.delete(listener);
        };
      },
      onConnection: (listener) => {
        connectionListeners.add(listener);
        if (lastReady) listener(lastReady.connection);
        return () => {
          connectionListeners.delete(listener);
        };
      },
      onSettings: (listener) => {
        settingsListeners.add(listener);
        if (lastReady) listener(lastReady.settings);
        return () => {
          settingsListeners.delete(listener);
        };
      },
      onItem: (listener) => {
        itemListeners.add(listener);
        if (lastReady) listener(lastReady.item);
        return () => {
          itemListeners.delete(listener);
        };
      },
      onBlock: (listener) => {
        blockListeners.add(listener);
        if (lastReady?.block) listener(lastReady.block);
        return () => {
          blockListeners.delete(listener);
        };
      },
      onServiceEvent: (listener) => {
        serviceEventListeners.add(listener);
        return () => {
          serviceEventListeners.delete(listener);
        };
      },
      onStatusControl: (listener) => {
        statusControlListeners.add(listener);
        return () => {
          statusControlListeners.delete(listener);
        };
      },
      onPopoverClosed: (listener) => {
        popoverClosedListeners.add(listener);
        return () => {
          popoverClosedListeners.delete(listener);
        };
      },
      setStatusControls: (controls) => {
        if (lastReady?.features?.statusControls !== true) {
          return Promise.reject(
            new HostRequestError(
              "UNSUPPORTED",
              "This host does not support status controls."
            )
          );
        }
        if (!isGuestStatusControls(controls)) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              "Status controls must have unique bounded ids and valid selected options."
            )
          );
        }
        return request({
          ...envelope,
          type: "status-controls",
          id: nextId(ids),
          payload: { controls },
        });
      },
      openPopover: (payload) => {
        if (lastReady?.features?.popovers !== true) {
          return Promise.reject(
            new HostRequestError(
              "UNSUPPORTED",
              "This host does not support popovers."
            )
          );
        }
        if (!isGuestPopoverRequest(payload)) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              "Popover requests need bounded geometry and JSON data."
            )
          );
        }
        return request({
          ...envelope,
          type: "popover-open",
          id: nextId(ids),
          payload,
        });
      },
      closePopover,
      setPopoverAnchorActive,
      onResolve: (handler) => {
        resolveHandler = handler;
        return () => {
          if (resolveHandler === handler) resolveHandler = null;
        };
      },
      toast: (payload) => {
        const message = payload.message.trim();
        if (!message || message.length > GUEST_TOAST_MAX) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              `Toast message must contain 1 to ${GUEST_TOAST_MAX} characters.`
            )
          );
        }
        if (
          payload.copy &&
          payload.copy !== true &&
          (!payload.copy.text.length ||
            payload.copy.text.length > GUEST_CLIPBOARD_TEXT_MAX)
        ) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              `Toast copy text must contain 1 to ${GUEST_CLIPBOARD_TEXT_MAX} characters.`
            )
          );
        }
        return request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "toast",
          id: nextId(ids),
          payload: { ...payload, message },
        });
      },
      openUrl: (url) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "open-url",
          id: nextId(ids),
          payload: { url },
        }),
      ...guestNavigationCalls(
        request,
        () => nextId(ids),
        (message) =>
          Promise.reject(new HostRequestError("HOST_REJECTED", message))
      ),
      answerBlock: (text) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "block-answer",
          id: nextId(ids),
          payload: { text: text.trim().slice(0, GUEST_BLOCK_ANSWER_MAX) },
        }),
      writeClipboard: (text) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "clipboard-write",
          id: nextId(ids),
          payload: { text },
        }),
      compose: (payload) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "compose",
          id: nextId(ids),
          payload,
        }),
      attach: (payload) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "attach",
          id: nextId(ids),
          payload: clampAttachRequest(payload),
        }),
      startSession: async (payload) => {
        if (payload.projectId !== void 0) requireIdentity(payload.projectId);
        const worktree = payload.worktree;
        if (worktree && worktree !== true) {
          if (worktree.kind === "existing") requireIdentity(worktree.directory);
          else {
            if (worktree.name !== void 0) requireIdentity(worktree.name, 200);
            if (worktree.baseBranch !== void 0)
              requireIdentity(worktree.baseBranch, 200);
          }
        }
        const result = await send(
          {
            channel: OPENCHAMBER_SDK_CHANNEL,
            v: OPENCHAMBER_SDK_API_VERSION,
            type: "start-session",
            id: nextId(ids),
            payload: clampStartSessionRequest(payload),
          },
          options.requestTimeoutMs ?? 18e4
        );
        if (!isStartSessionResult(result)) {
          throw new HostRequestError(
            "HOST_REJECTED",
            "Host did not return a session."
          );
        }
        return result;
      },
      prompt: (payload) =>
        send({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "prompt",
          id: nextId(ids),
          payload: clampPromptRequest(payload),
        }).then((result) => {
          if (!isPromptResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not return a prompt result."
            );
          }
          return result;
        }),
      ...guestSessionLinkCalls(
        request,
        () => nextId(ids),
        (code, message) => Promise.reject(new HostRequestError(code, message)),
        () => lastReady?.features?.sessionLinks === true
      ),
      close: () =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "close",
          id: nextId(ids),
        }),
      oauthStart: () =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "oauth-start",
          id: nextId(ids),
        }),
      oauthDisconnect: () =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "oauth-disconnect",
          id: nextId(ids),
        }),
      request: (payload) =>
        (isGuestRequestPath(payload.path)
          ? send({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "request",
              id: nextId(ids),
              payload,
            })
          : rejectBadPath()
        ).then((result) => {
          if (!isGuestRequestResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host request result was empty."
            );
          }
          return result;
        }),
      serviceRequest: guestServiceRequestCall(
        send,
        () => nextId(ids),
        (code, message) => Promise.reject(new HostRequestError(code, message)),
        rejectBadPath,
        () => lastReady?.features?.serviceBytes === true
      ),
      serviceStatus: () =>
        send({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "service-status",
          id: nextId(ids),
        }).then((result) => {
          if (!isServiceStatusResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not return service status."
            );
          }
          return result;
        }),
      readFile: (path) =>
        (isGuestFilePath(path)
          ? send({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "file-read",
              id: nextId(ids),
              payload: { path },
            })
          : rejectBadFilePath()
        ).then((result) => {
          if (!isFileReadResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not return file content."
            );
          }
          return result;
        }),
      writeFile: (path, content) => {
        if (!isGuestFilePath(path)) {
          return rejectBadFilePath();
        }
        if (content.length > GUEST_FILE_CONTENT_MAX) {
          return Promise.reject(
            new HostRequestError(
              "FILE_TOO_LARGE",
              `Content is over ${GUEST_FILE_CONTENT_MAX} characters.`
            )
          );
        }
        return send({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "file-write",
          id: nextId(ids),
          payload: { path, content },
        }).then((result) => {
          if (!isFileWriteResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not confirm the write."
            );
          }
          return result;
        });
      },
      listDir: (path) =>
        (isGuestFilePath(path)
          ? send({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "file-list",
              id: nextId(ids),
              payload: { path },
            })
          : rejectBadFilePath()
        ).then((result) => {
          if (!isFileListResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not return directory entries."
            );
          }
          return result;
        }),
      stat: (path) =>
        (isGuestFilePath(path)
          ? send({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "file-stat",
              id: nextId(ids),
              payload: { path },
            })
          : rejectBadFilePath()
        ).then((result) => {
          if (!isFileStatResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not return file status."
            );
          }
          return result;
        }),
      generate: (input) => {
        const prompt = input.prompt.trim();
        const system = input.system?.trim();
        if (prompt.length === 0 || prompt.length > GUEST_GENERATE_PROMPT_MAX) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              `Prompt must be 1 to ${GUEST_GENERATE_PROMPT_MAX} characters.`
            )
          );
        }
        if (
          system !== void 0 &&
          (system.length === 0 || system.length > GUEST_GENERATE_SYSTEM_MAX)
        ) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              `System prompt must be 1 to ${GUEST_GENERATE_SYSTEM_MAX} characters.`
            )
          );
        }
        const maxOutputTokens =
          input.maxOutputTokens === void 0
            ? void 0
            : Math.min(
                GUEST_GENERATE_OUTPUT_TOKENS_MAX,
                Math.max(1, Math.floor(input.maxOutputTokens))
              );
        if (maxOutputTokens !== void 0 && !Number.isFinite(maxOutputTokens)) {
          return Promise.reject(
            new HostRequestError(
              "HOST_REJECTED",
              "maxOutputTokens must be a number."
            )
          );
        }
        const payload = { prompt };
        if (system !== void 0) payload.system = system;
        if (maxOutputTokens !== void 0)
          payload.maxOutputTokens = maxOutputTokens;
        return send(
          {
            channel: OPENCHAMBER_SDK_CHANNEL,
            v: OPENCHAMBER_SDK_API_VERSION,
            type: "generate",
            id: nextId(ids),
            payload,
          },
          options.requestTimeoutMs ?? GUEST_GENERATE_TIMEOUT_MS
        ).then((result) => {
          if (!isGenerateResult(result)) {
            throw new HostRequestError(
              "HOST_REJECTED",
              "Host did not return generated text."
            );
          }
          return result;
        });
      },
      onLateGenerateResult: (listener) => {
        lateGenerateListeners.add(listener);
        for (const result of unclaimedLateGenerate.splice(0))
          emit([listener], result);
        listenForLateGenerate();
        return () => {
          lateGenerateListeners.delete(listener);
        };
      },
      openMicrophone,
      setBadge: (count) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "badge",
          id: nextId(ids),
          payload: { count: clampBadgeCount(count) },
        }),
      setHeight: (height) =>
        request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "resize",
          id: nextId(ids),
          payload: { height: clampFrameHeight(height) },
        }),
      onFileOpen: (listener) => {
        fileOpenListeners.add(listener);
        if (!saveShortcutInstalled) {
          saveShortcutInstalled = true;
          target.addEventListener("keydown", onSaveShortcut, true);
        }
        if (lastFile) listener(lastFile);
        return () => {
          fileOpenListeners.delete(listener);
        };
      },
      onFileSnapshot: (handler) => {
        fileSnapshotHandler = handler;
        return () => {
          if (fileSnapshotHandler === handler) fileSnapshotHandler = null;
        };
      },
      onFileSaved: (listener) => {
        fileSavedListeners.add(listener);
        return () => {
          fileSavedListeners.delete(listener);
        };
      },
      reportFileChange: (change) =>
        notify({
          ...envelope,
          type: "file-change",
          payload: { dirty: change.dirty, edited: change.edited },
        }),
      requestFileSave,
      reportFileUnsupported: () =>
        notify({ ...envelope, type: "file-unsupported" }),
      dispose: () => {
        for (const subscriptionId of workspaceListeners.keys()) {
          post({
            ...envelope,
            type: "workspace-unsubscribe",
            id: nextId(ids),
            payload: { subscriptionId },
          });
        }
        workspaceListeners.clear();
        for (const subscriptionId of shellsListeners.keys()) {
          post({
            ...envelope,
            type: "shells-unsubscribe",
            id: nextId(ids),
            payload: { subscriptionId },
          });
        }
        shellsListeners.clear();
        if (microphone) {
          postMicrophoneClose();
          microphone.release();
          microphone = null;
        }
        disposed = true;
        resolveHandler = null;
        actionHandler = null;
        fileSnapshotHandler = null;
        fileOpenListeners.clear();
        fileSavedListeners.clear();
        if (saveShortcutInstalled)
          target.removeEventListener("keydown", onSaveShortcut, true);
        target.removeEventListener("message", onMessage);
        target.removeEventListener("keydown", onPopoverEscape, true);
        target.removeEventListener("pointerover", onPopoverPointerOver);
        target.removeEventListener("pointermove", onPopoverPointerOver);
        target.removeEventListener("pointerout", onPopoverPointerOut);
        target.removeEventListener("focus", onPopoverFocus);
        target.removeEventListener("blur", onPopoverBlur);
        for (const waiter of pending.values()) {
          clearTimeout(waiter.timer);
          waiter.reject(
            new HostRequestError(
              "HOST_UNAVAILABLE",
              "Host client was disposed."
            )
          );
        }
        pending.clear();
        readyListeners.clear();
        directoryListeners.clear();
        sessionListeners.clear();
        lifecycleListeners.clear();
        connectionListeners.clear();
        settingsListeners.clear();
        itemListeners.clear();
        blockListeners.clear();
        serviceEventListeners.clear();
        statusControlListeners.clear();
        popoverClosedListeners.clear();
        lateGenerateListeners.clear();
        unclaimedLateGenerate.length = 0;
      },
    };
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-providers.js
  var BROWSER_CONTROL_ACTIONS = [
    "browser.open",
    "browser.snapshot",
    "browser.click",
    "browser.type",
    "browser.select",
    "browser.scroll",
    "browser.back",
    "browser.forward",
    "browser.inspect",
    "browser.capture",
    "browser.resize",
    "browser.close",
  ];
  var BROWSER_PROVIDER_IDLE_MS = 10 * 6e4;
  var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
  var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 6e4;
  var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 6e4;
  var TRACKER_PROVIDER_IDLE_MS = 10 * 6e4;
  var QUOTA_PROVIDER_IDLE_MS = 10 * 6e4;

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-surface.js
  var SURFACE_CONTROLLERS = ["none", "agent", "user"];
  var CONTROLLERS = new Set(SURFACE_CONTROLLERS);

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/ui/theme.js
  var TOKEN_VARS = [
    ["--oc-bg", "background"],
    ["--oc-elevated", "elevated"],
    ["--oc-fg", "foreground"],
    ["--oc-muted", "muted"],
    ["--oc-subtle", "subtle"],
    ["--oc-border", "border"],
    ["--oc-hover", "hover"],
    ["--oc-selection", "selection"],
    ["--oc-focus", "focus"],
    ["--oc-primary", "primary"],
    ["--oc-muted-surface", "mutedSurface"],
    ["--oc-elevated-fg", "elevatedForeground"],
    ["--oc-active", "active"],
    ["--oc-selection-fg", "selectionForeground"],
    ["--oc-primary-fg", "primaryForeground"],
    ["--oc-primary-text", "primaryText"],
    ["--oc-success-text", "successText"],
    ["--oc-warning-text", "warningText"],
    ["--oc-error-text", "errorText"],
    ["--oc-info-text", "infoText"],
    ["--oc-success", "success"],
    ["--oc-warning", "warning"],
    ["--oc-error", "error"],
    ["--oc-info", "info"],
    ["--oc-font", "font"],
    ["--oc-mono", "mono"],
    ["--oc-radius", "radius"],
    ["--surface-background", "background"],
    ["--surface-elevated", "elevated"],
    ["--surface-foreground", "foreground"],
    ["--surface-muted-foreground", "muted"],
    ["--surface-subtle", "subtle"],
    ["--interactive-border", "border"],
    ["--interactive-hover", "hover"],
    ["--interactive-selection", "selection"],
    ["--interactive-focus-ring", "focus"],
    ["--primary", "primary"],
    ["--surface-muted", "mutedSurface"],
    ["--surface-elevated-foreground", "elevatedForeground"],
    ["--interactive-active", "active"],
    ["--interactive-selection-foreground", "selectionForeground"],
    ["--primary-foreground", "primaryForeground"],
    ["--primary-text", "primaryText"],
    ["--success-text", "successText"],
    ["--warning-text", "warningText"],
    ["--error-text", "errorText"],
    ["--info-text", "infoText"],
    ["--status-success", "success"],
    ["--status-warning", "warning"],
    ["--status-error", "error"],
    ["--status-info", "info"],
    ["--font-sans", "font"],
    ["--font-mono", "mono"],
    ["--radius", "radius"],
  ];
  var SYNTAX_TOKEN_VARS = [
    ["--oc-syntax-keyword", "--syntax-keyword", "syntaxKeyword"],
    ["--oc-syntax-string", "--syntax-string", "syntaxString"],
    ["--oc-syntax-number", "--syntax-number", "syntaxNumber"],
    ["--oc-syntax-function", "--syntax-function", "syntaxFunction"],
    ["--oc-syntax-type", "--syntax-type", "syntaxType"],
    ["--oc-syntax-comment", "--syntax-comment", "syntaxComment"],
    ["--oc-syntax-variable", "--syntax-variable", "syntaxVariable"],
    ["--oc-syntax-operator", "--syntax-operator", "syntaxOperator"],
  ];
  var applyHostTheme = (theme, root) => {
    root.style.colorScheme = theme.mode;
    for (const [name, key] of TOKEN_VARS) {
      root.style.setProperty(name, theme.tokens[key]);
    }
    for (const [alias, hostName, key] of SYNTAX_TOKEN_VARS) {
      const value = theme.tokens[key] ?? "";
      root.style.setProperty(alias, value);
      root.style.setProperty(hostName, value);
    }
    root.style.setProperty("font-family", theme.tokens.font);
    root.style.setProperty("font-size", theme.tokens.fontSize ?? "0.875rem");
    root.style.setProperty("line-height", "1.45");
    root.style.setProperty("color", theme.tokens.foreground);
  };
  var applyHostReady = (ctx, root) => {
    applyHostTheme(ctx.theme, root);
    if (root.dataset) {
      root.dataset.ocSurface = ctx.surface;
      root.dataset.ocTheme = ctx.theme.mode;
    }
  };

  // node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/ui/style.js
  var OC_ALIAS = {
    "surface-background": "bg",
    "surface-elevated": "elevated",
    "surface-elevated-foreground": "elevated-fg",
    "surface-foreground": "fg",
    "surface-muted-foreground": "muted",
    "surface-muted": "muted-surface",
    "surface-subtle": "subtle",
    "interactive-border": "border",
    "interactive-hover": "hover",
    "interactive-active": "active",
    "interactive-selection": "selection",
    "interactive-selection-foreground": "selection-fg",
    "interactive-focus-ring": "focus",
    primary: "primary",
    "primary-foreground": "primary-fg",
    "primary-text": "primary-text",
    "success-text": "success-text",
    "warning-text": "warning-text",
    "error-text": "error-text",
    "info-text": "info-text",
    "status-success": "success",
    "status-warning": "warning",
    "status-error": "error",
    "status-info": "info",
    "font-sans": "font",
    "font-mono": "mono",
    radius: "radius",
  };
  var v = (name, fallback) =>
    `var(--${name}, var(--oc-${OC_ALIAS[name]}, ${fallback}))`;
  var bg = v("surface-background", "transparent");
  var elevated = v("surface-elevated", "transparent");
  var elevatedFg = v("surface-elevated-foreground", "inherit");
  var fg = v("surface-foreground", "inherit");
  var muted = v("surface-muted-foreground", "gray");
  var secondary = v("surface-muted", "transparent");
  var border = v("interactive-border", "currentColor");
  var hover = v("interactive-hover", "transparent");
  var active = v("interactive-active", "transparent");
  var selection = v("interactive-selection", "transparent");
  var selectionFg = v("interactive-selection-foreground", "inherit");
  var primary = v("primary", "currentColor");
  var primaryText = v("primary-text", "inherit");
  var errorText = v("error-text", "inherit");
  var font = v("font-sans", "inherit");
  var mono = v("font-mono", "monospace");
  var radius = v("radius", "9px");
  var controlRadius = `calc(${radius} - 2px)`;
  var smallRadius = `calc(${radius} - 4px)`;
  var mix = (color, pct, base = "transparent") =>
    `color-mix(in srgb, ${color} ${pct}%, ${base})`;
  var focusFill = `background-image: linear-gradient(${hover}, ${hover});`;
  var field = (edge, width = "0.5px") =>
    `box-shadow: inset 0 0 0 ${width} ${edge}, var(--oc-sdk-field-lift);`;
  var raised =
    "border-color: var(--oc-sdk-edge); box-shadow: var(--oc-sdk-raised-lift);";
  var litButton = "box-shadow: var(--oc-sdk-lit);";
  var darkLift = `inset 0 0.5px 0 0 ${mix(fg, 8)}, 0 1px 2px 0 rgb(0 0 0 / 0.4)`;
  var THEME_VARS = `
:root {
  --oc-sdk-edge: ${mix(fg, 16)};
  --oc-sdk-field-bg: ${elevated};
  --oc-sdk-raised-bg: ${bg};
  --oc-sdk-field-lift: inset 0 1px 2px 0 rgb(0 0 0 / 0.04);
  --oc-sdk-raised-lift: 0 1px 1.5px 0 rgb(0 0 0 / 0.08);
  --oc-sdk-lit: inset 0 1px 0 0 rgb(255 255 255 / 0.2), 0 1px 1.5px 0 rgb(0 0 0 / 0.1);
  --oc-sdk-float-edge: rgb(0 0 0 / 0.14);
  --oc-sdk-float: inset 0 1px 0 0 rgb(255 255 255 / 0.7), 0 1px 2px -0.5px rgb(0 0 0 / 0.06), 0 4px 8px -2px rgb(0 0 0 / 0.08), 0 12px 20px -4px rgb(0 0 0 / 0.06);
}
:root[data-oc-theme="dark"] {
  --oc-sdk-edge: ${mix(fg, 14)};
  --oc-sdk-field-bg: ${mix(bg, 50, elevated)};
  --oc-sdk-raised-bg: ${elevated};
  --oc-sdk-field-lift: ${darkLift};
  --oc-sdk-raised-lift: ${darkLift};
  --oc-sdk-lit: ${darkLift};
  --oc-sdk-float-edge: rgb(0 0 0 / 0.55);
  --oc-sdk-float: inset 0 1px 0 0 rgb(255 255 255 / 0.04), inset 0 0 0 0.5px rgb(255 255 255 / 0.08), 0 8px 16px 0 rgb(0 0 0 / 0.25), 0 4px 8px 0 rgb(0 0 0 / 0.25);
}`;
  var tone = (name) => {
    const color = v(`status-${name}`, "currentColor");
    return `
.oc-sdk[data-tone="${name}"], .oc-sdk [data-tone="${name}"] { --oc-sdk-tone: ${color}; --oc-sdk-tone-text: ${v(`${name}-text`, "inherit")}; }`;
  };
  var len = (px) => `calc(${px}rem / 14)`;
  var UI_SIZE_CSS = `
.oc-sdk { box-sizing: border-box; font-size: 0.875rem; line-height: 1.45; }
.oc-sdk *, .oc-sdk *::before, .oc-sdk *::after { box-sizing: border-box; }
/* :where() keeps the reset at zero specificity so every primitive class below overrides it. */
:where(.oc-sdk) :where(button, input, textarea), :where(button.oc-sdk, input.oc-sdk, textarea.oc-sdk) { font: inherit; color: inherit; margin: 0; }
:where(.oc-sdk) :where(button), :where(button.oc-sdk) { cursor: pointer; background: none; border: 0; padding: 0; }
.oc-sdk button:disabled, button.oc-sdk:disabled, .oc-sdk[aria-disabled="true"], .oc-sdk [aria-disabled="true"] { opacity: .5; pointer-events: none; }

.oc-sdk-btn { display: inline-flex; align-items: center; justify-content: center; gap: ${len(8)}; height: ${len(32)}; padding: 0 ${len(12)}; border: 1px solid transparent; font-size: 0.875rem; font-weight: 500; line-height: 1; white-space: nowrap; }
.oc-sdk-btn[data-size="sm"] { gap: ${len(6)}; height: ${len(28)}; padding: 0 ${len(10)}; font-size: 0.8125rem; }
.oc-sdk-btn[data-size="xs"] { gap: ${len(4)}; height: ${len(24)}; padding: 0 ${len(8)}; font-size: 0.75rem; }
.oc-sdk-btn[data-loading="true"] { opacity: .5; pointer-events: none; }
.oc-sdk-btn > .oc-sdk-spinner-ring { width: ${len(14)}; height: ${len(14)}; }

.oc-sdk-field { display: flex; flex-direction: column; gap: ${len(4)}; min-width: 0; }
.oc-sdk-field-label { font-size: 0.8125rem; font-weight: 500; }
.oc-sdk-field-note { font-size: 0.75rem; }
.oc-sdk-input { display: block; width: 100%; min-width: 0; height: ${len(32)}; padding: 0 ${len(10)}; border: 0; font-size: 0.875rem; line-height: 1.45; appearance: none; }
textarea.oc-sdk-input { height: auto; padding: ${len(8)} ${len(10)}; resize: vertical; }

.oc-sdk-search { position: relative; min-width: 0; }
.oc-sdk-search .oc-sdk-input { padding-left: ${len(34)}; padding-right: ${len(34)}; }
.oc-sdk-search-icon { position: absolute; left: ${len(11)}; top: 50%; transform: translateY(-50%); pointer-events: none; }
.oc-sdk-search-clear { position: absolute; right: ${len(6)}; top: 50%; transform: translateY(-50%); display: none; align-items: center; justify-content: center; width: ${len(24)}; height: ${len(24)}; }
.oc-sdk-search[data-active="true"] .oc-sdk-search-clear { display: inline-flex; }

.oc-sdk-select { position: relative; display: flex; flex-direction: column; gap: ${len(4)}; min-width: 0; }
.oc-sdk-trigger { display: inline-flex; align-items: center; gap: ${len(6)}; align-self: flex-start; width: auto; max-width: 100%; min-width: 0; height: ${len(28)}; padding: 0 ${len(10)}; border: 1px solid transparent; font-size: 0.8125rem; text-align: left; }
.oc-sdk-trigger-value { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-trigger-chevron { flex: 0 0 auto; }
.oc-sdk-popup { position: fixed; z-index: 50; display: flex; flex-direction: column; gap: ${len(2)}; min-width: ${len(160)}; max-width: calc(100vw - ${len(16)}); max-height: min(${len(320)}, calc(100vh - ${len(16)})); overflow: auto; padding: ${len(4)}; border: 1px solid transparent; }
.oc-sdk-popup-search { flex: 0 0 auto; padding: ${len(2)} ${len(2)} ${len(4)}; }
.oc-sdk-popup-search .oc-sdk-input { height: ${len(28)}; font-size: 0.8125rem; }
.oc-sdk-option { display: flex; align-items: center; gap: ${len(8)}; width: 100%; padding: ${len(6)} ${len(8)}; font-size: 0.8125rem; text-align: left; }
.oc-sdk-option-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-option-hint { flex: 0 0 auto; font-size: 0.75rem; }
.oc-sdk-option-check { flex: 0 0 auto; display: inline-flex; width: ${len(14)}; visibility: hidden; }
.oc-sdk-option[aria-selected="true"] > .oc-sdk-option-check { visibility: visible; }
.oc-sdk-popup-empty { padding: ${len(8)}; font-size: 0.8125rem; }

.oc-sdk-check { display: inline-flex; align-items: flex-start; gap: ${len(8)}; width: 100%; text-align: left; }
.oc-sdk-check-box { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: ${len(14)}; height: ${len(14)}; margin-top: ${len(3)}; border: 1px solid transparent; }
.oc-sdk-check-box > svg { display: none; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-box > svg { display: block; }
.oc-sdk-check-thumb { flex: 0 0 auto; position: relative; width: ${len(36)}; height: ${len(20)}; --oc-sdk-thumb-travel: ${len(16)}; }
.oc-sdk-check-thumb::after { content: ""; position: absolute; top: ${len(2)}; left: ${len(2)}; width: ${len(16)}; height: ${len(16)}; }
.oc-sdk-check-text { display: flex; flex-direction: column; min-width: 0; }
.oc-sdk-check-label { font-size: 0.875rem; }
.oc-sdk-check-desc { font-size: 0.75rem; }

.oc-sdk-tabs { display: inline-flex; gap: ${len(2)}; padding: ${len(2)}; max-width: 100%; overflow: auto; }
.oc-sdk-tab { display: inline-flex; align-items: center; gap: ${len(6)}; height: ${len(28)}; padding: 0 ${len(10)}; border: 1px solid transparent; font-size: 0.8125rem; font-weight: 500; white-space: nowrap; }
.oc-sdk-tab-count { font-size: 0.75rem; font-variant-numeric: tabular-nums; }

.oc-sdk-badge { display: inline-flex; align-items: center; padding: ${len(1)} ${len(6)}; font-size: ${len(11)}; font-weight: 500; line-height: ${len(16)}; white-space: nowrap; }

.oc-sdk-list { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.oc-sdk-row { display: flex; align-items: center; gap: ${len(8)}; width: 100%; padding: ${len(6)} ${len(8)}; text-align: left; }
.oc-sdk-row-lead { flex: 0 0 auto; width: ${len(64)}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; }
.oc-sdk-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.oc-sdk-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-row-sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; }
.oc-sdk-row-meta { flex: 0 0 auto; font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.oc-sdk-list-empty { padding: ${len(16)} ${len(8)}; text-align: center; font-size: 0.8125rem; }

.oc-sdk-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${len(4)}; padding: ${len(40)} ${len(16)}; text-align: center; }
.oc-sdk-empty-title { margin: 0; font-size: 0.8125rem; font-weight: 600; }
.oc-sdk-empty-body { margin: 0; max-width: 32rem; font-size: 0.8125rem; }
.oc-sdk-empty-action { margin-top: ${len(12)}; }

@keyframes oc-sdk-spin { to { transform: rotate(360deg); } }
.oc-sdk-spinner { display: inline-flex; align-items: center; gap: ${len(8)}; font-size: 0.8125rem; }
.oc-sdk-spinner-ring { width: ${len(16)}; height: ${len(16)}; border: 2px solid transparent; animation: oc-sdk-spin .8s linear infinite; }
.oc-sdk-spinner[data-size="sm"] .oc-sdk-spinner-ring { width: ${len(12)}; height: ${len(12)}; }

.oc-sdk-banner { display: flex; align-items: flex-start; gap: ${len(12)}; padding: ${len(8)} ${len(12)}; border: 1px solid transparent; }
.oc-sdk-banner-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: ${len(2)}; }
.oc-sdk-banner-title { font-size: 0.8125rem; font-weight: 500; }
.oc-sdk-banner-body { font-size: 0.8125rem; }
.oc-sdk-banner-action { flex: 0 0 auto; }

.oc-sdk-separator { display: flex; align-items: center; gap: ${len(8)}; width: 100%; margin: ${len(8)} 0; font-size: 0.75rem; }
.oc-sdk-separator::before, .oc-sdk-separator::after { content: ""; flex: 1 1 auto; height: 1px; }
.oc-sdk-separator[data-labeled="false"]::after { display: none; }
.oc-sdk-popup > .oc-sdk-separator { margin: ${len(4)} 0; }

.oc-sdk-progress { display: flex; flex-direction: column; gap: ${len(4)}; min-width: 0; }
.oc-sdk-progress-label { display: flex; justify-content: space-between; font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.oc-sdk-progress-track { height: ${len(6)}; overflow: hidden; }
.oc-sdk-progress-fill { height: 100%; transform-origin: left; transition: transform 200ms ease-out; }
.oc-sdk-progress-value { display: inline-flex; align-items: center; gap: ${len(2)}; }
.oc-sdk-progress[data-done="true"] .oc-sdk-progress-value { font-weight: 600; }

.oc-sdk-menu { position: relative; display: inline-flex; }

.oc-sdk-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.oc-sdk-text img { display: block; max-width: 100%; margin: ${len(8)} 0; }

/* Under a finger the controls reach the app's touch sizes: rows and options 44px like its sheets, every other
   control at least 36px. Inputs keep 16px text, below which iOS zooms the page on focus. */
@media (pointer: coarse) {
  .oc-sdk-btn, .oc-sdk-input { height: ${len(40)}; }
  .oc-sdk-btn[data-size="sm"], .oc-sdk-btn[data-size="xs"], .oc-sdk-trigger, .oc-sdk-tab, .oc-sdk-popup-search .oc-sdk-input { height: ${len(36)}; }
  .oc-sdk-input, .oc-sdk-popup-search .oc-sdk-input { font-size: max(16px, 0.875rem); }
  .oc-sdk-search-clear { width: ${len(36)}; height: ${len(36)}; right: 0; }
  .oc-sdk-row, .oc-sdk-option { min-height: ${len(44)}; }
  .oc-sdk-check { min-height: ${len(36)}; padding: ${len(8)} 0; }
}
`;
  var GUEST_UI_LOOK_CSS = `${THEME_VARS}
.oc-sdk { color: ${fg}; font-family: ${font}; }
.oc-sdk :focus-visible, .oc-sdk:focus-visible { outline: none; }
.oc-sdk :where(button, a[href], [role="button"], [role="tab"], [role="option"]):focus-visible, button.oc-sdk:focus-visible { ${focusFill} }
.oc-sdk-mono { font-family: ${mono}; }
.oc-sdk-muted { color: ${muted}; }
${tone("success")}${tone("warning")}${tone("error")}${tone("info")}
.oc-sdk[data-tone="primary"], .oc-sdk [data-tone="primary"] { --oc-sdk-tone: ${primary}; --oc-sdk-tone-text: ${primaryText}; }

.oc-sdk-btn { border-radius: ${controlRadius}; transition: background 150ms ease-out, color 150ms ease-out; }
.oc-sdk-btn[data-size="xs"] { border-radius: ${smallRadius}; }
.oc-sdk-btn[data-variant="default"] { color: ${primaryText}; background: ${mix(primary, 10, bg)}; border-color: ${mix(primary, 12)}; ${litButton} }
.oc-sdk-btn[data-variant="default"]:hover { background: ${mix(primary, 16, bg)}; }
.oc-sdk-btn[data-variant="default"]:active { background: ${mix(primary, 22, bg)}; box-shadow: none; }
.oc-sdk-btn[data-variant="secondary"] { background: ${secondary}; color: var(--oc-fg); }
.oc-sdk-btn[data-variant="secondary"]:hover { background-image: linear-gradient(${hover}, ${hover}); }
.oc-sdk-btn[data-variant="secondary"]:active { background-image: linear-gradient(${active}, ${active}); }
.oc-sdk-btn[data-variant="outline"] { background: var(--oc-sdk-raised-bg); color: ${elevatedFg}; ${raised} }
.oc-sdk-btn[data-variant="outline"]:hover { background-image: linear-gradient(${hover}, ${hover}); }
.oc-sdk-btn[data-variant="outline"]:active { background-image: linear-gradient(${active}, ${active}); box-shadow: none; }
.oc-sdk-btn[data-variant="ghost"] { background: transparent; }
.oc-sdk-btn[data-variant="ghost"]:hover { background: ${hover}; }
.oc-sdk-btn[data-variant="ghost"]:active { background: ${active}; }
.oc-sdk-btn[data-variant="destructive"] { --oc-sdk-tone: ${v("status-error", "red")}; color: ${errorText}; background: ${mix("var(--oc-sdk-tone)", 7, bg)}; border-color: ${mix("var(--oc-sdk-tone)", 12)}; ${litButton} }
.oc-sdk-btn[data-variant="destructive"]:hover { background: ${mix("var(--oc-sdk-tone)", 9, bg)}; }
.oc-sdk-btn[data-variant="destructive"]:active { background: ${mix("var(--oc-sdk-tone)", 11, bg)}; box-shadow: none; }

.oc-sdk-field-note { color: ${muted}; }
.oc-sdk-field[data-invalid="true"] .oc-sdk-field-note { color: ${errorText}; }
.oc-sdk-input { border-radius: ${controlRadius}; background: var(--oc-sdk-field-bg); color: ${elevatedFg}; ${field("var(--oc-sdk-edge)")} transition: background 150ms ease-out; }
.oc-sdk-input::placeholder { color: ${muted}; }
.oc-sdk-input:hover:not(:focus) { background-image: linear-gradient(${hover}, ${hover}); }
.oc-sdk-input:focus, .oc-sdk-input:focus-visible { ${field(mix(fg, 26), "1px")} }
.oc-sdk-field[data-invalid="true"] .oc-sdk-input, .oc-sdk-field[data-invalid="true"] .oc-sdk-input:focus { ${field(v("status-error", "red"), "1px")} }
.oc-sdk-input[data-mono="true"] { font-family: ${mono}; }

.oc-sdk-search-icon { color: ${muted}; }
.oc-sdk-search[data-active="true"] .oc-sdk-search-icon { color: ${primary}; }
.oc-sdk-search-clear { border-radius: ${smallRadius}; color: ${muted}; }
.oc-sdk-search-clear:hover { background: ${hover}; color: ${fg}; }

.oc-sdk-trigger { border-radius: ${controlRadius}; background: var(--oc-sdk-raised-bg); color: ${elevatedFg}; ${raised} transition: background 150ms ease-out; }
.oc-sdk-trigger:hover { background-image: linear-gradient(${hover}, ${hover}); }
.oc-sdk-trigger[aria-expanded="true"] { background-image: linear-gradient(${active}, ${active}); }
.oc-sdk-trigger-value[data-empty="true"] { color: ${muted}; }
.oc-sdk-trigger-chevron { color: ${muted}; }
/* The app's floating level: the glass edge (a hairline ring and a lit top line, dark outside and light inside in dark themes) over soft shadows. The outer ring is the border, over the page like the app's. */
.oc-sdk-popup { --surface-foreground: ${elevatedFg}; border-color: var(--oc-sdk-float-edge); border-radius: 12px; background: ${elevated}; background-clip: padding-box; color: ${elevatedFg}; box-shadow: var(--oc-sdk-float); }
.oc-sdk-option { border-radius: 8px; }
.oc-sdk-option[data-active="true"] { background: ${hover}; }
/* A selected option shows a check mark in the text colour, like the app's own pickers. Options without the mark come
   from bundles built before it existed and keep the selection fill as their only sign of the choice. */
.oc-sdk-option[aria-selected="true"]:not([data-mark]) { background: ${selection}; color: ${selectionFg}; }
.oc-sdk-option-check { color: ${fg}; }
.oc-sdk-option[data-destructive="true"] { color: ${errorText}; }
.oc-sdk-option[data-destructive="true"][data-active="true"] { background: ${mix(v("status-error", "red"), 10)}; }
.oc-sdk-option-hint { color: ${muted}; }
.oc-sdk-popup-empty { color: ${muted}; }

/* Checked stays neutral: the mark carries the state, and the primary colour stays with primary actions. */
.oc-sdk-check-box { border-color: ${border}; border-radius: 4px; color: ${fg}; transition: border-color 150ms ease-out; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-box { border-color: ${mix(fg, 60, border)}; }
.oc-sdk-check-thumb { border-radius: 9999px; background: ${border}; transition: background 150ms ease-out; }
.oc-sdk-check-thumb::after { border-radius: 9999px; background: ${bg}; transition: transform 150ms ease-out; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb { background: ${primary}; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb::after { transform: translateX(var(--oc-sdk-thumb-travel, 16px)); }
.oc-sdk-check:focus-visible { box-shadow: none; }
.oc-sdk-check:focus-visible .oc-sdk-check-box, .oc-sdk-check:focus-visible .oc-sdk-check-thumb { ${focusFill} }
.oc-sdk-check-desc { color: ${muted}; }

.oc-sdk-tabs { border-radius: 10px; }
.oc-sdk-tabs[data-track="true"] { background: ${mix(fg, 4)}; box-shadow: inset 0 1px 2px 0 rgb(0 0 0 / 0.16); }
.oc-sdk-tab { border-radius: 8px; color: ${muted}; transition: color 150ms ease-out, background 150ms ease-out; }
.oc-sdk-tab:hover { color: ${fg}; }
.oc-sdk-tab[aria-selected="true"] { color: ${selectionFg}; background: ${selection}; border-color: ${border}; }
.oc-sdk-tabs[data-track="true"] .oc-sdk-tab[aria-selected="true"] { color: ${elevatedFg}; background: var(--oc-sdk-raised-bg); ${raised} }
.oc-sdk-tab-count { color: ${muted}; }

/* The app's neutral badge: a step of the text colour, the same in every theme. */
.oc-sdk-badge { border-radius: 9999px; background: ${mix(fg, 6)}; color: ${muted}; }
.oc-sdk-badge[data-tone] { color: var(--oc-sdk-tone-text, var(--oc-sdk-tone)); background: ${mix("var(--oc-sdk-tone)", 15)}; }

.oc-sdk-row { border-radius: 6px; transition: background 120ms ease-out; }
.oc-sdk-row:hover, .oc-sdk-row[data-active="true"] { background: ${hover}; }
.oc-sdk-row[aria-selected="true"] { background: ${selection}; color: ${selectionFg}; }
.oc-sdk-row-lead { font-family: ${mono}; color: ${muted}; }
.oc-sdk-row-sub { color: ${muted}; }
.oc-sdk-row-meta { color: ${muted}; }
.oc-sdk-row[aria-selected="true"] .oc-sdk-row-lead, .oc-sdk-row[aria-selected="true"] .oc-sdk-row-sub, .oc-sdk-row[aria-selected="true"] .oc-sdk-row-meta { color: inherit; opacity: .75; }
.oc-sdk-list-empty { color: ${muted}; }

.oc-sdk-empty-body { color: ${muted}; }

.oc-sdk-spinner { color: ${muted}; }
.oc-sdk-spinner-ring { border-color: ${border}; border-top-color: ${primary}; border-radius: 9999px; }

/* Set apart by its tint alone, like the app's banners. */
.oc-sdk-banner { border-color: transparent; border-radius: 8px; background: ${mix("var(--oc-sdk-tone)", 10)}; }
.oc-sdk-banner-title { color: var(--oc-sdk-tone-text, var(--oc-sdk-tone)); }
.oc-sdk-banner-body { color: ${muted}; }

.oc-sdk-separator { color: ${muted}; }
.oc-sdk-separator::before, .oc-sdk-separator::after { background: ${mix(border, 40)}; }

.oc-sdk-progress-label { color: ${muted}; }
/* The app's progress: a groove a step of the text colour, green once done. Older bundles mark done only through aria-valuenow. */
.oc-sdk-progress-track { border-radius: 9999px; background: ${mix(fg, 6)}; }
.oc-sdk-progress-fill { border-radius: 9999px; background: var(--oc-sdk-tone, ${primary}); }
.oc-sdk-progress-track[aria-valuenow="100"] > .oc-sdk-progress-fill:not([data-tone]) { background: ${v("status-success", "currentColor")}; }
.oc-sdk-progress[data-done="true"] .oc-sdk-progress-value { color: ${v("success-text", "inherit")}; }

.oc-sdk-text a { color: ${primaryText}; text-decoration: underline; text-underline-offset: 2px; }
.oc-sdk-text img { border-radius: 8px; border: 1px solid ${mix(border, 60)}; }
`;
  var UI_CSS = `
${GUEST_SCROLLBAR_CSS}
${UI_SIZE_CSS}
${GUEST_UI_LOOK_CSS}`;

  // src/core/catalog.ts
  function timeOptions(fromHour, toHour) {
    const out = [];
    for (let h2 = fromHour; h2 <= toHour; h2++) {
      const hh = String(h2).padStart(2, "0");
      out.push({ value: `${hh}:00`, label: `${hh}:00` });
    }
    return out;
  }
  var PERSONA_ENUMS = {
    ageBand: ["young-adult", "adult", "older-adult"],
    genderPresentation: ["feminine", "masculine", "neutral", "androgynous"],
    archetype: ["guide", "coach", "buddy", "caregiver"],
    personality: ["warm", "playful", "calm", "direct"],
    tone: ["gentle", "balanced", "direct"],
    humour: ["often", "sometimes", "rarely"],
    formality: ["casual", "friendly", "formal"],
  };
  var NAME_SUGGESTIONS = {
    guide: ["Rowan", "Wren", "Juniper", "Ash"],
    coach: ["Sam", "Riley", "Quinn", "Devon"],
    buddy: ["Pip", "Milo", "Nix", "Tomato"],
    caregiver: ["Fern", "Iris", "Basil", "Opal"],
  };
  var QUIZ_QUESTIONS = [
    {
      id: "ageBand",
      group: "persona",
      title: "How old should your guide seem?",
      help: "This is the Mate persona you will spend the workday with.",
      kind: "single",
      options: [
        { value: "young-adult", label: "Young adult (18\u201329)" },
        { value: "adult", label: "Adult (30\u201349)" },
        { value: "older-adult", label: "Older adult (50+)" },
      ],
    },
    {
      id: "genderPresentation",
      group: "persona",
      title: "Which gender presentation feels right?",
      help: "Shapes wording and the avatar shortlist, never your profile.",
      kind: "single",
      options: [
        { value: "feminine", label: "Feminine" },
        { value: "masculine", label: "Masculine" },
        { value: "neutral", label: "Neutral" },
        { value: "androgynous", label: "Androgynous" },
      ],
    },
    {
      id: "archetype",
      group: "persona",
      title: "Pick a guide role",
      help: "Profession-like flavour for how the Mate helps.",
      kind: "single",
      options: [
        { value: "guide", label: "Guide \u2014 steady directions" },
        { value: "coach", label: "Coach \u2014 momentum and next steps" },
        { value: "buddy", label: "Buddy \u2014 side-by-side company" },
        { value: "caregiver", label: "Care companion \u2014 gentle check-ins" },
      ],
    },
    {
      id: "personality",
      group: "persona",
      title: "Pick a personality",
      help: "One main flavour. You can edit traits later.",
      kind: "single",
      options: [
        { value: "warm", label: "Warm" },
        { value: "playful", label: "Playful" },
        { value: "calm", label: "Calm" },
        { value: "direct", label: "Direct" },
      ],
    },
    {
      id: "tone",
      group: "persona",
      title: "Pick a tone for reminders",
      help: "How check-ins and the daily Recap should sound.",
      kind: "single",
      options: [
        { value: "gentle", label: "Gentle" },
        { value: "balanced", label: "Balanced" },
        { value: "direct", label: "Direct" },
      ],
    },
    {
      id: "humour",
      group: "persona",
      title: "How much humour?",
      help: "Jokes are always one tap away either way.",
      kind: "single",
      options: [
        { value: "often", label: "Often" },
        { value: "sometimes", label: "Sometimes" },
        { value: "rarely", label: "Rarely" },
      ],
    },
    {
      id: "formality",
      group: "persona",
      title: "How formal?",
      help: "Casual first names, friendly professional, or polished.",
      kind: "single",
      options: [
        { value: "casual", label: "Casual" },
        { value: "friendly", label: "Friendly" },
        { value: "formal", label: "Formal" },
      ],
    },
    {
      id: "dayStart",
      group: "routine",
      title: "When does your workday usually start?",
      help: "Interval reminders only fire inside your active hours.",
      kind: "single",
      options: timeOptions(5, 11),
    },
    {
      id: "dayEnd",
      group: "routine",
      title: "When does it usually end?",
      help: "Wind-down and the Recap anchor to this window.",
      kind: "single",
      options: timeOptions(16, 23),
    },
    {
      id: "breaks",
      group: "routine",
      title: "How do breaks fit your day?",
      help: "Used to space check-ins kindly, never as a score.",
      kind: "single",
      options: [
        { value: "regular", label: "Short breaks regularly" },
        { value: "few", label: "A few long breaks" },
        { value: "flexible", label: "My day flexes a lot" },
      ],
    },
    {
      id: "meals",
      group: "routine",
      title: "Which meals should Mate check in on?",
      help: "Pick any. Times are sensible defaults you can edit.",
      kind: "multi",
      options: [
        { value: "breakfast", label: "Breakfast" },
        { value: "lunch", label: "Lunch" },
        { value: "dinner", label: "Dinner" },
        { value: "snacks", label: "Afternoon snack" },
      ],
    },
    {
      id: "windDown",
      group: "routine",
      title: "When is wind-down, and your daily Recap?",
      help: "The sleepy cue starts here. Recap pop waits for you.",
      kind: "single",
      options: timeOptions(19, 23),
    },
    {
      id: "medicationTimes",
      group: "routine",
      title: "Medication cue times?",
      help: "Only if you want cues. Mate never tracks doses. Skip is fine.",
      kind: "multi",
      options: [
        { value: "morning", label: "Morning" },
        { value: "evening", label: "Evening" },
        { value: "none", label: "Skip \u2014 no medication cues" },
      ],
    },
    {
      id: "hydrationFood",
      group: "categories",
      title: "Body basics to include",
      help: "Hydration and food pass unnoticed in hyperfocus.",
      kind: "multi",
      options: [
        { value: "water", label: "Water check-ins" },
        { value: "food", label: "Meal check-ins" },
        { value: "hygiene", label: "Morning/evening hygiene anchors" },
      ],
    },
    {
      id: "bodyBreaks",
      group: "categories",
      title: "Body breaks to include",
      help: "Gentle nudges before urgent signals win.",
      kind: "multi",
      options: [
        { value: "biobreak", label: "Bathroom breaks" },
        { value: "posture", label: "Posture and shoulder drops" },
        { value: "eyes", label: "Eye strain resets" },
      ],
    },
    {
      id: "transitions",
      group: "categories",
      title: "Time and transitions",
      help: "A visible clock for time blindness, without panic alarms.",
      kind: "multi",
      options: [
        { value: "focus", label: "Focus time-block check-ins" },
        { value: "countdowns", label: "Manual event countdowns (T-15/T-5)" },
      ],
    },
    {
      id: "chores",
      group: "categories",
      title: "Chores and out-of-sight timers",
      help: "Laundry, microwave, hot drinks \u2014 things easy to forget.",
      kind: "multi",
      options: [
        { value: "timers", label: "One-off appliance and chore timers" },
      ],
    },
    {
      id: "messagesMeds",
      group: "categories",
      title: "Messages and daily cues",
      help: "End-of-day unanswered-message prompt and medication cues.",
      kind: "multi",
      options: [
        { value: "messages", label: "Unanswered messages prompt" },
        { value: "medication", label: "Medication cue times" },
      ],
    },
    {
      id: "resetTools",
      group: "categories",
      title: "Unstuck and reset tools",
      help: "For task paralysis, tension, and decision knots.",
      kind: "multi",
      options: [
        { value: "stuck", label: "Stuck button and 2-minute micro-step" },
        { value: "reset", label: "Breathing and sensory reset prompts" },
      ],
    },
    {
      id: "capture",
      group: "categories",
      title: "Capture without derailing",
      help: "Random thoughts get parked, not chased.",
      kind: "multi",
      options: [
        { value: "braindump", label: "Brain Dump quick capture" },
        { value: "pinnedgoal", label: "Pinned goal bubble" },
      ],
    },
    {
      id: "dayend",
      group: "categories",
      title: "End-of-day bundle",
      help: "Desk sweep and wrap-up inside the Recap pop.",
      kind: "multi",
      options: [{ value: "dayend", label: "Desk sweep and wrap-up prompt" }],
    },
    {
      id: "animation",
      group: "sensory",
      title: "Animation level",
      help: "Expression Cues can be lively, gentle, or still icons.",
      kind: "single",
      options: [
        { value: "full", label: "Full \u2014 bounces included" },
        { value: "gentle", label: "Gentle \u2014 fades and small moves" },
        { value: "off", label: "Off \u2014 static icons only" },
      ],
    },
    {
      id: "voice",
      group: "sensory",
      title: "Voice check-ins",
      help: "OpenChamber exposes no extension voice API yet, so this reserves the toggle. Text pops always work.",
      kind: "single",
      options: [
        { value: "off", label: "Text only for now" },
        { value: "on", label: "Yes, when the host API exists" },
      ],
    },
    {
      id: "music",
      group: "sensory",
      title: "Lofi music with Mate?",
      help: "Nightwave Plaza stream, manual play only, never autoplay.",
      kind: "single",
      options: [
        { value: "manual", label: "Yes, manual play/stop" },
        { value: "off", label: "No music" },
      ],
    },
    {
      id: "popup",
      group: "sensory",
      title: "Reminder pop style",
      help: "Fade in softly, or pop in with a small bounce.",
      kind: "single",
      options: [
        { value: "fade", label: "Fade in softly" },
        { value: "pop", label: "Pop in gently" },
      ],
    },
  ];
  var SNOOZE_OPTIONS = [
    { id: "10m", label: "10 minutes", ms: 10 * 6e4 },
    { id: "30m", label: "30 minutes", ms: 30 * 6e4 },
    { id: "1h", label: "1 hour", ms: 36e5 },
    { id: "3h", label: "3 hours", ms: 3 * 36e5 },
    { id: "6h", label: "6 hours", ms: 6 * 36e5 },
    { id: "8h", label: "8 hours", ms: 8 * 36e5 },
    { id: "indefinite", label: "Until further notice", ms: null },
  ];
  var AVATAR_STYLES = [
    {
      id: "lorelei",
      label: "Lorelei \u2014 warm illustrated guide",
      license: "CC0 1.0 \u2014 DiceBear lorelei style, no attribution required",
    },
    {
      id: "notionists",
      label: "Notionists \u2014 calm minimal figure",
      license:
        "CC0 1.0 \u2014 DiceBear notionists style, no attribution required",
    },
    {
      id: "open-peeps",
      label: "Open Peeps \u2014 friendly flat figure",
      license:
        "CC0 1.0 \u2014 DiceBear open-peeps style, no attribution required",
    },
    {
      id: "adventurer",
      label: "Adventurer \u2014 playful guide",
      license:
        "CC BY 4.0 \u2014 adventurer style by Lisa Wischofsky (Figma), attribution in NOTICE",
    },
  ];
  var EXPANSION_ACTIONS = [
    "show-pop",
    "tell-joke",
    "play-music",
    "stop-music",
    "set-cue",
  ];
  var CUE_NAMES = [
    "idle",
    "thinking",
    "joke",
    "sleepy",
    "reminder",
    "celebrate",
    "breathing",
    "water",
    "food",
    "stretch",
  ];

  // src/core/engine.ts
  function parseTimeToMinutes(value) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }
  function minutesToTime(minutes) {
    const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  }
  function dayKey(ts) {
    const d = new Date(ts);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
  }
  function hashSeed(value) {
    let h2 = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h2 ^= value.charCodeAt(i);
      h2 = Math.imul(h2, 16777619) >>> 0;
    }
    return h2.toString(16).padStart(8, "0");
  }
  function strAnswer(answers2, id) {
    const v2 = answers2[id];
    return typeof v2 === "string" && v2 !== "" ? v2 : void 0;
  }
  function arrAnswer(answers2, id) {
    const v2 = answers2[id];
    if (Array.isArray(v2)) return v2.filter((x) => typeof x === "string");
    if (typeof v2 === "string" && v2 !== "") return [v2];
    return [];
  }
  function defaultsFromAnswers(answers2) {
    const categories = Object.fromEntries(
      [
        "water",
        "food",
        "hygiene",
        "biobreak",
        "posture",
        "transitions",
        "timers",
        "messages",
        "medication",
        "stuckTools",
        "capture",
        "dayend",
      ].map((id) => [id, false])
    );
    const basics = arrAnswer(answers2, "hydrationFood");
    if (basics.includes("water")) categories.water = true;
    if (basics.includes("food")) categories.food = true;
    if (basics.includes("hygiene")) categories.hygiene = true;
    const body = arrAnswer(answers2, "bodyBreaks");
    if (body.includes("biobreak")) categories.biobreak = true;
    if (body.includes("posture") || body.includes("eyes"))
      categories.posture = true;
    const transitions = arrAnswer(answers2, "transitions");
    if (transitions.includes("focus") || transitions.includes("countdowns")) {
      categories.transitions = true;
    }
    if (arrAnswer(answers2, "chores").includes("timers"))
      categories.timers = true;
    const messagesMeds = arrAnswer(answers2, "messagesMeds");
    if (messagesMeds.includes("messages")) categories.messages = true;
    if (messagesMeds.includes("medication")) categories.medication = true;
    const reset = arrAnswer(answers2, "resetTools");
    if (reset.includes("stuck") || reset.includes("reset"))
      categories.stuckTools = true;
    if (arrAnswer(answers2, "capture").length > 0) categories.capture = true;
    if (arrAnswer(answers2, "dayend").includes("dayend"))
      categories.dayend = true;
    const medChoice = arrAnswer(answers2, "medicationTimes").filter(
      (v2) => v2 !== "none"
    );
    const medicationTimesMin = [];
    if (medChoice.includes("morning")) medicationTimesMin.push(9 * 60);
    if (medChoice.includes("evening")) medicationTimesMin.push(21 * 60);
    if (medicationTimesMin.length > 0) categories.medication = true;
    const mealMap = {
      breakfast: 8 * 60,
      lunch: 12 * 60 + 30,
      dinner: 18 * 60 + 30,
      snacks: 15 * 60 + 30,
    };
    const mealTimesMin = arrAnswer(answers2, "meals")
      .map((m) => mealMap[m])
      .filter((n) => typeof n === "number")
      .sort((a, b) => a - b);
    const activeStartMin =
      parseTimeToMinutes(strAnswer(answers2, "dayStart") ?? "") ?? 9 * 60;
    let activeEndMin =
      parseTimeToMinutes(strAnswer(answers2, "dayEnd") ?? "") ?? 22 * 60;
    if (activeEndMin <= activeStartMin)
      activeEndMin = (activeStartMin + 600) % 1440;
    const recapTimeMin =
      parseTimeToMinutes(strAnswer(answers2, "windDown") ?? "") ?? activeEndMin;
    const animationRaw = strAnswer(answers2, "animation");
    const animation =
      animationRaw === "full" || animationRaw === "off"
        ? animationRaw
        : "gentle";
    const popupRaw = strAnswer(answers2, "popup");
    return {
      version: 1,
      exited: false,
      activeStartMin,
      activeEndMin,
      recapTimeMin,
      categories,
      intervals: {
        focus: strAnswer(answers2, "breaks") === "few" ? 90 : 50,
        posture: 50,
        water: 120,
        biobreak: 120,
      },
      mealTimesMin,
      medicationTimesMin,
      sensory: {
        animation,
        popupIntensity: popupRaw === "pop" ? "pop" : "fade",
      },
      voiceRequested: strAnswer(answers2, "voice") === "on",
      musicEnabled: strAnswer(answers2, "music") !== "off",
      musicVolume: 0.7,
    };
  }
  var PERSONA_FIELDS = [
    "ageBand",
    "genderPresentation",
    "archetype",
    "personality",
    "tone",
    "humour",
    "formality",
  ];
  function validatePersonaDraft(text, answers2) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start)
      return { ok: false, reason: "no JSON object" };
    let raw;
    try {
      raw = JSON.parse(text.slice(start, end + 1));
    } catch {
      return { ok: false, reason: "invalid JSON" };
    }
    if (!raw || typeof raw !== "object")
      return { ok: false, reason: "not an object" };
    const obj = raw;
    const name = typeof obj["name"] === "string" ? obj["name"].trim() : "";
    if (name.length < 1 || name.length > 40)
      return { ok: false, reason: "bad name" };
    const persona2 = { name };
    for (const field2 of PERSONA_FIELDS) {
      const value = obj[field2];
      const allowed = PERSONA_ENUMS[field2] ?? [];
      if (typeof value !== "string" || !allowed.includes(value)) {
        return { ok: false, reason: `bad ${field2}` };
      }
      const expected = answers2[field2];
      if (
        typeof expected === "string" &&
        expected !== "" &&
        expected !== value
      ) {
        return { ok: false, reason: `${field2} contradicts quiz answer` };
      }
      persona2[field2] = value;
    }
    const narrativeRaw = obj["narrative"];
    const narrative =
      typeof narrativeRaw === "string" ? narrativeRaw.slice(0, 600) : "";
    return {
      ok: true,
      persona: { ...persona2, narrative },
    };
  }
  function fallbackPersona(answers2) {
    const pick = (field2, fallback) => {
      const v2 = answers2[field2];
      return typeof v2 === "string" &&
        (PERSONA_ENUMS[field2] ?? []).includes(v2)
        ? v2
        : fallback;
    };
    const archetype = pick("archetype", "guide");
    const names = NAME_SUGGESTIONS[archetype] ?? NAME_SUGGESTIONS["guide"];
    const name =
      names[
        Number.parseInt(hashSeed(JSON.stringify(answers2)), 16) % names.length
      ];
    const tone2 = pick("tone", "gentle");
    return {
      name,
      ageBand: pick("ageBand", "adult"),
      genderPresentation: pick("genderPresentation", "neutral"),
      archetype,
      personality: pick("personality", "warm"),
      tone: tone2,
      humour: pick("humour", "sometimes"),
      formality: pick("formality", "friendly"),
      narrative: `A ${tone2} ${archetype} companion for your workday: steady check-ins, remembered intentions, and an encouraging end-of-day Recap.`,
    };
  }
  function validateExpansion(input) {
    const reasons = [];
    if (!input || typeof input !== "object")
      return { ok: false, reasons: ["not an object"] };
    const obj = input;
    const id = typeof obj["id"] === "string" ? obj["id"] : "";
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) reasons.push("bad id");
    const name = typeof obj["name"] === "string" ? obj["name"].trim() : "";
    if (name.length < 1 || name.length > 60) reasons.push("bad name");
    if (/[\u0000-\u001F\u007F`]/.test(name))
      reasons.push("bad name characters");
    let trigger = null;
    const rawTrigger = obj["trigger"];
    if (rawTrigger && typeof rawTrigger === "object") {
      const t = rawTrigger;
      if (t["type"] === "interval") {
        const minutes = t["minutes"];
        if (
          typeof minutes === "number" &&
          Number.isInteger(minutes) &&
          minutes >= 5 &&
          minutes <= 1440
        ) {
          trigger = { type: "interval", minutes };
        } else reasons.push("bad interval minutes");
      } else if (t["type"] === "times") {
        const times = t["times"];
        if (
          Array.isArray(times) &&
          times.length >= 1 &&
          times.length <= 8 &&
          times.every(
            (x) => typeof x === "string" && parseTimeToMinutes(x) !== null
          )
        ) {
          trigger = { type: "times", times };
        } else reasons.push("bad times");
      } else if (t["type"] === "manual") {
        trigger = { type: "manual" };
      } else {
        reasons.push("bad trigger type");
      }
    } else {
      reasons.push("missing trigger");
    }
    const cueRaw = obj["cue"];
    const cue = CUE_NAMES.includes(cueRaw) ? cueRaw : null;
    if (!cue) reasons.push("bad cue");
    const message =
      typeof obj["message"] === "string" ? obj["message"].trim() : "";
    if (message.length < 1 || message.length > 280) reasons.push("bad message");
    if (/[\u0000-\u001F\u007F`]/.test(message))
      reasons.push("bad message characters");
    if ("enabled" in obj && typeof obj["enabled"] !== "boolean") {
      reasons.push("bad enabled");
    }
    const actionsRaw = obj["actions"];
    let actions = [];
    if (
      Array.isArray(actionsRaw) &&
      actionsRaw.length >= 1 &&
      actionsRaw.length <= 4
    ) {
      actions = actionsRaw.filter((a) => typeof a === "string");
      if (
        actions.length !== actionsRaw.length ||
        actions.some((a) => !EXPANSION_ACTIONS.includes(a)) ||
        new Set(actions).size !== actions.length
      ) {
        reasons.push("bad actions");
        actions = [];
      }
    } else {
      reasons.push("bad actions");
    }
    if (reasons.length > 0 || !trigger || !cue) {
      return {
        ok: false,
        reasons: reasons.length ? reasons : ["invalid expansion"],
      };
    }
    return {
      ok: true,
      expansion: {
        id,
        name,
        trigger,
        cue,
        message,
        actions,
        enabled: typeof obj["enabled"] === "boolean" ? obj["enabled"] : true,
      },
    };
  }
  function parseExpansionProposal(text) {
    const match = /```mate-expansion\s*([\s\S]*?)```/.exec(text);
    if (!match) return null;
    try {
      const result = validateExpansion(JSON.parse(match[1] ?? ""));
      return result.ok ? result.expansion : null;
    } catch {
      return null;
    }
  }
  function nextJoke(jokes, usedIds, rand = Math.random) {
    if (jokes.length === 0) return null;
    const available = jokes.filter((j) => !usedIds.includes(j.punchline));
    if (available.length === 0) {
      const last = usedIds[usedIds.length - 1];
      const pool =
        jokes.length > 1 ? jokes.filter((j) => j.punchline !== last) : jokes;
      const pick2 = pool[Math.floor(rand() * pool.length)];
      return { joke: pick2, usedIds: [pick2.punchline] };
    }
    const pick = available[Math.floor(rand() * available.length)];
    return { joke: pick, usedIds: [...usedIds, pick.punchline] };
  }
  function parseRememberIntent(text) {
    const match =
      /^\s*(?:please\s+)?remember(?:\s+to)?\s+(.+?)\s*\.?\s*$/i.exec(text);
    if (!match) return null;
    const rest = (match[1] ?? "").trim();
    return rest.length >= 1 && rest.length <= 500 ? rest : null;
  }
  function coinFlip(a, b, rand = Math.random) {
    return rand() < 0.5 ? a : b;
  }
  var CATEGORY_IDS = [
    "water",
    "food",
    "hygiene",
    "biobreak",
    "posture",
    "transitions",
    "timers",
    "messages",
    "medication",
    "stuckTools",
    "capture",
    "dayend",
  ];
  function finiteInRange(value, min, max) {
    return typeof value === "number" &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max
      ? value
      : null;
  }
  function minuteList(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter((v2) => finiteInRange(v2, 0, 1439) !== null)
      .sort((a, b) => a - b);
  }
  function validateSettings(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return { ok: false, reasons: ["settings must be an object"] };
    }
    const o = input;
    const rawCategories =
      o["categories"] && typeof o["categories"] === "object"
        ? o["categories"]
        : {};
    const categories = Object.fromEntries(
      CATEGORY_IDS.map((id) => [id, rawCategories[id] === true])
    );
    const rawIntervals =
      o["intervals"] && typeof o["intervals"] === "object"
        ? o["intervals"]
        : {};
    const intervalOr = (key, fallback) =>
      finiteInRange(rawIntervals[key], 5, 1440) ?? fallback;
    const rawSensory =
      o["sensory"] && typeof o["sensory"] === "object" ? o["sensory"] : {};
    const animation =
      rawSensory["animation"] === "full" || rawSensory["animation"] === "off"
        ? rawSensory["animation"]
        : "gentle";
    const activeStartMin = finiteInRange(o["activeStartMin"], 0, 1439) ?? 540;
    const settings2 = {
      version: 1,
      exited: o["exited"] === true,
      activeStartMin,
      activeEndMin: finiteInRange(o["activeEndMin"], 0, 1439) ?? 1320,
      recapTimeMin: finiteInRange(o["recapTimeMin"], 0, 1439) ?? 1290,
      categories,
      intervals: {
        focus: intervalOr("focus", 50),
        posture: intervalOr("posture", 50),
        water: intervalOr("water", 120),
        biobreak: intervalOr("biobreak", 120),
      },
      mealTimesMin: minuteList(o["mealTimesMin"]),
      medicationTimesMin: minuteList(o["medicationTimesMin"]),
      sensory: {
        animation,
        popupIntensity: rawSensory["popupIntensity"] === "pop" ? "pop" : "fade",
      },
      voiceRequested: o["voiceRequested"] === true,
      musicEnabled: o["musicEnabled"] !== false,
      musicVolume: finiteInRange(o["musicVolume"], 0, 1) ?? 0.7,
    };
    return { ok: true, settings: settings2 };
  }

  // src/panel/cues.ts
  var SVG_OPEN =
    'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 54" width="72" height="54" aria-hidden="true"';
  function cueSvg(name) {
    switch (name) {
      case "thinking":
        return `<svg ${SVG_OPEN}>
        <circle cx="14" cy="42" r="4" fill="#fff" stroke="#a8a29e" stroke-width="2"/>
        <circle cx="24" cy="33" r="6" fill="#fff" stroke="#a8a29e" stroke-width="2"/>
        <g stroke="#d97706" stroke-width="3" stroke-linecap="round">
          <line x1="50" y1="4" x2="50" y2="10"/><line x1="38" y1="10" x2="42" y2="15"/>
          <line x1="62" y1="10" x2="58" y2="15"/>
        </g>
        <circle cx="50" cy="26" r="11" fill="#fde68a" stroke="#d97706" stroke-width="2"/>
        <rect x="45" y="36" width="10" height="5" rx="1" fill="#92400e"/>
      </svg>`;
      case "joke":
        return `<svg ${SVG_OPEN}>
        <path d="M18 6 C18 6 10 18 10 25 a8 8 0 0 0 16 0 C26 18 18 6 18 6 Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/>
        <path d="M54 6 C54 6 46 18 46 25 a8 8 0 0 0 16 0 C62 18 54 6 54 6 Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/>
        <path d="M24 34 a12 12 0 0 0 24 0" fill="none" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
      case "sleepy":
        return `<svg ${SVG_OPEN}>
        <text x="30" y="18" font-size="14" fill="#6366f1" font-weight="700">z</text>
        <text x="42" y="30" font-size="19" fill="#6366f1" font-weight="700">z</text>
        <text x="54" y="44" font-size="25" fill="#6366f1" font-weight="700">z</text>
        <path d="M8 40 a10 7 0 0 0 20 0" fill="none" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
      case "reminder":
        return `<svg ${SVG_OPEN}>
        <path d="M36 8 a16 16 0 0 1 16 16 c0 8 3 11 5 13 H15 c2-2 5-5 5-13 a16 16 0 0 1 16-16 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
        <circle cx="36" cy="43" r="4" fill="#b45309"/>
        <path d="M60 10 a8 8 0 0 1 4 12" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M12 10 a8 8 0 0 0-4 12" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
      case "celebrate":
        return `<svg ${SVG_OPEN}>
        <rect x="10" y="14" width="9" height="5" rx="1" fill="#ef4444" transform="rotate(-24 14 16)"/>
        <rect x="28" y="6" width="9" height="5" rx="1" fill="#3b82f6" transform="rotate(18 32 8)"/>
        <rect x="46" y="16" width="9" height="5" rx="1" fill="#22c55e" transform="rotate(40 50 18)"/>
        <rect x="18" y="30" width="9" height="5" rx="1" fill="#eab308" transform="rotate(12 22 32)"/>
        <rect x="50" y="34" width="9" height="5" rx="1" fill="#a855f7" transform="rotate(-32 54 36)"/>
        <circle cx="36" cy="24" r="4" fill="#f97316"/>
        <circle cx="12" cy="42" r="3" fill="#06b6d4"/>
        <circle cx="60" cy="44" r="3" fill="#ec4899"/>
      </svg>`;
      case "breathing":
        return `<svg ${SVG_OPEN}>
        <circle cx="36" cy="27" r="7" fill="none" stroke="#0d9488" stroke-width="2.5"/>
        <circle cx="36" cy="27" r="14" fill="none" stroke="#2dd4bf" stroke-width="2.5"/>
        <circle cx="36" cy="27" r="21" fill="none" stroke="#99f6e4" stroke-width="2.5"/>
      </svg>`;
      case "water":
        return `<svg ${SVG_OPEN}>
        <path d="M24 14 h24 l-3 32 a5 5 0 0 1-5 4 H32 a5 5 0 0 1-5-4 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
        <line x1="42" y1="14" x2="48" y2="4" stroke="#ec4899" stroke-width="3" stroke-linecap="round"/>
        <path d="M36 24 C36 24 31 31 31 35 a5 5 0 0 0 10 0 C41 31 36 24 36 24 Z" fill="#38bdf8"/>
      </svg>`;
      case "food":
        return `<svg ${SVG_OPEN}>
        <circle cx="36" cy="32" r="15" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>
        <path d="M36 18 C36 12 40 8 44 7" fill="none" stroke="#92400e" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="47" cy="11" rx="7" ry="4" fill="#22c55e" transform="rotate(-24 47 11)"/>
      </svg>`;
      case "stretch":
        return `<svg ${SVG_OPEN}>
        <circle cx="26" cy="22" r="7" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
        <path d="M26 30 L20 44" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
        <path d="M26 34 L44 20" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
        <path d="M38 14 L46 16 L44 24" fill="none" stroke="#b45309" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
      case "idle":
        return "";
    }
  }
  var ALLOWED_TAGS = /* @__PURE__ */ new Set([
    "svg",
    "g",
    "defs",
    "path",
    "circle",
    "ellipse",
    "rect",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "title",
    "desc",
    "linearGradient",
    "radialGradient",
    "stop",
    "clipPath",
    "mask",
    "pattern",
    "use",
  ]);
  function sanitizeSvg(svg) {
    if (
      typeof DOMParser === "undefined" ||
      typeof XMLSerializer === "undefined"
    ) {
      return "";
    }
    let doc;
    try {
      doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    } catch {
      return "";
    }
    if (doc.querySelector("parsererror")) return "";
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== "svg") return "";
    const walk = (node) => {
      for (const child of [...node.children]) {
        const tag = child.tagName.toLowerCase();
        if (!ALLOWED_TAGS.has(tag)) {
          child.remove();
          continue;
        }
        for (const attr of [...child.attributes]) {
          const name = attr.name.toLowerCase();
          const value = attr.value.trim();
          if (
            name.startsWith("on") ||
            name === "style" ||
            name === "src" ||
            ((name === "href" || name === "xlink:href") &&
              !value.startsWith("#"))
          ) {
            child.removeAttribute(attr.name);
          }
        }
        walk(child);
      }
    };
    walk(root);
    for (const attr of [...root.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || name === "style")
        root.removeAttribute(attr.name);
    }
    return new XMLSerializer().serializeToString(root);
  }

  // src/panel/jokes.json
  var jokes_default = {
    source: "https://github.com/gorovuha/CleanComedy",
    license: "CC BY 4.0",
    note: "Deterministic 1,000-joke English subset; setup and punchline required.",
    jokes: [
      {
        setup: "Others change, but you should be yourself!",
        punchline: "said one corn to another in the digestive tract",
      },
      {
        setup:
          "What do Alicia Keys, Katniss Everdeen, and Joan of Arc all have in common?",
        punchline: "They're all girls on fire.",
      },
      {
        setup: "Q: What's an educated hole in the wall?",
        punchline: "A: A wisecrack.",
      },
      {
        setup: "Whats the worst thing about manufacturing tabletops?",
        punchline: "It's counterproductive",
      },
      {
        setup: `"Asphyxiate' would be worth like a million points.`,
        punchline: '" I thought to myself as I lay choking on a Scrabble tile',
      },
      {
        setup: "what kind of whale flies?",
        punchline: "pilot whales !",
      },
      {
        setup: "therapist : you're cured . me : really ?!",
        punchline:
          "? therapist : no , of course not . how did that make you feel ?",
      },
      {
        setup: "What did the vegetable say to the mirror?",
        punchline: "ICU see me.",
      },
      {
        setup: "I don't support Colin Kaepernick.",
        punchline: "Nig did not really STAND for what he believed in.",
      },
      {
        setup: "My mom wants a new cooking skillet for Christmas.",
        punchline:
          "I haven't got the dough, but oh well, we'll see how things pan out",
      },
      {
        setup: "Fred wrote in her homework book:",
        punchline: "Margarine is butter made from imitation cows.",
      },
      {
        setup:
          "What do you call someone who puts a picture of themselves in a locket?",
        punchline: "Independent",
      },
      {
        setup: "Hand Sanitizer:",
        punchline: "Helping us discover paper cuts we never knew we had",
      },
      {
        setup: "you wouldn't steal a gate.",
        punchline: "so why would you take offense ?",
      },
      {
        setup: 'Schools are always telling you to "follow your dreams..."',
        punchline: "But my teachers never let me sleep in class.",
      },
      {
        setup: "i prepared the chicken earlier.",
        punchline: `i said , " listen , there's no easy way to say this threedots "`,
      },
      {
        setup: "bill : my sister has lovely long red hair all down her back.",
        punchline: "will : pity it's not on her head",
      },
      {
        setup: "I came up with a suspenseful joke about cheese.",
        punchline: "Queso here it goes",
      },
      {
        setup: "the world would be a better place if we all stuck together.",
        punchline: "but it would be harder to go to the bathroom",
      },
      {
        setup:
          "The Week Off? Me: Sorry boss, i can't come in today, i have a wee cough Boss: you have a wee cough? Me:Really?!",
        punchline: "thanks boss, see you next week",
      },
      {
        setup: `i always feel slightly dishonest ticking the "i'm not a robot" box because how do i know,`,
        punchline: "how does anyone know for certain",
      },
      {
        setup: "if you enjoy sitting around and doing nothing,",
        punchline: "i'm your girl .",
      },
      {
        setup: "Want to hear a corny joke?",
        punchline: "Never mind I forgot the skewers.",
      },
      {
        setup:
          "Why do mosquitoes always leave an orchestra performance before it ends?",
        punchline: "Because the standing ovation can be quite deadly to them",
      },
      {
        setup: "Whenever two people argue over something,",
        punchline: `yell out "OBJECTION" and then contradict the one wearing something you don't like.`,
      },
      {
        setup:
          "My girlfriend said something today that made me think, if she is too old for me.",
        punchline: "Is it bad if she got her first period?",
      },
      {
        setup: "What did the priest say to the little kids?",
        punchline: `"I've seen this joke one million times already!"`,
      },
      {
        setup: "divorce is tough on some kids.",
        punchline: "mine were just happy to be single again",
      },
      {
        setup:
          "This morning I thought I was filled with a childlike sense of wonder,",
        punchline: "but it was just a norovirus.",
      },
      {
        setup: `remember if you ever get mugged , don't yell " help.`,
        punchline: `" yell , " oh my god ! it's justin bieber ! "`,
      },
      {
        setup: "How does the Terminator lose weight?",
        punchline: "By counting Kylereese.",
      },
      {
        setup: "dear customer service:",
        punchline:
          "first of all , you should know that i'm typing this with my middle finger .",
      },
      {
        setup:
          "Did you ever hear how happy Helen Keller was when she learned braille?",
        punchline: "Helen Keller didnt",
      },
      {
        setup: "When the ex asks to be friends.",
        punchline:
          "it's like your mum telling you that your dog is dead but you can keep it",
      },
      {
        setup:
          "bras come in sizes a , b , c , etc . so what's the biggest bra?",
        punchline: "the zebra .",
      },
      {
        setup: "good in bed?",
        punchline: `so i was asked by a girl recently if i was good in bed . my reply : " i know i'm good in bed because i'm always satisfied ! "`,
      },
      {
        setup: "My wife just pushed out our third baby.",
        punchline: "Took us ages to build that raft.",
      },
      {
        setup:
          "I'm at a red cross event in Ethiopia and I ask a kid what his favorite food is he responds",
        punchline: '"What is food?"',
      },
      {
        setup: "Who's a celebrity who's never scored a point in Basketball?",
        punchline: "Helen Keller.",
      },
      {
        setup: "why is food better than men?",
        punchline: "because you don't have to wait an hour for seconds .",
      },
      {
        setup:
          "Q. How is playing a bagpipe like throwing a javelin blindfolded?",
        punchline:
          "A. You don't have to be very good to get people's attention.",
      },
      {
        setup: "what's as big as a horse but weighs nothing?",
        punchline: "a horses shadow !",
      },
      {
        setup: "A plant fell on my head.",
        punchline: "I'm alright though, it was no big dill",
      },
      {
        setup:
          "q : what do you say to the banjo player in the three piece suit?",
        punchline: "a : will the defendant please rise .",
      },
      {
        setup: "I had a cough like that once.",
        punchline: "I didn't kick the bucket, I was just a little pail",
      },
      {
        setup: "I was looking for recipes for diabetics",
        punchline: "The website offered me cookies!",
      },
      {
        setup: "i have to start going to friends ' funerals.",
        punchline: "otherwise , they won't come to mine",
      },
      {
        setup: "Coworker: Man, it's brutally cold outside!",
        punchline: "Me: Yes, very weather, much winter.",
      },
      {
        setup: `Two nuns in a bath... The first nun asks the other "Where's the soap?" The other replies "It does, doesn't it?" Edit:`,
        punchline: "Punctuation",
      },
      {
        setup: "i gave my girlfreind my nine inch nail.",
        punchline: "and we got closer",
      },
      {
        setup: "I told my Chinese friend that I like homemade gifts.",
        punchline: "So for Christmas he gave me an iPhone, iPad and an iMac",
      },
      {
        setup:
          "my friend told me that he never learned to use a bicycle i told him it's not too bad,",
        punchline: "its like riding a bike",
      },
      {
        setup: "how can you tell someone's an atheist?",
        punchline: "you can't . they'll always tell you first .",
      },
      {
        setup: "Women are like old TVs",
        punchline: "Sometimes you have to give it a good hit to get it working",
      },
      {
        setup: "One day Eddie Vedder and Bob Dylan got into an argument.",
        punchline: "nobody knows why",
      },
      {
        setup: "how do you keep a group of women from talking?",
        punchline: "ask the oldest one to speak first .",
      },
      {
        setup: "i like the way the earth revolves!",
        punchline: "it really makes my day",
      },
      {
        setup: "Two fish are in a tank, one says to the other.",
        punchline: "How do we drive this thing",
      },
      {
        setup:
          "I'd like to tell a Whitney Houston joke... ... but then I realized that It's Not right,",
        punchline: "But It's Okay",
      },
      {
        setup:
          "What do you call a girl with one leg shorter than the other? Ilene.",
        punchline: "An asian girl? Irene",
      },
      {
        setup: "Why don't girls wear skirts in the winter time?",
        punchline: "Cuz they'll get chapped lips. Brr.",
      },
      {
        setup: "what is a homeless man's favorite type of music?",
        punchline: "house music",
      },
      {
        setup: "What food guide does a Chicagoan need in Japan?",
        punchline: "A Ramen Manual.",
      },
      {
        setup: "on a walk , my son saw a pay phone asked what it was.",
        punchline: "i made him look it up on his blackberry",
      },
      {
        setup: "What happens to Captain America when he dies?",
        punchline: "He goes to the Evans",
      },
      {
        setup: "Why did Katie Holmes divorce Tom Cruise?",
        punchline: "She heard he was in a few good men.",
      },
      {
        setup: "Oh, topical reference.",
        punchline: "You sure are about something",
      },
      {
        setup: "Q: What is the difference between a cello and a coffin?",
        punchline: "A: The coffin has the corpse on the inside.",
      },
      {
        setup: "finally came up with my new years resolution.",
        punchline: "i'm going to stop procrastinating !",
      },
      {
        setup:
          'do you know the difference " hey , do you know what the difference is between window curtains and toilet paper?',
        punchline: '" " no . " " so it was you then ! "',
      },
      {
        setup: "What do you call a lazy sandstone?",
        punchline: "A sedentary rock.",
      },
      {
        setup: "what does a widow say when she wakes up?",
        punchline: "mourning",
      },
      {
        setup: "I asked my dad what the deadliest weapon known to man is.",
        punchline: "He said 'you came out of it'",
      },
      {
        setup: "What's the world's biggest cheese grater?",
        punchline: "The fences at Hillsborough Stadium",
      },
      {
        setup: "What sort of clothes does a pet dog wear?",
        punchline: "A petticoat !",
      },
      {
        setup: "I went to a sea food disco last night...",
        punchline: "I pulled a mussel",
      },
      {
        setup: "My girlfriend spends all her money on expensive perfumes.",
        punchline: "I feel like she has no common scents",
      },
      {
        setup:
          "Magic Johnson own everything, movies, gyms, restaurants, sports teams! What kind of aids he got?",
        punchline: "Financial aids",
      },
      {
        setup: "how does batman store energy?",
        punchline: "in batteries",
      },
      {
        setup:
          "people assume when i yawn that i've lost interest in what they have to say but truth be told,",
        punchline: "i was never interested .",
      },
      {
        setup: "it's hard to argue with a spear i mean,",
        punchline: "it's got a point .",
      },
      {
        setup: "Time Lords make the worst lovers.",
        punchline: "It's always bigger on the inside",
      },
      {
        setup:
          "i failed my health and safety test today apparently when they ask what steps you should take in case of a fire,",
        punchline: "large ones was not the correct answer",
      },
      {
        setup: "a really hot girl was checking me out today.",
        punchline: "then i paid her for the groceries and left the store",
      },
      {
        setup: "If the shoe fits, wear it.",
        punchline:
          "And if these shoes belong to someone else, walk away briskly",
      },
      {
        setup:
          '"Found" a nest of ground bees and got stung multiple times. But I was able to remove all the stingers. So yes,',
        punchline: "my pullout game is strong.",
      },
      {
        setup: "If I had a dollar for every woman that found me unattractive.",
        punchline: "They'd find me attractive",
      },
      {
        setup: "My favorite colors are grey, dark grey, and really dark grey.",
        punchline: "Oh and black too.",
      },
      {
        setup: `i asked my wife if anything was wrong and she said " yes " and i'm completely lost,`,
        punchline: "i've never played the game like this before .",
      },
      {
        setup: "what kind of currency do astronauts use in space?",
        punchline: "starbucks",
      },
      {
        setup: "Whats the difference between an American new born and abortion",
        punchline: "Abortion is planned",
      },
      {
        setup: "On a room full of doctors, how do you find the gynecologist?",
        punchline: "It's easy. It's the one with the watch on his elbow.",
      },
      {
        setup:
          "I misplaced Dwayne Johnson's cutting tool for the origami workshop.",
        punchline: "I can't believe I lost the Rock's Paper Scissors",
      },
      {
        setup: "How can you tell if your new boat will sink?",
        punchline: "You'll know it when you sea it.",
      },
      {
        setup:
          "The last time my city had a white Christmas, I made snow angels",
        punchline: "I skidded on ice and took out three pedestrians.",
      },
      {
        setup: "Guys, when a woman is mad just tell her she's overreacting.",
        punchline: "She'll realize you're right and calm right down",
      },
      {
        setup: "Why don't blind people sharpen pencils?",
        punchline: "They don't see the point.",
      },
      {
        setup: "how do you make an ethiopian grow?",
        punchline: "just add water .",
      },
      {
        setup: "Coworker: What did you do on vacation?",
        punchline:
          "Me: Didn't come to work. Coworker: I know that! Me: Good. Glad you understand how vacations work.",
      },
      {
        setup: "I'm not paranoid,",
        punchline: "but I feel like there's someone reading this...",
      },
      {
        setup: "what is small , red and square?",
        punchline: "a small red square .",
      },
      {
        setup: "do they have the fourth of july in the uk?",
        punchline:
          "of course it comes after the third and before the fifth of july",
      },
      {
        setup: "i just got a girl pregnant,",
        punchline: "now ill finally have a little brother .",
      },
      {
        setup:
          "before you ever criticize someone threedots walk a mile in their shoes.",
        punchline: "that way you're a mile away , and you have their shoes",
      },
      {
        setup: "Just bought a raffle ticket, top prize a Mediterranean cruise.",
        punchline: "Last week's was a rollover",
      },
      {
        setup: "did you hear about the failed origami shop?",
        punchline: "if folded .",
      },
      {
        setup: "What's the most electronegative state?",
        punchline: "Fluorida!",
      },
      {
        setup:
          "my internet boyfriend doesn't know about my real life boyfriend,",
        punchline: "which makes two of them .",
      },
      {
        setup: "For anyone attending Stan Lee's funeral...",
        punchline: "Make sure you stay after the ceremony is finished.",
      },
      {
        setup: "On the surface, my wife is nothing but a blank expression.",
        punchline: "Hopefully she sinks before a lifeguard sees her.",
      },
      {
        setup: "What was the burglar doing in Wayne Manor?",
        punchline: "He was Robin.",
      },
      {
        setup:
          "What is the name of one of the Chinese gymnasts competing at the Rio Olympics?",
        punchline: "Wai Tu Yung",
      },
      {
        setup: "Dont let an extra chromosome get you down",
        punchline: "Just thought this needed to be here",
      },
      {
        setup: "what do you call it when a flight attendant gets pregnant?",
        punchline: "pilot error .",
      },
      {
        setup: "Why do chemists enjoy working with ammonia?",
        punchline: "Because it's pretty basic stuff.",
      },
      {
        setup: "There's no point in using a big word,",
        punchline: "when an infinitesimally diminutive one will do.",
      },
      {
        setup: "in victoria secret shop threedots sir can i help you?",
        punchline: "yes threedots does this come in children sizes",
      },
      {
        setup: "My doctor was telling me that my blood tests had a typo",
        punchline: "So I guess it's pretty cool to be a universal donor.",
      },
      {
        setup: "what do a telephone and a dog have in common?",
        punchline: "they both have collar id .",
      },
      {
        setup: "never trust a married guys opinion of who's hot.",
        punchline: "it's like asking a starving guy what food tastes good",
      },
      {
        setup: "What's black and white and turns cartwheels?",
        punchline: "A piebald horse pulling a cart!",
      },
      {
        setup:
          "when you go for a bus ride do you like sitting upstairs or downstairs?",
        punchline:
          "i prefer to ride on top but it's very hard getting the horse up the stairs .",
      },
      {
        setup: "My blonde girlfriend broke up with me today.",
        punchline: "She was upset at me getting a text from Amber Alert",
      },
      {
        setup: "What did the adding Machine say to the cashier",
        punchline: "You can count on me",
      },
      {
        setup: "nuns really stick to the rules.",
        punchline: "they have quite the habit",
      },
      {
        setup: "What do you call a random complaint in Star Wars?",
        punchline: "A General Grievance.",
      },
      {
        setup: "my grandfather had a stroke this week.",
        punchline:
          "he saw a picture of my grandmother when she was younger and couldn't help himself",
      },
      {
        setup: 'teacher : " to which family does the elephant belong?',
        punchline: `" pupil : " i don't know nobody i know owns one ! "`,
      },
      {
        setup: "What do you call a fasting horse?",
        punchline: "A fasting horse.",
      },
      {
        setup: "why cant gorge floys meditate",
        punchline: "he cant take deep breaths",
      },
      {
        setup: "What's the powerful weapon in Greenland's arsenal?",
        punchline: "The Nuuklear Bomb",
      },
      {
        setup: "what's the art of having multiple personalities?",
        punchline: "acting",
      },
      {
        setup: "what to hear a joke?",
        punchline:
          "a girlfriend threedots while the humor is dry , in this joke i fully understand that this is not something many of you will ever get .",
      },
      {
        setup: "Wife. I'm going to bed. Me. Nooo!",
        punchline: "Don't leave me alone with the fridge.",
      },
      {
        setup:
          "What do you get when you have Tiger Woods, Stephen Hawking, and Dwayne Johnson in the same room?",
        punchline: "An Animal, a Vegetable, and a Mineral.",
      },
      {
        setup:
          "Why are public school kids better at FPS games then homeschooled ones?",
        punchline: "The school doubles as a shooting range.",
      },
      {
        setup: "Disney owns Miramax,",
        punchline:
          'so the gimp from "Pulp Fiction" is technically a Disney Princess.',
      },
      {
        setup: "why do cows think cooks are mean?",
        punchline: "they whip cream !",
      },
      {
        setup:
          "you hear of the movie about a girl's struggle during her time of the month?",
        punchline: "it won the award for the best period drama",
      },
      {
        setup: "What's the difference between reddit and resturant?",
        punchline: "Restaurants have better servers.",
      },
      {
        setup: "What do you get if you cross a baby with soldiers?",
        punchline: "Infantry !",
      },
      {
        setup: "whenever i have a one night stand , i always use protection.",
        punchline: "a fake name and a fake number",
      },
      {
        setup: "do you like icecream?",
        punchline: "then maybe you should marry it",
      },
      {
        setup: "My friends all say I tell bad jokes, but they're wrong.",
        punchline: 'I tell jokes "badly"',
      },
      {
        setup:
          "Where did the chess player go when he lost one of his chess pieces?",
        punchline: "The pawn shop.",
      },
      {
        setup: "how do you know that you are a redditor?",
        punchline: "i'll tell you tomorrow .",
      },
      {
        setup: "i have a phone interview tomorrow.",
        punchline: "what are some good questions to ask a phone ?",
      },
      {
        setup: "What smells like fish, is sweaty and comes in large numbers?",
        punchline: "A breast cancer awareness marathon.",
      },
      {
        setup: "as a scarecrow , people say i'm outstanding in my field.",
        punchline: "it's in my jeans",
      },
      {
        setup: "Just a test",
        punchline: "How many comments before it gets locked.",
      },
      {
        setup: "What did Samsung say after Apple came out of the closet?",
        punchline: "But I'm gayer and water resistant!",
      },
      {
        setup:
          "What do you call a group of singing people floating around in the ocean?",
        punchline: "An acappellago",
      },
      {
        setup: "Why are people still using a dictionary?",
        punchline:
          "I just type the words into Google and see if it corrects me.",
      },
      {
        setup: "What do you call the owner of Frigidaire?",
        punchline: "A refrigerator magnate",
      },
      {
        setup:
          "if you found a five dollar bill in every pocket of your coat what would you have?",
        punchline: "someone else's coat .",
      },
      {
        setup: "is anyone.",
        punchline:
          "is anyone else excited for the season finale of America on Tuesday",
      },
      {
        setup: "How do immigrant children communicate with their parents?",
        punchline: "Cell phones",
      },
      {
        setup: "How does Yoda spend his time.",
        punchline: "He mostly just sits on his log, watching the Dagobah",
      },
      {
        setup: "what is the difference between a windows phone and a brick?",
        punchline: "one is a brick and the other is a brick with a screen",
      },
      {
        setup:
          "What does a professional dancer and a kid with seizures have in common?",
        punchline: "They both breakdance on the floor",
      },
      {
        setup: "i got a new fridge today.",
        punchline: "it's pretty cool",
      },
      {
        setup: "til that condoms have serial numbers . what?",
        punchline: "have you never rolled them down that far",
      },
      {
        setup:
          "I was thinking about how duckling is our word for little ducks.",
        punchline: "so I canceled my order for steamed dumplings",
      },
      {
        setup:
          "what's it called when you fry up an egg with a bunch of different ingredients?",
        punchline: "omelette you figure it out",
      },
      {
        setup: "Why did the cheese go to the museum?",
        punchline: "To get cultured",
      },
      {
        setup: "I was a baker when I was in the army.",
        punchline: "When I went to war, I went in all buns glazing",
      },
      {
        setup: "have you heard the rope joke?",
        punchline: "skip it .",
      },
      {
        setup: "well well well.",
        punchline:
          "if it isn't old saint nick trying to slide down this chimney after ignoring my texts for a year",
      },
      {
        setup: "why do we measure snakes in inches?",
        punchline: "because they don't have any feet !",
      },
      {
        setup: "anyone else get the feeling their being watched?",
        punchline: "nsa : they're .",
      },
      {
        setup: "what did the nsa agent say when the blizzard hit?",
        punchline: "looks like we're snowed in .",
      },
      {
        setup: "I eat the free samples at Costco for lunch every day.",
        punchline: "I'm adding 'enjoys eating out' to my dating profile",
      },
      {
        setup: "NASA finally completes plan to colonise moon.",
        punchline: "M:O:O:N",
      },
      {
        setup: "What's your favorite stereotype?",
        punchline: "Mine is the boom box.",
      },
      {
        setup: "How many babies does it take to paint a room?",
        punchline: "It depends if you have a ceiling fan.",
      },
      {
        setup: "do you know the time?",
        punchline: "no we haven't met yet !",
      },
      {
        setup: "have you heard of the new model of the german microwave?",
        punchline: "it seats twelve",
      },
      {
        setup: "My blind friend went to Home Depot.",
        punchline: "he picked up a hammer and saw",
      },
      {
        setup: "What's the difference between a child and a pizza?",
        punchline: "Pizza don't talk when its eaten",
      },
      {
        setup:
          "Has anyone said 'Julia Roberts makes me feel like I don't have enough teeth'?",
        punchline: "Because I'd like to say that.",
      },
      {
        setup: "How do you reload a cardboard gun?",
        punchline: "With paper clips.",
      },
      {
        setup: "Chemistry,",
        punchline: "either you've got it or you don't.",
      },
      {
        setup:
          "if i got a penny for everyone i've met who is as beautiful as you,",
        punchline: "i'd have all the money in the world .",
      },
      {
        setup:
          "What you call if you are charged for drinking water from a well",
        punchline: "Welfare or farewell",
      },
      {
        setup: "What do you call the hunger games in real life?",
        punchline: "Ethiopia",
      },
      {
        setup:
          "A woman kept going left and right in front of her man while he was watching the TV",
        punchline: "So he stopped her from swinging.",
      },
      {
        setup: "how do you make a hot dog stand?",
        punchline: "take away its chair .",
      },
      {
        setup: "What's the similaritie between conjoined twins and messy hair",
        punchline: "They both need a trim",
      },
      {
        setup: "What did the dog bring to party?",
        punchline: "Wooffies!",
      },
      {
        setup: "I was hungry at the abortion clinic",
        punchline: "I like mine medium rare on a metal clothes hangar",
      },
      {
        setup: "the walking dead.",
        punchline: "or better known as the running living",
      },
      {
        setup: '"Daddy, why is it dark at night?',
        punchline:
          '" It gives the ghosts and zombies a time to run around and collect little kids. Goodnight, hunny.',
      },
      {
        setup:
          "what does a fire , flood , earthquake , tornado , hurricane , and a wife have in common?",
        punchline:
          "sooner or later , one of them is probably going to get your house .",
      },
      {
        setup: "People don't like my jokes.",
        punchline:
          "People don't like my jokes, and that's fine because I'm not punny",
      },
      {
        setup: "What is skeleton? Interviewer:what is skeleton? Sardar:Sir,",
        punchline:
          "skeleton is a person who started dieting but forgot to stop it..!!!",
      },
      {
        setup: "Voting this year will be like going to the dentist.",
        punchline:
          "No one wants to do it, but we all know we should for our own good",
      },
      {
        setup: "Furniture salesperson: Do you see anything you like?",
        punchline:
          "Waldo: Actually yes this red and white couch is quite nice.",
      },
      {
        setup: "Why is the algorithms lecturer so fat?",
        punchline: "Because he always minimises the running time.",
      },
      {
        setup:
          "i used to wonder what it'd be like to read other people's minds.",
        punchline: "then i got a twitter account , and i'm over it",
      },
      {
        setup:
          "To little kid eyeing my McDonalds: thats right i can eat this any time i want.",
        punchline: "Dont ask about any of the other parts of my life please",
      },
      {
        setup:
          "For you Atlanta Ga folks Welcome to Decatur, where the men are men and so are the women.",
        punchline:
          "Welcome to Midtown, where the women are women and so are the men",
      },
      {
        setup: "what do you call somebody who is content being average sized?",
        punchline: "a happy medium .",
      },
      {
        setup: "Who delievers elephants's Christmas presents?",
        punchline: "Elephanta Claus !",
      },
      {
        setup: "WAITER: How is everything?",
        punchline:
          "ME: Soul crushing and void of meaning W: I meant your meal M: Soul crushing, void of meaning, and needs salt",
      },
      {
        setup:
          'The strangest thing happened to me on the train today. Found a book titled "How to increase your Memory Power" left behind on a seat. Now,',
        punchline: "that's irony!",
      },
      {
        setup: "That's not my carbon footprint,",
        punchline: "it's Jesus's.",
      },
      {
        setup: "Next week I'm gonna have an MRI scan.",
        punchline: "I'll finally find out if I have claustrophobia",
      },
      {
        setup: "Why are there no movie nights at an orphanage?",
        punchline: "Most movies are rated PG.",
      },
      {
        setup: "My handwriting has gotten pretty bad.",
        punchline: "I am the most illegible bachelor in my hometown",
      },
      {
        setup:
          "i found out today that french fries were weren't created in france.",
        punchline: "they were created in greece",
      },
      {
        setup: "How do you write an essay that blows people away?",
        punchline: "With lots of drafts",
      },
      {
        setup: "A priest adopts a child, what does it name the child?",
        punchline: "Ben dover",
      },
      {
        setup: "What does Speedy Gonzalez keep under his carpet?",
        punchline: "Underlay! Underlay!",
      },
      {
        setup: "if you think about all the people you didn't marry,",
        punchline:
          "you've had a positive impact on virtually every life in the world",
      },
      {
        setup:
          "what's the similarity between bill cosby and santa have in common?",
        punchline: "they both come when you're asleep .",
      },
      {
        setup: "How do you get eleven million followers?",
        punchline: "Run through Africa with a bottle of water.",
      },
      {
        setup:
          "I'm creating an app to find qualified electricians in your area.",
        punchline: "It's called wattsapp",
      },
      {
        setup: "How do you get your woman to bake a cake?",
        punchline: "You batter her.",
      },
      {
        setup:
          "dudes , how can we keep track of how long it's been since we've been on a date?",
        punchline: "i mean , women can just measure their leg hair threedots",
      },
      {
        setup: "what did the doe say when she came out of the woods?",
        punchline: "i'm never doing that for two bucks again !",
      },
      {
        setup: "why are steam trains naughty around christmas?",
        punchline: "they're hoping santa will give them a lump of coal .",
      },
      {
        setup: "the man who invented autocorrect has died.",
        punchline: "restaurant in piece",
      },
      {
        setup: "have you heard about the movie director from space?",
        punchline: "woody alien",
      },
      {
        setup: "My deaf girlfriend just told me, 'We need to talk.",
        punchline: "' That's not a good sign",
      },
      {
        setup: "Did you see the bus that hit Helen Keller",
        punchline: "Neither did she.",
      },
      {
        setup: "sorry , just got your text.",
        punchline: "are we still on for last night ?",
      },
      {
        setup:
          "An old lady at the gym told me her dad married her mom because she could catch chickens.",
        punchline:
          "Pretty sure she had a pretty firm grip on something else too",
      },
      {
        setup: "Dear neighbor who mows his yard early in the morning tomorrow,",
        punchline: "I found my bagpipes for tonight.",
      },
      {
        setup: "Did you know there were vegetarians in Medieval Europe?",
        punchline: 'More often than not, they were called "peasants"',
      },
      {
        setup: "Why couldn't Cauchy lose any weight?",
        punchline:
          "Because every time he saw a street pole he imagined two pies.",
      },
      {
        setup:
          "What do hand jobs and tying someone elses shoes have in common?",
        punchline:
          "It feel awkward at first, and some day you'll have to do it to your kids.",
      },
      {
        setup:
          "my wife said she was watching he weight i told her to get some glasses.",
        punchline: "edit : i need some too",
      },
      {
        setup:
          "i enjoy video games because they let me live out my wildest fantasies,",
        punchline: "like being assigned a task and then completing that task",
      },
      {
        setup:
          'so john cena wakes up from a coma threedots he asks the doctor " where am i?',
        punchline: `" the doctor says " icu " and john cena says " no you don't "`,
      },
      {
        setup: "i saw a craigslist ad the other day.",
        punchline: "it said looking to trade : banana for scale",
      },
      {
        setup: "What's the difference between Hitler and the mods of this sub?",
        punchline: "Even Hitler cared about the community he ran",
      },
      {
        setup: "She promised to teach me wax on, wax off.",
        punchline:
          "Only now my chest is bare, I'm frightened of candles, and pretty sure I still don't know karate",
      },
      {
        setup: "dinner party tip:",
        punchline:
          "gluten allergies can easily be treated by not telling people they are consuming gluten .",
      },
      {
        setup: "Why couldn't the anthropologist find any Lomekwian tools?",
        punchline: "They were looking in Oldowan places",
      },
      {
        setup: "Why did the introduction and the conclusion break up?",
        punchline: "They were just never on the same page...",
      },
      {
        setup:
          "I found my son trying to color with the caps of his markers still on them,",
        punchline: "I think he's artistic.",
      },
      {
        setup: "What do you call chickpeas cooked in a waffle iron?",
        punchline: "Fawaffle!",
      },
      {
        setup: "How do snowmen travel around?",
        punchline: "By iceicle !",
      },
      {
        setup: "I like veggie burgers...",
        punchline:
          "Knowing the cow was lobotomized before it died makes it taste that much better.",
      },
      {
        setup:
          'i want to open up a toupee shop . so when someone questions themselves about buying one , i can say , " toupee or not toupee?',
        punchline: 'that is the question . "',
      },
      {
        setup: "How was the bird able to pass his math test?",
        punchline: "He was winging it.",
      },
      {
        setup:
          "Me: I found this in the fridge with your name on it. Are you gonna eat it?",
        punchline: "CW: That's my stapler Me: You didn't answer my question",
      },
      {
        setup: "I want a textbook wedding.",
        punchline:
          "One that costs way too much and is of no use to me later in life",
      },
      {
        setup: "Why don't basketball cheerleaders do the splits?",
        punchline: "They stick to the floor!",
      },
      {
        setup:
          "The female praying mantis devours the male within minutes after mating,",
        punchline:
          "while the female human prefers to stretch it out over a lifetime.",
      },
      {
        setup: "what does 'B' in Benoit B.",
        punchline: "Mandelbrot stand for ?",
      },
      {
        setup: "I tried ballet,",
        punchline: "but I never got the pointe.",
      },
      {
        setup: "What comes out of a reasonable volcano?",
        punchline: "Pragma.",
      },
      {
        setup: "my proctologist gave me two thumbs up.",
        punchline: "which i did not appreciate",
      },
      {
        setup: "why can't astronauts listen to music?",
        punchline: "the beat can't drop in outer space .",
      },
      {
        setup:
          'So John cena wakes up from a coma... He asks the doctor "where am I?',
        punchline: `" The doctor says "ICU" And John cena says "no you don't"`,
      },
      {
        setup: "why did dairy queen get pregnant?",
        punchline: "threedots because burger king didn't wrap his whopper",
      },
      {
        setup:
          "Did you hear about the guy who fell in a vat at the eyeglass factory?",
        punchline: "He really made a spectacle of himself.",
      },
      {
        setup: "don't give her a fitbit for mother's day.",
        punchline: "i repeat , don't give her a fitbit for mother's day",
      },
      {
        setup: "Why wasn't Thor invited to his brother's surprise party?",
        punchline: "Odin wanted to keep it 'Loki'.",
      },
      {
        setup: "what is white and twelve inches long?",
        punchline: "nothing",
      },
      {
        setup:
          "Did you hear about the woman who used a fake name and married a renown psychologist?",
        punchline:
          "She committed Frued. Thank you, thank you, I'll be here all week.",
      },
      {
        setup: "astrology then: I seek the meaning of human life in the stars.",
        punchline:
          "astrology now: If Capricorns Were A Type Of Noodle, They Would Be Rigatoni",
      },
      {
        setup: "What is a knight's favourite fish?",
        punchline: "A swordfish!",
      },
      {
        setup: "what did batman tell robin before robin got in the car?",
        punchline: '" hey robin get in the car " !',
      },
      {
        setup: "fun thing to do:",
        punchline: `before leaving someone's house , ask them if you can take a roll of toilet paper " to go "`,
      },
      {
        setup:
          "If you took your large intestine and stretched it out in a straight line it would be very hard to get it back in you after that.",
        punchline: "So tangly",
      },
      {
        setup:
          "my catholic grandmother told me i had to give something up for lent.",
        punchline: "i told her i'd give up lent",
      },
      {
        setup: "how do you say thanksgiving in native american?",
        punchline: "last supper",
      },
      {
        setup: "i just got a new universal remote wow!",
        punchline: "this changes everything threedots",
      },
      {
        setup: "What's the difference between a dog and a marine biologist?",
        punchline: "One wags it's tail, while the other tags a whale",
      },
      {
        setup: "reddit is like the dentist.",
        punchline: "no matter what you're doing , it's wrong",
      },
      {
        setup: "Need hospital etiquette advice.",
        punchline:
          "How long should you wait after they pull the plug to ask if you can use the socket to charge your phone?",
      },
      {
        setup: "i'm really bad at making at fences oops,",
        punchline: "wrong place for this post",
      },
      {
        setup: "What do you get when you kiss a canary?",
        punchline:
          "Chirpes. It can't be tweeted because it's a canarial disease.",
      },
      {
        setup:
          "I was playing guitar and someone asked if I could play Wonderwall.",
        punchline: "I said maybe",
      },
      {
        setup: "Dark humor is like fortnite players...",
        punchline: "They never get old.",
      },
      {
        setup: "Drake started from the bottom.",
        punchline: "Of Darwin's evolution chart",
      },
      {
        setup:
          "My Ex Wife Still Misses me, BUT HER AIM IS GETTING BETTER, HER AIM IS GETTING BETTER!",
        punchline:
          "You see, it's funny cause marriage is terrible. Edit: Joaige",
      },
      {
        setup: "we need to look at how the world really works,",
        punchline: "not just accept the way we are told it works .",
      },
      {
        setup: "Did you hear about the man who opened a yacht showroom?",
        punchline: "Sales went through the roof.",
      },
      {
        setup: "Why did the hen win a Wild West duel between it and a Peacock?",
        punchline: "Hen shot first.",
      },
      {
        setup: "Man I really hate calculus.",
        punchline: "It just derives me crazy",
      },
      {
        setup: "did you hear about the word that's changed in the dictionary?",
        punchline: "it means to make or become different .",
      },
      {
        setup:
          "you can lose weight if you don't eat foods that start with capital letters.",
        punchline: "even faster if you live in germany !",
      },
      {
        setup:
          "What did the conductor do when half of the cello section called in sick a week before a major concert?",
        punchline: "He was forced to resort to excessive violins.",
      },
      {
        setup: "Why do babies never write poetry?",
        punchline: "They eat all the pencils.",
      },
      {
        setup: 'doctor : " good news you passed your hearing test!',
        punchline: '" patient : " huh "',
      },
      {
        setup: "What would a cow write in its private log book?",
        punchline: "Dear dairy diary....",
      },
      {
        setup: "Will Smith got lost in the snow",
        punchline: "They found him by following the Fresh Prints",
      },
      {
        setup: "How did the woman feel after her legs were amputated?",
        punchline: "Defeeted",
      },
      {
        setup: "what is the gender of iron man?",
        punchline: "fe male",
      },
      {
        setup: "Does the carpet match the drapes?",
        punchline: "Nope, I've got hardwood.",
      },
      {
        setup: "how many women priest are there?",
        punchline: "nun .",
      },
      {
        setup: "how is there not an std clinic called,",
        punchline: '" clap on clap off " ?',
      },
      {
        setup: "hard work never killed anyone,",
        punchline: "but why take the chance ?",
      },
      {
        setup: "i found my first grey pubic hair today.",
        punchline: "i can accept getting old , but it was in my big mac",
      },
      {
        setup: "Is Rick Moranis dead?",
        punchline: "or just his career",
      },
      {
        setup: "every day is the first day of the rest of your life.",
        punchline: "so i live like a newborn , sleepy and confused",
      },
      {
        setup: "Give a man a fish, he can eat for a day.",
        punchline: `Give a man another fish, "Hey man where's that fish I gave you Monday? YOU ATE IT?! IT WAS A PET!!"`,
      },
      {
        setup: "what did the astronaut from aa say in space?",
        punchline: '" houston , i have a problem . "',
      },
      {
        setup:
          "i don't understand why my coworkers always complain when i microwave my favorite meal:",
        punchline: "curry salmon stuffed with burnt popcorn .",
      },
      {
        setup: "What has eighteen legs and fetches a ball?",
        punchline: "The Philadelphia Beagles!",
      },
      {
        setup: "grey matter what's grey and comes in quarts?",
        punchline: "an elephant .",
      },
      {
        setup: "I Decided To Learn How To Write Clickbait Titles.",
        punchline: "What I Learned Will Amaze You",
      },
      {
        setup:
          "I date men whom have their life paths laid out firmly and don't waver.",
        punchline:
          "Yes, their paths are Psycho and Socio, but consistency is admirable",
      },
      {
        setup: "i haven't spoken to my wife in three weeks.",
        punchline: "she told me not to interrupt her",
      },
      {
        setup: "what did the bad plant say to the good plant?",
        punchline: "i've turned over a new leaf .",
      },
      {
        setup: "Me: Can I have a quickie?",
        punchline: `Waitress: Sir, it's pronounced "quiche".`,
      },
      {
        setup: "what do you call an underwater masochist?",
        punchline: "a submarine !",
      },
      {
        setup: "What do frogs order at a fast food chain?",
        punchline: "French flies Mcribbit Chicken leg",
      },
      {
        setup: "My friend told me he has developed a lung disease.",
        punchline: "I told him to explain it to me asbestos he can",
      },
      {
        setup: "What could have saved Kobe Bryant?",
        punchline: "The Up soundtrack",
      },
      {
        setup:
          "what do you do if a cow is in the middle of the road you're driving on?",
        punchline: "steer clear",
      },
      {
        setup: "Why is a dance like a bowl of cereal?",
        punchline: "They are both more enjoyable with dates!",
      },
      {
        setup: "What do you call a Kiwi with one leg?",
        punchline: "Not even bro.",
      },
      {
        setup: "What's the difference between a goat and a kid?",
        punchline: "My neighbour isn't unknowingly raising two of my goats.",
      },
      {
        setup:
          "Sometimes when I'm singing a song a get an urge to skip the chorus.",
        punchline: "But I always refrain",
      },
      {
        setup: "what burns longer , a red or a green candle?",
        punchline: "neither , they both burn shorter .",
      },
      {
        setup: "What did Snape say at Alan Rickmans funeral?",
        punchline: "Nothing.",
      },
      {
        setup: 'As my wife gave birth all the doctors yelled, "Push!',
        punchline: '" I was convinced it was a Pull door.',
      },
      {
        setup:
          "A spider jumped on my wife which made her stumble backwards and fall over her bag. Oh how I laughed!",
        punchline: "Tweet posted from the guest bedroom.",
      },
      {
        setup:
          "i'm not sure what this guy shaking a cup of change at people wants.",
        punchline: "he must just be bragging that he has change",
      },
      {
        setup:
          "What's the difference from a Jewish film director and a Regular film director?",
        punchline: "The latter doens't exist",
      },
      {
        setup: "remember,",
        punchline:
          "when someone claims to be a girl threedots he could be a guy in real life .",
      },
      {
        setup: "I was at the store yesterday and I saw a lady drop her steak",
        punchline: "I guess it became ground beef",
      },
      {
        setup: "Hickory hickory dock.",
        punchline:
          "The mouse ran up the clock The clock struck one But the rest got away with minor injuries",
      },
      {
        setup: "I bought a Chris Brown's greatest hits album.",
        punchline: "It was just a bunch of Rihanna songs",
      },
      {
        setup: "Why are there so many Smiths in the phone book?",
        punchline: "Because they all have phones!",
      },
      {
        setup: "what do monica lewinsky and a vending machine have in common?",
        punchline: "both say please insert bill .",
      },
      {
        setup: "I'd brag about my pride.",
        punchline: "But I'd be lion",
      },
      {
        setup: "Shout out to vegetarians for never having ant problems.",
        punchline:
          "All ant scouts find is broccoli crumbs and despair, and who wants to feed on that",
      },
      {
        setup: "I've got Alzheimer's.",
        punchline: "but atleast I don't have Alzheimer's",
      },
      {
        setup:
          "A colon in a sentence can make a huge difference For example: Johnny ate his own lunch after school.",
        punchline: "Johnny ate his own colon after school",
      },
      {
        setup:
          "donkey kong , king kong , and a smart blonde fight on top of the empire state building . who wins?",
        punchline: "none of them , they don't exist !",
      },
      {
        setup: "What does Mr Miyagi do to relax?",
        punchline: "Wax off",
      },
      {
        setup: "When does a dyslexic person know they've bought the wrong SUV?",
        punchline: "When they're in Denali.",
      },
      {
        setup: "you know,",
        punchline: "sometimes bad things happen to exactly the right people .",
      },
      {
        setup: "an old russian wisdom:",
        punchline:
          "tell me who your friends are , and i'll tell you what you'll be charged with .",
      },
      {
        setup: "why are vegans so salty?",
        punchline: "to hide the fact that their food has no flavor .",
      },
      {
        setup: "if at first you don't succeed,",
        punchline: "skydiving isn't for you .",
      },
      {
        setup: "the friend zone.",
        punchline:
          "it's like being turned down for a job , then they call you a week later complaining about the person they hired",
      },
      {
        setup: "do know who the ultimate crossfitter was?",
        punchline: "jesus .",
      },
      {
        setup:
          "But let's get real here guys I mean who exactly are we kidding?",
        punchline:
          "A husband controls his wife in much the same manner as a barometer controls the weather.",
      },
      {
        setup: "My Aunt Tifa makes the best donuts...",
        punchline: "They're so good...you'll extreme.",
      },
      {
        setup: "Women's deodorant: Spring Breeze, Lilac, Gentle Sunshine.",
        punchline:
          "Men's deodorant: Sport, Mountain, Forest Fire, Rage, Fistfight, Childhood Angst",
      },
      {
        setup: "We never made a single joke on BTS..",
        punchline: "Because we all straight people wouldn't get it..",
      },
      {
        setup:
          "what do you award to someone who comments in a thread from a month ago?",
        punchline: "reddit old",
      },
      {
        setup: "What do you call a potato wearing glasses?",
        punchline: "A SpecTater.",
      },
      {
        setup: "I was writing a paper on my grandfather.",
        punchline: "But had to stop because he was moving so much",
      },
      {
        setup: "I painted my wall black",
        punchline: "Thanks automod.",
      },
      {
        setup: "to err is human,",
        punchline: "to arrr is pirate !",
      },
      {
        setup: "What do you call a row of people lifting mozzarella?",
        punchline: "A cheesy pick up line...",
      },
      {
        setup: 'what " s the difference between tuna and chicken?',
        punchline: "a shower",
      },
      {
        setup: "my password is elephant.",
        punchline: "it may not be the strongest but i never forget",
      },
      {
        setup: "did snoop dogg really change his name,",
        punchline: "or is snoop lion ?",
      },
      {
        setup: "What many don't know,",
        punchline:
          '"Riverdance" was invented while waiting in line at the ladies toilet.',
      },
      {
        setup: "What do Taylor Swift and Avada Kedavra have in common?",
        punchline: "They'll leave you breathless or with a nasty scar.",
      },
      {
        setup: "Chris Brown's greatest hits",
        punchline: "Ft. Rihanna",
      },
      {
        setup:
          "nuance is cancelled. ur either good or bad. if ur good but then u say something bad,",
        punchline: "then ur bad now n therefore cancelled",
      },
      {
        setup: "q : why didn't noah go fishing?",
        punchline: "a : he only had two worms !",
      },
      {
        setup: "first date on the first date with girls we play jenga,",
        punchline: "show her my pull out game is strong .",
      },
      {
        setup: "why did the farmer take a milk bath?",
        punchline: "because he's too tall for a milk shower .",
      },
      {
        setup: "i'm pretty great with money.",
        punchline:
          "folks keep calling me and telling me my accounts are outstanding",
      },
      {
        setup: "why is a fish easy to weigh?",
        punchline: "because it has its own scales !",
      },
      {
        setup: "Apparently you could fold the new IPhone now",
        punchline: "Granted, you cant use it afterwards but you could fold it",
      },
      {
        setup:
          "What did the receptionist at the Sperm Bank say as the patients were leaving?",
        punchline: "Thanks for coming.",
      },
      {
        setup: "she died doing what she loved:",
        punchline: "looking at her phone while crossing the street",
      },
      {
        setup: "Have you ever heard of Skrillex?",
        punchline:
          "Ah forget it... I was gonna make a Dubstep joke, but I'll just drop it",
      },
      {
        setup: "life like potato threedots only have one,",
        punchline: "then soldier come and take .",
      },
      {
        setup: "you know why you shouldn't eat spaghetti late at night?",
        punchline: "because it'll keep you up pasta you bedtime .",
      },
      {
        setup: "Why are German ovens better than ours?",
        punchline: "Theirs actually solved problems.",
      },
      {
        setup: "what's the difference between americans and ice cream?",
        punchline: "ice cream fits in a tub .",
      },
      {
        setup: "Did you hear about the pessimist who hates sausage?",
        punchline: "They say he fears the wurst",
      },
      {
        setup:
          "Of course your milkshake brings the boys to the yard. What boy doesn't love milkshakes?",
        punchline: "If your asparagus brought em, then I'd be impressed.",
      },
      {
        setup: "I sharpened all my kitchen knives today.",
        punchline:
          "Now I can't help but slice everything as if I'm in an infomercial",
      },
      {
        setup: "Why did Mario lose a life?",
        punchline: "He stubbed his MiyamoToe. ...I'll see my way out.",
      },
      {
        setup: "if you love something , set it free.",
        punchline: "if it returns , it probably can't pay its student loans",
      },
      {
        setup: "a good date ends with dinner.",
        punchline: "an excellent date ends with breakfast",
      },
      {
        setup: "What do you call a crushed angle?",
        punchline: "A rektangle.",
      },
      {
        setup:
          "q : what do you call a loaf of bread when you cut off both ends?",
        punchline: "a : endless bread !",
      },
      {
        setup: "Just picked up a Where's Waldo audiobook:",
        punchline:
          '"Not Waldo, not Waldo, not Waldo, not Waldo, not Waldo, not Waldo, not Waldo, not Waldo"',
      },
      {
        setup: "Some people say that you should let sleeping dogs lie.",
        punchline: "But I believe that all animals should tell the truth",
      },
      {
        setup: "what do you do if an elephant breaks his big toe?",
        punchline: "call a big toe truck .",
      },
      {
        setup:
          "did you hear the library at the university of alabama burned down this morning?",
        punchline:
          "all three books were destroyed . one of them wasn't even colored in yet .",
      },
      {
        setup: "My favorite thing on a dark night is shooting stars.",
        punchline: "I love Hollywood.",
      },
      {
        setup: "Why do people say tunafish, rather than just tuna?",
        punchline: "Is that to differentiate from the tunacow and tunagiraffe",
      },
      {
        setup: "have you heard the joke about the flying sandwich?",
        punchline: "nope . neither have i .",
      },
      {
        setup: "When is the best time to run a marathon?",
        punchline: "During Lent. That's when you fast.",
      },
      {
        setup:
          "That new Madeleine McCann documentary on Netflix was great and all...",
        punchline: "It just felt like there was something still missing...",
      },
      {
        setup: "relationship status:",
        punchline:
          "just kissed my cat and he got up and moved to the other end of the couch .",
      },
      {
        setup: "What do you get when you remove the Y from analysis.",
        punchline: "Alabama",
      },
      {
        setup:
          "What do Buddhists eat to help keep themselves balanced both physically and spiritually?",
        punchline: "Cottage chi",
      },
      {
        setup: "Lebron's life is like one big compass.",
        punchline:
          "He went South, His hairline went North, his dad went East and his mom went Delonte West",
      },
      {
        setup: "The miserly squirrel never found a mate,",
        punchline: "because he insisted on a prenutshell agreement.",
      },
      {
        setup: "What's red, white, and wheeled?",
        punchline: "Stephen Hawking falling down a flight of stairs.",
      },
      {
        setup:
          "One I made up..... What do you call a cross between a dog and a turtle?",
        punchline:
          "A cross. The animals around it have no effect on its name duh.",
      },
      {
        setup:
          "I was going to ask a Jewish girl to marry me so i asked to meet her father to get permission",
        punchline: "She went in the house and came back with an urn",
      },
      {
        setup: "why does dr dre make headphones?",
        punchline: "beats me .",
      },
      {
        setup: "what gets wet when it dries.",
        punchline: "a towel",
      },
      {
        setup:
          "What do Yoshitada Minami and J. Robert Oppenheimer have in common?",
        punchline: "They both invented rice cookers.",
      },
      {
        setup: "What is Cthulu's favorite pizza?",
        punchline: "deep dish",
      },
      {
        setup: "Why are fish so gullible?",
        punchline: "They fall for things hook line and sinker!",
      },
      {
        setup: "What's Stephen hawking's favourite food?",
        punchline: "Shoulder...",
      },
      {
        setup: "How much Squidwards does it take to fix a lightbulb?",
        punchline: "zero, because none of them knows how to",
      },
      {
        setup: "How does a banana farmer hook up with a person?",
        punchline: `He asks, "You want my extra banana? It's free."`,
      },
      {
        setup: "Unvaccinated kids are like memes",
        punchline: "They die in about a week or so.",
      },
      {
        setup: "How is an elephant like a wristwatch?",
        punchline: "They both come in quartz.",
      },
      {
        setup:
          "What do you call a boring meme about some internet drama that you don't care about?",
        punchline: "Dramameme.",
      },
      {
        setup: "My favorite thing about Reddit..",
        punchline:
          "...is how it already knows your gonna like your own comment or post, so it does it for you.",
      },
      {
        setup: "Having emo hair is the best",
        punchline: "You dont need a hairdresser, it cuts itself!",
      },
      {
        setup: "Last night my blind date asked me if I had any kids.",
        punchline: "I almost told her about the six in my basement.",
      },
      {
        setup: "whats the best place to drive to in iowa?",
        punchline:
          "the middle . that way , you're always driving out of iowa .",
      },
      {
        setup: "some people won't try bacon for religious reasons.",
        punchline: "i won't try religion for bacon reasons",
      },
      {
        setup: "A wise man once said that no joke is better than a bad joke.",
        punchline: "Exactly.",
      },
      {
        setup: "Most people want the year to go out with a bang",
        punchline: "But for Californians it's going out with a blaze",
      },
      {
        setup: "Men are like copiers.",
        punchline: "You need them for reproduction but that's about it",
      },
      {
        setup: "waiter , waiter , what's wrong with this fish?",
        punchline: "waiter : long time , no sea sir .",
      },
      {
        setup:
          "last week i ran out of toilet paper and only had a dollar so i bought a pack of gum at cvs.",
        punchline: "i haven't run out of receipt yet",
      },
      {
        setup: "Favourite books",
        punchline: `Do you know the name of my favourite book? "George Floyd's BREATHTAKING adventures".`,
      },
      {
        setup: "How does the Pope get around New York City?",
        punchline: "Mass Transit!",
      },
      {
        setup: "i have a very frustrated pet at home.",
        punchline: "its a turtle that loves to chase cars",
      },
      {
        setup: "what's the main difference between a man and a woman?",
        punchline:
          "it's what comes to mind when they think of the word facial .",
      },
      {
        setup:
          "what four letter word starts with f ends in k and if you can't get it you have to use your hands or fingers threedots?",
        punchline: "a fork",
      },
      {
        setup: "They organized a lookalike competition in China.",
        punchline: "Everybody won!",
      },
      {
        setup:
          "If you know nothing about constellations at least learn Ursa Minor",
        punchline: "...that's the bear minimum.",
      },
      {
        setup:
          "What would Ashley Tisdale have to do to become a boxing champion?",
        punchline: "Bop bop bop, bop to the top",
      },
      {
        setup: `being poor a man complains to his wife saying , " we're so poor we can't even afford punchlines to our jokes!`,
        punchline: '" and she says threedots',
      },
      {
        setup: "why do people with no arms have difficulty remembering?",
        punchline: "because they can't put their finger on it .",
      },
      {
        setup: "i finally read to the end of the dictionary today.",
        punchline: "it turns out the zebra did it for me",
      },
      {
        setup:
          "I would like to thank the kind stranger I met on the bus this morning for teaching me the meaning of the word 'abundance'.",
        punchline: "It means a lot",
      },
      {
        setup: "When my ex beat me it left me with some bad vibes.",
        punchline: "My new boyfriend really hits different tho.",
      },
      {
        setup: "The TV show Hoarders, on a larger scale",
        punchline: "The nation of India",
      },
      {
        setup: "what is christopher reeves ' favorite band?",
        punchline: "the talking heads",
      },
      {
        setup: "My girlfriend told me to stop singing Oasis.",
        punchline: "I said maybe",
      },
      {
        setup:
          "When your kids are little you're a superhero. When they're teens you're a super villain. After that,",
        punchline: "your only power is invisibility.",
      },
      {
        setup: "My friend broke his leg couple of months ago",
        punchline: "No he seriously broke his leg",
      },
      {
        setup: "Renewing public sector is like moving a graveyard.",
        punchline: "You won't get much help from those already there",
      },
      {
        setup: "How do you call Kanye West's pizza?",
        punchline: "Cheezy Jeezy.",
      },
      {
        setup: "canadians like to brag about getting all four seasons:",
        punchline: "winter almost winter after winter not winter",
      },
      {
        setup: "if at first you don't succeed,",
        punchline: "then skydiving probably isn't for you .",
      },
      {
        setup: "Musicians don't use symbolism",
        punchline: "They use cymbalism",
      },
      {
        setup: "let us not judge a man based on the color of his skin,",
        punchline: "but by which character he picks in super smash bros .",
      },
      {
        setup: "I'm not Madagascar,",
        punchline: "I'm just disappointedgascar",
      },
      {
        setup: "What's the fastest game in the world?",
        punchline: "Pass the Parcel in a Belfast Pub.",
      },
      {
        setup: "if you love someone , set them free.",
        punchline:
          "when they come back , because they will , make sure you are extremely happy with someone better looking",
      },
      {
        setup: "What's the best lake to go motorboating?",
        punchline: "Lake Titicaca",
      },
      {
        setup: "I asked an alien if they let their women drive the spaceships.",
        punchline: `He said "Yes if it's on autopilot"`,
      },
      {
        setup: "What's an educated hole in the wall?",
        punchline: "A wisecrack.",
      },
      {
        setup: "What did the man who frequents the internet do with a book?",
        punchline: "He Reddit.",
      },
      {
        setup: "about tasty steaks.",
        punchline:
          "you knowing the art of making a steak is a rare medium well done",
      },
      {
        setup: "after filling up my gas tank this morning before work,",
        punchline: "i realized that i didn't want to eat for the",
      },
      {
        setup: `next time you're considering wearing a fedora just think " what would jesus do?`,
        punchline: `" because jesus wouldn't wear a fedora .`,
      },
      {
        setup: "the snooze button:",
        punchline:
          "because your first act of the day should be procrastination .",
      },
      {
        setup: "how is today monday?",
        punchline: "it was friday only a few hours ago threedots",
      },
      {
        setup: "thought i could put dolphin in my fish pie.",
        punchline: "until i noticed i was using all porpoise flour",
      },
      {
        setup: "what did the disabled transformer say?",
        punchline: "Auto Mods roll out.",
      },
      {
        setup:
          "What's the difference between the Queen of England and computer cable?",
        punchline: "One's a British WASP, the other is a USB.",
      },
      {
        setup: "What city will Leo Dicaprio never visit?",
        punchline: "Osaka.",
      },
      {
        setup: "what do you call someone with a successful life?",
        punchline: "certainly not me .",
      },
      {
        setup: "Does this bus stop at the river?",
        punchline: "If it doesn't there'll be a very big splash.",
      },
      {
        setup: "What do you call someone with no arms?",
        punchline: "Disarmed.",
      },
      {
        setup: "The Bangles are getting their own cooking show.",
        punchline: "Wok Like an Egyptian",
      },
      {
        setup:
          "There's a highway to hell. There's only a stairway to heaven. So a car ride downhill or an arduous climb up. Anyway,",
        punchline: "welcome to the baptism.",
      },
      {
        setup: "knock,",
        punchline:
          "knock . who's there ? hawaii . hawaii who ? i'm fine thank you hawaii you ?",
      },
      {
        setup: "what sock do you put on last?",
        punchline: "the one that's left .",
      },
      {
        setup: "Who is the drummer for the Mexican Beatles?",
        punchline: "Gringo Starr",
      },
      {
        setup:
          "This year my dad was Santa and I asked Santa I wanted a little sister for Christmas",
        punchline: "I'm going to be a a big sister and a mother!",
      },
      {
        setup: "I think money attracts the females you want,",
        punchline: "struggle attracts the woman you need.",
      },
      {
        setup: "I plan on living forever.",
        punchline: "So far, so good.",
      },
      {
        setup:
          "I tried giving a gentle reminder to my kids about cleaning their rooms,",
        punchline: "but a megaphone works much better.",
      },
      {
        setup:
          "Bollywood What's the reason Bollywood Cast parties are awkward?",
        punchline: "They think Cast is spelled with an e.",
      },
      {
        setup: "What rhymes with computer?",
        punchline: "No it doesn't...",
      },
      {
        setup: "Marriage is like a hand of cards.",
        punchline:
          "You start off with two hearts and a diamond and end up wishing for clubs and a spade",
      },
      {
        setup: "Don't hate the PLAYA.",
        punchline: "hate the Spanish word for beach",
      },
      {
        setup: "I'm tired of being told to remove my card rapidly.",
        punchline:
          "Starting a new ATM for people who wanna remove their card at a more chill pace",
      },
      {
        setup: "What did Casper say to his girlfriend?",
        punchline: "I love you, boo!!",
      },
      {
        setup: "What is the most ironic name for a vegan?",
        punchline: "Hunter.",
      },
      {
        setup: "My dad once told me I would make a great mime.",
        punchline: "I was speechless",
      },
      {
        setup: "Chuck Norris smells what the Rock is cooking.",
        punchline: "because the Rock is Chuck Norris' personal chef",
      },
      {
        setup: "Went to a skipping competition I didn't really want to,",
        punchline: "but I got roped in",
      },
      {
        setup: "my head and i are not on speaking terms this morning.",
        punchline: "i suddenly know what it's like to be a man",
      },
      {
        setup:
          "I had a dream where I was in a fight with Jason Bourne, Will Hunting, and Private Ryan.",
        punchline: "I'm finally battling my Damons",
      },
      {
        setup: "q : why couldn't the shoes go out and play?",
        punchline: "a : they were all tied up .",
      },
      {
        setup: "waiter what is this stuff?",
        punchline:
          "that's bean salad sir . i know what it's been but what is it now",
      },
      {
        setup: "Ladies when I say I got balls of steel",
        punchline: "It doesn't mean you got to have an iron grip.",
      },
      {
        setup: "Why is the show called stranger things ?",
        punchline: "Cause Lucas father was still with the family",
      },
      {
        setup:
          "New evidence has been found outside the Pistorius home that completely acquits him of his girlfriend's murder.",
        punchline: "Footprints",
      },
      {
        setup: "Why did the twins fear co ordinate geometry?",
        punchline: "Because there were more than one planes",
      },
      {
        setup: "I have a photographer's memory Or is it photographic?",
        punchline: "I always forget.",
      },
      {
        setup:
          "Bob Ross and Mr. Rogers fight for nicest person ever. Who wins?",
        punchline: "They both share the trophy",
      },
      {
        setup: `my grandfather always said , " don't watch your money , watch your health.`,
        punchline:
          '" so one day while i was watching my health , my grandfather stole my money',
      },
      {
        setup:
          "I got hit on the top of my head by a Japanese car part while walking during a storm this morning...",
        punchline: "It was raining Datsun cogs...",
      },
      {
        setup: `wife just changed her facebook status to " it's complicated.`,
        punchline: '" better go see what she wants',
      },
      {
        setup: "How did Paul McCartney get Linda pregnant?",
        punchline: "C Moon",
      },
      {
        setup: "What's a priest's favourite musical chord?",
        punchline: "B Minor.",
      },
      {
        setup: "LEAVE THIS SUBREDDIT.",
        punchline: "That is all,",
      },
      {
        setup:
          "What is it called when a large piece of foliage is the same on both sides?",
        punchline: "Symmetree.",
      },
      {
        setup: "on a scale of north korea to america,",
        punchline: "how free are you tonight ?",
      },
      {
        setup: "where does iron man live?",
        punchline: "iron know .",
      },
      {
        setup:
          "In the recent interview, Messi holds goats and says he is a normal player.",
        punchline:
          "Imagine the words Salah would say holding those goats: My daily workout?",
      },
      {
        setup:
          "I was flirting with this teenager on the internet... ...after a while,",
        punchline:
          "she tells me she's an undercover cop. How cool is that for someone her age?",
      },
      {
        setup: "What did the doughnut say to the cop?",
        punchline: "Don't glaze me, bro",
      },
      {
        setup: "Alsation: How did you find the fleas?",
        punchline: "Beagle: I didn't! They found me!",
      },
      {
        setup: "I went on business trip to Africa",
        punchline: "but I only saw monkeys",
      },
      {
        setup:
          "What do you call a neighborhood inhabited by a lot of maids and dishwashers?",
        punchline: "A scrubdivision",
      },
      {
        setup: "I recently found out that they are reviving Full House.",
        punchline:
          "The show is called Fuller House, but Bob according to Bob Sagat, its called Filler House",
      },
      {
        setup: "Why did the Louvre tour guide work for pennies?",
        punchline: "Because this docent makes any cents.",
      },
      {
        setup: "i'm going to a costume party as jesus.",
        punchline: "what are some good jesus party quotes i can use ?",
      },
      {
        setup: "The doc asked me if I reduced the cigarettes that I smoke.",
        punchline: `"Yes," I replied. "That's pretty much how it works..."`,
      },
      {
        setup: "Where do snowmen dance?",
        punchline: "At the snowball!",
      },
      {
        setup: "How does a conceptual artist change a light bulb?",
        punchline: "He calls it a work of art.",
      },
      {
        setup: "I heard that my priest was in Israel and Jordan last week",
        punchline: "Poor boys, they just wanted to sing in the choir",
      },
      {
        setup: "what bait do you use to catch a space fish?",
        punchline: "a worm hole",
      },
      {
        setup: "why can't clocks keep secrets?",
        punchline: "because , time will always tell .",
      },
      {
        setup: "There was a new case of Coronavirus today",
        punchline: "Just another one on the Tab",
      },
      {
        setup: "It's sad how Wile E.",
        punchline:
          "Coyote is remembered for his violence, and not for his brilliantly realistic paintings of tunnels",
      },
      {
        setup: "if someone sees you accidentally bite into plastic fruit,",
        punchline: "commit . don't show weakness . eat all of it",
      },
      {
        setup: "A skink and a skunk had a baby what did they call it?",
        punchline: "Bustamante. After the grandfather.",
      },
      {
        setup: "The four stages of matter for Germans",
        punchline: "Solid, liquid, gas and ashes",
      },
      {
        setup: "It was odd seeing pecan logs at the grocery store.",
        punchline:
          "because I usually don't get the logs until after I eat the pecans",
      },
      {
        setup: "What does the English teacher say to calm his baby?",
        punchline: "There, they're, their, it'll be okay",
      },
      {
        setup: "warning : this film may contain nudity.",
        punchline: "either it does or it doesn't , don't waste my time",
      },
      {
        setup:
          "A man came back from the fruit and veg shop without buying anything. The trip was fruitless. edit:",
        punchline: "wording",
      },
      {
        setup: "Showerthought:",
        punchline: "We should make an online dating site called eBae.",
      },
      {
        setup: "Fun fact about suicidal thoughts",
        punchline: "It can get you a pilot job in the middle east",
      },
      {
        setup: `an old teacher asked her student threedots " if i say , ' i am beautiful , ' which tense is that?`,
        punchline: '" the student replied , " it is obviously past . "',
      },
      {
        setup: "Beethoven must've hated his music.",
        punchline:
          "Sure he spent a lifetime composing, but so far he's spent centuries decomposing",
      },
      {
        setup: "prove that lightning isn't wizards fighting.",
        punchline: "you can't",
      },
      {
        setup: "if you watch Titanic from d back;",
        punchline:
          "it's about dead people resurrecting from the sea, pulling up a ship fixing it and sailing to England",
      },
      {
        setup: "If this sub was a high school dance what would it be missing?",
        punchline: "The punch line.",
      },
      {
        setup: "What did the spider say to the fly?",
        punchline: "We're getting married do you want to come to the webbing",
      },
      {
        setup: "If Valentine's Day is for couples, what day is for single men?",
        punchline: "Palm Sunday.",
      },
      {
        setup: "punctuation can really change a sentence.",
        punchline: `for example , " let's eat kids " becomes " let's eat punctuation "`,
      },
      {
        setup: "I've never owned a telescope.",
        punchline: "But it's something I'm thinking of looking into",
      },
      {
        setup: "What did the French man say when he tripped down the stairs?",
        punchline: '"Eiffel." corny',
      },
      {
        setup: "when do you stop at green , and go at red?",
        punchline: "when eating watermelon",
      },
      {
        setup: "after every snowstorm,",
        punchline:
          "animals must spend a few brief moments wonderimg if nature has claimed back the world and the humans have finaly gone",
      },
      {
        setup: "doctor , doctor!",
        punchline:
          "i feel like a deck of cards just sit down and i'll deal with you later",
      },
      {
        setup: "Social Life Status:",
        punchline:
          "My friends are balloons with faces drawn on them. Stuart. My best friend. Popped two days ago.",
      },
      {
        setup:
          'a frenchman is buying a bread stick and the cashier asks threedots " are you okay carrying this loaf?',
        punchline: '" to which he replies " baguette " .',
      },
      {
        setup: "What kind of music does an inspired Latin fish listen to?",
        punchline: "Carp E.D.M. Credit to my friend for this one.",
      },
      {
        setup: "what does a flying rabbit has on his back?",
        punchline: "an eagle",
      },
      {
        setup: "tifu by buying a cheap speaker system whoops,",
        punchline: "wrong sub",
      },
      {
        setup: "when people start praying before a meal,",
        punchline:
          "i close my eyes and imagine how far i could throw a potato if i really put my heart into it .",
      },
      {
        setup: '" i gave him the what for ! " " what for?',
        punchline: `" " because he deserved it , that's what for ! "`,
      },
      {
        setup: "What did the heatsink say to the CPU?",
        punchline: `"I'm a huge fan!"`,
      },
      {
        setup: "Three French cats were sailing.",
        punchline: "There was a hole in the boat and un deux trois quatre cinq",
      },
      {
        setup: "What's the difference between CNN and Al Jazeera?",
        punchline:
          "CNN shows the missiles taking off and Al Jazeera shows them landing.",
      },
      {
        setup:
          "For Father's Day I got my dad a bunch of connectors for copper pipe.",
        punchline: "I thought it was a fitting gift",
      },
      {
        setup: "how do you make a sea lion?",
        punchline: "you remove an electron from a seal !",
      },
      {
        setup: "On the Red Carpet",
        punchline: `Reporter: "Who are you wearing?" Buffalo Bill: "I'm so glad you asked."`,
      },
      {
        setup: "i just saw someone by themselves not looking at a phone.",
        punchline: "hope they're ok",
      },
      {
        setup: "I thought my watch ran out of battery power.",
        punchline: "It scared me for a second",
      },
      {
        setup: "i have a friend who is a jehovah's witness.",
        punchline:
          "he tried to tell me a knock knock joke and got all pissed off when i ignored him",
      },
      {
        setup: `"I'm sorry I could never do that for you,`,
        punchline:
          '" said the cat sulking away after catching me on the internet looking at pics of cats in space.',
      },
      {
        setup: "what has six eyes but cannot see?",
        punchline:
          "three men in a house with dirty dishes in the sink , laundry that needs to be folded and kids that need a bath",
      },
      {
        setup: "if you're not wearing the shirt you slept in,",
        punchline: "you're doing sunday wrong .",
      },
      {
        setup: "enough is enough!",
        punchline: "no like seriously they're the same word .",
      },
      {
        setup: "on thanksgiving , how does miley cyrus stuff her bird?",
        punchline: "you don't want to know .",
      },
      {
        setup: "mom : clean up ur room!",
        punchline:
          "we're having guests over for dinner me : sorry , i didnt realize we were having dinner in my room",
      },
      {
        setup:
          "My children always cry during dinner, and it kind of spoils the mood.",
        punchline:
          "The meat tastes best fresh off the bone though, so I can't really complain.",
      },
      {
        setup:
          "A man jaywalked and got the entire left side of his body ran over.",
        punchline: "He was all right",
      },
      {
        setup: "A rabbit's favourite Christmas song?",
        punchline: "'Lettuce with a gladsome mind'",
      },
      {
        setup: "What musical instrument can be found in nearly every Bathroom?",
        punchline: "... ... A tuba toothpaste.",
      },
      {
        setup: "The only b word you should call a woman is beautiful. B!",
        punchline: "tches love to be called beautiful.",
      },
      {
        setup:
          "Since xxxtentacion was a rapper what is his death classified as?",
        punchline: "Natural Causes or On the Job Injury?",
      },
      {
        setup: "before an army officer can get married,",
        punchline: "they need to know the rules of engagement .",
      },
      {
        setup: "When doesn't a telephone work underwater?",
        punchline: "When it's wringing wet!",
      },
      {
        setup:
          "My girlfriend broke up with me because I have a large obsession with The Monkees.",
        punchline: "At first I didn't believe her, but then I saw her face.",
      },
      {
        setup: "how do you find the pc user in the coffee shop?",
        punchline: "follow the power cord .",
      },
      {
        setup:
          "What do you call it when you're walking through a school hallway and can't get through because it's so crowded?",
        punchline: "Human traffic.",
      },
      {
        setup: "my best friend just ask me to be her maid of honor.",
        punchline: "what did i ever do to her ?",
      },
      {
        setup: "We should make a way to comment",
        punchline:
          "Make a post with the link of a post you want to comment on and you can make a comment!",
      },
      {
        setup: "Did you ever blow bubbles when you were a kid?",
        punchline: "Well I hear he's back in town. Source: The Amazing Jeffery",
      },
      {
        setup: "I love campfire smoke so much.",
        punchline: "it brings tears to my eyes",
      },
      {
        setup:
          "remember before the smartphone when you had to take your laptop into the bathroom with you?",
        punchline: "god , it's like we were cavemen .",
      },
      {
        setup: "Today as a Random Act of Kindness,",
        punchline: "I wore a really tight sweater to work.",
      },
      {
        setup: "Today I decided to study abroad.",
        punchline: "Or maybe two",
      },
      {
        setup: "Sorry, ladies;",
        punchline:
          "I've never had a period. Can't relate. Had a semicolon once, after being hit by a bus, so I feel like that was pretty close.",
      },
      {
        setup: "with a calendar,",
        punchline: "your days are numbered .",
      },
      {
        setup:
          "two pancakes walk in the desert . one of them tells the other one:",
        punchline: '" your jam fell off . "',
      },
      {
        setup: "I take my wife out everywhere.",
        punchline: "except that she keeps coming back",
      },
      {
        setup: "I didn't think wearing orthopedic shoes would help",
        punchline: "But I stand corrected",
      },
      {
        setup: "What is the definision of mixed feelings?",
        punchline:
          "When your wife says that you have the largest in your street.",
      },
      {
        setup: "I got an email telling me that it was vegan month.",
        punchline: "I felt bad putting the message in spam",
      },
      {
        setup:
          "if i had a nickel for everytime i was asked for threedots threedots change,",
        punchline: "i still wouldn't give it to the homeless guy",
      },
      {
        setup:
          "Doctor: I'm going to listen to your lungs so just breathe normal.",
        punchline: "Me: Well now you've made THAT nearly impossible",
      },
      {
        setup: "I am the boss of me.",
        punchline: "And my wife is my boss's boss",
      },
      {
        setup: "Super productive day,",
        punchline:
          "I took down all of my neighbor's outdoor Christmas decorations.",
      },
      {
        setup: "What's the best way to increase the size of your bank balance?",
        punchline: "Look at it through a magnifying glass.",
      },
      {
        setup: "What street in France do reindeer live on?",
        punchline: "Rue Dolph",
      },
      {
        setup: "What did the guitar and banjo name their daughter?",
        punchline: "Amanda Lynn",
      },
      {
        setup: "how does james bond sleep?",
        punchline: "around .",
      },
      {
        setup: "Whatever happened to silk underwear?",
        punchline: "A: Fell through the cracks.",
      },
      {
        setup: "If only my dog could speak...",
        punchline: "I'd be in jail by now.",
      },
      {
        setup: "Why was Sir Lancelot too tired to jump over the moat?",
        punchline: "He didn't get a good knight's leap. Wakka wakka!",
      },
      {
        setup: "What did Joss say on the last day of shooting the Avengers?",
        punchline: "Whedon",
      },
      {
        setup: "new headphones model about to hit stores.",
        punchline: "its called beats by chris brown",
      },
      {
        setup: "Friends are like motorcycles.",
        punchline: "'Cause I wish I had a motorcycle",
      },
      {
        setup: "Why do blondes give more head in spring?",
        punchline: "They've heard that one swallow doesn't make a summer.",
      },
      {
        setup: "I would like to buy a vowel.",
        punchline: "But they don't take SNAP",
      },
      {
        setup: "The race between, rabbit, turtle and a male human is decide by",
        punchline: "The one who 'cums' first.",
      },
      {
        setup: "Relationship status:",
        punchline: "binoculars",
      },
      {
        setup: "okay ready?",
        punchline:
          "what if ancient egyptians put cats on everything because they totally saw the future and they knew what the internet was about",
      },
      {
        setup: "My day was going good",
        punchline: "But then I woke up",
      },
      {
        setup:
          "What did the angel say when he saw God make the element Phosphorus?",
        punchline: "It's a match made in Heaven!",
      },
      {
        setup:
          "Last night me and my girlfriend watched three DVD movies back to back.",
        punchline: "Luckily I was the one facing the TV.",
      },
      {
        setup:
          "I had a bowl of Cap'n Crunch cereal for the first time in a long time last weekend.",
        punchline: "The roof of my mouth should be healed in a few days",
      },
      {
        setup:
          "What's the difference between a bad coffee in Switzerland and a bad coffee in Italy?",
        punchline:
          'When you drink a bad coffee in Switzerland you say, "Merci!".',
      },
      {
        setup: "sorry i can't pay my rent this month,",
        punchline: "i bought an apple at the airport .",
      },
      {
        setup: "how do you tell a good joke on reddit?",
        punchline: "wash it up over and over again until you get gold !",
      },
      {
        setup: "That's great about your engagement,",
        punchline:
          "promotion and new car. I grabbed the EXACT amount of hangers I needed to put away laundry. Samsies!",
      },
      {
        setup: "why the animale go to the store?",
        punchline: '"chill" with friends',
      },
      {
        setup: "What's a ghost's favorite type of car?",
        punchline: "A Booghati",
      },
      {
        setup: "Life is like a sandwich...",
        punchline: "A woman creates it for you",
      },
      {
        setup: "what do you get if you cross a wireless with a hairdresser?",
        punchline: "radio waves !",
      },
      {
        setup: "After learning about hieroglyphics,",
        punchline: "it makes you realize that Egyptians invented the emoji.",
      },
      {
        setup:
          "What did the butcher say when he handed his customer an empty pack of hotdogs on halloween?",
        punchline: "Happy halloweenie",
      },
      {
        setup: "Why Do Philosophers Have Such Good Teeth?",
        punchline: "Because they philos all the time!",
      },
      {
        setup: "if these walls could talk,",
        punchline:
          "i bet it would sound like someone was trapped in the wall and we'd all freak out pretty bad .",
      },
      {
        setup: "How can you beat Minecraft without owning the game?",
        punchline: "Name ur kid Minecraft",
      },
      {
        setup: "I saw a snail driving in a car with a big s on it.",
        punchline: "It was amazing to see that escargot",
      },
      {
        setup: "What do you call the ghost of a reindeer that loves you?",
        punchline: "Caribou",
      },
      {
        setup: "i try to teach my mom something new every day,",
        punchline: "because you're supposed to learn from your mistakes",
      },
      {
        setup:
          "there are smart men , handsome men , rich men , sexy men and sweet men and then there is the combination of all.",
        punchline: 'we call that one a " unicorn "',
      },
      {
        setup: "Why was the painter sprinting down the street?",
        punchline: "Because his paint was running.",
      },
      {
        setup: "What do you call a lion shaped bathroom sponge?",
        punchline: "Lufasa",
      },
      {
        setup: "What's the difference between me and my therapist?",
        punchline: "The space between the e and the r",
      },
      {
        setup: "It's not defacated...",
        punchline: "...it's hearingimpareddercated",
      },
      {
        setup: "How many kids do you think Wolverine has?",
        punchline:
          "Because a vasectomy would heal in seconds and he doesn't look like he'd wear a rubber or pull out.",
      },
      {
        setup: "if you're ever feeling down,",
        punchline: "remember that you're unique just like everyone else",
      },
      {
        setup: "Why do rabbits make good mathematicians?",
        punchline: "Because they're constantly multiplying!",
      },
      {
        setup: "One of my biggest fears is that before I die,",
        punchline:
          "spiders will evolve the ability to coordinate their legs and run like horses.",
      },
      {
        setup: "Don't judge women by kilos,",
        punchline: "and you won't be judged by centimeters.",
      },
      {
        setup:
          "If I was a video game character, the 'B' button would activate my special move:",
        punchline: "Avoiding conversations.",
      },
      {
        setup: `The portrait fell down from the wall, And struck the young man's head. "A striking likeness!`,
        punchline: '" was just about all, The rueful punster said.',
      },
      {
        setup: '"what do we want?" "faster Internet!',
        punchline: '" "when do we want it?". Loading...',
      },
      {
        setup: "What did the ancient Romans yell on the golf course?",
        punchline: '"IV!"',
      },
      {
        setup: "I love rock and roll so put another dime in the juke box baby.",
        punchline: "then add ninety more cents to play one song",
      },
      {
        setup: "I told my girlfriend I wanted to try the orca in bed tonoght.",
        punchline: "I wanted to see how long I can last Tilikum",
      },
      {
        setup: "Don't worry Jennifer Lawrence.",
        punchline: "Every icloud has a silver linings",
      },
      {
        setup: "As a child I was absolutely terrified of weather forecasters.",
        punchline: "until I realised they weren't to scale",
      },
      {
        setup: "When fish play football who is the captain?",
        punchline: "The team's kipper !",
      },
      {
        setup: "Playing Scrabble is like talking to women.",
        punchline:
          "You spend the whole time looking at the rack trying to form words",
      },
      {
        setup: "Whats the differnt between J. Epstein and a Schoolpsychologist",
        punchline: "Jeffrey does really love kids",
      },
      {
        setup: "What do you call a place with lots of water?",
        punchline: "Africant",
      },
      {
        setup: "ME: Man,",
        punchline:
          "Nosferatu is a good film HIPSTER: I preferred the original M: Original? What original? H: Nosfera One.",
      },
      {
        setup: "I was thinking of running a marathon.",
        punchline:
          "But i decided it would be too hard to close the roads and get water for everyone.",
      },
      {
        setup: "what is a baby elephant after he is five weeks old?",
        punchline: "six weeks old !",
      },
      {
        setup: "let me make this simple,",
        punchline: "i want to be invited but i don't want to go .",
      },
      {
        setup: "Welcome to AlzheimersAware.co.uk. Forgot your password?",
        punchline: "Of course you did.",
      },
      {
        setup: "did you hear about the worlds largest broom?",
        punchline: "it's really sweeping the nation",
      },
      {
        setup: "i found a stray cat today . sadly,",
        punchline:
          "my dad is allergic to them so i had to put him down . at least i still have the cat for comfort .",
      },
      {
        setup: "what does monica lewinsky say to call her dog over?",
        punchline: '" come , spot ! "',
      },
      {
        setup: "Q: What do you call a laughing motorcycle?",
        punchline: "A: A Yamahahaha",
      },
      {
        setup: "What do Badgers and Gynecologists have in common?",
        punchline: "they both like to root around in your cellar",
      },
      {
        setup: "What do you call a Jamaican who likes spaghetti?",
        punchline: "A Pastafarian.",
      },
      {
        setup: "Why was Noah a great businessman?",
        punchline:
          "He floated his stock while everyone else was in liquidation.",
      },
      {
        setup: "I'm not crazy,",
        punchline: "my reality is just prettier than yours.",
      },
      {
        setup: "you know why i love hiking?",
        punchline: "it is all about the in tents action .",
      },
      {
        setup: "Why does Michael Scott hate Hamlet?",
        punchline: "Toby or not Toby",
      },
      {
        setup: "Why can you never trust a clumsy barista?",
        punchline: "Because she's always spilling the beans!",
      },
      {
        setup: "Happy Labour Day!",
        punchline:
          "Even if you don't have today off like US, we have U to thank for this holiday.",
      },
      {
        setup: "q : what kind of socks do you find in your backyard?",
        punchline: "a : garden hose .",
      },
      {
        setup: "what does a guy with no friends be for halloween?",
        punchline: "depressed",
      },
      {
        setup:
          '" why buy expensive fireworks when you can make your own with ordinary household chemicals?',
        punchline: '" i said , and the other patients in the er agreed .',
      },
      {
        setup: "it's fun to yell CHEESE!",
        punchline:
          "at a group of girls and watch them switch to their Facebook Poses",
      },
      {
        setup: "Where did little Anne go after the explosion?",
        punchline: "All over the place.",
      },
      {
        setup: "i don't always add and multiply,",
        punchline: "just sum times",
      },
      {
        setup: "you know what doesn't cry?",
        punchline: "birth control",
      },
      {
        setup: "i went to see my doctor to get my prostate checked.",
        punchline: "he gave me the thumbs up",
      },
      {
        setup: "When are the hiest's coming out?",
        punchline: "THEY ARE NOT!",
      },
      {
        setup: "What do rodents say when they play bingo?",
        punchline: "'Eyes down for a full mouse' !",
      },
      {
        setup:
          "i just saw a pizza delivery guy get in a terrible accident . i feel so bad . someone's just sitting around,",
        punchline: "wondering where their pizza is .",
      },
      {
        setup: "what does jeb bush have in common with a threesome?",
        punchline: "a lot of people think three bushes is one bush too many .",
      },
      {
        setup: 'I am writing my first Buddhist musical, "Hello Dalai.',
        punchline: 'Lama"',
      },
      {
        setup: "What wer the first rice krispie treat makers?",
        punchline: "Fat Man and Little Boy",
      },
      {
        setup: "Jesus Christ!",
        punchline:
          "I forgot to buy dog food last night and now my dogs are playing a Sarah McLachlan album and googling humane society.",
      },
      {
        setup:
          "What did the doctor say to the patient who wanted to do his own surgery?",
        punchline: '"Suture self!"',
      },
      {
        setup: "if weird al is so popular now they should call him normal al.",
        punchline: "thats what i say on it",
      },
      {
        setup: "did u hear about the crow that landed a job?",
        punchline:
          "he works in a caw center. he's winging it for now but it might take off",
      },
      {
        setup: "Are babies like tamagotchis?",
        punchline:
          "Like, will my friend take care of it if I forget it at her house",
      },
      {
        setup: "what did pink panther say when he stepped on ant?",
        punchline: "nothing , pink panther doesn't talk !",
      },
      {
        setup: "if an apple a day keeps the doctor away what does an onion do?",
        punchline: "keeps everyone away .",
      },
      {
        setup:
          "Dirty Dancing is my favorite movie about a girl who cannot dance at all,",
        punchline:
          "but wins a dance competition because her partner has a great mullet",
      },
      {
        setup:
          "why i dislike this sub : there's not enough cheese and bacon on it.",
        punchline: "i think i'll go to a different place for lunch next time",
      },
      {
        setup: "pokemon go servers are like my life right now.",
        punchline: "up and down and disappointing anyone who knows what it is",
      },
      {
        setup: "I've got a job defusing landmines.",
        punchline: "It's difficult, but hopefully soon I'll find my feet",
      },
      {
        setup:
          "I was feeling bad about the future today, but then I installed the new version of Office...",
        punchline: "It improved my outlook.",
      },
      {
        setup: "What's the tastiest part of a floppy disk?",
        punchline: "The cookie!",
      },
      {
        setup: "How do you like your eggs in the morning",
        punchline: "Fried or fertilized?",
      },
      {
        setup: "If I cook an autistic chicken",
        punchline: "Can I call it a special recipe",
      },
      {
        setup: "have you guys seen the petrified forrest?",
        punchline: "those trees are scared !",
      },
      {
        setup: "my favourite haiku space is limited in a haiku,",
        punchline: "so it's hard to finish what you",
      },
      {
        setup: "Not all that glitters is gold.",
        punchline: "Take, for instance, glitter",
      },
      {
        setup: 'an old man went underwear shopping . " boxers or briefs?',
        punchline: '" asked the clerk . " depends . "',
      },
      {
        setup: "What did the rich pigeon call the poor pigeon?",
        punchline: "A pheasant.",
      },
      {
        setup:
          "No matter what amazing things you accomplish or how fantastic you are,",
        punchline: "a cat will always think it is better than you.",
      },
      {
        setup: "What do you call an aardvark in a frying pan?",
        punchline: "A lardvark!",
      },
      {
        setup: "What would Vincent Van Gogh be if he was a sheep?",
        punchline: "Lamb Gogh",
      },
      {
        setup: "seek respect , not attention.",
        punchline: "it lasts longer",
      },
      {
        setup: "Have you ever got hit by frozen rain before?",
        punchline: "It hurts like hail.",
      },
      {
        setup: "how did the hipster drown?",
        punchline: "by swimming in the main stream .",
      },
      {
        setup: "Chuck Norris joke cause it's been a long time.",
        punchline:
          "Chuck Norris destroyed the periodic table because he only recognizes the element of surprise",
      },
      {
        setup: "Never Judge the Beauty Of a Girl By Her Profile Picture.",
        punchline: "Judge it By the Photos She is Tagged in",
      },
      {
        setup: "What do dolphins like to listen to?",
        punchline: "Podcasts.",
      },
      {
        setup:
          "What does a former CIA agent who leaked classified information and the city of Boston have in common?",
        punchline: "They're both snowed in.",
      },
      {
        setup: "what do you call a man without a beard?",
        punchline: "a woman .",
      },
      {
        setup: "I think my grandpa was an electrician...",
        punchline:
          "Because I found this helmet with two lightning bolts on the side of it in his attic.",
      },
      {
        setup: "I found a stray dog with some puppies. I fed the puppies",
        punchline: "to the mom.",
      },
      {
        setup: 'the " oops,',
        punchline: `wrong hole " excuse doesn't work when she catches you with her best friend .`,
      },
      {
        setup: "They say god dosn't give people they can't handle.",
        punchline: "Except cancer",
      },
      {
        setup:
          "one cool thing about marriage is that when you hate each other,",
        punchline:
          "the marriage keeps you together until you like each other again .",
      },
      {
        setup: "q : why didn't the little girl want to leave nursery school?",
        punchline: "a : she wanted to be a nurse .",
      },
      {
        setup:
          "what does person with alzheimer's call what are you wearing today?",
        punchline: "what am i wearing today",
      },
      {
        setup: "how do mathematicians become engineers?",
        punchline: "you just gotta apply yourself .",
      },
      {
        setup: "That one about the three helium atoms is pretty funny.",
        punchline: "HeHeHe",
      },
      {
        setup: "does anyone know any jokes about buttons?",
        punchline: "topic .",
      },
      {
        setup:
          "What would Kendrick Lamar be called if he was an English teacher?",
        punchline: "Kendrick Grammar",
      },
      {
        setup: `i've never been put in the " friend " zone,`,
        punchline: `but i have been put in the " please don't tell my friend's " zone .`,
      },
      {
        setup: "some girls act like heroes but",
        punchline: '"er" is silent',
      },
      {
        setup:
          "I've run over seven Koalas and one platypus with my car today and I haven't even left the city yet.",
        punchline: "Australia's dangerous like that",
      },
      {
        setup: "If sea turtles eat plastic",
        punchline: "How many of them do we need to clean the ocean!",
      },
      {
        setup:
          "What did the newsletter say to the other newsletter when he asked for help?",
        punchline: "Bro sure!",
      },
      {
        setup: "Why do people with OCD make bad lovers?",
        punchline:
          "Because once they turn their partner on they have to turn them off again, then repeat that three times.",
      },
      {
        setup: "To whom do agnostics pray?",
        punchline: "To whom it may concern.",
      },
      {
        setup: "That rapper who died filming a clip was actually a pioneer",
        punchline: "I'd never heard of a rap song with such a drop",
      },
      {
        setup: "a new study shows dolphins have great memory.",
        punchline: 'memories include " swam in water " and " ate "',
      },
      {
        setup: "I got what you want baby",
        punchline: "five and a half inches of love.",
      },
      {
        setup: "Q: What does a cat sleep on?",
        punchline: "A: A caterpillow.",
      },
      {
        setup: "What happens when the smog rises in Los Angeles...?",
        punchline: ". . . . UCLA.",
      },
      {
        setup: "My boyfriend just sent me a txt:",
        punchline:
          "'I think I want to see other people.' My reply was, 'You better look out the window.'",
      },
      {
        setup: "What do a subtraction expert and a virgin have in common.",
        punchline: "Neither of which can get sum!",
      },
      {
        setup: "My dad fought in World War II.",
        punchline:
          "I just received an email confirming my order of a maroon cardigan sweater",
      },
      {
        setup: 'A photon both raises his hand and shouts "Goodbye!',
        punchline: `" It's a wave and a parting call.`,
      },
      {
        setup: "customer : i didn't order this.",
        punchline: "waiter : i know but your meal tastes worse",
      },
      {
        setup: "Why did the poor man sell yeast?",
        punchline: "To raise some dough.",
      },
      {
        setup: "I changed my major from being an actuary.",
        punchline: "I just couldn't handle the risk",
      },
      {
        setup: "Never argue with a woman when she's tired.",
        punchline: "or when she's rested",
      },
      {
        setup:
          "Me: Excuse me, where are your nails that twist? Worker: You mean screws? Me: I don't know, I'm not a nail scientist.",
        punchline: "Worker",
      },
      {
        setup:
          "Bread is not emotionally mature enough to have threesomes When you spread your nuts all over one slice,",
        punchline: "the other gets jelly.",
      },
      {
        setup:
          "what did the man say who couldn't add the same number to itself?",
        punchline: "i can't even threedots",
      },
      {
        setup: "even if there is nothing to laugh about,",
        punchline: "laugh on credit .",
      },
      {
        setup:
          "The fact that they call it the Food Pyramid and not Food Triangle implies it has at least two other sides.",
        punchline: "So maybe this much taffy is OK",
      },
      {
        setup: "met someone on craigslist,",
        punchline: "guess i'm dating a grill now .",
      },
      {
        setup: "they say you learn alot from your first relationship ya!",
        punchline: "that's why i'm not having a second",
      },
      {
        setup: "Q: What's the difference between a violist and a dressmaker?",
        punchline: "A: A dressmaker tucks up frills.",
      },
      {
        setup: "Most boots are made for walkin'.",
        punchline: "Chuck Norris' boots ain't that merciful",
      },
      {
        setup:
          "They should make fortune cookies with more obtainable fortunes: You will vacuum the living room.",
        punchline: "You will run into the coffee table",
      },
      {
        setup: "The miserly squirrel never found a mate,",
        punchline: "because he insisted on aprenutshell agreement.",
      },
      {
        setup: "Why do molluscs only think of themselves?",
        punchline: "Because they're shellfish",
      },
      {
        setup: "What do you get when a chicken lays an egg on top of a barn?",
        punchline: "An eggroll !",
      },
      {
        setup: "The British Pound?",
        punchline: "You mean the British Ounce.",
      },
      {
        setup: "on the other hand,",
        punchline: "you have five fingers .",
      },
      {
        setup:
          "barking dog at the back door wanting in and your wife's yelling at the front wanting in . which one do you let in?",
        punchline: "the dog , once he's in , he shuts up !",
      },
      {
        setup: "what did the sick fish say when he got sick?",
        punchline: `" i've cod a cold . "`,
      },
      {
        setup: "How do you take a screenshot of a picture of a circumcision?",
        punchline: "Using the snipping tool",
      },
      {
        setup: "What do you call Christopher Walken when he is sitting?",
        punchline: "Christopher Sitten",
      },
      {
        setup:
          "why was the horse happy to come home after being released from the hospital?",
        punchline: "because of his stable condition .",
      },
      {
        setup: "Whenever I watch a home invasion thriller,",
        punchline:
          "I'm mostly terrified by how I'll never be able to afford to own a home.",
      },
      {
        setup: "If you don't have anything nice to say,",
        punchline: "say it sarcastically.",
      },
      {
        setup:
          "some folks will spend the weekend having fun and enjoying themselves.",
        punchline: 'we call these people " single "',
      },
      {
        setup: "Why are art contests so disappointing?",
        punchline: "They always end in a draw",
      },
      {
        setup: "When I heard that my toaster wasn't water resistant.",
        punchline: "I was shocked",
      },
      {
        setup: '" sir , you cannot fish here!',
        punchline: `" " don't worry , i'm just teaching my worm to swim . "`,
      },
      {
        setup: "How do we not know what women want yet?",
        punchline: "There are tons of conflicting lists all over the internet.",
      },
      {
        setup: "whats the difference between taylor swift and adele?",
        punchline: "about fifty pounds",
      },
      {
        setup: "inflation:",
        punchline: "being broke with a lot of money in your pocket .",
      },
      {
        setup: "the generation of today are so allergic to everything,",
        punchline:
          "future wars will be fought by throwing bags of peanuts and cat hair at each other .",
      },
      {
        setup: "Why did the parachutist die during the eclipse ?",
        punchline: "The cops were shooting to the Sun.",
      },
      {
        setup: "What is the warmest part about winter?",
        punchline: "Hyperthermia",
      },
      {
        setup: "What's a programmer's least favorite wind instrument?",
        punchline: "The OBOE.",
      },
      {
        setup: "You know who will probably take the gold in the luge?",
        punchline: "The biggest luger.",
      },
      {
        setup: "How do you call a pesron, that doesn't read words right?",
        punchline: "You. You read ''Person'' wrong.",
      },
      {
        setup:
          "I went to a fortune teller and he told me a lot of money was coming my way.",
        punchline:
          "I walked out really excited, then I got hit by a Securicor van",
      },
      {
        setup: "how can you tell an old person from a young person?",
        punchline:
          "an old person can sing and brush their teeth at the same time .",
      },
      {
        setup: "The shooting ranges might be closed",
        punchline: "But the schools are not",
      },
      {
        setup: "As a child, I was forced to walk the plank...",
        punchline: "We couldn't afford a dog...",
      },
      {
        setup:
          "i went to the hairdresser and she asked how i'd like my hair cut.",
        punchline: "in silence",
      },
      {
        setup: "The darkest colour",
        punchline: "Yeah let's see what you'll do now",
      },
      {
        setup: "I love everybody. Even you,",
        punchline:
          "insecure person reading this hoping someone loves you ... even you.",
      },
      {
        setup: "What is a wolf's favourite dance move?",
        punchline: "The Shuffle ... pack of wolves.",
      },
      {
        setup: "what do you get when you cross a pig with a billy goat?",
        punchline: "a crashing bore .",
      },
      {
        setup: "what can an elephant make that no other animal can make?",
        punchline: "baby elephants .",
      },
      {
        setup: "what did adam say when he broke up with eve?",
        punchline: "i'm turning over a new leaf .",
      },
      {
        setup: "Texting.",
        punchline:
          "because men didn't have a hard enough time understanding women before so we had to take away the ability to convey tone",
      },
      {
        setup: "Titanium is a most amorous metal.",
        punchline: "When it gets hot, it'll combine with anything",
      },
      {
        setup: "I call the toilet at work Mrs.",
        punchline: "Star Trek, because I just Shatner",
      },
      {
        setup: "Before this goes any further,",
        punchline:
          "it's important that I know your position on foreign films with subtitles.",
      },
      {
        setup: "Life is like a Rubik's cube...",
        punchline: "I hate thinking about the colored faces.",
      },
      {
        setup: "taught a man how to buy fish.",
        punchline: "so much easier",
      },
      {
        setup:
          "Instead of a happy ending the masseuse gave me an indie movie ending.",
        punchline:
          "She stopped suddenly at a random point and left everything unresolved",
      },
      {
        setup: "rearrange the letters n g g i e r to make it a word",
        punchline: "ginger",
      },
      {
        setup: "Why did James die when he was arrested ?",
        punchline: "It was a cardiac arrest.",
      },
      {
        setup: "Eating a rock is actually good for you.",
        punchline: "It's full of minerals!",
      },
      {
        setup: "who makes a million dollars a day?",
        punchline: "someone who works in a mint .",
      },
      {
        setup: "i've removed swim with dolphins from my bucket list.",
        punchline:
          "mainly cos i can't swim and drowning with dolphins doesn't have quite the same appeal",
      },
      {
        setup:
          "If SCUBA stands for Self Contained Underwater Breathing Apparatus, then what does TUBA stand for?",
        punchline: "Terrible Underwater Breathing Apparatus",
      },
      {
        setup: "my sister went on a crash diet.",
        punchline: "is that why she looks a wreck ?",
      },
      {
        setup: "What do you call a laughing mayonnaise?",
        punchline: "lmayo ahh",
      },
      {
        setup: "interviewer : why did you leave your previous job?",
        punchline: "me : because once they fire you they won't let you stay .",
      },
      {
        setup: "I asked the waitress for African food",
        punchline: "She came back with an empty plate",
      },
      {
        setup: "My buddy is awesome at grilling steaks.",
        punchline: "They are all very well done",
      },
      {
        setup: "What was found on the walls of Aushwitz?",
        punchline: "Resijew",
      },
      {
        setup: "I used to work for Goodyear, but I had to quit.",
        punchline: "I got too tired",
      },
      {
        setup: "I went to buy a ticket to the United Arab Emirates...",
        punchline:
          'and when the clerk offered me a great deal, I said to him "Do buy!"',
      },
      {
        setup:
          "My friend told me that recycling is good for the environment Not on Reddit, apparently.",
        punchline: "I got downvoted a lot",
      },
      {
        setup: "What do you get from a forgetful cow?",
        punchline: "Milk of Amnesia.",
      },
      {
        setup:
          "What do you call it when a really large number marries a small number?",
        punchline: "A Ranged Marriage",
      },
      {
        setup: "why did sally drop her ice cream?",
        punchline: "because a semi truck hit her .",
      },
      {
        setup: "Where do astronauts leave their spaceships?",
        punchline: "At parking meteors.",
      },
      {
        setup: "what's the richest kind of air?",
        punchline: "a millionaire .",
      },
      {
        setup:
          "I'm worried about my friend My friend has just be diagnosed as a Polaroid Schizophrenic.",
        punchline: "It developed quickly",
      },
      {
        setup: "why did the comedian go to doctor?",
        punchline: "because the audience gave him the clap",
      },
      {
        setup: "So I tried to tell a friend of mine an Isis joke.",
        punchline: "but it was poorly executed",
      },
      {
        setup: "What does a virus call a cluster of stars and gas?",
        punchline: "Nebola",
      },
      {
        setup: "What do algebra and relationships have in common",
        punchline: "When you look at the x, you wonder y",
      },
      {
        setup: "PitbullPhobia:",
        punchline: "An extreme or irrational fear of singing alone.",
      },
      {
        setup: "what do you call an original joke on this subreddit?",
        punchline: "rare .",
      },
      {
        setup: "We all are thinking about the same thing",
        punchline: "He technically did his part.",
      },
      {
        setup: "Why is a raven like a writing desk?",
        punchline:
          "Because they both drove Edgar Allen Poe straight into the grave.",
      },
      {
        setup: "Apparently school's out Monday in the US from hurricane Irma",
        punchline: "I always thought the date was a national holiday",
      },
      {
        setup: "Why did the baby crawl out the blender",
        punchline: "It was being blended",
      },
      {
        setup: "I live in quite a pretentious area.",
        punchline: "Even the ducks demand butter with their bread",
      },
      {
        setup:
          "If storks bring babies, what kind of bird doesn't bring any babies?",
        punchline: "A swollow.",
      },
      {
        setup:
          "Girl asked me to netflix and chill, but I download all my movies illegally.",
        punchline: "So I was like na, more like pirate and booty",
      },
      {
        setup: "why was the pilot jealous of the chef?",
        punchline: "because of his ground thyme .",
      },
      {
        setup: "why does the swimming pool get laid every night?",
        punchline: "because he makes all the ladies wet .",
      },
      {
        setup: "Every girl is single",
        punchline: "until I walk into the room.",
      },
      {
        setup:
          "The cat puked all over the bath mat so I just tossed it into the trash can.",
        punchline: "Then I put the bath mat in the washer",
      },
      {
        setup: 'whenever someone says " you know who you are,',
        punchline: `" i always wonder if it's me and i don't realize it .`,
      },
      {
        setup: "have you ever eaten a salad,",
        punchline: "then had a chickpea on your face ?",
      },
      {
        setup: "Here comes my big moment.",
        punchline: "MOMENT",
      },
      {
        setup: "the wind just blew a napkin off my table and down the street.",
        punchline: "that one's on you , earth",
      },
      {
        setup: "What's the definition of a good tax accountant?",
        punchline: "Someone who has a loophole named after him.",
      },
      {
        setup:
          "what involves a man and two women , and doesn't even last a minute?",
        punchline: "a ronda rousey fight .",
      },
      {
        setup: "aliens do indeed exist.",
        punchline:
          "they just know better than to visit a planet that chuck norris is on",
      },
      {
        setup: "how did the truck get his girlfriend?",
        punchline: "pickup lines",
      },
      {
        setup: "Who's the biggest player in the Hundred Acre Wood?",
        punchline: "Eeyore, he's always chasing that tail.",
      },
      {
        setup: "Why do bees stay in their hive during Winter?",
        punchline: "Swarm.",
      },
      {
        setup: "What did the pencil say to the sharpener?",
        punchline: "Stop going in circles and get to the point.",
      },
      {
        setup:
          "Doc, I can't stop singing the 'Green Green Grass of Home'. He said: 'That sounds like Tom Jones syndrome'. 'Is it common?",
        punchline: "'I asked. 'It's not unusual' he replied.",
      },
      {
        setup: "What's the most popular type of car in Turkey?",
        punchline: "Coupe",
      },
      {
        setup: "What does ABC stand for?",
        punchline: "American dyslexia association.",
      },
      {
        setup: "did you hear the one about the deaf kid?",
        punchline: "neither did he .",
      },
      {
        setup: "What do you call a protein that has anger management issues?",
        punchline: "Amino acid!",
      },
      {
        setup: "Why was the Scandinavian atheist warm?",
        punchline: "He had Thor doubt.",
      },
      {
        setup: "It might look like I'm doing nothing,",
        punchline: "but at the cellular level I'm quite busy.",
      },
      {
        setup: "My uncle once got a free ride in a chopper",
        punchline: "Saddly he never told me amything about IT....",
      },
      {
        setup: '" may i have my surgery badge , scout master?',
        punchline: `" " um , there's no such thing . " " there was no such thing as a duck squirrel til now . badge me ! "`,
      },
      {
        setup: "How did Jesus pay for our sins?",
        punchline:
          "How did Jesus pay for our sins? Cash or credit? No, He used praypal",
      },
      {
        setup:
          "true friends don't judge each other threedots they judge other people,",
        punchline: "together .",
      },
      {
        setup:
          "I'm sick and tired of people knocking on my door asking for donations.",
        punchline:
          "Had a woman from the sperm bank stop by. Man, did I give her a mouthful.",
      },
      {
        setup:
          "met a cute guy at the gym we like all the same movies and he loved my shoes.",
        punchline:
          "we have a movie date tonight and he's bringing his boyfriend",
      },
      {
        setup: "my brother got sent to prison for something he didn't do.",
        punchline: "he didn't wear gloves",
      },
      {
        setup: "Which side of a cheetah has the most spots?",
        punchline: "The outside!",
      },
      {
        setup: "My astronaut girlfriend has dumped me...",
        punchline: "She said she needs space.",
      },
      {
        setup: "when i said ' you can't buy my love.",
        punchline: "' i meant with your salary",
      },
      {
        setup: "i told my wife i'd like to go travelling.",
        punchline: "she sent me to the supermarket for eggs",
      },
      {
        setup:
          "I really wanted my kid to be a kid so I gave birth directly into the ball pit at Chuck E.",
        punchline: "Cheese's",
      },
      {
        setup: "I don't believe in star signs but that's me.",
        punchline: "typical capricorn",
      },
      {
        setup:
          "Love that show where they lure loan officers into a house with mending,",
        punchline: "To Patch a Creditor.",
      },
      {
        setup: "Did you know there is going to be a sequel to Lala Land?",
        punchline: "It's going to be called Poland",
      },
      {
        setup: "What's India's most popular dating service?",
        punchline: "Connect the Dots.",
      },
      {
        setup: "If you get angry, just take deep breaths and count to ten.",
        punchline: "Unless you're angry about oxygen and numbers",
      },
      {
        setup: "Why did the plant say after being watered?",
        punchline: `"I'm not hungry exactly, but I could still use a light snack".`,
      },
      {
        setup: "how do you get a one armed man out of a tree?",
        punchline: "wave to him",
      },
      {
        setup:
          "Survival of the Fittest Women in the New Zealand wilderness survives by drinking her own breast milk.",
        punchline: "Your turn Bear Grylls",
      },
      {
        setup: "What's the difference between the mods and autism.",
        punchline: "Nothing",
      },
      {
        setup:
          "had a fight last night with the wife , she threw a lettuce at me!",
        punchline: "that's just the tip of the iceberg .",
      },
      {
        setup:
          'Spanish joke Guy asks his friend "Como se escribe nariz en ingles?',
        punchline: '" "No se"',
      },
      {
        setup: "Genetically modified organism",
        punchline: "Applies to both types of vegetables",
      },
      {
        setup: "boss : you spend a lot of time on your phone!",
        punchline:
          "me : you spend too much time watching me . don't you have work to do ?",
      },
      {
        setup: "What is the difference between male suicide and this post?",
        punchline: "No one care about either of them.",
      },
      {
        setup:
          "i finally figured out why your sister is not a ballet dancer threedots because every time she does a split,",
        punchline: "she sticks to the floor .",
      },
      {
        setup: "where do post go when they die in reddit?",
        punchline: "everywhere else .",
      },
      {
        setup:
          "When I was in Paris, I got up early to get some food. They had this huge mushroom buffet. Portabella, shiitake;",
        punchline: "Breakfast of champignons",
      },
      {
        setup: "If mummies are from egypt,",
        punchline: "then where are daddies from?",
      },
      {
        setup: "i always try not to judge people.",
        punchline: "which is probably why i lost my job as a judge !",
      },
      {
        setup:
          'pants coworker : " do you wear the same pair of pants every day?',
        punchline: '" me : " no , i just have fifty shades of grey . "',
      },
      {
        setup:
          "I don't know why everyone's complaining about chip card readers.",
        punchline: "I have bad credit",
      },
      {
        setup: "My wife told me to look at things thru her point of view..",
        punchline: "So I went and looked out the kitchen window",
      },
      {
        setup: "How does James Bond prefer his women?",
        punchline: "Shaven, not furred.",
      },
      {
        setup: "Where do lightbulbs die?",
        punchline: "Offswitch.",
      },
      {
        setup: "why is depressed clothing so convenient?",
        punchline: "it hangs itself",
      },
      {
        setup: "How does a hacker speak with bread?",
        punchline: "He uses wheat speak.",
      },
      {
        setup: "Q.What do me and a mirror have in common?",
        punchline: "A.When we see your face we both crack up!",
      },
      {
        setup: "You know what really brings out the child in me?",
        punchline: "A miscarriage.",
      },
      {
        setup: "Why was the tree soooo happy?",
        punchline: "Because he didn't arbor any feelings!",
      },
      {
        setup: "what kind of smartphone would harambe have?",
        punchline: "the brand doesn't matter as long as it has gorilla glass .",
      },
      {
        setup: "Some of those Mardi Gras beads could serve a dual purpose.",
        punchline: "Don't act like you hadn't thought about it",
      },
      {
        setup: "The punchline might tie in perfectly with the joke.",
        punchline: "or it might knot",
      },
      {
        setup:
          "you know that confused look that old people get when looking at new technology?",
        punchline: "i'm like that , but with salad .",
      },
      {
        setup:
          "I've accepted that my brother is never paying back that money I loaned him.",
        punchline:
          "I've lost interest, and I'm just giving up on the principal",
      },
      {
        setup:
          "My Grandmother recently passed away and left me everything in her will.",
        punchline: "I guess you could say that I'm Grammy nominated",
      },
      {
        setup: "What do you call someone who studies babies?",
        punchline: "A food scientist.",
      },
      {
        setup:
          "q : what did the irish farmer say to his cow when it climbed onto the roof of his barn?",
        punchline: "a : get off .",
      },
      {
        setup: "what do you call a female deer that's pickled?",
        punchline: "a dill doe .",
      },
      {
        setup: "How do robots communicate with each other?",
        punchline: "technically speaking",
      },
      {
        setup: "My brother lost his job at the rubber factory.",
        punchline: "but I think he'll bounce back",
      },
      {
        setup: "So I ran out of soap a few days ago.",
        punchline:
          "It feels like the most American thing I've ever done: lessening my dependence on foreign oils",
      },
      {
        setup: "Protip:",
        punchline:
          "If you're walking in your office taking deep breaths because someone made popcorn, don't forget to stop as you enter the restroom.",
      },
      {
        setup: "what would happen if pigs could fly?",
        punchline: "bacon would go up !",
      },
      {
        setup: "I don't think Flounder I caught today was very happy with me.",
        punchline: "He was looking at me kinda sideways",
      },
      {
        setup:
          "Did you hear about the man who received a tip on a horse called Cigarette?",
        punchline: "He didn't have enough money tabaccer!",
      },
      {
        setup: "How do you get to Matthew McConaughey's house?",
        punchline: "A right a right a right",
      },
      {
        setup: "What do you call an albino gorilla?",
        punchline: "Honkey Kong",
      },
      {
        setup: "What do you call it when a disabled person tells you a story?",
        punchline: "VeggieTales",
      },
      {
        setup: "Why couldn't the cup of tea climb flight of stairs?",
        punchline: "Because it was too steep.",
      },
      {
        setup: "I made a fortune selling HIV testing kits to Africa",
        punchline: `To be honest, they're just popsicle sticks with "yes" written on the side`,
      },
      {
        setup: "what do you call a belt made of dollar bills?",
        punchline: "a waist of money .",
      },
      {
        setup: "what is an umbrella doing in the shower?",
        punchline: "practicing",
      },
      {
        setup: "Why are magnets so arousing?",
        punchline: "They're very attractive.",
      },
      {
        setup:
          'i was on a date with a girl and she said " did you notice my finger nails?',
        punchline:
          '" and i was like " yes " and she was like " well i have no arms "',
      },
      {
        setup: "What did an extrovert said to an introvert?",
        punchline: "Your shirt is not tucked in.",
      },
      {
        setup: "i used to think no one cared what i have to say.",
        punchline: "then i joined reddit now i know it's true",
      },
      {
        setup: "How do you find out how fast your dog is?",
        punchline: "Look at the speedometer before you hit the breaks.",
      },
      {
        setup:
          "My dad died of severe hemorrhaging, and my best friend was disabled by ischemia.",
        punchline: "Different strokes for different folks, I guess",
      },
      {
        setup: "Did you guys see Kobe in that last game?",
        punchline: "He was on fire!",
      },
      {
        setup: "I fell off a forty foot ladder today.",
        punchline: "lucky I was on the bottom rung",
      },
      {
        setup:
          "A Frenchman walks into a library and asks for a book on warfare.",
        punchline: "The librarian tells him he'll only lose it",
      },
      {
        setup:
          "parkinson's my friend asked me the other day if i had any advice for dealing with parkinson's,",
        punchline: "apparently ' just shake it off ' wasn't the right answer .",
      },
      {
        setup: `"I don't know, do you guys really think the first rule should be 'Must Wash Hands?`,
        punchline: `'" early brainstorming session on Fight Club script.`,
      },
      {
        setup: "if you're having second thoughts,",
        punchline: "you're two ahead of most people .",
      },
      {
        setup: "What kind of pants do Bostonians wear?",
        punchline: "Car Keys",
      },
      {
        setup: "Why is it difficult to pan for gold in Somalia?",
        punchline: "Because pyrites arrrrrr everywhere",
      },
      {
        setup:
          'girl on my bus has a therapy dog with a marked vest and i was like , " what kind of therapy is he in?',
        punchline: '" because of course i said that',
      },
      {
        setup: "When I was ten I played Secret Agent with my little brother.",
        punchline: "Turns out toddlers do not make good grappling hooks",
      },
      {
        setup: "What is a cat's favorite tropical destination?",
        punchline: "Meowi",
      },
      {
        setup: "you think you're going to win this?",
        punchline:
          "i've been acting out potential fake arguments in the shower for years . you don't stand a chance .",
      },
      {
        setup: "what did the square say to the root?",
        punchline: '" radical "',
      },
      {
        setup: "Did you hear about the man who dated the puppet?",
        punchline: "Once bedtime came around, they were both wooden!",
      },
      {
        setup:
          "i was at an airport recently and there was a aircraft that was pure white.",
        punchline: "looked pretty plane to me",
      },
      {
        setup: "why did the rock star fail his depressing math exam?",
        punchline: "he couldn't get the saddest fraction .",
      },
      {
        setup: "my standards for women are the same as my standards for juice.",
        punchline: "five and alive",
      },
      {
        setup: "You guys hear about the new Lebron James phone?",
        punchline: "It only vibrates, it doesn't have a ring.",
      },
      {
        setup: "bisexual:",
        punchline:
          "the ability to reach down someone's pants and be satisfied with whatever you find .",
      },
      {
        setup: "if you fall , i'll be there.",
        punchline: "love , the floor",
      },
      {
        setup: `"You don't open up bras very often do you?" she asked me.... "No" I replied,`,
        punchline: '"What gave it away?" "The scissors..."',
      },
      {
        setup: "What kind of shoes do bakers wear?",
        punchline: "Loafers.",
      },
      {
        setup: "how do you know that santa is a man?",
        punchline: "no woman wears the same attire every year .",
      },
      {
        setup: "what do computer experts do at weekends?",
        punchline: "go for a disk drive .",
      },
      {
        setup: `Got my girlfriend a "get better soon" card She's not sick,`,
        punchline: "I just think she could get better",
      },
      {
        setup: "My wife is due in two months.",
        punchline: "I can't wait until she's born.",
      },
      {
        setup: "how do people usually feel after touching an electric fence?",
        punchline: "shocked .",
      },
      {
        setup: "If you get mixed up when you read with your fingers,",
        punchline: "you're just Braillely dyslexic.",
      },
      {
        setup: "what is the most common blood type among pessimists?",
        punchline: "b negative .",
      },
      {
        setup: "What's a dinosaur's least favorite reindeer?",
        punchline: "Comet.",
      },
      {
        setup: "Don't dwell on bad things that happened in your past.",
        punchline: "Focus on the terrible things that'll happen tomorrow",
      },
      {
        setup: "why is monday so far from friday,",
        punchline: "but friday so close to monday ?",
      },
      {
        setup:
          "if your kid texts you questions about the price of replacing any household item,",
        punchline: "you will be replacing said item .",
      },
      {
        setup: "why do rabbits go to the beauty parlor?",
        punchline: "for hare care .",
      },
      {
        setup: "My two friends Rod and Kurt started a business the other day.",
        punchline:
          "You should look it up, it's called Kurt and Rod's Curtain Rods",
      },
      {
        setup: `My wife and I always joke around. She'll ask "What were you doing?`,
        punchline: `", then we'll both laugh and then I go make sure I cleared my web history.`,
      },
      {
        setup: "When a Tesla drifts,",
        punchline: "It's called the electric slide",
      },
      {
        setup: "I bought some new speakers today.",
        punchline: "I think I made a sound investment",
      },
      {
        setup: "What is the only fruit you can sit on?",
        punchline: "A cherry.",
      },
      {
        setup: "If her age is on the clock",
        punchline: "She gets the glock.",
      },
      {
        setup: `A hot girl texted me "Come over, no one's home" So i went over.`,
        punchline: "And no one's home",
      },
      {
        setup: "Should I be worried?",
        punchline: "My son just filed the serial number off his squirt gun.",
      },
      {
        setup: "My car's tank is on E and I'm still driving.",
        punchline: "Call me crazy, but I think I just beat the system",
      },
      {
        setup: "relationship status:",
        punchline: `married long enough to know when i hear her say " i love you , " she's talking to our dog .`,
      },
      {
        setup: "What do you call a constable who is good at music?",
        punchline: "Copper.",
      },
      {
        setup: "Why was the sea snail sad?",
        punchline: "Because it was abalonely",
      },
      {
        setup:
          "how can you drop a raw egg onto concrete floor without cracking it?",
        punchline: "anyway you want , a concrete floor is very hard to crack !",
      },
      {
        setup: "I'm on the steak diet.",
        punchline:
          "You just have four steaks for breakfast, four for lunch, then a sensible dinner of six steaks",
      },
      {
        setup: "you lost your phone and it is on silent?",
        punchline:
          "too bad . if you liked it you should have put a ring on it .",
      },
      {
        setup: "What does a chicken do on Reddit?",
        punchline: "It relays its eggs.",
      },
      {
        setup: "what's better than a paradox?",
        punchline: "a pair of nurses",
      },
      {
        setup: "What should they have renamed the Pulse nightclub to?",
        punchline: "No pulse nightclub",
      },
      {
        setup:
          "i mentioned my back pain to my dad in passing today . his reply?",
        punchline: `" at least it's all behind you . "`,
      },
      {
        setup: "How do you make an Chocolat omelette?",
        punchline: "With Easter eggs.",
      },
      {
        setup: "Physics Joke I tried having a threeway with two physicists,",
        punchline: "but they couldn't solve the three body problem",
      },
      {
        setup: "Spotlight uh, moonlight uh,",
        punchline: "Jah got shot at a stop sign uh.",
      },
      {
        setup:
          "did you hear about the irishman who tried to swim the english channel?",
        punchline:
          "halfway across he decided he couldn't make it so he swam back .",
      },
      {
        setup:
          "got a message from the anti virus app on my phone telling me twitter was safe.",
        punchline:
          "clearly , the app isn't reading your tweets or looking at pics",
      },
      {
        setup: "what is the difference between blondes and traffic signs?",
        punchline: "some traffic signs say stop .",
      },
      {
        setup: "Why was the first computer never invited to dinner?",
        punchline: "It would just take a few bytes then run.",
      },
      {
        setup: "why was the little boy crying at the diamond store?",
        punchline: "he went to jared",
      },
      {
        setup: "What did the director say when his dinner arrived?",
        punchline: "That's a wrap.",
      },
      {
        setup: "What's the worst part about having Comcast internet?",
        punchline: "Loading...",
      },
      {
        setup: "Why are photographers always so depressed?",
        punchline: "Because they always focus on the negatives.",
      },
      {
        setup: "How can you tell between a graphic designer and recruiter?",
        punchline: 'Ask them to pronounce "hires"',
      },
      {
        setup: "How did the potato get back from the party?",
        punchline: "It booked a Tuber.",
      },
      {
        setup:
          "If a tree falls down in the woods and nobody is around to hear it.",
        punchline: "Then hipsters would buy the soundtrack",
      },
      {
        setup: "I called a Chinese restaurant the other day.",
        punchline: `A guy picked up and said "Hello, I'm Wan King the chef." I told him "Alright, guess I'll call back later"`,
      },
      {
        setup: "life was dangerous when i was young.",
        punchline:
          "we answered the phone never knowing who was on the other end",
      },
      {
        setup: "Haven't seen any Harambe memes for a while,",
        punchline: "I suppose this means Harambe is dead..",
      },
      {
        setup: "A man walks up to his friend and asks him what he is doing.",
        punchline: "The man replies: I'm donating this chair to CHAIRity",
      },
      {
        setup: "Lamar Odom suffered a dozen strokes.",
        punchline: "Tiger Woods is jealous of his low stroke count",
      },
      {
        setup: "When cooking a turkey, Don't worry about seasoning it.",
        punchline: "It's a waste of thyme",
      },
      {
        setup:
          "It's quaint when a company publishes a fax number on their website's contact page.",
        punchline: "It's like finding a Walkman at a flea market",
      },
      {
        setup:
          "i walked into a shop and saw a radio for sale because the volume was stuck on high threedots threedots i thought,",
        punchline: "i can't turn this down !",
      },
      {
        setup:
          "I didn't understand why my wife bought me a metal detector for Valentines day.",
        punchline: "Until she told me she got her clit pierced",
      },
      {
        setup: "What did the homeowners of house haunted by windows have?",
        punchline: "Phantom panes.",
      },
      {
        setup: "a good friend will delete your browser history for you,",
        punchline: "but a best friend will make your chalk lines smaller",
      },
      {
        setup: "which u.s . state has the smallest soft drinks?",
        punchline: "minnesota .",
      },
      {
        setup: "i'm sad because i don't have an xbox.",
        punchline: "someone console me",
      },
      {
        setup: "how big was the ant when it knocked over the table?",
        punchline: "giant !",
      },
    ],
  };

  // src/panel/main.ts
  var JOKES = jokes_default.jokes;
  var PLAZA_MP3 = "https://radio.plaza.one/mp3";
  var PLAZA_HOME = "https://plaza.one";
  var UPSTREAM_OVERLAY_URL =
    "https://github.com/labsbytir/chambermate/issues/1";
  var UPSTREAM_VOICE_URL = "https://github.com/labsbytir/chambermate/issues/2";
  var KEYS = {
    settings: "mate.settings.v1",
    persona: "mate.persona.v1",
    avatar: "mate.avatar.v1",
    answers: "mate.quiz.v1",
    chat: "mate.chat.v1",
    jokeUsed: "mate.jokes.v1",
  };
  var warnedStoreWarning = false;
  var host = connectHost();
  var surface = "panel";
  var booted = false;
  var settings = null;
  var persona = null;
  var avatar = null;
  var answers = {};
  var chat = [];
  var jokeUsed = [];
  var svcState = null;
  var serviceOk = false;
  var currentCue = "idle";
  var cueTimer = null;
  var popTimer = null;
  var popExpanded = true;
  var pendingProposal = null;
  var audioEl = null;
  var musicPlaying = false;
  var editingItemId = null;
  var eraseArmed = false;
  var retakeArmed = false;
  function appRoot() {
    const root = document.getElementById("app");
    if (!root) throw new Error("missing #app");
    return root;
  }
  function h(tag, attrs = {}, ...children) {
    const el2 = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === false) continue;
      if (key === "class") el2.className = String(value);
      else if (value === true) el2.setAttribute(key, "");
      else el2.setAttribute(key, String(value));
    }
    for (const child of children) {
      el2.append(child);
    }
    return el2;
  }
  function button2(label, onClick, className = "cm-btn") {
    const btn = h("button", { class: className, type: "button" }, label);
    btn.addEventListener("click", () => {
      void Promise.resolve()
        .then(onClick)
        .catch((error) => {
          void toast(
            "error",
            `Something went wrong: ${error instanceof Error ? error.message : String(error)}`
          );
        });
    });
    return btn;
  }
  async function toast(kind, message) {
    try {
      await host.toast({ kind, message });
    } catch {}
  }
  async function loadJson(key) {
    try {
      return await host.storage.get(key);
    } catch {
      return void 0;
    }
  }
  async function saveJson(key, value) {
    try {
      await host.storage.set(key, value);
    } catch {}
  }
  async function svc(method, path, body) {
    const result = await host.serviceRequest({
      method,
      path,
      body: body === void 0 ? void 0 : JSON.stringify(body),
    });
    if (result.status >= 400) {
      throw new Error(
        `service ${method} ${path} answered ${result.status}: ${result.body}`
      );
    }
    return result.body ? JSON.parse(result.body) : void 0;
  }
  async function logEvents(events) {
    if (!serviceOk || events.length === 0) return;
    try {
      await svc("POST", "/log", { events });
    } catch {}
  }
  async function refreshServiceState() {
    try {
      const loaded = await svc("GET", "/state");
      svcState = loaded.state;
      serviceOk = true;
      if (loaded.warning && !warnedStoreWarning) {
        warnedStoreWarning = true;
        await toast("error", `Chamber Mate service: ${loaded.warning}`);
      }
      if (
        settings &&
        JSON.stringify(loaded.settings) !== JSON.stringify(settings)
      ) {
        try {
          svcState = await svc("POST", "/settings", { settings });
        } catch {
          serviceOk = false;
        }
      }
    } catch {
      serviceOk = false;
    }
    await syncBadge();
  }
  async function syncBadge() {
    try {
      const count = svcState?.pending.length ?? 0;
      await host.setBadge(count > 0 ? count : null);
    } catch {}
  }
  async function saveSettings(next) {
    settings = next;
    document.body.dataset.anim = next.sensory.animation;
    document.body.dataset.popup = next.sensory.popupIntensity;
    await saveJson(KEYS.settings, next);
    try {
      const state = await svc("POST", "/settings", {
        settings: next,
      });
      svcState = state;
      serviceOk = true;
    } catch {
      serviceOk = false;
    }
  }
  function idleCue() {
    if (!settings) return "idle";
    const now = /* @__PURE__ */ new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    if (mins >= settings.recapTimeMin || mins >= 22 * 60) return "sleepy";
    return "idle";
  }
  function setCue(name, holdMs = 4500) {
    currentCue = name;
    document.querySelectorAll(".cm-cue-layer").forEach((layer) => {
      layer.dataset.cue = name;
      layer.innerHTML = cueSvg(name);
    });
    const status = document.getElementById("cm-cue-status");
    if (status) status.textContent = cueStatusText(name);
    if (cueTimer) clearTimeout(cueTimer);
    if (name !== "idle") {
      cueTimer = setTimeout(() => setCue(idleCue(), 0), holdMs);
    }
  }
  function cueStatusText(name) {
    switch (name) {
      case "thinking":
        return "Thinking\u2026";
      case "joke":
        return "A joke for you";
      case "sleepy":
        return "Sleepy \u2014 wind-down soon";
      case "reminder":
        return "A gentle nudge for you";
      case "celebrate":
        return "Nice \u2014 marked done";
      case "breathing":
        return "Breathe with me";
      case "water":
        return "Water time";
      case "food":
        return "Meal check";
      case "stretch":
        return "Stretch and look far away";
      case "idle":
        return persona ? `${persona.name} is here with you` : "Chamber Mate";
    }
    return "";
  }
  function avatarWrap(small = false) {
    const wrap = h("div", {
      class: `cm-avatar-wrap${small ? " cm-avatar-small" : ""}`,
      role: "img",
      "aria-label": persona
        ? `${persona.name}, your Chamber Mate guide`
        : "Chamber Mate",
    });
    const circle = h("div", { class: "cm-avatar-circle" });
    if (avatar?.svg) {
      circle.innerHTML = sanitizeSvg(avatar.svg);
    } else {
      circle.append(
        h(
          "span",
          { class: "cm-avatar-initial" },
          persona?.name?.slice(0, 1) ?? "M"
        )
      );
    }
    const layer = h("div", {
      class: "cm-cue-layer cm-anim",
      "data-cue": currentCue,
    });
    layer.innerHTML = cueSvg(currentCue);
    wrap.append(circle, layer);
    return wrap;
  }
  var executedExpansions = /* @__PURE__ */ new Set();
  async function executeExpansionEntry(entry) {
    if (executedExpansions.has(entry.id)) return;
    executedExpansions.add(entry.id);
    for (const action of entry.actions ?? []) {
      if (action === "tell-joke") {
        await tellJoke();
      } else if (action === "play-music") {
        if (settings?.musicEnabled && !musicPlaying) await toggleMusic();
      } else if (action === "stop-music") {
        if (musicPlaying) await toggleMusic();
      } else if (action === "set-cue") {
        setCue(entry.cue, 6e3);
      }
    }
  }
  async function executeNewExpansions() {
    for (const entry of svcState?.pending ?? []) {
      if (entry.kind === "expansion") {
        await executeExpansionEntry(entry);
      }
    }
    const live = new Set((svcState?.pending ?? []).map((p) => p.id));
    for (const id of [...executedExpansions]) {
      if (!live.has(id)) executedExpansions.delete(id);
    }
  }
  async function actPending(entry, action, snoozeOption) {
    if (!serviceOk) {
      await toast(
        "error",
        "Local helper unavailable \u2014 approve Chamber Mate service in Settings \u2192 Extensions."
      );
      return;
    }
    try {
      svcState = await svc("POST", "/pending/action", {
        pendingId: entry.id,
        action,
        snoozeOption,
      });
    } catch (error) {
      await toast(
        "error",
        `Could not update reminder: ${error instanceof Error ? error.message : String(error)}`
      );
      return;
    }
    await syncBadge();
    executedExpansions.delete(entry.id);
    if (action === "done") setCue("celebrate");
    popExpanded = false;
    if (popTimer) clearTimeout(popTimer);
    renderPendingSlots();
    if (surface === "panel") renderPanelDynamic();
  }
  function pendingCard(entry) {
    const card = h("div", { class: "cm-pop-item" });
    card.append(h("div", {}, entry.text));
    const actions = h("div", { class: "cm-snooze-row" });
    actions.append(
      button2(
        "Done",
        () => actPending(entry, "done"),
        "cm-btn cm-btn-primary cm-btn-small"
      ),
      button2(
        "Dismiss",
        () => actPending(entry, "dismiss"),
        "cm-btn cm-btn-small"
      )
    );
    if (entry.kind === "recap") {
      actions.append(
        button2(
          "Write my Recap",
          () => writeRecap(entry),
          "cm-btn cm-btn-small"
        )
      );
    }
    const select = h("select", {
      class: "cm-select",
      "aria-label": "Snooze duration",
    });
    for (const opt of SNOOZE_OPTIONS) {
      const o = h("option", { value: opt.id }, opt.label);
      select.append(o);
    }
    select.value = "10m";
    actions.append(
      select,
      button2(
        "Snooze",
        () => actPending(entry, "snooze", select.value),
        "cm-btn cm-btn-small"
      )
    );
    card.append(actions);
    return card;
  }
  function renderPendingInto(container) {
    container.replaceChildren();
    const pending = svcState?.pending ?? [];
    if (!settings) return;
    if (pending.length === 0) {
      container.append(
        h(
          "p",
          { class: "cm-muted" },
          "Nothing waiting. Mate will pop up here when something is due."
        )
      );
      return;
    }
    if (!popExpanded && surface === "panel") {
      const summary = h("div", { class: "cm-pop" });
      const open = button2(
        `Show ${pending.length} waiting item${pending.length === 1 ? "" : "s"}`,
        () => {
          popExpanded = true;
          schedulePopCollapse();
          renderPendingSlots();
        },
        "cm-btn cm-btn-primary cm-btn-small"
      );
      summary.append(
        open,
        h("span", { class: "cm-badge" }, String(pending.length))
      );
      container.append(summary);
      return;
    }
    const pop = h("div", { class: "cm-pop" });
    pop.addEventListener("mouseenter", () => {
      popHold = true;
      if (popTimer) clearTimeout(popTimer);
    });
    pop.addEventListener("mouseleave", () => {
      popHold = false;
      if (!pop.contains(document.activeElement)) schedulePopCollapse();
    });
    pop.addEventListener("focusin", () => {
      popHold = true;
      if (popTimer) clearTimeout(popTimer);
    });
    pop.addEventListener("focusout", (event) => {
      const next = event.relatedTarget;
      if (next && pop.contains(next)) return;
      popHold = false;
      schedulePopCollapse();
    });
    pop.append(
      h(
        "strong",
        {},
        `${persona?.name ?? "Mate"} has ${pending.length} thing${pending.length === 1 ? "" : "s"} for you`
      )
    );
    for (const entry of pending) {
      pop.append(pendingCard(entry));
    }
    container.append(pop);
  }
  var popHold = false;
  function schedulePopCollapse() {
    if (popTimer) clearTimeout(popTimer);
    if (popHold) return;
    popTimer = setTimeout(() => {
      if (popHold) return;
      popExpanded = false;
      renderPendingSlots();
    }, 1e4);
  }
  function renderPendingSlots() {
    document.querySelectorAll("[data-pending-slot]").forEach((slot) => {
      renderPendingInto(slot);
    });
  }
  function syncMusicUi() {
    document.querySelectorAll("[data-music-toggle]").forEach((el2) => {
      el2.textContent = musicPlaying ? "Stop Plaza" : "Play Plaza lofi";
    });
  }
  function ensureAudio() {
    if (!audioEl) {
      audioEl = document.createElement("audio");
      audioEl.src = PLAZA_MP3;
      audioEl.preload = "none";
      audioEl.volume = settings?.musicVolume ?? 0.7;
      audioEl.addEventListener("ended", () => {
        musicPlaying = false;
        syncMusicUi();
      });
      audioEl.addEventListener("error", () => {
        const wasPlaying = musicPlaying;
        musicPlaying = false;
        syncMusicUi();
        if (wasPlaying) {
          void toast(
            "error",
            "Plaza stream stopped (network or host playback limit)."
          );
        }
      });
    }
    return audioEl;
  }
  async function toggleMusic() {
    const audio = ensureAudio();
    if (musicPlaying) {
      audio.pause();
      musicPlaying = false;
      await logEvents([{ type: "music-stopped", text: "Plaza stopped" }]);
    } else {
      try {
        await audio.play();
        musicPlaying = true;
        await logEvents([{ type: "music-started", text: "Plaza started" }]);
      } catch (error) {
        await toast(
          "error",
          `Plaza could not start here (${error instanceof Error ? error.message : String(error)}). Try again from the panel on desktop web.`
        );
        return;
      }
    }
    syncMusicUi();
  }
  async function tellJoke(target) {
    const picked = nextJoke(JOKES, jokeUsed);
    if (!picked) return;
    jokeUsed = picked.usedIds;
    await saveJson(KEYS.jokeUsed, jokeUsed);
    setCue("joke", 6e3);
    const text = `${picked.joke.setup} ${picked.joke.punchline}`;
    await logEvents([{ type: "joke-told", text }]);
    if (target) {
      target.replaceChildren();
      target.append(h("p", {}, picked.joke.setup));
      const punch = h("p", {}, "\u2026");
      target.append(punch);
      setTimeout(() => {
        punch.textContent = picked.joke.punchline;
      }, 1400);
      document.body.dataset.anim = settings?.sensory.animation ?? "gentle";
    }
  }
  async function writeRecap(entry) {
    if (!serviceOk) {
      await toast(
        "error",
        "Local helper unavailable \u2014 the Recap needs the Day Log from the Chamber Mate service."
      );
      return;
    }
    setCue("thinking", 12e4);
    try {
      const today = dayKey(Date.now());
      const events = (svcState?.dayLog ?? []).filter(
        (e) => dayKey(e.ts) === today && e.type !== "recap"
      );
      const lines = events
        .slice(-200)
        .map((e) => `- ${e.type}: ${e.text}`)
        .join("\n")
        .slice(-12e3);
      const result = await host.generate({
        system: [
          `You are ${persona?.name ?? "Chamber Mate"}, a ${persona?.tone ?? "gentle"} ${persona?.archetype ?? "guide"} companion for a person who identifies with autism and ADHD.`,
          "Write today's Recap, max 220 words. Structure: a short warm opening; a bullet list of DONE things first, from the events; one gentle line naming anything still Pending without shame; one tiny optional step for tomorrow." +
            (settings?.categories.messages
              ? " Include one gentle line prompting a check for messages read earlier but not yet replied to."
              : "") +
            (settings?.categories.dayend
              ? " End with a one-line desk-sweep prompt (cups and plates off the desk) under a Wrap-up heading."
              : ""),
          "Zero guilt. Celebrate small wins. No medical advice, diagnoses, or health claims. Never mention being a model. If there are no events, say the day is still being written and celebrate showing up.",
        ].join(" "),
        prompt: `Persona: ${persona?.narrative ?? ""}

Today's Day Log events:
${lines || "(no Mate events logged today yet)"}

Write the Recap now.`,
        maxOutputTokens: 500,
      });
      const text = result.text?.trim() ?? "";
      if (!text) throw new Error("empty Recap");
      await logEvents([{ type: "recap", text }]);
      await refreshServiceState();
      if (entry) {
        await actPending(entry, "done");
      } else {
        renderPanel();
      }
      setCue("celebrate", 6e3);
    } catch (error) {
      setCue(idleCue(), 0);
      await toast(
        "error",
        `Recap failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
  var CATEGORY_DEFS = [
    {
      id: "water",
      label: "Water check-ins",
      help: "Every 1\u20133 hours inside active hours.",
    },
    {
      id: "food",
      label: "Meal check-ins",
      help: "At your meal windows from the quiz.",
    },
    {
      id: "hygiene",
      label: "Hygiene anchors",
      help: "Morning and evening gentle anchors.",
    },
    {
      id: "biobreak",
      label: "Bathroom breaks",
      help: "Before the urge gets urgent.",
    },
    {
      id: "posture",
      label: "Posture and eyes",
      help: "Shoulder drops and far-away looks.",
    },
    {
      id: "transitions",
      label: "Focus check-ins",
      help: "Every 25/50/90 minutes, your pick.",
    },
    {
      id: "timers",
      label: "Chore timers",
      help: "Laundry, microwave, hot drinks.",
    },
    {
      id: "messages",
      label: "Unanswered messages",
      help: "Gentle end-of-day prompt in the Recap.",
    },
    {
      id: "medication",
      label: "Medication cues",
      help: "Only times you set. Never dose tracking.",
    },
    {
      id: "stuckTools",
      label: "Unstuck tools",
      help: "Stuck button, coin flip, body doubling.",
    },
    {
      id: "capture",
      label: "Brain Dump and Pinned Goal",
      help: "Park thoughts without derailing.",
    },
    {
      id: "dayend",
      label: "End-of-day bundle",
      help: "Desk sweep inside the Recap pop.",
    },
  ];
  function homeSection() {
    const section = h("section", { class: "cm-card" });
    if (!settings || !persona) return section;
    const head = h("div", { class: "cm-home-head" });
    const textCol = h("div", {});
    textCol.append(
      h("h2", {}, persona.name),
      h("p", { class: "cm-muted" }, persona.narrative),
      h(
        "p",
        { id: "cm-cue-status", "aria-live": "polite" },
        cueStatusText(currentCue)
      )
    );
    head.append(avatarWrap(), textCol);
    section.append(head);
    if (svcState?.pinnedGoal) {
      section.append(
        h(
          "div",
          { class: "cm-bubble", style: "margin-top:10px" },
          `Now: ${svcState.pinnedGoal}`
        )
      );
    }
    const pendingSlot = h("div", {
      "data-pending-slot": "",
      "aria-live": "polite",
    });
    section.append(pendingSlot);
    const tools = h("div", {});
    tools.append(h("h3", {}, "Quick tools"));
    if (settings.categories.capture) {
      const dumpRow = h("div", { class: "cm-row" });
      const dumpInput = h("input", {
        class: "cm-input",
        placeholder: "Brain dump: park a thought\u2026",
        "aria-label": "Brain dump",
        maxlength: "500",
      });
      dumpRow.append(
        dumpInput,
        button2(
          "Park it",
          async () => {
            const text = dumpInput.value.trim();
            if (!text || !serviceOk) return;
            await svc("POST", "/items", { text, quick: true });
            await refreshServiceState();
            renderPanel();
            await toast(
              "success",
              "Parked. Mate will resurface it every 30 minutes until Done or Snoozed."
            );
          },
          "cm-btn cm-btn-primary"
        )
      );
      const goalRow = h("div", { class: "cm-row" });
      const goalInput = h("input", {
        class: "cm-input",
        placeholder: "Pinned goal above Mate\u2026",
        "aria-label": "Pinned goal",
        maxlength: "200",
      });
      goalRow.append(
        goalInput,
        button2("Pin goal", async () => {
          if (!serviceOk) return;
          svcState = await svc("POST", "/pinned", {
            goal: goalInput.value,
          });
          renderPanel();
        }),
        button2("Clear", async () => {
          if (!serviceOk) return;
          svcState = await svc("POST", "/pinned", { goal: null });
          renderPanel();
        })
      );
      tools.append(dumpRow, h("div", { style: "height:8px" }), goalRow);
    }
    if (settings.categories.stuckTools) {
      const stuckSlot = h("div", {});
      const stuckBtn = button2("I'm stuck \u2014 2-minute step", () => {
        stuckSlot.replaceChildren();
        const stepInput = h("input", {
          class: "cm-input",
          placeholder: "What is the tiniest 2-minute step?",
          "aria-label": "Your tiniest 2-minute step",
          maxlength: "200",
        });
        const row = h("div", { class: "cm-row" });
        row.append(
          h(
            "span",
            {},
            "What is the tiniest 2-minute step we can do right now?"
          ),
          stepInput,
          button2(
            "Start it",
            async () => {
              const step = stepInput.value.trim();
              if (!step || !serviceOk) return;
              await svc("POST", "/timers", {
                label: `2-minute step: ${step}`,
                kind: "timer",
                minutes: 2,
              });
              svcState = await svc("POST", "/pinned", { goal: step });
              await logEvents([{ type: "stuck-step", text: step }]);
              setCue("breathing", 8e3);
              stuckSlot.replaceChildren(
                h(
                  "p",
                  {},
                  `Started: ${step}. Two minutes, then Mate checks back.`
                )
              );
              renderPanelDynamicKeep(stuckSlot);
            },
            "cm-btn cm-btn-primary"
          )
        );
        stuckSlot.append(row);
        stepInput.focus();
      });
      tools.append(h("div", { style: "height:8px" }), stuckBtn, stuckSlot);
      const coinRow = h("div", { class: "cm-row" });
      const coinA = h("input", {
        class: "cm-input",
        placeholder: "Option A",
        "aria-label": "Coin flip option A",
        maxlength: "60",
      });
      const coinB = h("input", {
        class: "cm-input",
        placeholder: "Option B",
        "aria-label": "Coin flip option B",
        maxlength: "60",
      });
      const coinOut = h("span", { "aria-live": "polite" }, "");
      coinRow.append(
        coinA,
        coinB,
        button2("Flip a coin", async () => {
          const a = coinA.value.trim() || "Option A";
          const b = coinB.value.trim() || "Option B";
          const winner = coinFlip(a, b);
          coinOut.textContent = `Mate picks: ${winner}`;
          setCue("celebrate", 3e3);
          await logEvents([
            { type: "coin-flip", text: `${a} vs ${b} -> ${winner}` },
          ]);
        }),
        coinOut
      );
      tools.append(h("div", { style: "height:8px" }), coinRow);
      const bodyRow = h("div", { class: "cm-row" });
      bodyRow.append(
        button2("Body doubling \xB7 25 min", async () => {
          if (!serviceOk) return;
          await svc("POST", "/timers", {
            label: "Body doubling session",
            kind: "timer",
            minutes: 25,
          });
          await logEvents([
            { type: "body-doubling-started", text: "25 minutes" },
          ]);
          setCue("breathing", 8e3);
          await toast(
            "success",
            "Body doubling started. Mate keeps quiet company for 25 minutes."
          );
          await refreshServiceState();
          renderPanel();
        }),
        button2("Stop body doubling", async () => {
          if (!serviceOk) return;
          const active2 = (svcState?.timers ?? []).find(
            (t) => t.status === "active" && t.label.startsWith("Body doubling")
          );
          if (active2) {
            svcState = await svc("POST", "/timers/action", {
              id: active2.id,
              action: "cancel",
            });
            renderPanel();
          }
        })
      );
      tools.append(h("div", { style: "height:8px" }), bodyRow);
    }
    const mediaRow = h("div", { class: "cm-row" });
    const jokeOut = h("div", { style: "flex-basis:100%" });
    mediaRow.append(
      button2("Tell me a joke", () => tellJoke(jokeOut)),
      settings.musicEnabled
        ? button2(
            musicPlaying ? "Stop Plaza" : "Play Plaza lofi",
            () => toggleMusic(),
            "cm-btn"
          )
        : h("span", {})
    );
    mediaRow.querySelectorAll("button").forEach((b) => {
      if (b.textContent?.includes("Plaza"))
        b.setAttribute("data-music-toggle", "");
    });
    if (settings.musicEnabled) {
      const vol = h("input", {
        type: "range",
        min: "0",
        max: "100",
        value: String(Math.round(settings.musicVolume * 100)),
        "aria-label": "Music volume",
      });
      vol.addEventListener("change", () => {
        const v2 = Number(vol.value) / 100;
        if (audioEl) audioEl.volume = v2;
        void saveSettings({ ...settings, musicVolume: v2 });
      });
      mediaRow.append(
        vol,
        button2(
          "plaza.one \u2197",
          () => host.openUrl(PLAZA_HOME),
          "cm-btn cm-btn-small"
        )
      );
    }
    tools.append(h("div", { style: "height:8px" }), mediaRow, jokeOut);
    const footer = h("div", { class: "cm-row", style: "margin-top:10px" });
    footer.append(
      button2(
        "Exit Mate",
        async () => {
          if (!settings) return;
          if (audioEl) audioEl.pause();
          musicPlaying = false;
          await saveSettings({ ...settings, exited: true });
          await logEvents([{ type: "exited", text: "Mate exited by user" }]);
          renderPanel();
        },
        "cm-btn cm-btn-small"
      )
    );
    section.append(tools, footer);
    return section;
  }
  function renderPanelDynamicKeep(_slot) {
    renderPanel();
  }
  function restingSection() {
    const section = h("section", { class: "cm-card" });
    section.append(
      h("h2", {}, "Chamber Mate is resting"),
      h(
        "p",
        { class: "cm-muted" },
        "No pops, music, or check-ins while exited. Your settings and Day Log are kept locally."
      ),
      button2(
        "Bring Mate back",
        async () => {
          if (!settings) return;
          await saveSettings({ ...settings, exited: false });
          await logEvents([{ type: "returned", text: "Mate re-enabled" }]);
          await refreshServiceState();
          renderPanel();
        },
        "cm-btn cm-btn-primary"
      )
    );
    return section;
  }
  function timeListEditor(title, values, onChange) {
    const box = h("div", {});
    box.append(h("h3", {}, title));
    if (values.length === 0)
      box.append(h("p", { class: "cm-muted" }, "None set."));
    values.forEach((min, idx) => {
      const row = h("div", { class: "cm-row" });
      const input = h("input", {
        type: "time",
        class: "cm-input",
        value: minutesToTime(min),
      });
      input.addEventListener("change", () => {
        const parsed = parseTimeToMinutes(input.value);
        if (parsed === null) return;
        const next = [...values];
        next[idx] = parsed;
        onChange(next.sort((a, b) => a - b));
      });
      row.append(
        input,
        button2(
          "Remove",
          () => onChange(values.filter((_, i) => i !== idx)),
          "cm-btn cm-btn-small"
        )
      );
      box.append(row);
    });
    box.append(
      button2(
        "Add time",
        () => onChange([...values, 9 * 60].sort((a, b) => a - b)),
        "cm-btn cm-btn-small"
      )
    );
    return box;
  }
  function remindersSection() {
    const section = h("section", { class: "cm-card" });
    if (!settings) return section;
    section.append(h("h2", {}, "Reminders"));
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Quiz choices set the starting point. Toggles here are the source of truth. Interval reminders respect your active hours; manual timers fire anytime."
      )
    );
    for (const def of CATEGORY_DEFS) {
      const label = h("label", { class: "cm-toggle" });
      const box = h("input", { type: "checkbox" });
      box.checked = settings.categories[def.id] === true;
      box.addEventListener("change", () => {
        void saveSettings({
          ...settings,
          categories: { ...settings.categories, [def.id]: box.checked },
        }).then(() => renderPanel());
      });
      label.append(box, h("span", {}, `${def.label} \u2014 ${def.help}`));
      section.append(label);
    }
    section.append(h("h3", {}, "Intervals"));
    const intervalDefs = [
      { id: "focus", label: "Focus check-in", options: [25, 50, 90] },
      { id: "posture", label: "Posture and eyes", options: [30, 50, 90] },
      { id: "water", label: "Water", options: [60, 120, 180] },
      { id: "biobreak", label: "Bio break", options: [60, 120, 180] },
    ];
    for (const def of intervalDefs) {
      const row = h("div", { class: "cm-row" });
      const select = h("select", {
        class: "cm-select",
        "aria-label": def.label,
      });
      for (const mins of def.options) {
        select.append(
          h("option", { value: String(mins) }, `every ${mins} min`)
        );
      }
      select.value = String(settings.intervals[def.id]);
      select.addEventListener("change", () => {
        void saveSettings({
          ...settings,
          intervals: { ...settings.intervals, [def.id]: Number(select.value) },
        });
      });
      row.append(h("span", {}, def.label), select);
      section.append(row);
    }
    section.append(
      timeListEditor("Meal check times", settings.mealTimesMin, (next) => {
        void saveSettings({ ...settings, mealTimesMin: next }).then(() =>
          renderPanel()
        );
      }),
      timeListEditor(
        "Medication cue times",
        settings.medicationTimesMin,
        (next) => {
          void saveSettings({
            ...settings,
            medicationTimesMin: next,
            categories: {
              ...settings.categories,
              medication:
                next.length > 0
                  ? settings.categories.medication
                  : settings.categories.medication,
            },
          }).then(() => renderPanel());
        }
      )
    );
    section.append(h("h3", {}, "Manual timers"));
    const form = h("div", {});
    const kindSel = h("select", {
      class: "cm-select",
      "aria-label": "Timer kind",
    });
    kindSel.append(
      h("option", { value: "timer" }, "One-off timer"),
      h("option", { value: "event" }, "Event countdown")
    );
    const labelInput = h("input", {
      class: "cm-input",
      placeholder: "Label, e.g. Laundry in washer",
      "aria-label": "Timer label",
      maxlength: "200",
    });
    const minutesInput = h("input", {
      type: "number",
      class: "cm-input",
      value: "45",
      min: "1",
      max: "1440",
      "aria-label": "Minutes",
    });
    const eventInput = h("input", {
      type: "datetime-local",
      class: "cm-input",
      "aria-label": "Event time",
    });
    const followBox = h("input", { type: "checkbox" });
    const followLabel = h(
      "label",
      { class: "cm-toggle" },
      followBox,
      h("span", {}, "Add 15-minute follow-up (laundry switch)")
    );
    const refreshKind = () => {
      const isEvent = kindSel.value === "event";
      minutesInput.style.display = isEvent ? "none" : "";
      eventInput.style.display = isEvent ? "" : "none";
      followLabel.style.display = isEvent ? "none" : "";
    };
    kindSel.addEventListener("change", refreshKind);
    refreshKind();
    const formRow = h("div", { class: "cm-row" });
    formRow.append(
      kindSel,
      labelInput,
      minutesInput,
      eventInput,
      button2(
        "Start timer",
        async () => {
          if (!serviceOk) {
            await toast(
              "error",
              "Local helper unavailable \u2014 approve the Chamber Mate service first."
            );
            return;
          }
          const label = labelInput.value.trim();
          if (!label) {
            await toast("error", "Give the timer a label first.");
            return;
          }
          if (kindSel.value === "event") {
            const at = Date.parse(eventInput.value);
            if (!Number.isFinite(at)) {
              await toast("error", "Pick the event date and time first.");
              return;
            }
            await svc("POST", "/timers", { label, kind: "event", eventAt: at });
          } else {
            await svc("POST", "/timers", {
              label,
              kind: "timer",
              minutes: Number(minutesInput.value) || 5,
              followUpMinutes: followBox.checked ? 15 : null,
            });
          }
          await refreshServiceState();
          renderPanel();
          await toast(
            "success",
            "Timer started. Mate will pop when it is due."
          );
        },
        "cm-btn cm-btn-primary"
      )
    );
    form.append(formRow, followLabel);
    const activeTimers = (svcState?.timers ?? []).filter(
      (t) => t.status === "active"
    );
    form.append(h("h3", {}, "Active timers"));
    if (activeTimers.length === 0)
      form.append(h("p", { class: "cm-muted" }, "No active timers."));
    for (const timer of activeTimers) {
      const row = h("div", { class: "cm-list-item" });
      row.append(
        h(
          "span",
          {},
          `${timer.label} \u2014 ${new Date(timer.endsAt).toLocaleString()}`
        ),
        button2(
          "Cancel",
          async () => {
            svcState = await svc("POST", "/timers/action", {
              id: timer.id,
              action: "cancel",
            });
            renderPanel();
          },
          "cm-btn cm-btn-small"
        )
      );
      form.append(row);
    }
    if (settings.categories.timers) {
      section.append(form);
    } else {
      section.append(
        h(
          "p",
          { class: "cm-muted" },
          "Chore timers are off in the toggles above. Enable Chore timers to start appliance and laundry timers."
        )
      );
    }
    return section;
  }
  function rememberedSection() {
    const section = h("section", { class: "cm-card" });
    if (!settings) return section;
    section.append(h("h2", {}, "Remembered"));
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Each item resurfaces every 30 minutes until Done or Snoozed. Snoozing one item never pauses Reminder Rules."
      )
    );
    const addRow = h("div", { class: "cm-row" });
    const input = h("input", {
      class: "cm-input",
      placeholder: "Remember to\u2026",
      "aria-label": "New remembered item",
      maxlength: "500",
    });
    addRow.append(
      input,
      button2(
        "Remind me",
        async () => {
          const text = input.value.trim();
          if (!text || !serviceOk) return;
          await svc("POST", "/items", { text, quick: false });
          await refreshServiceState();
          renderPanel();
        },
        "cm-btn cm-btn-primary"
      ),
      button2("Check reminders now", async () => {
        if (!serviceOk) return;
        svcState = await svc("POST", "/tick", { now: Date.now() });
        await syncBadge();
        renderPendingSlots();
        renderPanel();
        const n = svcState?.pending.length ?? 0;
        await toast(
          "info",
          n > 0 ? `${n} item(s) waiting for you.` : "Nothing due right now."
        );
      })
    );
    section.append(addRow);
    const items = (svcState?.items ?? []).filter((i) => i.status !== "deleted");
    if (items.length === 0) {
      section.append(
        h(
          "p",
          { class: "cm-muted" },
          "Nothing remembered yet. Brain Dump in Home works too."
        )
      );
    }
    for (const item of items) {
      const row = h("div", { class: "cm-list-item" });
      const main = h("div", {});
      if (editingItemId === item.id) {
        const editInput = h("input", {
          class: "cm-input",
          value: item.text,
          maxlength: "500",
        });
        main.append(
          editInput,
          h("span", { class: "cm-muted" }, ` ${item.status}`)
        );
        const actions2 = h("div", { class: "cm-row" });
        actions2.append(
          button2(
            "Save",
            async () => {
              editingItemId = null;
              svcState = await svc("POST", "/items/action", {
                id: item.id,
                action: "edit",
                text: editInput.value,
              });
              renderPanel();
            },
            "cm-btn cm-btn-primary cm-btn-small"
          ),
          button2(
            "Cancel",
            () => {
              editingItemId = null;
              renderPanel();
            },
            "cm-btn cm-btn-small"
          )
        );
        row.append(main, actions2);
        section.append(row);
        continue;
      }
      const dueText =
        item.status === "done"
          ? "Done \u2014 nice work."
          : item.snoozedUntil === "indefinite"
            ? "Snoozed until further notice."
            : typeof item.snoozedUntil === "number"
              ? `Snoozed until ${new Date(item.snoozedUntil).toLocaleString()}.`
              : `Next pop ${new Date(item.nextDueAt).toLocaleTimeString()}`;
      main.append(
        h("span", {}, item.text),
        h("div", { class: "cm-muted" }, dueText)
      );
      const actions = h("div", { class: "cm-snooze-row" });
      if (item.status === "pending") {
        const select = h("select", {
          class: "cm-select",
          "aria-label": "Snooze duration",
        });
        for (const opt of SNOOZE_OPTIONS) {
          select.append(h("option", { value: opt.id }, opt.label));
        }
        actions.append(
          button2(
            "Done",
            async () => {
              svcState = await svc("POST", "/items/action", {
                id: item.id,
                action: "done",
              });
              await logEvents([{ type: "done", text: item.text }]);
              setCue("celebrate", 3e3);
              await syncBadge();
              renderPanel();
            },
            "cm-btn cm-btn-primary cm-btn-small"
          ),
          select,
          button2(
            "Snooze",
            async () => {
              svcState = await svc("POST", "/items/action", {
                id: item.id,
                action: "snooze",
                snoozeOption: select.value,
              });
              renderPanel();
            },
            "cm-btn cm-btn-small"
          ),
          button2(
            "Edit",
            () => {
              editingItemId = item.id;
              renderPanel();
            },
            "cm-btn cm-btn-small"
          )
        );
      }
      actions.append(
        button2(
          "Delete",
          async () => {
            svcState = await svc("POST", "/items/action", {
              id: item.id,
              action: "delete",
            });
            await syncBadge();
            renderPanel();
          },
          "cm-btn cm-btn-small"
        )
      );
      row.append(main, actions);
      section.append(row);
    }
    return section;
  }
  function mateSystem() {
    const traits = persona
      ? `You are ${persona.name}, a ${persona.tone} ${persona.archetype} with a ${persona.personality} personality and ${persona.formality} formality. ${persona.narrative}`
      : "You are Chamber Mate, a friendly guide.";
    const enabledExps = (svcState?.expansions ?? []).filter((e) => e.enabled);
    const activeLines = [];
    let activeChars = 0;
    for (const e of enabledExps) {
      const line = `- ${e.name}: ${e.message}`;
      if (activeChars + line.length > 2e3) break;
      activeLines.push(line);
      activeChars += line.length + 1;
    }
    if (activeLines.length < enabledExps.length) {
      activeLines.push(
        `- \u2026and ${enabledExps.length - activeLines.length} more (see panel)`
      );
    }
    const active2 = activeLines.join("\n");
    return [
      traits,
      "Rules: zero guilt; celebrate small wins; no medical advice, diagnoses, or health claims; keep replies short (2-4 sentences) unless asked for detail.",
      "The panel itself handles remember/joke/coin commands. Never claim you set a reminder unless the panel confirms it.",
      "Capability Expansions: only ever as data JSON in a ```mate-expansion fence with fields id, name, trigger, cue, message, actions. Actions allowed: show-pop, tell-joke, play-music, stop-music, set-cue. The user approves before anything activates.",
      active2
        ? `Active expansions:
${active2}`
        : "No active expansions.",
    ].join("\n");
  }
  function appendChatNode(log, role, text) {
    const node = h(
      "div",
      {
        class: `cm-msg ${role === "user" ? "cm-msg-user" : "cm-msg-assistant"}`,
      },
      text
    );
    log.append(node);
    log.scrollTop = log.scrollHeight;
  }
  async function saveChat() {
    chat = chat
      .slice(-30)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 4e3) }));
    await saveJson(KEYS.chat, chat);
  }
  function renderProposalCard(slot) {
    slot.replaceChildren();
    if (!pendingProposal) return;
    const card = h("div", { class: "cm-pop" });
    card.append(
      h("strong", {}, `Expansion proposal: ${pendingProposal.name}`),
      h(
        "pre",
        { style: "white-space:pre-wrap;font-size:12px" },
        JSON.stringify(pendingProposal, null, 2)
      ),
      h(
        "p",
        { class: "cm-muted" },
        "Nothing activates until you approve. Expanded behaviour is data-only: pop-up text, a joke, music, or an Expression Cue."
      )
    );
    const row = h("div", { class: "cm-row" });
    row.append(
      button2(
        "Approve expansion",
        async () => {
          if (!pendingProposal || !serviceOk) return;
          const result = validateExpansion(pendingProposal);
          if (!result.ok) {
            await toast(
              "error",
              `Invalid expansion: ${result.reasons.join(", ")}`
            );
            return;
          }
          await svc("POST", "/expansions", { expansion: result.expansion });
          await logEvents([
            { type: "expansion-approved", text: result.expansion.name },
          ]);
          pendingProposal = null;
          await refreshServiceState();
          renderPanel();
          await toast(
            "success",
            "Expansion approved. It fires on its trigger, or use Run in Mate Chat."
          );
        },
        "cm-btn cm-btn-primary"
      ),
      button2("Reject", async () => {
        await logEvents([
          { type: "expansion-rejected", text: pendingProposal?.name ?? "" },
        ]);
        pendingProposal = null;
        renderPanel();
      })
    );
    card.append(row);
    slot.append(card);
  }
  function chatSection() {
    const section = h("section", { class: "cm-card" });
    section.append(h("h2", {}, "Mate Chat"));
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Talk with Mate through your selected Small Model. Try: \u201Cremember to reply to Sam\u201D, \u201Ctell me a joke\u201D, or \u201Cflip a coin between writing and emailing\u201D."
      )
    );
    const log = h("div", {
      class: "cm-chat-log",
      id: "cm-chat-log",
      role: "log",
      "aria-live": "polite",
      "aria-label": "Mate Chat history",
    });
    for (const msg of chat) {
      appendChatNode(log, msg.role, msg.text);
    }
    const proposalSlot = h("div", { id: "cm-proposal-slot" });
    renderProposalCard(proposalSlot);
    const form = h("div", { class: "cm-row" });
    const input = h("input", {
      class: "cm-input",
      placeholder: "Message Mate\u2026",
      maxlength: "2000",
      "aria-label": "Message Mate",
    });
    const send = button2(
      "Send",
      async () => {
        const text = input.value.trim();
        if (!text) return;
        input.value = "";
        await sendChat(text, log, proposalSlot);
      },
      "cm-btn cm-btn-primary"
    );
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") send.click();
    });
    form.append(input, send);
    section.append(log, proposalSlot, form);
    const expansions = svcState?.expansions ?? [];
    if (expansions.length > 0) {
      section.append(h("h3", {}, "Capability Expansions"));
      for (const exp of expansions) {
        const row = h("div", { class: "cm-list-item" });
        const trig =
          exp.trigger.type === "interval"
            ? `every ${exp.trigger.minutes} min`
            : exp.trigger.type === "times"
              ? `at ${exp.trigger.times.join(", ")}`
              : "manual";
        const toggle = h("input", { type: "checkbox" });
        toggle.checked = exp.enabled;
        toggle.addEventListener("change", () => {
          void svc("POST", "/expansions/action", {
            id: exp.id,
            action: toggle.checked ? "enable" : "disable",
          })
            .then(() => refreshServiceState())
            .then(() => renderPanel());
        });
        row.append(
          h("span", {}, `${exp.name} (${trig}) \u2014 ${exp.message}`),
          toggle,
          button2(
            "Run",
            async () => {
              if (!serviceOk) return;
              svcState = await svc("POST", "/expansions/run", {
                id: exp.id,
              });
              await executeNewExpansions();
              renderPanel();
            },
            "cm-btn cm-btn-small"
          ),
          button2(
            "Delete",
            async () => {
              await svc("POST", "/expansions/action", {
                id: exp.id,
                action: "delete",
              });
              await logEvents([{ type: "expansion-deleted", text: exp.name }]);
              await refreshServiceState();
              renderPanel();
            },
            "cm-btn cm-btn-small"
          )
        );
        section.append(row);
      }
    }
    return section;
  }
  async function sendChat(text, log, proposalSlot) {
    chat.push({ role: "user", text });
    appendChatNode(log, "user", text);
    const rememberText = parseRememberIntent(text);
    if (rememberText && !serviceOk) {
      const reply =
        "I could not park that yet: the local helper is unavailable, so nothing was remembered. Approve the Chamber Mate service in Settings \u2192 Extensions, then say it again.";
      chat.push({ role: "assistant", text: reply });
      appendChatNode(log, "assistant", reply);
      await saveChat();
      return;
    }
    if (rememberText && serviceOk) {
      await svc("POST", "/items", { text: rememberText, quick: false });
      await refreshServiceState();
      const reply = `Parked: \u201C${rememberText}\u201D. I will resurface it every 30 minutes until you mark it Done or Snooze it.`;
      chat.push({ role: "assistant", text: reply });
      appendChatNode(log, "assistant", reply);
      await saveChat();
      return;
    }
    if (/\bjoke\b/i.test(text)) {
      const picked = nextJoke(JOKES, jokeUsed);
      if (picked) {
        jokeUsed = picked.usedIds;
        await saveJson(KEYS.jokeUsed, jokeUsed);
        setCue("joke", 6e3);
        await logEvents([
          {
            type: "joke-told",
            text: `${picked.joke.setup} ${picked.joke.punchline}`,
          },
        ]);
        chat.push({ role: "assistant", text: picked.joke.setup });
        appendChatNode(log, "assistant", picked.joke.setup);
        const punchline = picked.joke.punchline;
        setTimeout(() => {
          chat.push({ role: "assistant", text: punchline });
          appendChatNode(log, "assistant", punchline);
          void saveChat();
        }, 1300);
        await saveChat();
        return;
      }
    }
    const coinMatch =
      /flip a coin(?:\s+between\s+(.+?)\s+and\s+(.+?))?\s*[?.!]*$/i.exec(text);
    if (coinMatch) {
      if (coinMatch[1] && coinMatch[2]) {
        const winner = coinFlip(coinMatch[1].trim(), coinMatch[2].trim());
        const reply = `The coin says: ${winner}. No guilt either way \u2014 pick it and take the first tiny step.`;
        chat.push({ role: "assistant", text: reply });
        appendChatNode(log, "assistant", reply);
        await logEvents([{ type: "coin-flip", text: reply }]);
      } else {
        const reply =
          "Give me two options like: flip a coin between writing and emailing.";
        chat.push({ role: "assistant", text: reply });
        appendChatNode(log, "assistant", reply);
      }
      await saveChat();
      return;
    }
    setCue("thinking", 12e4);
    try {
      const transcript = chat
        .slice(-12)
        .map((m) => `${m.role === "user" ? "User" : "Mate"}: ${m.text}`)
        .join("\n")
        .slice(-16e3);
      const result = await host.generate({
        system: mateSystem(),
        prompt: transcript,
        maxOutputTokens: 700,
      });
      const replyRaw = result.text?.trim() ?? "";
      if (!replyRaw) throw new Error("empty reply");
      const expansion = parseExpansionProposal(replyRaw);
      const reply =
        replyRaw.replace(/```mate-expansion[\s\S]*?```/g, "").trim() ||
        "I have a proposal ready below.";
      chat.push({ role: "assistant", text: reply });
      appendChatNode(log, "assistant", reply);
      if (expansion) {
        pendingProposal = expansion;
        renderProposalCard(proposalSlot);
      }
    } catch (error) {
      const reply = `Mate could not reach the Small Model (${error instanceof Error ? error.message : String(error)}). Check Settings \u2192 Sessions \u2192 Small Model in OpenChamber, then try again.`;
      chat.push({ role: "assistant", text: reply });
      appendChatNode(log, "assistant", reply);
    }
    setCue(idleCue(), 0);
    await saveChat();
  }
  function dayLogSection() {
    const section = h("section", { class: "cm-card" });
    section.append(h("h2", {}, "Day Log and Recap"));
    const events = svcState?.dayLog ?? [];
    const recap = [...events].reverse().find((e) => e.type === "recap");
    if (recap) {
      section.append(h("h3", {}, "Latest Recap"));
      section.append(h("p", { style: "white-space:pre-wrap" }, recap.text));
    }
    section.append(
      button2(
        "Write my Recap now",
        () => writeRecap(),
        "cm-btn cm-btn-primary"
      ),
      h(
        "p",
        { class: "cm-muted" },
        `Recap time: ${settings ? minutesToTime(settings.recapTimeMin) : ""} daily. Done list first, zero guilt, created by your Small Model from today's local Day Log.`
      )
    );
    section.append(h("h3", {}, "Today"));
    const today = dayKey(Date.now());
    const todays = events
      .filter((e) => dayKey(e.ts) === today)
      .slice(-25)
      .reverse();
    if (todays.length === 0) {
      section.append(
        h(
          "p",
          { class: "cm-muted" },
          "No events today yet. Check-ins, Dones, jokes, and Recap decisions will appear here."
        )
      );
    }
    for (const e of todays) {
      const time = new Date(e.ts).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      section.append(
        h(
          "div",
          { class: "cm-log-line" },
          `${time} \xB7 ${e.type}${e.text ? ` \xB7 ${e.text}` : ""}`
        )
      );
    }
    return section;
  }
  function traitSelect(field2, value) {
    const select = h("select", {
      class: "cm-select",
      "aria-label": field2,
    });
    for (const opt of PERSONA_ENUMS[field2] ?? []) {
      select.append(h("option", { value: opt }, opt.replaceAll("-", " ")));
    }
    select.value = value;
    return select;
  }
  async function fetchAvatarSvg(style, seed) {
    const url = `https://api.dicebear.com/11.x/${style}/svg?seed=${encodeURIComponent(seed)}`;
    const signal =
      typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(8e3)
        : void 0;
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`DiceBear answered ${response.status}`);
    const declared = Number(response.headers.get("content-length") ?? 0);
    if (declared > 512e3) throw new Error("DiceBear avatar too large");
    const text = await response.text();
    if (text.length > 512e3) throw new Error("DiceBear avatar too large");
    return text;
  }
  async function exportAll() {
    await refreshServiceState();
    if (!serviceOk) {
      await toast(
        "error",
        "Export needs the local helper for the full Day Log. Approve the Chamber Mate service in Settings \u2192 Extensions, then export again. Nothing was exported."
      );
      return;
    }
    let freshState;
    try {
      const exported = await svc("GET", "/export");
      freshState = exported.state;
    } catch (error) {
      await toast(
        "error",
        `Export failed while reading the full Day Log: ${error instanceof Error ? error.message : String(error)}`
      );
      return;
    }
    const payload = {
      exportedAt: /* @__PURE__ */ new Date().toISOString(),
      version: 1,
      persona,
      avatar,
      settings,
      answers,
      chat,
      jokeUsed,
      items: freshState.items,
      pending: freshState.pending,
      timers: freshState.timers,
      expansions: freshState.expansions,
      dayLog: freshState.dayLog,
    };
    const json = JSON.stringify(payload, null, 2);
    try {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "chamber-mate-export.json";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4e3);
      await toast("success", "Export downloaded as chamber-mate-export.json.");
      return;
    } catch {}
    if (json.length <= 32e3) {
      await host.writeClipboard(json);
      await toast("success", "Export copied to clipboard (JSON).");
    } else {
      await toast(
        "error",
        "Export is too large for the clipboard and download was blocked here. Reduce Day Log history, then export again."
      );
    }
  }
  async function eraseAll() {
    if (audioEl) audioEl.pause();
    musicPlaying = false;
    if (serviceOk) {
      try {
        await svc("POST", "/erase", {});
      } catch (error) {
        await toast(
          "error",
          `Erase stopped: the local helper could not clear its Day Log (${error instanceof Error ? error.message : String(error)}). Nothing was erased by this attempt \u2014 check the helper in Settings \u2192 Extensions and try again.`
        );
        return;
      }
    }
    let storageFailures = 0;
    for (const key of Object.values(KEYS)) {
      try {
        await host.storage.delete(key);
      } catch (error) {
        const code = error?.code;
        if (code !== "HOST_UNAVAILABLE") storageFailures++;
      }
    }
    if (storageFailures > 0) {
      await toast(
        "error",
        `Erase incomplete: ${storageFailures} local store(s) could not be cleared. Your in-memory Mate state is kept so you can retry Erase All.`
      );
      return;
    }
    settings = null;
    persona = null;
    avatar = null;
    answers = {};
    chat = [];
    jokeUsed = [];
    svcState = null;
    pendingProposal = null;
    eraseArmed = false;
    await refreshServiceState();
    renderPanel();
    await toast(
      "success",
      "Chamber Mate erased. Everything local is gone \u2014 the quiz is ready when you are."
    );
  }
  function settingsSection() {
    const section = h("section", { class: "cm-card" });
    if (!settings || !persona) return section;
    section.append(h("h2", {}, "Settings"));
    section.append(h("h3", {}, "Persona"));
    const nameInput = h("input", {
      class: "cm-input",
      value: persona.name,
      maxlength: "40",
    });
    const selects = /* @__PURE__ */ new Map();
    const traitGrid = h("div", { class: "cm-row" });
    for (const field2 of [
      "ageBand",
      "genderPresentation",
      "archetype",
      "personality",
      "tone",
      "humour",
      "formality",
    ]) {
      const sel = traitSelect(field2, String(persona[field2]));
      selects.set(field2, sel);
      traitGrid.append(
        h("label", { class: "cm-row" }, h("span", {}, `${field2}: `), sel)
      );
    }
    const personaRow = h("div", { class: "cm-row" });
    personaRow.append(
      h("label", { class: "cm-row" }, h("span", {}, "Name: "), nameInput),
      button2(
        "Save Persona",
        async () => {
          if (!persona) return;
          const next = {
            ...persona,
            name: nameInput.value.trim().slice(0, 40) || persona.name,
            ageBand: selects.get("ageBand")?.value ?? persona.ageBand,
            genderPresentation:
              selects.get("genderPresentation")?.value ??
              persona.genderPresentation,
            archetype: selects.get("archetype")?.value ?? persona.archetype,
            personality:
              selects.get("personality")?.value ?? persona.personality,
            tone: selects.get("tone")?.value ?? persona.tone,
            humour: selects.get("humour")?.value ?? persona.humour,
            formality: selects.get("formality")?.value ?? persona.formality,
          };
          persona = next;
          await saveJson(KEYS.persona, next);
          renderPanel();
          await toast("success", "Persona saved.");
        },
        "cm-btn cm-btn-primary"
      )
    );
    section.append(personaRow, traitGrid);
    const avatarRow = h("div", { class: "cm-row" });
    avatarRow.append(
      button2("Regenerate avatar", async () => {
        if (!avatar) return;
        setCue("thinking", 8e3);
        try {
          const seed = hashSeed(`${avatar.seed}|${Date.now()}`);
          const svg = await fetchAvatarSvg(avatar.style, seed);
          avatar = { style: avatar.style, seed, svg, license: avatar.license };
          await saveJson(KEYS.avatar, avatar);
          renderPanel();
        } catch (error) {
          await toast(
            "error",
            `DiceBear unreachable: ${error instanceof Error ? error.message : String(error)}`
          );
        }
        setCue(idleCue(), 0);
      }),
      button2(
        retakeArmed
          ? "Click again to retake quiz (settings kept)"
          : "Retake quiz",
        async () => {
          if (!retakeArmed) {
            retakeArmed = true;
            renderPanel();
            return;
          }
          retakeArmed = false;
          quizMode = "retake";
          quizDraft = {};
          quizStep = -1;
          renderPanel();
        }
      )
    );
    section.append(h("h3", {}, "Avatar"), avatarRow);
    section.append(h("h3", {}, "Sensory Preferences"));
    const sensoryRow = h("div", { class: "cm-row" });
    const animSel = h("select", {
      class: "cm-select",
      "aria-label": "Animation level",
    });
    animSel.append(
      h("option", { value: "gentle" }, "Gentle animation"),
      h("option", { value: "full" }, "Full animation"),
      h("option", { value: "off" }, "Animation off")
    );
    animSel.value = settings.sensory.animation;
    animSel.addEventListener("change", () => {
      void saveSettings({
        ...settings,
        sensory: {
          ...settings.sensory,
          animation: animSel.value,
        },
      });
    });
    const popupSel = h("select", {
      class: "cm-select",
      "aria-label": "Popup style",
    });
    popupSel.append(
      h("option", { value: "fade" }, "Fade in softly"),
      h("option", { value: "pop" }, "Pop in gently")
    );
    popupSel.value = settings.sensory.popupIntensity;
    popupSel.addEventListener("change", () => {
      void saveSettings({
        ...settings,
        sensory: {
          ...settings.sensory,
          popupIntensity: popupSel.value,
        },
      });
    });
    sensoryRow.append(
      h("span", {}, "Animation"),
      animSel,
      h("span", {}, "Popups"),
      popupSel
    );
    const voiceRow = h("label", { class: "cm-toggle" });
    const voiceBox = h("input", {
      type: "checkbox",
      disabled: true,
    });
    voiceBox.checked = settings.voiceRequested;
    voiceRow.append(
      voiceBox,
      h(
        "span",
        {},
        "Voice check-ins \u2014 waiting on an OpenChamber speak API. Text pops always work."
      )
    );
    section.append(sensoryRow, voiceRow);
    section.append(h("h3", {}, "Your data"));
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Everything stays on this machine and your OpenChamber server. Export is one JSON file including the avatar SVG. Erase All clears local storage and service files, then returns to the quiz."
      )
    );
    const dataRow = h("div", { class: "cm-row" });
    dataRow.append(
      button2(
        "Export my data (JSON)",
        () => exportAll(),
        "cm-btn cm-btn-primary"
      ),
      button2(
        eraseArmed ? "Click again to ERASE EVERYTHING" : "Erase All",
        async () => {
          if (!eraseArmed) {
            eraseArmed = true;
            renderPanel();
            setTimeout(() => {
              eraseArmed = false;
            }, 8e3);
            return;
          }
          await eraseAll();
        },
        "cm-btn cm-btn-danger"
      )
    );
    section.append(dataRow);
    return section;
  }
  function linkButton(label, url) {
    return button2(label, () => host.openUrl(url), "cm-btn cm-btn-small");
  }
  function aboutSection(withExitNote) {
    const section = h("section", { class: "cm-card" });
    section.append(h("h2", {}, "About Chamber Mate"));
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "A friendly human guide for people who identify with autism and ADHD. Zero guilt is a design invariant: no dying pet, no streak shame."
      ),
      h("h3", {}, "Platform limits"),
      h(
        "p",
        { class: "cm-muted" },
        "OpenChamber has no always-on overlay surface and no extension voice API yet, so Mate lives in this panel and the Work Status section with popover pops. Scheduled pops reach open frames; Pending items persist and surface grouped on next open. Upstream requests are tracked in this repo:"
      )
    );
    const links = h("div", { class: "cm-row" });
    links.append(
      linkButton("Overlay surface tracking issue", UPSTREAM_OVERLAY_URL),
      linkButton("Voice API tracking issue", UPSTREAM_VOICE_URL)
    );
    section.append(links);
    section.append(
      h("h3", {}, "Attribution"),
      h(
        "p",
        { class: "cm-muted" },
        "Jokes: CleanComedy dataset (gorovuha/CleanComedy), CC BY 4.0 \u2014 filtered deterministic subset shipped in the package. Avatar: DiceBear \u2014 lorelei, notionists, and open-peeps styles are CC0 1.0; adventurer style by Lisa Wischofsky (Figma), CC BY 4.0, attribution here and in NOTICE. Music: Nightwave Plaza stream, credit at plaza.one; stream is played at runtime, not redistributed."
      )
    );
    const creditLinks = h("div", { class: "cm-row" });
    creditLinks.append(
      linkButton(
        "CleanComedy (CC BY 4.0)",
        "https://github.com/gorovuha/CleanComedy"
      ),
      linkButton("DiceBear licenses", "https://www.dicebear.com/licenses/"),
      linkButton("Nightwave Plaza", PLAZA_HOME)
    );
    section.append(creditLinks);
    if (withExitNote) {
      section.append(
        h(
          "p",
          { class: "cm-muted" },
          "Exit Mate lives in Home: it hides Mate and pauses pops and music while keeping your data."
        )
      );
    }
    return section;
  }
  var PERSONA_SYSTEM = [
    "You configure Chamber Mate, a friendly human guide for a person who identifies with autism and ADHD.",
    "Return ONLY one JSON object with keys: name, ageBand, genderPresentation, archetype, personality, tone, humour, formality, narrative.",
    "The seven trait fields MUST equal the quiz answers exactly. Name is 1-40 characters and fits the archetype. Narrative is one sentence, max 60 words, warm and concrete, with no medical claims.",
  ].join(" ");
  var quizStep = -1;
  var quizDraft = {};
  var quizMode = "setup";
  var quizFinishing = false;
  function advanceQuiz() {
    quizStep++;
    if (quizStep >= QUIZ_QUESTIONS.length) {
      void finishQuiz();
    } else {
      renderPanel();
    }
  }
  async function generatePersonaDraft(draft) {
    try {
      const first = await host.generate({
        system: PERSONA_SYSTEM,
        prompt: JSON.stringify(draft),
        maxOutputTokens: 600,
      });
      let result = validatePersonaDraft(first.text ?? "", draft);
      if (!result.ok) {
        const retry = await host.generate({
          system: PERSONA_SYSTEM,
          prompt: `Previous JSON was invalid (${result.reason}). Return ONLY corrected JSON.
Answers: ${JSON.stringify(draft)}
Previous: ${(first.text ?? "").slice(0, 1500)}`,
          maxOutputTokens: 600,
        });
        result = validatePersonaDraft(retry.text ?? "", draft);
      }
      if (result.ok) return { persona: result.persona, note: "" };
    } catch {}
    return {
      persona: fallbackPersona(draft),
      note: "Small Model draft unavailable \u2014 a template Persona was used. Every trait stays editable in Settings.",
    };
  }
  async function commitQuiz(nextPersona) {
    persona = nextPersona;
    answers = quizDraft;
    const fresh = defaultsFromAnswers(quizDraft);
    if (quizMode === "setup") {
      settings = fresh;
    } else if (settings) {
      settings = {
        ...settings,
        exited: false,
        sensory: fresh.sensory,
        voiceRequested: fresh.voiceRequested,
        musicEnabled: fresh.musicEnabled,
      };
    }
    await saveJson(KEYS.answers, answers);
    await saveJson(KEYS.persona, persona);
    if (avatar) await saveJson(KEYS.avatar, avatar);
    if (settings) await saveSettings(settings);
    await logEvents([
      {
        type: quizMode === "setup" ? "quiz-completed" : "quiz-retaken",
        text: persona.name,
      },
    ]);
    quizMode = "setup";
    quizStep = -1;
    quizDraft = {};
    setCue("celebrate", 6e3);
    renderPanel();
    await toast("success", `${persona.name} is ready. Mate is in Home.`);
  }
  async function finishQuiz() {
    if (quizFinishing) return;
    quizFinishing = true;
    const root = appRoot();
    root.replaceChildren(
      h(
        "section",
        { class: "cm-card" },
        h("p", {}, "Mate is thinking about your answers\u2026")
      )
    );
    setCue("thinking", 12e4);
    const { persona: draftPersona, note } =
      await generatePersonaDraft(quizDraft);
    setCue(idleCue(), 0);
    const seed = hashSeed(`${draftPersona.name}|${JSON.stringify(quizDraft)}`);
    const card = h("section", { class: "cm-card" });
    card.append(
      h("h2", {}, `Meet ${draftPersona.name}`),
      h("p", {}, draftPersona.narrative)
    );
    if (note) card.append(h("p", { class: "cm-muted" }, note));
    card.append(h("h3", {}, "Pick an avatar style"));
    const row = h("div", { class: "cm-row" });
    const previewSlot = h("div", { class: "cm-row" });
    const pickStatus = h(
      "p",
      { class: "cm-muted" },
      "Pick a style, then fetch that one avatar."
    );
    let selectedStyle = null;
    let selectedSvg = "";
    const useBtn = button2(
      "Use this avatar",
      async () => {
        if (!selectedStyle) return;
        avatar = {
          style: selectedStyle.id,
          seed,
          svg: selectedSvg,
          license: selectedStyle.license,
        };
        quizFinishing = false;
        await commitQuiz(draftPersona);
      },
      "cm-btn cm-btn-primary"
    );
    useBtn.disabled = true;
    for (const style of AVATAR_STYLES) {
      const btn = h("button", { class: "cm-avatar-card", type: "button" });
      btn.append(
        h("div", { class: "cm-avatar-initial" }, draftPersona.name.slice(0, 1)),
        h("div", {}, style.label),
        h("div", { class: "cm-muted" }, style.license)
      );
      btn.addEventListener("click", async () => {
        selectedStyle = style;
        document
          .querySelectorAll(".cm-avatar-card-selected")
          .forEach((el2) => el2.classList.remove("cm-avatar-card-selected"));
        btn.classList.add("cm-avatar-card-selected");
        pickStatus.textContent = `Fetching ${style.label}\u2026`;
        previewSlot.replaceChildren();
        try {
          selectedSvg = await fetchAvatarSvg(style.id, seed);
          const holder = h("div", { class: "cm-avatar-wrap" });
          const circle = h("div", { class: "cm-avatar-circle" });
          circle.innerHTML = sanitizeSvg(selectedSvg);
          holder.append(circle);
          previewSlot.append(holder);
          pickStatus.textContent =
            "This is your avatar. Use it, or pick another style.";
        } catch {
          selectedSvg = "";
          pickStatus.textContent =
            "DiceBear unreachable right now \u2014 you can still continue with a placeholder tile, or go Back and try again.";
        }
        useBtn.disabled = false;
      });
      row.append(btn);
    }
    card.append(row, previewSlot, pickStatus, useBtn);
    card.append(
      h(
        "p",
        { class: "cm-muted" },
        "Generated once with the DiceBear HTTP API from a stable seed, then cached locally. License per style is recorded in NOTICE and your export."
      ),
      button2("Back to quiz", () => {
        quizFinishing = false;
        quizStep = QUIZ_QUESTIONS.length - 1;
        renderPanel();
      })
    );
    root.replaceChildren(card);
  }
  function quizSection() {
    const section = h("section", { class: "cm-card" });
    if (quizStep < 0) {
      section.append(
        h("h2", {}, "Welcome to Chamber Mate"),
        h(
          "p",
          {},
          "A friendly human guide for your workday: water and food nudges, time anchors, remembered intentions, and a zero-guilt Recap. Everything stays local, and every category is opt-in."
        ),
        h(
          "p",
          { class: "cm-muted" },
          "25 short questions. About two minutes. You can edit every trait and toggle later."
        ),
        button2(
          "Start the quiz",
          () => {
            quizStep = 0;
            renderPanel();
          },
          "cm-btn cm-btn-primary"
        )
      );
      return section;
    }
    const question = QUIZ_QUESTIONS[quizStep];
    if (!question) {
      section.append(h("p", {}, "Mate is thinking about your answers\u2026"));
      return section;
    }
    const progress = h("div", {
      class: "cm-progress",
      role: "progressbar",
      "aria-valuemin": "0",
      "aria-valuemax": String(QUIZ_QUESTIONS.length),
      "aria-valuenow": String(Math.min(quizStep + 1, QUIZ_QUESTIONS.length)),
      "aria-label": "Quiz progress",
    });
    progress.append(
      h("div", {
        class: "cm-progress-bar",
        style: `width:${Math.round(((quizStep + 1) / (QUIZ_QUESTIONS.length + 1)) * 100)}%`,
      })
    );
    section.append(
      progress,
      h(
        "p",
        { class: "cm-muted" },
        `Question ${quizStep + 1} of ${QUIZ_QUESTIONS.length} \xB7 ${question.group}`
      ),
      h("h2", {}, question.title),
      h("p", { class: "cm-muted" }, question.help)
    );
    if (question.kind === "single") {
      for (const opt of question.options) {
        const selected = quizDraft[question.id] === opt.value;
        const btn = button2(
          opt.label,
          () => {
            quizDraft[question.id] = opt.value;
            advanceQuiz();
          },
          `cm-choice${selected ? " cm-choice-selected" : ""}`
        );
        section.append(btn);
      }
    } else {
      const current = new Set(
        Array.isArray(quizDraft[question.id]) ? quizDraft[question.id] : []
      );
      const chips = h("div", { class: "cm-chips" });
      for (const opt of question.options) {
        const chip = button2(
          opt.label,
          () => {
            if (question.id === "medicationTimes") {
              if (opt.value === "none") {
                current.clear();
                current.add("none");
              } else {
                current.delete("none");
                if (current.has(opt.value)) current.delete(opt.value);
                else current.add(opt.value);
              }
            } else if (current.has(opt.value)) {
              current.delete(opt.value);
            } else {
              current.add(opt.value);
            }
            quizDraft[question.id] = [...current];
            renderPanel();
          },
          `cm-chip${current.has(opt.value) ? " cm-chip-selected" : ""}`
        );
        chips.append(chip);
      }
      section.append(
        chips,
        button2(
          "Next",
          () => {
            advanceQuiz();
          },
          "cm-btn cm-btn-primary"
        )
      );
    }
    const nav = h("div", { class: "cm-row", style: "margin-top:10px" });
    if (quizStep > 0) {
      nav.append(
        button2("Back", () => {
          quizStep--;
          renderPanel();
        })
      );
    }
    if (question.id === "medicationTimes") {
      nav.append(
        button2("Skip medication cues", () => {
          quizDraft[question.id] = ["none"];
          advanceQuiz();
        })
      );
    }
    section.append(nav);
    return section;
  }
  function renderPanel() {
    const root = appRoot();
    root.replaceChildren();
    if (!serviceOk && settings) {
      root.append(
        h(
          "div",
          { class: "cm-banner" },
          "Local helper not reachable. Approve the Chamber Mate local service in Settings \u2192 Extensions. Quiz, avatar, and chat still work; reminders and Day Log need the helper."
        )
      );
    }
    if (!settings || !persona) {
      root.append(quizSection());
      return;
    }
    if (settings.exited) {
      root.append(restingSection(), aboutSection(false));
      return;
    }
    root.append(
      homeSection(),
      remindersSection(),
      rememberedSection(),
      chatSection(),
      dayLogSection(),
      settingsSection(),
      aboutSection(true)
    );
    renderPendingSlots();
    if ((svcState?.pending.length ?? 0) > 0) schedulePopCollapse();
  }
  function renderPanelDynamic() {
    if (surface === "panel") renderPanel();
  }
  async function openMatePopover(anchor) {
    const rect = anchor.getBoundingClientRect();
    try {
      await host.openPopover({
        id: `mate-pop-${Date.now()}`,
        anchor: {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        },
        width: 340,
        height: 320,
        data: {},
      });
    } catch {
      await toast(
        "info",
        "Reminder pop-out needs a newer OpenChamber with popover support. Pending items are listed in the panel."
      );
    }
  }
  function renderStatus() {
    const root = appRoot();
    root.replaceChildren();
    if (settings && persona && settings.exited) {
      const card2 = h("div", { class: "cm-status-card" });
      card2.append(
        h(
          "div",
          {},
          h("strong", {}, "Chamber Mate"),
          h(
            "div",
            { class: "cm-muted" },
            "Resting \u2014 open the panel to bring Mate back."
          )
        ),
        button2("Open Mate", () => host.openSurface("plugin:chamber-mate"))
      );
      root.append(card2);
      void host.setHeight(90).catch(() => void 0);
      return;
    }
    if (!settings || !persona) {
      const card2 = h("div", { class: "cm-status-card" });
      card2.append(
        avatarWrap(true),
        h(
          "div",
          {},
          h("strong", {}, "Chamber Mate"),
          h(
            "div",
            { class: "cm-muted" },
            settings?.exited
              ? "Resting \u2014 open the panel to bring Mate back."
              : "Take the quiz to meet your guide."
          )
        )
      );
      root.append(card2);
      void host.setHeight(120).catch(() => void 0);
      return;
    }
    const card = h("div", { class: "cm-status-card" });
    const wrap = avatarWrap(true);
    const pendingCount = svcState?.pending.length ?? 0;
    const col = h("div", {});
    col.append(
      h("strong", {}, persona.name),
      h("div", { class: "cm-muted" }, cueStatusText(currentCue)),
      h("div", { "data-pending-slot": "", "aria-live": "polite" })
    );
    const actions = h("div", { class: "cm-row" });
    actions.append(
      button2("Open Mate", () => host.openSurface("plugin:chamber-mate")),
      pendingCount > 0
        ? button2("View waiting", () => openMatePopover(wrap))
        : h("span", {})
    );
    card.append(wrap, col);
    root.append(card, actions);
    renderPendingSlots();
    void host.setHeight(pendingCount > 0 ? 240 : 150).catch(() => void 0);
  }
  function renderPopover() {
    const root = appRoot();
    root.replaceChildren();
    const card = h("div", { class: "cm-status-pop" });
    const head = h("div", { class: "cm-row" });
    head.append(
      avatarWrap(true),
      h("strong", {}, persona?.name ?? "Chamber Mate"),
      button2("Close", () => host.close(), "cm-btn cm-btn-small")
    );
    card.append(
      head,
      h("div", { "data-pending-slot": "", "aria-live": "polite" })
    );
    root.append(card);
    renderPendingSlots();
    void host.setHeight(320).catch(() => void 0);
  }
  async function boot() {
    const rawSettings = await loadJson(KEYS.settings);
    const validatedSettings = rawSettings
      ? validateSettings(rawSettings)
      : null;
    settings = validatedSettings?.ok ? validatedSettings.settings : null;
    persona = (await loadJson(KEYS.persona)) ?? null;
    avatar = (await loadJson(KEYS.avatar)) ?? null;
    if (avatar && !avatar.license) {
      avatar.license =
        AVATAR_STYLES.find((s) => s.id === avatar.style)?.license ??
        "DiceBear style terms apply";
    }
    answers = (await loadJson(KEYS.answers)) ?? {};
    chat = (await loadJson(KEYS.chat)) ?? [];
    jokeUsed = (await loadJson(KEYS.jokeUsed)) ?? [];
    if (settings) {
      document.body.dataset.anim = settings.sensory.animation;
      document.body.dataset.popup = settings.sensory.popupIntensity;
    }
    await refreshServiceState();
    await executeNewExpansions();
    if (surface === "status") renderStatus();
    else if (surface === "popover") renderPopover();
    else renderPanel();
    if ((svcState?.pending.length ?? 0) > 0) {
      popExpanded = true;
      schedulePopCollapse();
      if (surface === "panel") renderPanel();
    }
  }
  host.onReady((ctx) => {
    readySeen = true;
    surface = ctx.surface;
    document.body.dataset.theme = ctx.theme.mode;
    try {
      applyHostReady(ctx, document.documentElement);
    } catch {}
    if (!booted) {
      booted = true;
      void boot();
    }
  });
  var readySeen = false;
  setTimeout(() => {
    if (!readySeen && !booted) {
      booted = true;
      surface = "panel";
      void boot();
    }
  }, 1500);
  host.onServiceEvent((event) => {
    if (event.topic !== "mate:pending") return;
    void refreshServiceState().then(async () => {
      await executeNewExpansions();
      popExpanded = true;
      schedulePopCollapse();
      const active2 = document.activeElement;
      const typing =
        active2 instanceof HTMLElement &&
        (active2.tagName === "INPUT" ||
          active2.tagName === "TEXTAREA" ||
          active2.tagName === "SELECT" ||
          active2.isContentEditable);
      if (surface === "panel") {
        if (typing) {
          renderPendingSlots();
        } else {
          renderPanel();
        }
      } else if (surface === "status") renderStatus();
      else if (surface === "popover") renderPopover();
      renderPendingSlots();
    });
  });
})();
