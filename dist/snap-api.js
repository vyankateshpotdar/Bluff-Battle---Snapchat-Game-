/*! @snap/web-lens-api v0.3.0 | Copyright © 2026 Snap Inc. | MIT License */
"use strict";
(() => {
  // src/errors.ts
  var errors = Object.freeze({
    MALFORMED_REQUEST: "ERR_MALFORMED_REQUEST",
    UNKNOWN_CAPABILITY: "ERR_UNKNOWN_CAPABILITY",
    INVALID_PARAMS: "ERR_INVALID_PARAMS",
    INTERNAL: "ERR_INTERNAL",
    QUOTA_EXCEEDED: "ERR_QUOTA_EXCEEDED",
    STORAGE_UNAVAILABLE: "ERR_STORAGE_UNAVAILABLE",
    UNSUPPORTED_HOST: "ERR_UNSUPPORTED_HOST",
    NOT_INITIALIZED: "ERR_NOT_INITIALIZED",
    NO_MATCH: "ERR_NO_MATCH",
    SERVICE_UNAVAILABLE: "ERR_SERVICE_UNAVAILABLE",
    JOIN_RESTRICTED: "ERR_JOIN_RESTRICTED",
    ALREADY_IN_SESSION: "ERR_ALREADY_IN_SESSION",
    ABORTED: "ERR_ABORTED",
    SESSION_ENDED: "ERR_SESSION_ENDED",
    SESSION_TERMINATED: "ERR_SESSION_TERMINATED",
    NETWORK: "ERR_NETWORK",
    ACTION_NOT_SUPPORTED: "ERR_ACTION_NOT_SUPPORTED",
    INVITE_CANCELLED: "ERR_INVITE_CANCELLED",
    INVITE_PLAYER_LIMIT_EXCEEDED: "ERR_INVITE_PLAYER_LIMIT_EXCEEDED"
  });
  function bridgeError(code) {
    return new Error(code);
  }
  function normalizeRejection(reason) {
    const message = reason && typeof reason.message === "string" ? reason.message : typeof reason === "string" ? reason : "";
    return bridgeError(message.indexOf("ERR_") === 0 ? message : errors.INTERNAL);
  }

  // src/utils.ts
  var isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  function utf8Unit(s, i) {
    const c = s.charCodeAt(i);
    if (c < 128) return { bytes: 1, units: 1 };
    if (c < 2048) return { bytes: 2, units: 1 };
    const pair = c >= 55296 && c <= 56319 && i + 1 < s.length && (s.charCodeAt(i + 1) & 64512) === 56320;
    return pair ? { bytes: 4, units: 2 } : { bytes: 3, units: 1 };
  }
  function utf8Length(s) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s).length;
    let bytes = 0;
    let i = 0;
    while (i < s.length) {
      const unit = utf8Unit(s, i);
      bytes += unit.bytes;
      i += unit.units;
    }
    return bytes;
  }

  // src/multiplayer.ts
  var MAX_PAYLOAD_BYTES = 96 * 1024;
  var MAX_BUFFERED_MESSAGES = 256;
  var RECEIVE_LIMIT = 128;
  var isCount = (v, min) => Number.isInteger(v) && v >= min && v <= 64;
  function validMatchmaking(value) {
    if (!isObject(value)) return false;
    const { minPlayers, maxPlayers, targetPlayers, lobbyMode } = value;
    if (!isCount(minPlayers, 1) || !isCount(maxPlayers, 2) || maxPlayers < minPlayers) return false;
    if (lobbyMode !== void 0 && lobbyMode !== "open" && lobbyMode !== "classic") return false;
    return targetPlayers === void 0 || isCount(targetPlayers, 1) && targetPlayers >= minPlayers && targetPlayers <= maxPlayers;
  }
  var toLobbyState = (v) => v === "open" || v === "closed" ? v : null;
  var ACTIONS = ["joinInvitation", "resume", "inviteFriends", "findPublicMatch"];
  function validInvite(value) {
    return isObject(value) && isCount(value.min, 1) && isCount(value.max, 2) && value.max >= value.min;
  }
  function toMatchmaking(value) {
    if (!isObject(value)) return null;
    const { min, target, max, lobbyMode } = value;
    const config = {
      minPlayers: min,
      maxPlayers: max === void 0 ? target : max,
      targetPlayers: target,
      ...lobbyMode === void 0 ? {} : { lobbyMode }
    };
    return target !== void 0 && validMatchmaking(config) ? config : null;
  }
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function toBase64(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const n = bytes[i] << 16 | (bytes[i + 1] ?? 0) << 8 | (bytes[i + 2] ?? 0);
      out += B64[n >> 18] + B64[n >> 12 & 63];
      out += i + 1 < bytes.length ? B64[n >> 6 & 63] : "=";
      out += i + 2 < bytes.length ? B64[n & 63] : "=";
    }
    return out;
  }
  function fromBase64(s) {
    if (s.length % 4 || !/^[A-Z0-9+/]*={0,2}$/i.test(s)) return null;
    const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
    const bytes = new Uint8Array(s.length / 4 * 3 - pad);
    let j = 0;
    for (let i = 0; i < s.length; i += 4) {
      const n = B64.indexOf(s[i]) << 18 | B64.indexOf(s[i + 1]) << 12 | (s[i + 2] === "=" ? 0 : B64.indexOf(s[i + 2])) << 6 | (s[i + 3] === "=" ? 0 : B64.indexOf(s[i + 3]));
      bytes[j++] = n >> 16;
      if (j < bytes.length) bytes[j++] = n >> 8 & 255;
      if (j < bytes.length) bytes[j++] = n & 255;
    }
    return bytes;
  }
  var isBytes = (v) => Object.prototype.toString.call(v) === "[object Uint8Array]";
  function toUser(wire, rosterAvatars) {
    const w = wire ?? {};
    const user = {
      userId: typeof w.userId === "string" ? w.userId : "",
      connectionId: typeof w.connectionId === "string" ? w.connectionId : "",
      displayName: typeof w.displayName === "string" ? w.displayName : "",
      joinServerTimeMs: typeof w.joinServerTimeMs === "number" ? w.joinServerTimeMs : 0
    };
    if (typeof w.avatar !== "string" || w.avatar === "") return Object.freeze(user);
    rosterAvatars.add(w.avatar);
    return Object.freeze({ ...user, avatar: w.avatar });
  }
  function safely(callback) {
    try {
      callback();
    } catch (error) {
      if (typeof console !== "undefined") console.error("[snapchat] Multiplayer listener threw", error);
    }
  }
  function listen(listeners, ended, callback) {
    if (typeof callback !== "function") throw new TypeError("callback must be a function.");
    if (ended()) return () => void 0;
    const entry = (value) => callback(value);
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
    };
  }
  function emit(listeners, value) {
    for (const listener of [...listeners]) safely(() => listener(value));
  }
  function createMultiplayer({ call, push: pushes }, rosterAvatars) {
    const prefix = `mp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    let requestCount = 0;
    let busy = false;
    let live = null;
    let early = null;
    function makeSession(reply) {
      const { sessionId } = reply;
      let clockSkewMs = typeof reply.clockSkewMs === "number" ? reply.clockSkewMs : 0;
      const roster = /* @__PURE__ */ new Map();
      const localUser = toUser(reply.localUser, rosterAvatars);
      for (const wire of Array.isArray(reply.users) ? reply.users : []) {
        const user = toUser(wire, rosterAvatars);
        roster.set(user.connectionId, user);
      }
      roster.set(localUser.connectionId, localUser);
      let users = Object.freeze([...roster.values()]);
      let ended = false;
      let left;
      let buffered = [];
      const messageListeners = /* @__PURE__ */ new Set();
      const presenceListeners = /* @__PURE__ */ new Set();
      const disconnectListeners = /* @__PURE__ */ new Set();
      const hostListeners = /* @__PURE__ */ new Set();
      const lobbyListeners = /* @__PURE__ */ new Set();
      let lobbyState = toLobbyState(reply.lobbyState);
      const known = (wire) => roster.get(toUser(wire, rosterAvatars).connectionId) ?? toUser(wire, rosterAvatars);
      const hostUser = (wire) => isObject(wire) && isObject(wire.user) && typeof wire.user.connectionId === "string" && wire.user.connectionId ? wire.user : null;
      const joinedHost = hostUser(reply.host);
      let host2 = joinedHost ? known(joinedHost) : null;
      let cursor = 0;
      let catchingUp = false;
      let held = [];
      function end() {
        ended = true;
        messageListeners.clear();
        presenceListeners.clear();
        disconnectListeners.clear();
        hostListeners.clear();
        lobbyListeners.clear();
        buffered = [];
        if (live?.id === sessionId) {
          live = null;
          busy = false;
          rosterAvatars.clear();
        }
      }
      function receive(event, push) {
        if (ended) return;
        if (event === "messages") {
          const wires = (Array.isArray(push.messages) ? push.messages : []).filter(isObject);
          if (catchingUp) held.push(...wires);
          else accept(wires, false);
        } else if (event === "presence") {
          const joined = (Array.isArray(push.joined) ? push.joined : []).map((wire) => {
            const incoming = toUser(wire, rosterAvatars);
            const id = incoming.connectionId;
            const kept = !roster.has(id) && host2?.connectionId === id && host2.userId ? host2 : null;
            let user = kept ?? known(wire);
            if (kept && kept.avatar === void 0 && incoming.avatar !== void 0) user = Object.freeze({ ...kept, avatar: incoming.avatar });
            if (host2?.connectionId === id) host2 = user;
            roster.set(user.connectionId, user);
            return user;
          });
          const gone = (Array.isArray(push.left) ? push.left : []).map((wire) => {
            const user = known(wire);
            roster.delete(user.connectionId);
            return user;
          });
          users = Object.freeze([...roster.values()]);
          emit(presenceListeners, { joined, left: gone });
        } else if (event === "host") {
          const cleared = push.host === null || isObject(push.host) && isObject(push.host.user) && push.host.user.connectionId === "";
          if (!cleared && !hostUser(push.host)) return;
          const wire = hostUser(push.host);
          const next = wire ? known(wire) : null;
          if ((host2?.connectionId ?? null) === (next?.connectionId ?? null)) return;
          const previous = host2;
          host2 = next;
          emit(hostListeners, { host: next, previous });
        } else if (event === "lobby") {
          const next = toLobbyState(push.lobbyState);
          if (!next || next === lobbyState) return;
          const previous = lobbyState;
          lobbyState = next;
          emit(lobbyListeners, { lobbyState: next, previous });
        } else if (event === "clock") {
          if (typeof push.clockSkewMs === "number" && Number.isFinite(push.clockSkewMs)) clockSkewMs = push.clockSkewMs;
        } else if (event === "disconnect") {
          const code = typeof push.code === "string" && push.code.startsWith("ERR_") ? push.code : errors.INTERNAL;
          const listeners = new Set(disconnectListeners);
          end();
          emit(listeners, { code });
        }
      }
      function toMessage(m) {
        if (typeof m.payload !== "string") return null;
        const base = { sender: known(m.sender), sentServerTimeMs: typeof m.sentServerTimeMs === "number" ? m.sentServerTimeMs : 0 };
        if (m.binary !== true) return Object.freeze({ ...base, binary: false, payload: m.payload });
        const bytes = fromBase64(m.payload);
        return bytes ? Object.freeze({ ...base, binary: true, payload: bytes }) : null;
      }
      function deliver(messages) {
        if (!messages.length || ended) return;
        if (messageListeners.size) emit(messageListeners, messages);
        else {
          buffered.push(...messages);
          if (buffered.length > MAX_BUFFERED_MESSAGES) buffered.splice(0, buffered.length - MAX_BUFFERED_MESSAGES);
        }
      }
      function accept(wires, jump) {
        const sequenced = wires.filter((w) => typeof w.seq === "number").sort((a, b) => a.seq - b.seq);
        const sorted = [...sequenced, ...wires.filter((w) => typeof w.seq !== "number")];
        const out = [];
        for (let i = 0; i < sorted.length; i++) {
          const w = sorted[i];
          if (typeof w.seq === "number") {
            if (w.seq < cursor) continue;
            if (w.seq > cursor && !jump) {
              deliver(out);
              held = sorted.slice(i);
              catchUp();
              return;
            }
            cursor = w.seq + 1;
          }
          const m = toMessage(w);
          if (m) out.push(m);
        }
        deliver(out);
      }
      function nextHeldSequence() {
        let next;
        for (const wire of held) {
          if (typeof wire.seq === "number" && wire.seq >= cursor && (next === void 0 || wire.seq < next)) next = wire.seq;
        }
        return next;
      }
      function catchUp() {
        if (ended) return;
        const target = nextHeldSequence();
        const sinceSeq = cursor;
        catchingUp = true;
        call("multiplayer", "receiveMessages", { sessionId, sinceSeq, limit: RECEIVE_LIMIT }).then((reply2) => {
          if (ended) return;
          const got = (isObject(reply2) && Array.isArray(reply2.messages) ? reply2.messages : []).filter(isObject);
          accept(got, true);
          const next = nextHeldSequence();
          if (got.length >= RECEIVE_LIMIT && cursor > sinceSeq && next !== void 0 && next > cursor) {
            catchUp();
            return;
          }
          release(target);
        }, () => release(target));
      }
      function release(target) {
        catchingUp = false;
        const next = nextHeldSequence();
        if (target !== void 0 && cursor < target && next !== void 0) cursor = next;
        const pending = held;
        held = [];
        if (!ended) accept(pending, false);
      }
      const session = {
        localUser,
        get users() {
          return users;
        },
        get host() {
          return host2;
        },
        get isHost() {
          return !!host2 && host2.connectionId === localUser.connectionId;
        },
        requestHostSwitch(user) {
          if (ended) return Promise.reject(bridgeError(errors.SESSION_ENDED));
          if (user !== void 0 && (!isObject(user) || typeof user.connectionId !== "string" || !user.connectionId)) {
            return Promise.reject(bridgeError(errors.INVALID_PARAMS));
          }
          return call("multiplayer", "requestHostSwitch", { sessionId, ...user ? { connectionId: user.connectionId } : {} }).then(() => void 0);
        },
        get lobbyState() {
          return lobbyState;
        },
        setLobbyState(next) {
          if (ended) return Promise.reject(bridgeError(errors.SESSION_ENDED));
          if (next !== "open" && next !== "closed") return Promise.reject(bridgeError(errors.INVALID_PARAMS));
          return call("multiplayer", "setLobbyState", { sessionId, lobbyState: next }).then(() => void 0);
        },
        send(payload) {
          if (ended) return Promise.reject(bridgeError(errors.SESSION_ENDED));
          if (isBytes(payload)) {
            if (payload.length > MAX_PAYLOAD_BYTES) return Promise.reject(bridgeError(errors.INVALID_PARAMS));
            return call("multiplayer", "send", { sessionId, payload: toBase64(payload), binary: true }).then(() => void 0);
          }
          if (typeof payload !== "string" || utf8Length(payload) > MAX_PAYLOAD_BYTES) {
            return Promise.reject(bridgeError(errors.INVALID_PARAMS));
          }
          return call("multiplayer", "send", { sessionId, payload }).then(() => void 0);
        },
        getServerTimestampMs: () => Date.now() - clockSkewMs,
        onMessages: (callback) => listen(messageListeners, () => ended, callback),
        takeMessages() {
          const messages = buffered;
          buffered = [];
          return messages;
        },
        onPresence: (callback) => listen(presenceListeners, () => ended, callback),
        onDisconnect: (callback) => listen(disconnectListeners, () => ended, callback),
        onHostChanged: (callback) => listen(hostListeners, () => ended, callback),
        onLobbyStateChanged: (callback) => listen(lobbyListeners, () => ended, callback),
        leave() {
          if (left) return left;
          const wasLive = !ended;
          end();
          left = wasLive ? call("multiplayer", "leave", { sessionId }).then(() => void 0, () => void 0) : Promise.resolve();
          return left;
        }
      };
      return { session, receive };
    }
    pushes.add("multiplayer", "*", (push, event) => {
      if (!isObject(push) || typeof push.sessionId !== "string") return;
      if (early) early.push([event, push]);
      else if (live?.id === push.sessionId) live.state.receive(event, push);
    });
    function startSession(build) {
      let settled = false;
      let aborted = false;
      let abort = () => void 0;
      const session = new Promise((resolve, reject) => {
        const fail2 = (code) => {
          settled = true;
          reject(bridgeError(code));
        };
        const requestId = `${prefix}-${requestCount + 1}`;
        const params = build(requestId);
        if (!params) {
          fail2(errors.INVALID_PARAMS);
          return;
        }
        if (busy) {
          fail2(errors.ALREADY_IN_SESSION);
          return;
        }
        requestCount++;
        busy = true;
        const queue = [];
        early = queue;
        const stopQueueing = () => {
          if (early === queue) early = null;
        };
        abort = () => {
          aborted = true;
          busy = false;
          stopQueueing();
          fail2(errors.ABORTED);
          call("multiplayer", "abort", { requestId }).catch(() => void 0);
        };
        call("multiplayer", "createSession", params).then((reply) => {
          if (!isObject(reply) || typeof reply.sessionId !== "string") throw bridgeError(errors.INTERNAL);
          if (aborted) {
            call("multiplayer", "leave", { sessionId: reply.sessionId }).catch(() => void 0);
            return;
          }
          const state = makeSession(reply);
          live = { id: reply.sessionId, state };
          settled = true;
          resolve(state.session);
          setTimeout(() => {
            stopQueueing();
            for (const [event, push] of queue) {
              if (push.sessionId === reply.sessionId) state.receive(event, push);
            }
          }, 0);
        }).catch((error) => {
          if (aborted) return;
          busy = false;
          stopQueueing();
          fail2(error.message);
        });
      });
      return {
        session,
        abort() {
          if (!settled) abort();
        }
      };
    }
    const startAction = (action, fields = {}) => startSession(
      (requestId) => fields ? { requestId, action, ...fields } : null
    );
    return {
      getActions() {
        return call("multiplayer", "getActions", {}).then((reply) => {
          if (!isObject(reply) || !Array.isArray(reply.actions)) throw bridgeError(errors.INTERNAL);
          return { actions: reply.actions.filter((a) => ACTIONS.includes(a)) };
        });
      },
      joinInvitation: () => startAction("joinInvitation"),
      resume: () => startAction("resume"),
      inviteFriends(options) {
        const invite = validInvite(options) ? { minPlayers: options.min, maxPlayers: options.max } : null;
        return startAction("inviteFriends", invite && { invite });
      },
      findPublicMatch(options) {
        const matchmaking = toMatchmaking(options);
        return startAction("findPublicMatch", matchmaking ? { matchmaking } : null);
      }
    };
  }

  // src/push.ts
  function createPushHub(global) {
    const listeners = /* @__PURE__ */ new Map();
    const key = (capability, event) => `${capability}/${event}`;
    if (global.addEventListener) {
      global.addEventListener("snapWebLensPush", (event) => {
        const data = event && event.data;
        if (!data || !data.capability || !data.event) return;
        const list = [...listeners.get(key(data.capability, data.event)) || [], ...listeners.get(key(data.capability, "*")) || []];
        if (!list.length) return;
        let payload;
        try {
          payload = JSON.parse(data.json);
        } catch {
          return;
        }
        for (const listener of list) {
          try {
            listener(payload, data.event);
          } catch (e) {
            if (typeof console !== "undefined" && typeof console.error === "function") {
              console.error("[snapchat] push listener threw", e);
            }
          }
        }
      });
    }
    return {
      add(capability, event, callback) {
        if (typeof callback !== "function") throw new TypeError("snapchat: listener must be a function");
        const k = key(capability, event);
        const list = listeners.get(k) || [];
        list.push(callback);
        listeners.set(k, list);
        let removed = false;
        return () => {
          if (removed) return;
          removed = true;
          const current = listeners.get(k);
          const index = current ? current.indexOf(callback) : -1;
          if (current && index !== -1) current.splice(index, 1);
          if (current && !current.length) listeners.delete(k);
        };
      },
      simulate(capability, event, payload) {
        if (!global.dispatchEvent) return;
        global.dispatchEvent(
          new MessageEvent("snapWebLensPush", { data: { capability, event, json: JSON.stringify(payload) } })
        );
      }
    };
  }

  // src/stub.ts
  var STUB_VARIANTS = ["10226807", "20061402", "31151407", "30060626"];
  var STICKER_ID = /^\d{1,12}$/;
  var STUB_FRIEND_ENTRIES = [
    { avatar: "stub-friend-1", firstName: "Alex" },
    { avatar: "stub-friend-2", firstName: "Sam" },
    { avatar: "stub-friend-3" }
    // no first name, like a friend without a display name
  ];
  var STUB_FRIENDS = STUB_FRIEND_ENTRIES.map((f) => f.avatar);
  var STUB_NPCS = Array.from({ length: 20 }, (_, i) => `stub-npc-${i + 1}`);
  var STUB_MAX_BATCH_COUNT = 20;
  var PNG_URL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  var GLB_URL = "data:model/gltf-binary;base64,Z2xURgIAAABgAAAATAAAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAifSwic2NlbmUiOjAsInNjZW5lcyI6W3sibm9kZXMiOlswXX1dLCJub2RlcyI6W3t9XX0g";
  var IMPACT_STYLES = ["light", "medium", "heavy", "soft"];
  var HAPTICS_LIMITS = { maxEvents: 16, maxPatternMs: 1e3, maxBuzzMs: 500 };
  var STORAGE_LIMITS = { byteLimit: 100 * 1024, keyLimit: 256, valueLimit: 32 * 1024, keyLengthLimit: 256 };
  var ok = (value) => Promise.resolve(value);
  var fail = (code) => Promise.reject(bridgeError(code));
  var isNonEmptyString = (v) => typeof v === "string" && v.length > 0;
  var isObject2 = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  var hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function utf8Length2(s) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s).length;
    return encodeURIComponent(s).replace(/%[0-9A-F]{2}/g, "x").length;
  }
  var jsonBytes = (v) => utf8Length2(JSON.stringify(v));
  var isValidKey = (k) => isNonEmptyString(k) && utf8Length2(k) <= STORAGE_LIMITS.keyLengthLimit;
  function hasExactly(params, keys) {
    const own = Object.keys(params);
    return own.length === keys.length && keys.every((k) => hasOwn(params, k));
  }
  var isIntensity = (v) => v === void 0 || typeof v === "number" && v >= 0 && v <= 1;
  var hasOnly = (o, keys) => Object.keys(o).every((k) => keys.indexOf(k) !== -1);
  function patternLength(events) {
    if (!Array.isArray(events) || events.length < 1 || events.length > HAPTICS_LIMITS.maxEvents) return null;
    let lastT = -1;
    let end = 0;
    for (const e of events) {
      if (!isObject2(e) || !Number.isInteger(e.t) || e.t < 0 || !isIntensity(e.intensity)) return null;
      const t = e.t;
      let duration = 0;
      if (e.type === "tap") {
        if (!hasOnly(e, ["t", "type", "intensity"])) return null;
      } else if (e.type === "buzz") {
        const d = e.duration;
        if (!hasOnly(e, ["t", "type", "intensity", "duration"]) || !Number.isInteger(d) || d < 1 || d > HAPTICS_LIMITS.maxBuzzMs) return null;
        duration = d;
      } else {
        return null;
      }
      if (t <= lastT || t < end) return null;
      lastT = t;
      end = t + duration;
    }
    return end <= HAPTICS_LIMITS.maxPatternMs ? end : null;
  }
  function createStub(simulatePush) {
    let lensPlus = false;
    let store = /* @__PURE__ */ new Map();
    let storeBytes = 0;
    const leaderboards = (action, p) => {
      if (action === "submitScore") {
        const orderingOk = p.ordering === void 0 || p.ordering === "ascending" || p.ordering === "descending";
        if (!isNonEmptyString(p.leaderboardId) || !Number.isInteger(p.score) || !orderingOk) return fail(errors.INVALID_PARAMS);
        return ok({ ok: true, submittedScore: p.score, newScore: p.score });
      }
      if (action === "present") return ok({ ok: true, presented: true });
      return fail(errors.INVALID_PARAMS);
    };
    const subscription = (action) => {
      if (action === "getStatus") return ok({ eligible: lensPlus });
      if (action === "requestUpgrade") {
        if (lensPlus) return ok({ subscribed: true });
        if (typeof console !== "undefined") console.info("[snapchat stub] presenting fake upsell card (subscribes in 500ms)");
        return new Promise((resolve) => {
          setTimeout(() => {
            const flipped = !lensPlus;
            lensPlus = true;
            resolve({ subscribed: true });
            if (flipped) simulatePush("subscription", "statusChanged", { eligible: true });
          }, 500);
        });
      }
      return fail(errors.INVALID_PARAMS);
    };
    const bitmoji = (action, p) => {
      if (action === "getFriendAvatars") {
        const count = p.count;
        if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return fail(errors.INVALID_PARAMS);
        return ok({ avatars: STUB_FRIEND_ENTRIES.slice(0, Math.min(count, STUB_MAX_BATCH_COUNT)).map((f) => ({ ...f })) });
      }
      if (action === "getNpcAvatars") {
        const { count, seed } = p;
        if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return fail(errors.INVALID_PARAMS);
        if (seed !== void 0 && seed !== null && typeof seed !== "string") return fail(errors.INVALID_PARAMS);
        return ok({ avatars: STUB_NPCS.slice(0, count).map((avatar2) => ({ avatar: avatar2 })) });
      }
      if (action === "getVariants") return ok({ variants: STUB_VARIANTS.slice() });
      if (hasOwn(p, "participant")) return fail(errors.INVALID_PARAMS);
      const avatar = p.avatar;
      const known = STUB_FRIENDS.indexOf(avatar) !== -1 || STUB_NPCS.indexOf(avatar) !== -1;
      if (avatar !== void 0 && avatar !== null && !known) return fail(errors.INVALID_PARAMS);
      if (action === "getAvatarInfo") return ok({ hasAvatar: true, maxBatchCount: STUB_MAX_BATCH_COUNT });
      if (action === "get2DAvatar") {
        const variant = p.variant;
        if (variant !== void 0 && STUB_VARIANTS.indexOf(variant) === -1) {
          const isOwnAvatar = avatar === void 0 || avatar === null;
          if (!isOwnAvatar || typeof variant !== "string" || !STICKER_ID.test(variant)) return fail(errors.INVALID_PARAMS);
        }
        if (p.size !== void 0 && ["small", "normal", "large"].indexOf(p.size) === -1) return fail(errors.INVALID_PARAMS);
        return ok({ url: PNG_URL });
      }
      if (action === "get3DAvatar") {
        const levels = ["low", "medium", "high"];
        for (const key of ["meshQuality", "textureQuality"]) {
          const level = p[key];
          if (level !== void 0 && level !== null && levels.indexOf(level) === -1) return fail(errors.INVALID_PARAMS);
        }
        return ok({ url: GLB_URL });
      }
      return fail(errors.INVALID_PARAMS);
    };
    const storage = (action, p) => {
      const key = p.key;
      switch (action) {
        case "get":
          if (!hasExactly(p, ["key"]) || !isValidKey(key)) return fail(errors.INVALID_PARAMS);
          return ok(store.has(key) ? { found: true, value: JSON.parse(store.get(key)) } : { found: false });
        case "set": {
          if (!hasExactly(p, ["key", "value"]) || !isValidKey(key) || p.value === void 0) return fail(errors.INVALID_PARAMS);
          let encoded;
          try {
            encoded = JSON.stringify(p.value);
          } catch {
            return fail(errors.INVALID_PARAMS);
          }
          if (encoded === void 0 || utf8Length2(encoded) > STORAGE_LIMITS.valueLimit) return fail(errors.INVALID_PARAMS);
          const previous = store.has(key) ? jsonBytes(key) + utf8Length2(store.get(key)) : 0;
          const next = storeBytes - previous + jsonBytes(key) + utf8Length2(encoded);
          const keyCount = store.size + (previous ? 0 : 1);
          if (next > STORAGE_LIMITS.byteLimit || keyCount > STORAGE_LIMITS.keyLimit) return fail(errors.QUOTA_EXCEEDED);
          store.set(key, encoded);
          storeBytes = next;
          return ok({});
        }
        case "remove":
          if (!hasExactly(p, ["key"]) || !isValidKey(key)) return fail(errors.INVALID_PARAMS);
          if (store.has(key)) {
            storeBytes -= jsonBytes(key) + utf8Length2(store.get(key));
            store.delete(key);
          }
          return ok({});
        case "clear":
          if (!hasExactly(p, [])) return fail(errors.INVALID_PARAMS);
          store = /* @__PURE__ */ new Map();
          storeBytes = 0;
          return ok({});
        case "keys":
          if (!hasExactly(p, [])) return fail(errors.INVALID_PARAMS);
          return ok({ keys: Array.from(store.keys()).sort() });
        case "getInfo":
          if (!hasExactly(p, [])) return fail(errors.INVALID_PARAMS);
          return ok({
            bytesUsed: storeBytes,
            byteLimit: STORAGE_LIMITS.byteLimit,
            keyCount: store.size,
            keyLimit: STORAGE_LIMITS.keyLimit,
            valueLimit: STORAGE_LIMITS.valueLimit,
            persistenceMode: "inMemory"
          });
        default:
          return fail(errors.INVALID_PARAMS);
      }
    };
    const haptics = (action, p) => {
      let length = null;
      if (action === "impact") {
        if (hasOnly(p, ["style"]) && (p.style === void 0 || IMPACT_STYLES.indexOf(p.style) !== -1)) length = 0;
      } else if (action === "pattern") {
        if (hasExactly(p, ["events"])) length = patternLength(p.events);
      }
      if (length === null) return fail(errors.INVALID_PARAMS);
      return ok({});
    };
    const capabilities = {
      sdk: (action) => {
        if (action !== "getCapabilities") return fail(errors.INVALID_PARAMS);
        return ok({ capabilities: { leaderboards: 1, subscription: 1, bitmoji: 3, games_storage: 1, haptics: 1 } });
      },
      leaderboards,
      subscription,
      bitmoji,
      games_storage: storage,
      haptics
    };
    return (message) => {
      const [capability, action] = message.uri.replace("app://", "").split("/");
      const handler = hasOwn(capabilities, capability) ? capabilities[capability] : void 0;
      const params = isObject2(message.params) ? message.params : {};
      const result = handler ? handler(action, params) : fail(errors.UNKNOWN_CAPABILITY);
      if (typeof console !== "undefined") {
        result.then(
          (v) => console.info("[snapchat stub]", message.uri, params, "->", v),
          (e) => console.info("[snapchat stub]", message.uri, params, "->", e.message)
        );
      }
      return result;
    };
  }

  // src/transport.ts
  function getGlobal() {
    return typeof window !== "undefined" ? window : globalThis;
  }
  function iosTransport(bridge) {
    return (message) => {
      let reply;
      try {
        reply = bridge.postMessage(message);
      } catch {
        return Promise.reject(bridgeError(errors.INTERNAL));
      }
      return Promise.resolve(reply).catch((reason) => {
        throw normalizeRejection(reason);
      });
    };
  }
  function androidTransport(bridge) {
    const pending = /* @__PURE__ */ new Map();
    let seq = 0;
    const prefix = `${Math.random().toString(36).slice(2, 8)}-`;
    bridge.addEventListener("message", (event) => {
      let reply;
      try {
        reply = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!reply || reply.requestId == null) return;
      const entry = pending.get(String(reply.requestId));
      if (!entry) return;
      pending.delete(String(reply.requestId));
      if (reply.ok) entry.resolve(reply.payload);
      else entry.reject(bridgeError(typeof reply.error === "string" ? reply.error : errors.INTERNAL));
    });
    return (message) => new Promise((resolve, reject) => {
      const id = prefix + ++seq;
      let serialized;
      try {
        serialized = JSON.stringify({ requestId: id, uri: message.uri, params: message.params });
      } catch {
        reject(bridgeError(errors.INTERNAL));
        return;
      }
      pending.set(id, { resolve, reject });
      try {
        bridge.postMessage(serialized);
      } catch {
        pending.delete(id);
        reject(bridgeError(errors.INTERNAL));
      }
    });
  }
  var noBridgeTransport = () => Promise.reject(bridgeError(errors.UNSUPPORTED_HOST));
  var ANDROID_LENS_HOST = /(?:^|\.)web-lens\.snap\.local$/;
  function isLensHostContext(loc) {
    if (!loc) return false;
    if (typeof loc.protocol === "string" && loc.protocol.toLowerCase() === "weblens:") return true;
    return ANDROID_LENS_HOST.test((typeof loc.hostname === "string" ? loc.hostname : "").toLowerCase());
  }
  function selectTransport(global, makeStub) {
    const ios = global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.snapWebLensBridge;
    if (ios) return { transport: iosTransport(ios), isStub: false };
    const android = global.snapWebLensBridge;
    if (android && typeof android.postMessage === "function") return { transport: androidTransport(android), isStub: false };
    if (isLensHostContext(global.location)) return { transport: noBridgeTransport, isStub: false };
    if (typeof console !== "undefined" && typeof console.warn === "function") {
      console.warn("[snapchat] No native bridge. Using the DESKTOP STUB: every value is a canned fixture.");
    }
    return { transport: makeStub(), isStub: true };
  }

  // src/index.ts
  var VERSION = "0.3.0";
  var WIRE_STORAGE = "games_storage";
  var API_NAMES = /* @__PURE__ */ new Map([[WIRE_STORAGE, "storage"]]);
  function toSubmitScoreResult(reply) {
    const best = reply?.newScore;
    return typeof best === "number" ? { bestScore: best } : {};
  }
  function toUpgradeOutcome(reply) {
    const outcome = { subscribed: reply?.subscribed === true };
    if (typeof reply?.reason === "string") outcome.reason = reply.reason;
    return outcome;
  }
  function toStorageInfo(reply) {
    const info = reply ?? {};
    return {
      usedBytes: info.bytesUsed,
      maxBytes: info.byteLimit,
      keyCount: info.keyCount,
      maxKeys: info.keyLimit,
      maxValueBytes: info.valueLimit,
      persistenceMode: info.persistenceMode === "inMemory" ? "memory" : info.persistenceMode
    };
  }
  var PLACEHOLDER_BOARD_ID = "main";
  var nothing = () => void 0;
  var AVATAR_TARGET = ["avatar", "participant"];
  function get2DAvatarWireParams(params) {
    const { size, ...rest } = pickParams(params, [...AVATAR_TARGET, "variant", "size"]);
    if (size === "normal") return null;
    return size === void 0 ? rest : { ...rest, size: size === "medium" ? "normal" : size };
  }
  function toAvatarMedia(reply) {
    return { ...reply, isDefault: reply?.isDefault === true };
  }
  function toFriendAvatars(reply) {
    const list = reply && typeof reply === "object" ? reply.avatars : void 0;
    const avatars = [];
    for (const entry of Array.isArray(list) ? list : []) {
      if (typeof entry === "string") {
        avatars.push({ avatar: entry });
      } else if (entry && typeof entry === "object" && typeof entry.avatar === "string") {
        const friend = { ...entry };
        if (typeof friend.firstName !== "string" || friend.firstName === "") delete friend.firstName;
        avatars.push(friend);
      }
    }
    return { avatars };
  }
  function isValidTarget(params) {
    if (params === void 0 || params === null) return true;
    if (typeof params !== "object" || Array.isArray(params)) return false;
    const avatar = params.avatar;
    return avatar === void 0 || avatar === null || typeof avatar === "string";
  }
  function pickParams(params, keys) {
    if (params === null || typeof params !== "object" || Array.isArray(params)) return {};
    const out = {};
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(params, key)) out[key] = params[key];
    }
    return out;
  }
  function isPlayerWithoutHandle(target) {
    return isObject(target) && (target.avatar === void 0 || target.avatar === null) && typeof target.userId === "string" && typeof target.connectionId === "string";
  }
  function createApi(global) {
    const push = createPushHub(global);
    const rosterAvatars = /* @__PURE__ */ new Set();
    const { transport, isStub } = selectTransport(global, () => createStub(push.simulate));
    let caps = null;
    let subscriptionObservingPrimed = false;
    function init() {
      return call("sdk", "getCapabilities").then((reply) => {
        const discovered = reply && typeof reply === "object" ? reply.capabilities : void 0;
        const next = {};
        if (discovered && typeof discovered === "object") {
          for (const name of Object.keys(discovered)) {
            const version = discovered[name];
            if (typeof version === "number") next[API_NAMES.get(name) ?? name] = version;
          }
        }
        caps = next;
        return caps;
      }).catch((e) => {
        const code = e && typeof e.message === "string" ? e.message : "";
        if (code === errors.UNSUPPORTED_HOST || code === errors.UNKNOWN_CAPABILITY) {
          caps = {};
          return caps;
        }
        throw e;
      });
    }
    function notInitialized(call2) {
      if (caps) return null;
      if (typeof console !== "undefined") console.warn(`[snapchat] ${call2} before init(): await snapchat.init() first`);
      return Promise.reject(bridgeError(errors.NOT_INITIALIZED));
    }
    function invalidTarget(action) {
      if (typeof console !== "undefined") console.warn(`[snapchat] bitmoji.${action}(): pass a friend entry from getFriendAvatars(), not its handle`);
      return Promise.reject(bridgeError(errors.INVALID_PARAMS));
    }
    function avatarCall(action, params) {
      if (params.avatar === void 0 || params.avatar === null) return call("bitmoji", action, params);
      const early = notInitialized(`bitmoji.${action}({ avatar })`);
      if (early) return early;
      if ((caps?.bitmoji ?? 0) < 2 && !rosterAvatars.has(params.avatar)) return Promise.reject(bridgeError(errors.INVALID_PARAMS));
      return call("bitmoji", action, params);
    }
    function call(capability, action, params) {
      const p = params !== null && typeof params === "object" && !Array.isArray(params) ? params : {};
      return transport({ uri: `app://${capability}/${action}`, params: p });
    }
    const api = {
      version: VERSION,
      errors,
      get isStub() {
        return isStub;
      },
      init,
      isSupported(capability, minVersion) {
        if (!caps || !Object.prototype.hasOwnProperty.call(caps, capability)) return false;
        const required = typeof minVersion === "number" && minVersion >= 1 ? minVersion : 1;
        return caps[capability] >= required;
      },
      leaderboards: {
        submitScore: (params) => call("leaderboards", "submitScore", {
          ...params,
          leaderboardId: params?.leaderboardId || PLACEHOLDER_BOARD_ID
        }).then(toSubmitScoreResult),
        // The hosts call this action `present`.
        show: () => call("leaderboards", "present", {}).then(nothing)
      },
      subscription: {
        getStatus: () => call("subscription", "getStatus", {}),
        requestUpgrade: () => call("subscription", "requestUpgrade", {}).then(toUpgradeOutcome),
        onStatusChanged(callback) {
          const unsubscribe = push.add("subscription", "statusChanged", callback);
          if (!subscriptionObservingPrimed && !isStub) {
            subscriptionObservingPrimed = true;
            call("subscription", "getStatus", {}).catch(() => {
              subscriptionObservingPrimed = false;
            });
          }
          return unsubscribe;
        }
      },
      bitmoji: {
        getAvatarInfo: (params) => isValidTarget(params) ? avatarCall("getAvatarInfo", pickParams(params, AVATAR_TARGET)) : invalidTarget("getAvatarInfo"),
        get2DAvatar: (params) => {
          if (!isValidTarget(params)) return invalidTarget("get2DAvatar");
          const wire = get2DAvatarWireParams(params);
          return wire ? avatarCall("get2DAvatar", wire) : Promise.reject(bridgeError(errors.INVALID_PARAMS));
        },
        get3DAvatar: (params) => isValidTarget(params) ? avatarCall("get3DAvatar", pickParams(params, [...AVATAR_TARGET, "meshQuality", "textureQuality"])).then(toAvatarMedia) : invalidTarget("get3DAvatar"),
        getVariants: () => call("bitmoji", "getVariants", {}),
        // iOS reads only `count` here and ignores anything else, `participant` included.
        getFriendAvatars: (params) => notInitialized("bitmoji.getFriendAvatars()") ?? call("bitmoji", "getFriendAvatars", pickParams(params, ["count"])).then(toFriendAvatars),
        getNpcAvatars: (params) => notInitialized("bitmoji.getNpcAvatars()") ?? call("bitmoji", "getNpcAvatars", pickParams(params, ["count", "seed"])).then(toFriendAvatars)
      },
      storage: {
        get: (key) => call(WIRE_STORAGE, "get", { key }),
        set: (key, value) => call(WIRE_STORAGE, "set", { key, value }).then(nothing),
        remove: (key) => call(WIRE_STORAGE, "remove", { key }).then(nothing),
        clear: () => call(WIRE_STORAGE, "clear", {}).then(nothing),
        keys: () => call(WIRE_STORAGE, "keys", {}),
        getInfo: () => call(WIRE_STORAGE, "getInfo", {}).then(toStorageInfo)
      },
      haptics: {
        impact: (style) => call("haptics", "impact", style === void 0 ? {} : { style }).then(nothing),
        pattern: (events) => call("haptics", "pattern", { events }).then(nothing)
      },
      multiplayer: void 0
    };
    api.multiplayer = createMultiplayer({ call, push }, rosterAvatars);
    for (const action of ["getAvatarInfo", "get2DAvatar", "get3DAvatar"]) {
      const viaApi = api.bitmoji[action];
      api.bitmoji[action] = (target) => {
        if (!isPlayerWithoutHandle(target)) return viaApi(target);
        if (typeof console !== "undefined") console.warn(`[snapchat] bitmoji.${action}(): this host serves no players' Bitmoji`);
        return Promise.reject(bridgeError(errors.INVALID_PARAMS));
      };
    }
    Object.defineProperty(api, "__isSnapchatWebLensAPI", { value: true });
    return api;
  }
  function installed(global) {
    const candidate = global.snapchat;
    return candidate && candidate.__isSnapchatWebLensAPI === true ? candidate : void 0;
  }
  var host = getGlobal();
  var existing = installed(host);
  var snapchat = existing || createApi(host);
  if (!existing) {
    host.snapchat = snapchat;
    if (!host.SnapSDK) host.SnapSDK = snapchat;
  }
  var index_default = snapchat;
})();
