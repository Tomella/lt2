const template = document.createElement("template");
template.innerHTML = `
<style>
:host {
   display: inline-block;
   font-family: inherit;
   text-align: left;
   white-space: nowrap;
}

.empty {
   opacity: 0.6;
}

.toggle {
   font: inherit;
   color: inherit;
   background: transparent;
   border: 1px solid rgba(128, 128, 128, 0.5);
   border-radius: 3px;
   padding: 1px 6px;
   cursor: pointer;
}

.toggle:hover {
   border-color: currentColor;
}

.laps {
   list-style: none;
   margin: 4px 0 0 0;
   padding: 0;
}

.laps li {
   line-height: 1.3;
}
</style>
<span class="empty">-</span>
<button type="button" class="toggle" aria-expanded="false" hidden></button>
<ul class="laps" hidden></ul>
`;

export const LAP_HISTORY_ATTRIBUTES = ["rider_id", "lap_history", "history_expanded"];

/**
 * Propagates lap-history row attributes onto the row's <lt-lap-history> element.
 */
export function updateRowLapHistory(rowElement, attr, newValue) {
   const historyEl = rowElement.shadowRoot && rowElement.shadowRoot.querySelector("lt-lap-history");
   if (!historyEl) {
      return;
   }

   if (attr === "rider_id") {
      historyEl.riderId = newValue || rowElement.getAttribute("rider_number") || "";
      return;
   }

   if (attr === "lap_history") {
      if (!historyEl.riderId) {
         historyEl.riderId = rowElement.getAttribute("rider_id") || rowElement.getAttribute("rider_number") || "";
      }
      let parsed = [];
      if (newValue) {
         try {
            const candidate = JSON.parse(newValue);
            if (Array.isArray(candidate)) {
               parsed = candidate;
            }
         } catch {
            parsed = [];
         }
      }
      historyEl.laps = parsed;
      return;
   }

   if (attr === "history_expanded") {
      historyEl.expanded = newValue === "true" || newValue === "";
   }
}

export default class LapHistoryElement extends HTMLElement {
   #laps = [];
   #expanded = false;
   #riderId = "";

   $(selector) {
      return this.shadowRoot && this.shadowRoot.querySelector(selector);
   }

   constructor() {
      super();
      const root = this.attachShadow({ mode: "open" });
      root.appendChild(template.content.cloneNode(true));
      this.$(".toggle").addEventListener("click", () => {
         this.#expanded = !this.#expanded;
         this.#render();
         this.dispatchEvent(new CustomEvent("history-toggle", {
            detail: { riderId: this.#riderId, expanded: this.#expanded },
            bubbles: true,
            composed: true
         }));
      });
   }

   get riderId() {
      return this.#riderId;
   }

   set riderId(value) {
      this.#riderId = value != null ? String(value) : "";
   }

   get laps() {
      return this.#laps;
   }

   set laps(value) {
      this.#laps = Array.isArray(value) ? value : [];
      this.#render();
   }

   get expanded() {
      return this.#expanded;
   }

   set expanded(value) {
      this.#expanded = Boolean(value);
      this.#render();
   }

   #render() {
      const emptyEl = this.$(".empty");
      const toggleEl = this.$(".toggle");
      const listEl = this.$(".laps");

      if (!this.#laps.length) {
         emptyEl.hidden = false;
         toggleEl.hidden = true;
         toggleEl.setAttribute("aria-expanded", "false");
         listEl.hidden = true;
         listEl.innerHTML = "";
         return;
      }

      emptyEl.hidden = true;
      toggleEl.hidden = false;
      toggleEl.setAttribute("aria-expanded", String(this.#expanded));
      const count = this.#laps.length;
      const arrow = this.#expanded ? "▼" : "▶";
      toggleEl.textContent = `${arrow} ${count} ${count === 1 ? "lap" : "laps"}`;

      listEl.hidden = !this.#expanded;
      listEl.innerHTML = "";
      this.#laps.forEach((lap) => {
         const item = document.createElement("li");
         item.textContent = `${lap.num_lap} : ${lap.lap_time}`;
         listEl.appendChild(item);
      });
   }
}

customElements.define("lt-lap-history", LapHistoryElement);
