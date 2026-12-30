import test from "node:test";
import assert from "node:assert/strict";
import { LapHistoryTracker, getRiderKey, getSessionKey } from "../web/assets/lap-history.js";

test("getSessionKey and getRiderKey handle missing and zero-valued fields", () => {
   assert.equal(getSessionKey(null), "");
   assert.equal(
      getSessionKey({ event_id: "600", category: "MotoGP", session_id: "2", session_shortname: "FP2" }),
      "600|MotoGP|2|FP2"
   );

   assert.equal(getRiderKey(null), "");
   assert.equal(getRiderKey({ rider_id: 0, rider_number: "99" }), "0");
   assert.equal(getRiderKey({ rider_number: "20" }), "20");
});

test("LapHistoryTracker records, deduplicates, sorts, ignores empty laps, and resets on session change", () => {
   const tracker = new LapHistoryTracker();

   const baseHead = {
      event_id: "600",
      category: "MotoGP",
      session_id: "2",
      session_shortname: "FP2"
   };

   // Poll 1: rider 20 has not completed a lap yet, rider 54 completed lap 1
   tracker.update({
      head: baseHead,
      rider: {
         "1": { rider_id: 8520, rider_number: "20", last_lap: 0, last_lap_time: "" },
         "2": { rider_id: 9867, rider_number: "54", last_lap: 1, last_lap_time: "1'31.500" }
      }
   });

   assert.deepEqual(tracker.getHistory({ rider_id: 8520 }), []);
   assert.deepEqual(tracker.getHistory({ rider_id: 9867 }), [
      { num_lap: 1, lap_time: "1'31.500" }
   ]);

   // Poll 2: rider 20 completes lap 1, rider 54 still on lap 1 (should not duplicate)
   tracker.update({
      head: baseHead,
      rider: {
         "1": { rider_id: 9867, rider_number: "54", last_lap: 1, last_lap_time: "1'31.500" },
         "2": { rider_id: 8520, rider_number: "20", last_lap: 1, last_lap_time: "1'30.900" }
      }
   });

   assert.deepEqual(tracker.getHistory({ rider_id: 8520 }), [
      { num_lap: 1, lap_time: "1'30.900" }
   ]);
   assert.deepEqual(tracker.getHistory({ rider_id: 9867 }), [
      { num_lap: 1, lap_time: "1'31.500" }
   ]);

   // Poll 3: rider 20 completes lap 2, rider 54 has placeholder '-', rider 20 lap 1 corrected
   tracker.update({
      head: baseHead,
      rider: {
         "1": { rider_id: 8520, rider_number: "20", last_lap: 2, last_lap_time: "1'29.800" },
         "2": { rider_id: 9867, rider_number: "54", last_lap: 2, last_lap_time: "-" }
      }
   });
   tracker.update({
      head: baseHead,
      rider: {
         "1": { rider_id: 8520, rider_number: "20", last_lap: 1, last_lap_time: "1'30.850" }
      }
   });

   assert.deepEqual(tracker.getHistory({ rider_id: 8520 }), [
      { num_lap: 1, lap_time: "1'30.850" },
      { num_lap: 2, lap_time: "1'29.800" }
   ]);
   assert.deepEqual(tracker.getHistory({ rider_id: 9867 }), [
      { num_lap: 1, lap_time: "1'31.500" }
   ]);

   // Session change resets history
   tracker.update({
      head: { ...baseHead, session_id: "3", session_shortname: "RAC" },
      rider: {
         "1": { rider_id: 8520, rider_number: "20", last_lap: 1, last_lap_time: "1'32.100" }
      }
   });

   assert.deepEqual(tracker.getHistory({ rider_id: 8520 }), [
      { num_lap: 1, lap_time: "1'32.100" }
   ]);
   assert.deepEqual(tracker.getHistory({ rider_id: 9867 }), []);

   tracker.reset();
   assert.deepEqual(tracker.getHistory({ rider_id: 8520 }), []);
});

test("LapHistoryElement toggles expand/collapse and emits history-toggle events", async () => {
   const registry = new Map();

   class MockElement {
      constructor(tagName = "div") {
         this.tagName = tagName.toLowerCase();
         this.attributes = new Map();
         this.children = [];
         this.listeners = new Map();
         this.hidden = false;
         this._textContent = "";
         this.className = "";
         this.parentNode = null;
      }
      set innerHTML(val) {
         if (val === "") this.children = [];
      }
      set textContent(val) {
         this._textContent = String(val);
      }
      get textContent() {
         return this._textContent;
      }
      setAttribute(k, v) {
         this.attributes.set(k, String(v));
      }
      getAttribute(k) {
         return this.attributes.has(k) ? this.attributes.get(k) : null;
      }
      appendChild(child) {
         child.parentNode = this;
         this.children.push(child);
         return child;
      }
      addEventListener(type, fn) {
         if (!this.listeners.has(type)) this.listeners.set(type, []);
         this.listeners.get(type).push(fn);
      }
      dispatchEvent(event) {
         (this.listeners.get(event.type) || []).forEach((fn) => fn(event));
         const nextTarget = this.parentNode || (event.composed ? this.host : null);
         if (event.bubbles && nextTarget) {
            nextTarget.dispatchEvent(event);
         }
         return true;
      }
      click() {
         this.dispatchEvent({ type: "click", bubbles: true });
      }
      attachShadow() {
         const root = new MockElement("shadow-root");
         root.host = this;
         this.shadowRoot = root;
         return root;
      }
      querySelector(selector) {
         if (selector.startsWith(".")) {
            const cls = selector.slice(1);
            for (const c of this.children) {
               if (c.className.split(" ").includes(cls)) return c;
               const nested = c.querySelector(selector);
               if (nested) return nested;
            }
         }
         for (const c of this.children) {
            if (c.tagName === selector.toLowerCase()) return c;
            const nested = c.querySelector(selector);
            if (nested) return nested;
         }
         return null;
      }
      cloneNode() {
         const clone = new MockElement(this.tagName);
         const empty = new MockElement("span");
         empty.className = "empty";
         const toggle = new MockElement("button");
         toggle.className = "toggle";
         toggle.setAttribute("aria-expanded", "false");
         toggle.hidden = true;
         const list = new MockElement("ul");
         list.className = "laps";
         list.hidden = true;
         clone.appendChild(empty);
         clone.appendChild(toggle);
         clone.appendChild(list);
         return clone;
      }
   }

   class MockTemplate extends MockElement {
      constructor() {
         super("template");
         this.content = new MockElement("fragment");
      }
   }

   globalThis.HTMLElement = MockElement;
   globalThis.CustomEvent = class {
      constructor(type, init = {}) {
         this.type = type;
         this.detail = init.detail;
         this.bubbles = Boolean(init.bubbles);
         this.composed = Boolean(init.composed);
      }
   };
   globalThis.customElements = {
      define(name, ctor) {
         registry.set(name, ctor);
      }
   };
   globalThis.document = {
      createElement(tag) {
         if (tag === "template") return new MockTemplate();
         const Ctor = registry.get(tag);
         return Ctor ? new Ctor() : new MockElement(tag);
      }
   };

   const { updateRowLapHistory } = await import("../web/components/lt-lap-history.js");

   const row = new MockElement("lt-table-row");
   const root = row.attachShadow({ mode: "open" });
   const hist = globalThis.document.createElement("lt-lap-history");
   hist.tagName = "lt-lap-history";
   root.appendChild(hist);

   const events = [];
   row.addEventListener("history-toggle", (e) => events.push(e.detail));

   // Empty state
   updateRowLapHistory(row, "rider_id", "8520");
   updateRowLapHistory(row, "lap_history", "[]");
   assert.equal(hist.$(".empty").hidden, false);
   assert.equal(hist.$(".toggle").hidden, true);
   assert.equal(hist.$(".laps").hidden, true);

   // Populated, collapsed by default
   updateRowLapHistory(
      row,
      "lap_history",
      JSON.stringify([
         { num_lap: 1, lap_time: "1'30.500" },
         { num_lap: 2, lap_time: "1'29.800" }
      ])
   );
   assert.equal(hist.$(".empty").hidden, true);
   assert.equal(hist.$(".toggle").hidden, false);
   assert.equal(hist.$(".toggle").textContent, "▶ 2 laps");
   assert.equal(hist.$(".toggle").getAttribute("aria-expanded"), "false");
   assert.equal(hist.$(".laps").hidden, true);
   assert.deepEqual(
      hist.$(".laps").children.map((c) => c.textContent),
      ["1 : 1'30.500", "2 : 1'29.800"]
   );

   // Click expands and notifies parent
   hist.$(".toggle").click();
   assert.equal(hist.$(".toggle").textContent, "▼ 2 laps");
   assert.equal(hist.$(".toggle").getAttribute("aria-expanded"), "true");
   assert.equal(hist.$(".laps").hidden, false);
   assert.deepEqual(events, [{ riderId: "8520", expanded: true }]);

   // Click collapses and notifies parent
   hist.$(".toggle").click();
   assert.equal(hist.$(".toggle").textContent, "▶ 2 laps");
   assert.equal(hist.$(".toggle").getAttribute("aria-expanded"), "false");
   assert.equal(hist.$(".laps").hidden, true);
   assert.deepEqual(events, [
      { riderId: "8520", expanded: true },
      { riderId: "8520", expanded: false }
   ]);

   // Attribute restoration keeps row expanded across re-renders
   updateRowLapHistory(row, "history_expanded", "true");
   assert.equal(hist.$(".toggle").getAttribute("aria-expanded"), "true");
   assert.equal(hist.$(".laps").hidden, false);
});
