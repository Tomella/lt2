import HeadElement from "../components/lt-head.js";
import SessionElement from "../components/lt-session.js";
import ThemeToggleElement from "../components/lt-theme-toggle.js";

import config from "./config.js";
import { LapHistoryTracker } from "./lap-history.js";

const urlSearchParams = new URLSearchParams(window.location.search);

let id = urlSearchParams.get("id");
id = id ? id : config.defaultId;

let lastUpdate = 0;
const lapHistory = new LapHistoryTracker();

polster();
let content = document.querySelector("#content");
let modal = document.querySelector("#no-current-session");
let polPeriods = [config.updatePeriod, config.updatePeriod * 20];
let polPeriodIndex = 0;

async function polster() {
   let data = {};
   try {
      let response = await fetch(config.dataUrl + id);
      if (!response.ok) {
         modal.showModal();
         content.style.display = "none";
         polPeriodIndex = 1;
      } else {
         modal.close();
         content.style.display = "block";
         polPeriodIndex = 0;
         data = await response.json();
      }
   } catch (e) {
      modal.showModal();
      content.style.display = "none";
      polPeriodIndex = 1;
   }

   setTimeout(polster, polPeriods[polPeriodIndex]);
   let head = data.head;
   let riders = data.rider;
   if (!head || !riders) {
      return;
   }
   Object.values(riders).forEach((rider) => {
      let nation = rider.rider_nation;
      rider.country = config.countryLiteral[nation] ? config.countryLiteral[nation] : nation;
   });
   let str = JSON.stringify(data);

   if (str != lastUpdate) {
      lastUpdate = str;
      lapHistory.update(data);
      Object.values(riders).forEach((rider) => {
         rider.lap_history = JSON.stringify(lapHistory.getHistory(rider));
      });
      document.querySelector("#background").style["background-image"] = "url(" + head.calendar_event_track + ")";

      let headElement = document.querySelector("lt-head");

      Object.entries(head).forEach(([key, value]) => {
         headElement.setAttribute(key, value)
      });

      let session = document.querySelector("lt-session");
      session.data = data;

      let themeToggleElement = document.querySelector("lt-theme-toggle");
      themeToggleElement.addEventListener("theme", (ev) => {
         let clazz = ev.detail;
         let removeClass = clazz == "dark" ? "light" : "dark";
         let classList = document.querySelector("body").classList;
         classList.remove(removeClass);
         classList.add(clazz);
      });
   }
}
