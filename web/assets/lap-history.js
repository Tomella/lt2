/**
 * Builds a stable identifier for the current timing session so lap history
 * can be reset when the event, category, or session changes.
 */
export function getSessionKey(head) {
   if (!head || typeof head !== "object") {
      return "";
   }
   return [
      head.event_id ?? "",
      head.category ?? "",
      head.session_id ?? "",
      head.session_shortname ?? ""
   ].join("|");
}

/**
 * Returns the key used to track a rider across timing updates.
 */
export function getRiderKey(rider) {
   if (!rider || typeof rider !== "object") {
      return "";
   }
   const key = rider.rider_id ?? rider.rider_number;
   return key !== undefined && key !== null && key !== "" ? String(key) : "";
}

/**
 * Tracks per-rider completed lap history across live timing poll updates.
 */
export class LapHistoryTracker {
   #sessionKey = "";
   #byRider = new Map();

   update(data) {
      if (!data || !data.head || !data.rider) {
         return;
      }

      const nextSessionKey = getSessionKey(data.head);
      if (this.#sessionKey && nextSessionKey !== this.#sessionKey) {
         this.#byRider.clear();
      }
      this.#sessionKey = nextSessionKey;

      Object.values(data.rider).forEach((rider) => {
         const riderKey = getRiderKey(rider);
         if (!riderKey) {
            return;
         }

         let history = this.#byRider.get(riderKey);
         if (!history) {
            history = [];
            this.#byRider.set(riderKey, history);
         }

         const lapNum = Number(rider.last_lap);
         const lapTime = typeof rider.last_lap_time === "string"
            ? rider.last_lap_time.trim()
            : (rider.last_lap_time != null ? String(rider.last_lap_time).trim() : "");

         if (!Number.isInteger(lapNum) || lapNum <= 0 || !lapTime || lapTime === "-") {
            return;
         }

         const existing = history.find((entry) => entry.num_lap === lapNum);
         if (existing) {
            existing.lap_time = lapTime;
            return;
         }

         history.push({ num_lap: lapNum, lap_time: lapTime });
         history.sort((a, b) => a.num_lap - b.num_lap);
      });
   }

   getHistory(rider) {
      const riderKey = getRiderKey(rider);
      const history = riderKey ? this.#byRider.get(riderKey) : null;
      return history ? history.map((entry) => ({ ...entry })) : [];
   }

   reset() {
      this.#sessionKey = "";
      this.#byRider.clear();
   }
}
