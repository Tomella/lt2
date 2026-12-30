import config from "../assets/config.js"
import { LAP_HISTORY_ATTRIBUTES, updateRowLapHistory } from "./lt-lap-history.js";

const template = document.createElement('template');

template.innerHTML = `
<style>
* {
   font-family: Inconsolata, "Courier New", Courier, monospace;
}

td {
   width: 2em;
}

.rider_name {
   width: 6em;
   display: inline-block;
   white-space: nowrap;
   text-overflow: ellipsis;
   overflow: hidden;
}

.rider_surname {
   display: inline-block;
   overflow: hidden;
}

.num {
   text-align: right;
   padding-right:12px;
}

.name_container {
   width: 18em;
}

.history_cell {
   width: auto;
   white-space: nowrap;
}

@media only screen and (max-width: 800px) {
   .name_container {
      width: 6em;
   }
   .rider_name {
      display: inline-block;
      max-width: 0.8em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-right:5px;
      vertical-align: bottom;
   }
   .rider_surname {
      display: inline-block;
      max-width: 3em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      vertical-align: bottom;
   }   
   .position_num {
      width:2em;
   }
}

</style>
<td class="position num"></td>
<td class="rider_number num"></td>
<td class="name_container"><span class="rider_name"></span><span class="rider_surname"></span></td>
<td class="fixed-width  num">
   <span class="lap-time"></span>
   <span class="gap_first"></span>
</td>
<td class="fixed-width num"><span class="gap_prev"></span></td>
<td class="fixed-width num last_lap_time"></td>
<td class="fixed-width num last_lap"></td>
<td style="text-align: center;" class="status_name"></td>
<td class="history_cell"><lt-lap-history></lt-lap-history></td>
`; 

export default class RaceRowElement extends HTMLElement {
   static get observedAttributes() { return ['position', 'rider_number', 'rider_name', 'rider_surname', 
         'country', 'team_name', 'bike_name', 'num_lap', 'on_pit', 
         'number', 'lap_time', 'gap_first', 'gap_prev', 'last_lap_time', 'last_lap', 'status_name', 'color', 'text_color', ...LAP_HISTORY_ATTRIBUTES]; }

   $(selector) {
      return this.shadowRoot && this.shadowRoot.querySelector(selector);
   }

   constructor() {
      super();
      const root = this.root = this.attachShadow({ mode: 'open' });
      root.appendChild(template.content.cloneNode(true));
   }

   connectedCallback() {
      //this.shadowRoot.addEventListener('jobexpand', (e) => console.log(e));
   }

   _position(newValue) {
      let element = this.$(".position");
      if(newValue) {
         element.innerHTML = newValue;
         let pts =  config.points[newValue];
         if(pts) element.title = pts + " point" + (pts > 1 ? "s" : "");
      }
   }

   _rider_name(newValue) {
      this.names("rider_name", newValue);
   }
   
   _rider_surname(newValue) {
      this.names("rider_surname", newValue);
   }
   
   _color(value) {
      this.$(".rider_number").style.backgroundColor = "#" + value;
   }

   _text_color(value) {
      this.$(".rider_number").style.color = "#" + value;
   }

   _team_name(value) {
      this.buildTitle();
   }

   _bike_name(value) {
      this.buildTitle();
   }

   _country(value) {
      let buffer = [];
      if(this.getAttribute("rider_name")) {
         buffer.push(this.getAttribute("rider_name"));
      }
      if(this.getAttribute("rider_surname")) {
         buffer.push(this.getAttribute("rider_surname"));
      }
      if(value) {
         buffer.push('(' + value + ')');
      }
      let element = this.$(".name_container");
      element.title = buffer.join(' ');
   }

   buildTitle() {
      let buff = [];
      if(this.getAttribute("team_name")) {
         buff.push(this.getAttribute("team_name"));
      }
      if(this.getAttribute("bike_name")) {
         buff.push('(' + this.getAttribute("bike_name") + ')');
      }
      let title = buff.join(' ');
      this.$(".rider_number").title = title;
   }

   names(name, newValue) {
      let element = this.$("." + name);
      element.innerHTML = newValue;
   }
   
   attributeChangedCallback(attr, oldValue, newValue) {
      if(LAP_HISTORY_ATTRIBUTES.includes(attr)) {
         updateRowLapHistory(this, attr, newValue);
         return;
      }
      if(this["_" + attr]) {
         this["_" + attr](newValue);
      } else if(oldValue != newValue) {
         let element = this.$("." + attr);
         if(element) element.innerHTML = newValue ? newValue : "";
      }
   }
}

customElements.define('lt-race-row', RaceRowElement);
