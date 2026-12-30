import TableElement from "./lt-table.js";
import RaceElement from "./lt-race.js";
import { getSessionKey } from "../assets/lap-history.js";

const template = document.createElement('template');
template.innerHTML = `<div></div>`;

export default class SessionElement extends HTMLElement {
   static get observedAttributes() { return ['type']; }

   #expandedRiders = new Set();
   #sessionKey = "";

   $(selector) {
      return this.shadowRoot && this.shadowRoot.querySelector(selector);
   }

   constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.appendChild(template.content.cloneNode(true));
      root.addEventListener('history-toggle', (e) => {
         const detail = e.detail || {};
         if (!detail.riderId) return;
         const key = String(detail.riderId);
         if (detail.expanded) {
            this.#expandedRiders.add(key);
         } else {
            this.#expandedRiders.delete(key);
         }
      });
   }

   connectedCallback() {
   }
   
   set data(value = {}) {      
      let target = this.$("div");
      target.innerHTML = "";
      if(value.head) {
         const nextSessionKey = getSessionKey(value.head);
         if (this.#sessionKey && nextSessionKey !== this.#sessionKey) {
            this.#expandedRiders.clear();
         }
         this.#sessionKey = nextSessionKey;

         let renderer;
         if(value.head.session_shortname.substr(0,3).toLowerCase().indexOf("rac") == 0) {
            renderer = document.createElement("lt-race");
         }  else {
            renderer = document.createElement("lt-table");
         }
         
         target.appendChild(renderer);
         renderer.data = value.rider;
         this.#syncExpandedHistory(renderer);
      }
   }

   #syncExpandedHistory(renderer) {
      if (!this.#expandedRiders.size || !renderer.shadowRoot) {
         return;
      }
      renderer.shadowRoot.querySelectorAll("lt-table-row, lt-race-row").forEach((row) => {
         const riderKey = row.getAttribute("rider_id") || row.getAttribute("rider_number");
         if (riderKey && this.#expandedRiders.has(String(riderKey))) {
            row.setAttribute("history_expanded", "true");
         }
      });
   }

   attributeChangedCallback(attr, oldValue, newValue) {
      this["_" + attr](newValue);
   }
}

customElements.define('lt-session', SessionElement);
