/* Tidigar links for AI agents and scripts.
   https://tidigar.com/llms.txt explains how to use this module.

   Run it with Node.js 20 or later, Deno or Bun:

     node tidigar-link.mjs plan.json           build a link from a plan
     node tidigar-link.mjs - < plan.json       the same, from standard input
     node tidigar-link.mjs --tree plan.json    build a Christmas tree link (/t)
     node tidigar-link.mjs --drive plan.json   build a Drive link (/d)
     node tidigar-link.mjs --embed plan.json   also print embed code
     node tidigar-link.mjs --validate "<link>"  check a finished link without rewriting it
     node tidigar-link.mjs --read "<link>" > plan.json   read a link as a plan

   Or import it: createLink(plan), readLink(link), embedCode(link, title).
   A plan has real dates and names (schema/plan-v1.json); the link is a
   readable one, `#t=1;…;e`. It validates a roadmap with the same code Tidigar
   uses when it opens a link, so a link it returns opens. Nothing is sent
   anywhere. */

const scope = { crypto: globalThis.crypto };
(function (globalThis) {
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __commonJS = (cb, mod) => function __require2() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // src/model/project-calendar.js
  var require_project_calendar = __commonJS({
    "src/model/project-calendar.js"(exports, module) {
      "use strict";
      var DAY = 864e5;
      var MINUTE = 6e4;
      var MIN_DATE = "1900-01-01";
      var MAX_DATE = "2200-12-31";
      var DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
      var CLOCK_PATTERN = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
      var NIGHT_PATTERN = /^(([01]\d|2[0-3]):[0-5]\d)-(([01]\d|2[0-3]):[0-5]\d)$/;
      function invalid(path, message) {
        throw new TypeError(`Invalid ${path}${message ? `: ${message}` : ""}`);
      }
      function parseDate(value) {
        if (typeof value !== "string" || !DATE_PATTERN.test(value)) return NaN;
        const timestamp = Date.parse(`${value}T00:00:00Z`);
        if (!Number.isFinite(timestamp)) return NaN;
        const canonical = new Date(timestamp).toISOString().slice(0, 10);
        if (canonical !== value || value < MIN_DATE || value > MAX_DATE) return NaN;
        return timestamp;
      }
      function dateValue(value, path) {
        if (!Number.isFinite(parseDate(value))) invalid(path, "expected a valid date");
        return value;
      }
      function parseClock(value) {
        if (typeof value !== "string" || !CLOCK_PATTERN.test(value)) return NaN;
        return Number.isFinite(parseDate(value.slice(0, 10))) ? Date.parse(`${value}:00Z`) : NaN;
      }
      var DAY_SCALE = Object.freeze({
        precision: "days",
        unit: DAY,
        parse: parseDate,
        iso: (date) => date.toISOString().slice(0, 10),
        min: parseDate(MIN_DATE),
        max: parseDate(MAX_DATE)
      });
      var CLOCK_SCALE = Object.freeze({
        precision: "clock",
        unit: MINUTE,
        parse: parseClock,
        iso: (date) => date.toISOString().slice(0, 16),
        min: parseDate(MIN_DATE),
        max: parseDate(MAX_DATE) + DAY - MINUTE
      });
      function timeScale(value) {
        return value === "clock" || typeof value === "string" && CLOCK_PATTERN.test(value) ? CLOCK_SCALE : DAY_SCALE;
      }
      var isClock = (value) => typeof value === "string" && CLOCK_PATTERN.test(value);
      var timeOf = (value) => timeScale(value).parse(value);
      var timeAfter = (value) => timeOf(value) + timeScale(value).unit;
      var scheduledFinish = (item) => item?.type === "milestone" ? item.start : item?.end;
      var followUpClocks = /* @__PURE__ */ new Map();
      function localFollowUpMinute(now, timeZone) {
        let clock = followUpClocks.get(timeZone);
        if (!clock) {
          clock = new Intl.DateTimeFormat("en-GB", {
            timeZone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23"
          });
          followUpClocks.set(timeZone, clock);
        }
        const parts = Object.fromEntries(
          clock.formatToParts(now).map(({ type, value }) => [type, value])
        );
        return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
      }
      function recordCompletion(project, item, previousProgress, { now = Date.now(), timeZone = project?.manifest?.timeZone } = {}) {
        if (!item || item.type === "period" || item.source) return false;
        if (Number(previousProgress) === 100 || Number(item.progress) !== 100) return false;
        const due = scheduledFinish(item);
        if (due === void 0) return false;
        const minute = localFollowUpMinute(now, timeZone);
        const value = isClock(due) ? minute : minute.slice(0, 10);
        if (item.type === "milestone") {
          if (item.start === value) return false;
          item.start = value;
          return true;
        }
        const start = timeOf(item.start) > timeOf(value) ? value : item.start;
        if (item.end === value && item.start === start) return false;
        Object.assign(item, { start, end: value });
        return true;
      }
      function recordStart(project, item, previousProgress, { now = Date.now(), timeZone = project?.manifest?.timeZone, calendar = null } = {}) {
        if (!item || item.type === "milestone" || item.type === "period" || item.source) return false;
        const progress = Number(item.progress) || 0;
        if ((Number(previousProgress) || 0) !== 0 || progress <= 0 || progress >= 100) return false;
        if (item.start === void 0 || item.end === void 0) return false;
        const minute = localFollowUpMinute(now, timeZone);
        const start = isClock(item.start) ? minute : minute.slice(0, 10);
        if (start === item.start) return false;
        let end;
        if (isClock(item.start))
          end = valueAt(timeOf(start) + timeOf(item.end) - timeOf(item.start), item.end);
        else if (calendar) {
          const length = calendar.durationOf(timeOf(item.start), timeOf(item.end));
          end = valueAt(calendar.lastWorkDay(timeOf(start), length), item.end);
        } else end = valueAt(timeOf(start) + timeOf(item.end) - timeOf(item.start), item.end);
        Object.assign(item, { start, end });
        return true;
      }
      function scheduleVariance(baseline, value, calendar) {
        const baselineTime = timeOf(baseline);
        const comparedTime = timeOf(value);
        if (!Number.isFinite(baselineTime) || !Number.isFinite(comparedTime)) return null;
        if (isClock(baseline) && isClock(value))
          return { unit: "minutes", value: (comparedTime - baselineTime) / MINUTE };
        const from = Math.floor(baselineTime / DAY) * DAY;
        const to = Math.floor(comparedTime / DAY) * DAY;
        if (!calendar) return { unit: "days", value: (to - from) / DAY };
        const count = calendar.countWorkDays(Math.min(from, to) + DAY, Math.max(from, to));
        return { unit: "work-days", value: count === 0 ? 0 : Math.sign(to - from) * count };
      }
      var startingAt = (time, like) => isClock(like) ? time : Math.ceil(time / DAY) * DAY;
      var recordTimes = (project) => (project?.items || []).flatMap(
        (item) => item.start === void 0 || item.type === "period" ? [] : [item.start]
      );
      function holdsLocalTimes(project, { only = false } = {}) {
        const times = recordTimes(project);
        return only ? times.length > 0 && times.every(isClock) : times.some(isClock);
      }
      var valueAt = (time, like) => timeScale(like).iso(new Date(time));
      function scaleValue(value, path) {
        if (!Number.isFinite(timeOf(value))) invalid(path, "expected a valid date or local time");
        return value;
      }
      function zoneValue(value, path) {
        if (typeof value !== "string" || !value || value.length > 64)
          invalid(path, "expected a time zone");
        try {
          new Intl.DateTimeFormat("en", { timeZone: value });
        } catch (_error) {
          invalid(path, "expected a named time zone");
        }
        return value;
      }
      function nightValue(value) {
        const match = typeof value === "string" && NIGHT_PATTERN.exec(value);
        if (!match || match[1] === match[3])
          invalid("manifest.nightHours", "expected two different times as HH:mm-HH:mm");
        return value;
      }
      function nightMinutes(value) {
        const match = typeof value === "string" && NIGHT_PATTERN.exec(value);
        if (!match || match[1] === match[3]) return null;
        const minutes = (text) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
        return { start: minutes(match[1]), end: minutes(match[3]) };
      }
      function dateTimestamp(value) {
        return parseDate(value);
      }
      function dayAfter(value) {
        return dateTimestamp(value) + DAY;
      }
      function ensureDateRange(start, end, path) {
        dateValue(start, `${path}.start`);
        dateValue(end, `${path}.end`);
        if (start > end) invalid(path, "start must not be after end");
      }
      function utcTimestamp(value, path) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().replace(".000Z", "Z") !== value)
          invalid(path, "must be a UTC ISO 8601 timestamp with whole seconds");
        return value;
      }
      function workCalendar(periodIndicators = []) {
        const limit = parseDate(MAX_DATE) + 400 * DAY;
        const ranges = [];
        for (const [start, end] of periodIndicators.filter(Boolean).map((period) => [parseDate(period.start), parseDate(period.end)]).filter(([start2, end2]) => Number.isFinite(start2) && Number.isFinite(end2) && start2 <= end2).sort((left, right) => left[0] - right[0])) {
          const last = ranges[ranges.length - 1];
          if (last && start <= last[1] + DAY) last[1] = Math.max(last[1], end);
          else ranges.push([start, end]);
        }
        function offWork(time) {
          let low = 0;
          let high = ranges.length - 1;
          while (low <= high) {
            const middle = low + high >> 1;
            if (time < ranges[middle][0]) high = middle - 1;
            else if (time > ranges[middle][1]) low = middle + 1;
            else return ranges[middle];
          }
          return null;
        }
        const weekend = (time) => {
          const weekday = new Date(time).getUTCDay();
          return weekday === 0 || weekday === 6;
        };
        const isWorkDay = (time) => !weekend(time) && !offWork(time);
        function firstWorkDay(time) {
          let day = time;
          while (day <= limit) {
            const range = offWork(day);
            if (range) day = range[1] + DAY;
            else if (weekend(day)) day += DAY;
            else return day;
          }
          return day;
        }
        function countWorkDays(start, end) {
          let count = 0;
          for (let day = firstWorkDay(start); day <= end; day = firstWorkDay(day + DAY)) count += 1;
          return count;
        }
        function lastWorkDay(start, duration) {
          let day = firstWorkDay(start);
          for (let count = 1; count < duration && day <= limit; count += 1) day = firstWorkDay(day + DAY);
          return day;
        }
        const durationOf = (start, end) => Math.max(1, countWorkDays(start, end));
        return { isWorkDay, firstWorkDay, countWorkDays, lastWorkDay, durationOf };
      }
      module.exports = {
        DAY,
        MINUTE,
        MIN_DATE,
        MAX_DATE,
        DATE_PATTERN,
        CLOCK_PATTERN,
        NIGHT_PATTERN,
        DAY_SCALE,
        CLOCK_SCALE,
        parseDate,
        dateValue,
        parseClock,
        timeScale,
        isClock,
        timeOf,
        timeAfter,
        scheduledFinish,
        localFollowUpMinute,
        recordCompletion,
        recordStart,
        scheduleVariance,
        startingAt,
        holdsLocalTimes,
        valueAt,
        scaleValue,
        zoneValue,
        nightValue,
        nightMinutes,
        dateTimestamp,
        dayAfter,
        ensureDateRange,
        utcTimestamp,
        workCalendar
      };
    }
  });

  // src/model/project-baseline.js
  var require_project_baseline = __commonJS({
    "src/model/project-baseline.js"(exports, module) {
      "use strict";
      var MAX_BASELINES = 20;
      var MAX_BASELINE_NAME = 100;
      var MAX_CONTRACTS = 200;
      var CONTRACT_ID = /^[A-Za-z0-9._-]{1,128}$/;
      var SCHEDULE_TRACKING_COLUMNS = Object.freeze([
        "baselineStart",
        "currentStart",
        "currentStartVariance",
        "baselineFinish",
        "currentFinish",
        "currentFinishVariance"
      ]);
      var COST_TRACKING_COLUMNS = Object.freeze([
        "budgetMinor",
        "currentEstimateMinor",
        "currentCostVarianceMinor"
      ]);
      var TRACKING_LIST_COLUMNS = Object.freeze([
        ...SCHEDULE_TRACKING_COLUMNS,
        ...COST_TRACKING_COLUMNS
      ]);
      var SCREEN_TRACKING_COLUMNS = Object.freeze({
        baselineStart: ["baselineDates"],
        currentStart: [],
        currentStartVariance: ["baselineDates"],
        baselineFinish: ["baselineDates"],
        currentFinish: [],
        currentFinishVariance: ["baselineDates"],
        budgetMinor: ["baselineCost"],
        currentEstimateMinor: [],
        currentCostVarianceMinor: ["baselineCost"]
      });
      function createFactory({
        calendar,
        kindOf,
        validEstimatedCost,
        invalid,
        requireRecord,
        requireArray,
        stringValue,
        uuidValue,
        makeIdRegistry,
        refValue,
        COST_CURRENCIES,
        PROGRESS_VALUES,
        MAX_ITEMS,
        MAX_DIMENSIONS
      }) {
        const {
          DAY,
          isClock,
          timeOf,
          timeAfter,
          scheduledFinish,
          localFollowUpMinute,
          scheduleVariance,
          scaleValue,
          utcTimestamp,
          workCalendar
        } = calendar;
        function timelineTracking(project, view, records = project?.items ?? []) {
          const baseline = /* @__PURE__ */ new Map();
          const placements = /* @__PURE__ */ new Map();
          const saved = view?.timelineShowBaseline ? new Map(
            ((view.comparedBaseline ?? project?.manifest.baseline)?.items ?? []).map((row) => [
              row.id,
              row
            ])
          ) : /* @__PURE__ */ new Map();
          let first = Infinity;
          let last = -Infinity;
          let days = false;
          let clock = false;
          for (const item of records) {
            const row = saved.get(item.id);
            if (!row?.start) continue;
            baseline.set(item.id, row);
            const end = row.end ?? row.start;
            placements.set(item.id, { start: row.start, end });
            first = Math.min(first, timeOf(row.start));
            last = Math.max(last, timeAfter(end));
            days ||= !isClock(row.start) || !isClock(end);
            clock ||= isClock(row.start) || isClock(end);
          }
          const room = days ? DAY : DAY / 24;
          const range = last >= first ? {
            start: Math.floor((first - room) / DAY) * DAY,
            end: Math.ceil((last + room) / DAY) * DAY,
            clock
          } : null;
          return { baseline, placements, range };
        }
        const followUpBaselines = /* @__PURE__ */ new WeakMap();
        function baselineFinish(project, id) {
          const rows = project?.manifest?.baseline?.items;
          if (!rows) return void 0;
          if (!followUpBaselines.has(rows))
            followUpBaselines.set(rows, new Map(rows.map((row) => [row.id, scheduledFinish(row)])));
          return followUpBaselines.get(rows).get(id);
        }
        function followUpStatus(item, { project, now = Date.now(), timeZone = project?.manifest?.timeZone, baselineDue } = {}) {
          const due = scheduledFinish(item);
          if (Number(item.progress) === 100) {
            const reference2 = baselineDue ?? baselineFinish(project, item.id) ?? due;
            return due && reference2 && timeOf(due) >= timeAfter(reference2) ? "done-late" : "done";
          }
          if (!due) return "undated";
          const localMinute = localFollowUpMinute(now, timeZone);
          if (timeOf(localMinute) >= timeAfter(due)) return "overdue";
          const reference = baselineDue ?? baselineFinish(project, item.id);
          if (reference && timeOf(due) >= timeAfter(reference)) return "behind-baseline";
          return due.slice(0, 10) === localMinute.slice(0, 10) ? "today" : "upcoming";
        }
        const activityField = (item, field) => item && kindOf(item) === "activity" ? item[field] : void 0;
        const trackingCost = (item, field) => {
          const amount = activityField(item, field);
          return validEstimatedCost(amount) ? amount : null;
        };
        function trackingVariance(baseline, start, finish, cost, workCal) {
          const budget = trackingCost(baseline, "estimatedCostMinor");
          return {
            start: scheduleVariance(activityField(baseline, "start"), start, workCal),
            finish: scheduleVariance(scheduledFinish(baseline), finish, workCal),
            costMinor: budget === null || cost === null ? null : cost - budget
          };
        }
        function summarizeTrackingCosts(amounts) {
          let totalMinor = 0;
          let known = 0;
          for (const amount of amounts) {
            if (amount === null) continue;
            totalMinor += amount;
            known += 1;
          }
          return { totalMinor: known ? totalMinor : null, known, eligible: amounts.length };
        }
        const trackingCalendar = (project) => project?.manifest?.schedule === "work-days" ? workCalendar(project.items.filter((item) => kindOf(item) === "period")) : null;
        function compareBaseline(baselineItemsList, currentItems, project) {
          const workCal = trackingCalendar(project);
          const trackedById = (items) => new Map(items.filter((item) => kindOf(item) !== "period").map((item) => [item.id, item]));
          const baselineById = trackedById(baselineItemsList);
          const currentById = trackedById(currentItems);
          const amounts = {
            baseline: [],
            current: [],
            vsCurrent: []
          };
          const rows = [];
          for (const id of /* @__PURE__ */ new Set([...currentById.keys(), ...baselineById.keys()])) {
            const baseline = baselineById.get(id);
            const current = currentById.get(id);
            const currentCost = trackingCost(current, "estimatedCostMinor");
            const vsCurrent = trackingVariance(
              baseline,
              activityField(current, "start"),
              scheduledFinish(current),
              currentCost,
              workCal
            );
            rows.push({
              id,
              scope: !baseline ? "added" : !current ? "removed" : "retained",
              vsCurrent
            });
            const baselineCanCarryCost = baseline && kindOf(baseline) === "activity";
            const currentCanCarryCost = current && kindOf(current) === "activity";
            if (baselineCanCarryCost) amounts.baseline.push(trackingCost(baseline, "estimatedCostMinor"));
            if (currentCanCarryCost) {
              amounts.current.push(currentCost);
            }
            if (baselineCanCarryCost && currentCanCarryCost) amounts.vsCurrent.push(vsCurrent.costMinor);
          }
          return {
            rows,
            cost: Object.fromEntries(
              Object.entries(amounts).map(([key, values]) => [key, summarizeTrackingCosts(values)])
            )
          };
        }
        function trackingSpan(records) {
          let start, finish;
          const amounts = [];
          for (const record of records) {
            const from = record.start;
            const to = scheduledFinish(record);
            if (from !== void 0 && (start === void 0 || timeOf(from) < timeOf(start))) start = from;
            if (to !== void 0 && (finish === void 0 || timeAfter(to) > timeAfter(finish)))
              finish = to;
            if (kindOf(record) === "activity") amounts.push(trackingCost(record, "estimatedCostMinor"));
          }
          return { start, finish, cost: summarizeTrackingCosts(amounts) };
        }
        function compareSpans(baselineRows, currentRecords, workCal) {
          const baseline = trackingSpan(baselineRows);
          const current = trackingSpan(currentRecords);
          const { totalMinor: budget } = baseline.cost;
          const { totalMinor: estimate } = current.cost;
          return {
            baseline,
            current,
            variance: {
              start: scheduleVariance(baseline.start, current.start, workCal),
              finish: scheduleVariance(baseline.finish, current.finish, workCal),
              costMinor: budget === null || estimate === null ? null : estimate - budget
            }
          };
        }
        function compareBaselineGroups(project, {
          baseline = project.manifest.baseline,
          groupBy = "",
          records = project.items,
          shown = () => true,
          groupOf
        } = {}) {
          const workCal = trackingCalendar(project);
          const tracked = (list) => list.filter((record) => kindOf(record) !== "period");
          const live = new Map(tracked(project.items).map((record) => [record.id, record]));
          const visible = new Map(tracked(records).map((record) => [record.id, record]));
          const rows = (baseline?.items ?? []).filter(
            (row) => live.has(row.id) ? visible.has(row.id) : shown(row)
          );
          const total = compareSpans(rows, [...visible.values()], workCal);
          if (!groupBy) return { total, groups: [] };
          const valueOf = groupOf ?? ((record) => record.values?.[groupBy] || "");
          const groups = /* @__PURE__ */ new Map();
          const add = (key, side, record) => {
            if (key === null) return;
            if (!groups.has(key)) groups.set(key, { baseline: [], current: [] });
            groups.get(key)[side].push(record);
          };
          for (const row of rows) {
            const record = visible.get(row.id);
            add(
              !groupOf && row.progress !== void 0 ? row.values?.[groupBy] || "" : record ? valueOf(record) : null,
              "baseline",
              row
            );
          }
          for (const record of visible.values()) add(valueOf(record), "current", record);
          const dimension = groupOf ? null : (project.manifest.dimensions ?? []).find(({ id }) => id === groupBy);
          const options = (dimension?.options ?? []).map(({ id }) => id);
          const rank = (key) => {
            const index = options.indexOf(key);
            return index >= 0 ? index : key === "" ? options.length : options.length + 1;
          };
          return {
            total,
            groups: [...groups].sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0)).map(([id, sides]) => ({
              id,
              removed: !groupOf && id !== "" && !options.includes(id),
              ...compareSpans(sides.baseline, sides.current, workCal)
            }))
          };
        }
        function baselineItem(item) {
          const { id, type, start, end, estimatedCostMinor, title, ref, progress, values } = item;
          const captured = values && Object.keys(values).sort();
          return {
            id,
            ...type === "milestone" ? { type } : {},
            ...title ? { title } : {},
            ...ref ? { ref } : {},
            ...start === void 0 ? {} : { start },
            ...end === void 0 ? {} : { end },
            ...estimatedCostMinor === void 0 ? {} : { estimatedCostMinor },
            ...progress === void 0 ? {} : { progress },
            ...captured?.length ? { values: Object.fromEntries(captured.map((key) => [key, values[key]])) } : {}
          };
        }
        function baselineItems(items) {
          return items.filter((item) => kindOf(item) !== "period").map(baselineItem).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
        }
        function derivedBaselineId(projectId, capturedAt) {
          const plan = projectId.replace(/-/g, "").toLowerCase();
          const seconds = Math.floor(Date.parse(capturedAt) / 1e3).toString(16).padStart(12, "0").slice(-12);
          const hex = seconds + "8" + plan.slice(13, 16) + "8" + plan.slice(17);
          return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        }
        const defaultBaselineName = (capturedAt) => capturedAt.slice(0, 10);
        const baselineOrder = (a, b) => a.capturedAt < b.capturedAt ? -1 : a.capturedAt > b.capturedAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
        function normalizeSnapshot(source, path, projectId, nested) {
          const { capturedAt, costCurrency } = source;
          const allowed = [
            "id",
            "name",
            "capturedAt",
            "costCurrency",
            "items",
            "contracts",
            ...nested ? [] : ["earlier"]
          ];
          if (Object.keys(source).some((key) => !allowed.includes(key)))
            invalid(path, "contains unsupported fields");
          utcTimestamp(capturedAt, path + ".capturedAt");
          const id = source.id === void 0 ? derivedBaselineId(projectId, capturedAt) : uuidValue(source.id, path + ".id");
          const name = source.name === void 0 ? defaultBaselineName(capturedAt) : stringValue(source.name, path + ".name", MAX_BASELINE_NAME, true);
          if (costCurrency !== void 0 && !COST_CURRENCIES.includes(costCurrency))
            invalid(path + ".costCurrency", "expected a supported currency");
          const ids = makeIdRegistry();
          const items = requireArray(source.items, path + ".items", MAX_ITEMS).map((record, index) => {
            const where = path + ".items[" + index + "]";
            const item = requireRecord(record, where);
            const { type, start, end, estimatedCostMinor, title, ref, progress, values } = item;
            if (type !== void 0 && type !== "milestone")
              invalid(where + ".type", "must be a milestone or omitted for an activity");
            const fields = type === "milestone" ? ["id", "type", "start", "title", "ref", "progress", "values"] : ["id", "start", "end", "estimatedCostMinor", "title", "ref", "progress", "values"];
            if (Object.keys(item).some((key) => !fields.includes(key)))
              invalid(where, "contains unsupported fields");
            const rowId = ids.add(item.id, where + ".id");
            if (title !== void 0) stringValue(title, where + ".title", 180, false);
            refValue(ref, where + ".ref");
            if (start !== void 0) scaleValue(start, where + ".start");
            if (end !== void 0) scaleValue(end, where + ".end");
            if (type === void 0 && (start === void 0 !== (end === void 0) || isClock(start) !== isClock(end) || start > end))
              invalid(where, "expected an ordered range with matching precision or no dates");
            if (estimatedCostMinor !== void 0 && (!costCurrency || !validEstimatedCost(estimatedCostMinor)))
              invalid(
                where + ".estimatedCostMinor",
                "expected a supported currency and amount in minor units"
              );
            if (progress !== void 0 && !(type === "milestone" ? [0, 100] : [...PROGRESS_VALUES]).includes(progress))
              invalid(where + ".progress", "expected the progress the record could hold");
            if (values !== void 0) {
              requireRecord(values, where + ".values");
              if (Object.keys(values).length > MAX_DIMENSIONS)
                invalid(where + ".values", `at most ${MAX_DIMENSIONS} entries`);
              for (const [dimensionId, optionId] of Object.entries(values)) {
                uuidValue(dimensionId, where + ".values");
                if (optionId !== "") uuidValue(optionId, `${where}.values.${dimensionId}`);
              }
            }
            return baselineItem({ ...item, id: rowId });
          });
          const contracts = source.contracts === void 0 ? [] : contractRows(source.contracts, path + ".contracts", Boolean(costCurrency));
          return {
            id,
            name,
            capturedAt,
            ...costCurrency ? { costCurrency } : {},
            items: baselineItems(items),
            ...contracts.length ? { contracts } : {}
          };
        }
        function contractRows(source, path, hasCurrency) {
          const rows = requireArray(source, path, MAX_CONTRACTS).map((entry, index) => {
            const where = `${path}[${index}]`;
            const row = requireRecord(entry, where);
            if (Object.keys(row).some((key) => !["id", "name", "costMinor"].includes(key)))
              invalid(where, "contains unsupported fields");
            if (typeof row.id !== "string" || !CONTRACT_ID.test(row.id))
              invalid(where + ".id", "expected an Inventory item ID");
            if (row.name !== void 0) stringValue(row.name, where + ".name", 200, false);
            if (!validEstimatedCost(row.costMinor))
              invalid(where + ".costMinor", "expected an amount in minor units");
            return {
              id: row.id,
              ...row.name ? { name: row.name } : {},
              costMinor: row.costMinor
            };
          });
          if (rows.length && !hasCurrency) invalid(path, "a contract budget needs the plan currency");
          if (new Set(rows.map(({ id }) => id)).size !== rows.length) invalid(path, "duplicate ID");
          return rows.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
        }
        function baselineEntries(baseline) {
          if (!baseline) return [];
          const { earlier = [], ...active } = baseline;
          return [active, ...earlier];
        }
        function baselineCollection(entries, activeId) {
          const active = entries.find((entry) => entry.id === activeId);
          if (!active) return void 0;
          const earlier = entries.filter((entry) => entry.id !== activeId).sort(baselineOrder);
          return { ...active, ...earlier.length ? { earlier } : {} };
        }
        function latestBaseline(entries) {
          return entries.slice().sort(baselineOrder).at(-1);
        }
        function normalizeBaseline(value, projectId) {
          const path = "manifest.baseline";
          const source = requireRecord(value, path);
          const active = normalizeSnapshot(source, path, projectId, false);
          const earlier = source.earlier === void 0 ? [] : requireArray(source.earlier, path + ".earlier", MAX_BASELINES - 1).map(
            (entry, index) => normalizeSnapshot(
              requireRecord(entry, `${path}.earlier[${index}]`),
              `${path}.earlier[${index}]`,
              projectId,
              true
            )
          );
          const entries = [active, ...earlier];
          const ids = /* @__PURE__ */ new Set();
          entries.forEach((entry, index) => {
            if (ids.has(entry.id))
              invalid(index ? `${path}.earlier[${index - 1}].id` : `${path}.id`, "duplicate ID");
            ids.add(entry.id);
          });
          return baselineCollection(entries, active.id);
        }
        function captureBaseline(project, capturedAt, { id, name, contracts } = {}) {
          const { costCurrency, projectId } = project.manifest;
          utcTimestamp(capturedAt, "capturedAt");
          const held = contracts?.length ? contractRows(contracts, "contracts", Boolean(costCurrency)) : [];
          return {
            id: id === void 0 ? derivedBaselineId(projectId, capturedAt) : uuidValue(id, "id"),
            name: name === void 0 ? defaultBaselineName(capturedAt) : stringValue(name, "name", MAX_BASELINE_NAME, true),
            capturedAt,
            ...costCurrency ? { costCurrency } : {},
            items: baselineItems(
              project.items.map((item) => ({
                ...item,
                progress: item.progress ?? 0,
                values: item.values ?? {}
              }))
            ),
            ...held.length ? { contracts: held } : {}
          };
        }
        function compareContracts(baselineContracts, current) {
          const budgets = new Map((baselineContracts ?? []).map((row) => [row.id, row]));
          const now = new Map((current ?? []).map((row) => [row.id, row]));
          const rows = [.../* @__PURE__ */ new Set([...now.keys(), ...budgets.keys()])].map((id) => {
            const budget = budgets.get(id);
            const live = now.get(id);
            const budgetMinor = budget ? budget.costMinor : null;
            const costMinor = live && validEstimatedCost(live.costMinor) ? live.costMinor : null;
            return {
              id,
              name: live?.name ?? budget?.name ?? id,
              scope: !budget ? "added" : !live ? "removed" : "retained",
              budgetMinor,
              costMinor,
              varianceMinor: budget && live && costMinor !== null ? costMinor - budgetMinor : null
            };
          });
          return {
            rows,
            budget: summarizeTrackingCosts(
              rows.filter((row) => row.scope !== "added").map((row) => row.budgetMinor)
            ),
            current: summarizeTrackingCosts(
              rows.filter((row) => row.scope !== "removed").map((row) => row.costMinor)
            ),
            variance: summarizeTrackingCosts(
              rows.filter((row) => row.scope === "retained").map((row) => row.varianceMinor)
            )
          };
        }
        const hasPlanCosts = (project) => project.items.some((item) => item.estimatedCostMinor !== void 0) || baselineEntries(project.manifest.baseline).some(
          (entry) => entry.items.some((item) => item.estimatedCostMinor !== void 0) || Boolean(entry.contracts?.length)
        );
        function hasTrackingList(project) {
          return project.sharedViews.some(
            (view) => (view.view === "list" || view.view === "run") && view.listColumns.some((key) => TRACKING_LIST_COLUMNS.includes(key))
          );
        }
        const screenTrackingFields = (view) => view?.view === "timeline" ? view.timelineShowBaseline ? ["baselineDates"] : [] : view?.view === "list" || view?.view === "run" ? Array.from(
          new Set((view.listColumns || []).flatMap((key) => SCREEN_TRACKING_COLUMNS[key] || []))
        ) : [];
        function stripTracking(project, views) {
          delete project.manifest.baseline;
          const trackingColumns = new Set(TRACKING_LIST_COLUMNS);
          for (const view of views) {
            if (!view) continue;
            delete view.timelineShowBaseline;
            for (const key of ["listColumns", "listColumnOrder"])
              if (Array.isArray(view[key]))
                view[key] = view[key].filter((column) => !trackingColumns.has(column));
            if (trackingColumns.has(view.listSort)) view.listSort = "";
          }
        }
        return {
          MAX_BASELINES,
          MAX_BASELINE_NAME,
          SCHEDULE_TRACKING_COLUMNS,
          COST_TRACKING_COLUMNS,
          TRACKING_LIST_COLUMNS,
          SCREEN_TRACKING_COLUMNS,
          timelineTracking,
          followUpStatus,
          trackingVariance,
          compareBaseline,
          compareBaselineGroups,
          derivedBaselineId,
          defaultBaselineName,
          baselineEntries,
          baselineCollection,
          latestBaseline,
          normalizeBaseline,
          captureBaseline,
          compareContracts,
          hasPlanCosts,
          hasTrackingList,
          screenTrackingFields,
          stripTracking
        };
      }
      module.exports = {
        MAX_BASELINES,
        MAX_BASELINE_NAME,
        SCHEDULE_TRACKING_COLUMNS,
        COST_TRACKING_COLUMNS,
        TRACKING_LIST_COLUMNS,
        SCREEN_TRACKING_COLUMNS,
        createFactory
      };
    }
  });

  // src/model/project-dependencies.js
  var require_project_dependencies = __commonJS({
    "src/model/project-dependencies.js"(exports, module) {
      "use strict";
      var START_AFTER_VALUES = /* @__PURE__ */ new Set([0, 25, 50, 75]);
      var STATUS_VALUES = Object.freeze(["waiting", "ready", "in-progress", "done"]);
      function createFactory({ calendar, invalid, requireRecord, requireArray, uuidValue }) {
        const { DAY, dateTimestamp, dayAfter, isClock, startingAt, timeOf, timeAfter } = calendar;
        function normalizeDependencies(value, path) {
          if (value === void 0) return [];
          const dependencies = requireArray(value, path);
          const seen = /* @__PURE__ */ new Set();
          return dependencies.map((dependency, index) => {
            const dependencyPath = `${path}[${index}]`;
            const id = uuidValue(dependency, dependencyPath);
            if (seen.has(id)) invalid(dependencyPath, "duplicate dependency");
            seen.add(id);
            return id;
          });
        }
        function normalizeStartAfter(value, dependsOn, path) {
          if (value === void 0) return {};
          const source = requireRecord(value, path);
          for (const [id, percent] of Object.entries(source))
            if (!START_AFTER_VALUES.has(percent))
              invalid(`${path}.${id}`, "must be one of 0, 25, 50, or 75");
          return Object.fromEntries(dependsOn.filter((id) => id in source).map((id) => [id, source[id]]));
        }
        function startThreshold(parent, percent = 100, workCal = null) {
          const start = dateTimestamp(parent.start);
          const after = dayAfter(parent.end);
          if (percent >= 100) return after;
          const length = workCal ? workCal.durationOf(start, after - DAY) : Math.round((after - start) / DAY);
          const days = Math.ceil(length * percent / 100);
          if (!days) return start;
          const passed = workCal ? workCal.lastWorkDay(start, days) + DAY : start + days * DAY;
          return Math.min(passed, after);
        }
        function completionBlockers(item, recordsById) {
          const blockers = [];
          for (const id of item.dependsOn || []) {
            const predecessor = recordsById.get(id);
            if (!predecessor || predecessor.type === "period") continue;
            const progress = predecessor.progress ?? 0, required = predecessor.type === "milestone" ? 100 : item.startAfter?.[id] ?? 100;
            if (required === 0 ? progress <= 0 : progress < required)
              blockers.push({ id, title: predecessor.title, progress, required });
          }
          return blockers;
        }
        function workStatus(item, recordsById) {
          if (!item || item.type === "period") return null;
          const progress = item.progress ?? 0;
          if (progress === 100) return { status: "done", waitingFor: [] };
          if (progress > 0) return { status: "in-progress", waitingFor: [] };
          const waitingFor = completionBlockers(item, recordsById);
          return { status: waitingFor.length ? "waiting" : "ready", waitingFor };
        }
        function completionDecision(item, recordsById, currentProgress = item.progress ?? 0) {
          if (currentProgress === 100) return { status: "already-complete" };
          const blockers = completionBlockers(item, recordsById);
          return blockers.length ? { status: "blocked", blockers } : { status: "eligible" };
        }
        const afterMessage = (value, end, dependency) => isClock(value) === isClock(end) ? `must be at least one ${isClock(value) ? "minute" : "day"} after dependency ${dependency} ends` : `must start after dependency ${dependency} ends`;
        function waitsUntil(parent, like) {
          if (!parent || parent.start === void 0) return NaN;
          return parent.type === "milestone" ? startingAt(timeOf(parent.start), like) : startingAt(timeAfter(parent.end), like);
        }
        function validateItemDependencies(items, path = "items") {
          const byId = new Map(items.map((item) => [item.id, item]));
          const visiting = /* @__PURE__ */ new Set();
          const visited = /* @__PURE__ */ new Set();
          function visit(item) {
            if (visited.has(item.id)) return;
            if (visiting.has(item.id)) invalid(`${path}.${item.id}.dependsOn`, "dependency cycle");
            visiting.add(item.id);
            for (const dependency of item.dependsOn || []) {
              if (!byId.has(dependency))
                invalid(`${path}.${item.id}.dependsOn`, `unknown record ${dependency}`);
              visit(byId.get(dependency));
            }
            visiting.delete(item.id);
            visited.add(item.id);
          }
          for (const item of items) visit(item);
          for (const item of items) {
            if (item.type === "milestone" && item.fixed) continue;
            for (const dependency of item.dependsOn || []) {
              const parent = byId.get(dependency);
              if (item.startAfter?.[dependency] !== void 0) {
                if (parent.type)
                  invalid(`${path}.${item.id}.startAfter`, `must name an activity, not ${dependency}`);
                if (item.start === void 0 || parent.start === void 0 || isClock(parent.start))
                  invalid(`${path}.${item.id}.startAfter`, "only day records overlap");
                if (item.start < parent.start)
                  invalid(
                    `${path}.${item.id}.start`,
                    `must not be before dependency ${dependency} starts`
                  );
                continue;
              }
              if (item.start === void 0 || parent.start === void 0) continue;
              if (timeOf(item.start) < waitsUntil(parent, item.start))
                invalid(
                  `${path}.${item.id}.start`,
                  parent.type === "milestone" ? `must not be before ${parent.fixed ? "fixed " : ""}milestone ${dependency}` : afterMessage(item.start, parent.end, dependency)
                );
            }
          }
        }
        function dateConflicts(project) {
          const items = Array.isArray(project?.items) ? project.items : [];
          const byId = new Map(items.map((item) => [item.id, item]));
          const conflicts = [];
          for (const item of items) {
            if (item.type !== "milestone" || !item.fixed || item.start === void 0) continue;
            for (const dependency of item.dependsOn || [])
              if (timeOf(item.start) < waitsUntil(byId.get(dependency), item.start))
                conflicts.push({ id: item.id, dependency });
          }
          return conflicts;
        }
        return {
          START_AFTER_VALUES,
          STATUS_VALUES,
          normalizeDependencies,
          normalizeStartAfter,
          startThreshold,
          workStatus,
          completionBlockers,
          completionDecision,
          waitsUntil,
          validateItemDependencies,
          dateConflicts
        };
      }
      module.exports = { START_AFTER_VALUES, STATUS_VALUES, createFactory };
    }
  });

  // src/model/text-match.js
  var require_text_match = __commonJS({
    "src/model/text-match.js"(exports, module) {
      "use strict";
      var SEPARATOR = /[^\p{L}\p{N}]+/u;
      var UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
      var PLAIN = /^[\x20-\x7e]*$/;
      function fold(value, locale) {
        const text = String(value ?? "").normalize("NFC");
        if (PLAIN.test(text)) return text.toLowerCase();
        return Array.from(
          text,
          (character) => Array.from(character.normalize("NFD").replace(new RegExp("\\p{M}", "gu"), "").toLocaleLowerCase(locale))[0] || character
        ).join("");
      }
      function words(query, locale) {
        return [...new Set(fold(query, locale).split(SEPARATOR).filter(Boolean))];
      }
      function position(folded, word) {
        let index = folded.indexOf(word);
        if (UNSPACED.test(word)) return index;
        while (index > 0 && !SEPARATOR.test(folded[index - 1])) index = folded.indexOf(word, index + 1);
        return index;
      }
      function containsWords(query, locale) {
        const wanted = words(query, locale);
        const raw = fold(query, locale).trim();
        if (!raw) return () => true;
        if (!wanted.length) return (text) => fold(text, locale).includes(raw);
        return (text) => {
          const folded = fold(text, locale);
          return wanted.every((word) => folded.includes(word));
        };
      }
      module.exports = Object.freeze({ fold, words, position, containsWords });
    }
  });

  // src/model/project-filters.js
  var require_project_filters = __commonJS({
    "src/model/project-filters.js"(exports, module) {
      "use strict";
      var { containsWords } = require_text_match();
      function createFactory({
        invalid,
        isRecord,
        PROGRESS_AXIS,
        PROGRESS_FILTER,
        STATUS_AXIS,
        STATUS_FILTER,
        workStatus
      }) {
        function filterSelection(value) {
          if (typeof value === "string") return value ? { values: [value], exclude: false } : null;
          if (!isRecord(value) || !Array.isArray(value.values)) return null;
          const values = [...new Set(value.values.filter((id) => typeof id === "string" && id))];
          return values.length ? { values, exclude: value.exclude === true } : null;
        }
        function filterValue({ values = [], exclude = false } = {}) {
          if (!values.length) return "";
          if (!exclude && values.length === 1) return values[0];
          return exclude ? { values: [...values], exclude: true } : { values: [...values] };
        }
        function pruneFilters(filters, dimensions = []) {
          const result = {};
          if (!isRecord(filters)) return result;
          const byId = new Map(
            [PROGRESS_FILTER, STATUS_FILTER, ...dimensions].map((dimension) => [dimension.id, dimension])
          );
          for (const [dimensionId, stored] of Object.entries(filters)) {
            const dimension = byId.get(dimensionId);
            if (!dimension) continue;
            const selection = filterSelection(stored);
            if (!selection) {
              if (stored === "") result[dimensionId] = "";
              continue;
            }
            const values = dimension.options.map((option) => option.id).filter((id) => selection.values.includes(id));
            if (values.length) result[dimensionId] = filterValue({ ...selection, values });
          }
          return result;
        }
        function normalizeFilters(value, context, path) {
          if (value === void 0 || value === null) return {};
          if (!isRecord(value)) invalid(path, "expected an object");
          if (!context.optionByDimension) return {};
          for (const [dimensionId, stored] of Object.entries(value)) {
            if (!isRecord(stored)) continue;
            const where = `${path}.${dimensionId}`;
            if (!Array.isArray(stored.values)) invalid(`${where}.values`, "expected an array");
            if (Object.keys(stored).some((key) => key !== "values" && key !== "exclude"))
              invalid(where, "only values and exclude are allowed");
            if (stored.exclude !== void 0 && typeof stored.exclude !== "boolean")
              invalid(`${where}.exclude`, "expected a boolean");
            if (stored.values.length > 100) invalid(`${where}.values`, "at most 100 values");
            if (stored.values.some((id) => typeof id !== "string"))
              invalid(`${where}.values`, "expected option IDs");
          }
          return pruneFilters(
            value,
            [...context.optionByDimension].map(([id, options]) => ({
              id,
              options: [...options].map((option) => ({ id: option }))
            }))
          );
        }
        function activityMatcher({ filters = {}, query = "" } = {}, dimensions = [], locale, options = {}) {
          const set = Object.entries(filters || {}).map(([dimension, stored]) => [dimension, filterSelection(stored)]).filter(([, selection]) => selection);
          const searching = String(query || "").trim();
          const found = containsWords(query, locale);
          const names = dimensions.map((dimension) => [
            dimension.id,
            new Map(dimension.options.map((choice) => [choice.id, choice.name]))
          ]);
          const builtInStatus = !dimensions.some((dimension) => dimension.id === STATUS_AXIS);
          const needsStatus = builtInStatus && set.some(([dimension]) => dimension === STATUS_AXIS);
          let resolveStatus = options.statusOf || null;
          if (needsStatus && !resolveStatus && options.project) {
            const byId = new Map((options.project.items || []).map((record) => [record.id, record]));
            resolveStatus = (item) => workStatus(item, byId)?.status || "";
          }
          return (item) => set.every(
            ([dimension, { values, exclude }]) => values.includes(
              dimension === PROGRESS_AXIS ? String(item.progress ?? 0) : builtInStatus && dimension === STATUS_AXIS ? resolveStatus ? resolveStatus(item) : (item.progress ?? 0) === 100 ? "done" : (item.progress ?? 0) > 0 ? "in-progress" : "ready" : item.values?.[dimension] || ""
            ) !== exclude
          ) && (!searching || found(
            (item.ref ? `${item.ref} ` : "") + item.title + " " + item.description + " " + names.map(([id, options2]) => options2.get(item.values?.[id]) || "").join(" ")
          ));
        }
        return {
          filterSelection,
          filterValue,
          pruneFilters,
          normalizeFilters,
          activityMatcher
        };
      }
      module.exports = { createFactory };
    }
  });

  // src/model/project-views.js
  var require_project_views = __commonJS({
    "src/model/project-views.js"(exports, module) {
      "use strict";
      var dependenciesModule = require_project_dependencies();
      var baselineModule = require_project_baseline();
      var { TRACKING_LIST_COLUMNS } = baselineModule;
      var VIEWS = /* @__PURE__ */ new Set([
        "grid",
        "timeline",
        "list",
        "flow",
        "dashboard",
        "wheel",
        "agenda",
        "calendar",
        "run",
        "todo",
        "resources"
      ]);
      var RESOLUTIONS = /* @__PURE__ */ new Set(["year", "quarter", "month", "week"]);
      var TEXT_MODES = /* @__PURE__ */ new Set(["hide", "beside", "run-past", "fit", "under"]);
      var ACTIVITY_ROW_MODES = /* @__PURE__ */ new Set(["single", "single-label", "compact"]);
      var MILESTONE_MODES = /* @__PURE__ */ new Set(["hide", "marker", "label", "flag"]);
      var WEEK_DAY_MODES = /* @__PURE__ */ new Set(["work", "all"]);
      var DEPENDENCY_ARROW_MODES = /* @__PURE__ */ new Set(["none", "grouped", "every"]);
      var FLOW_DIRECTIONS = /* @__PURE__ */ new Set(["auto", "horizontal", "vertical"]);
      var ASSIGNEE_AXIS = "assignee";
      var PROGRESS_AXIS = "progress";
      var STATUS_AXIS = "status";
      var FOLLOW_UP_COLOR = "follow-up-status";
      var RENAMED_VIEW_VALUES = Object.freeze({
        timelineMilestoneMode: Object.freeze({ show: "label" }),
        // Every earlier label choice reads as the title beside a short bar, the
        // default since 2026-09-29; running past the bar is now `run-past`.
        textMode: Object.freeze({
          below: "beside",
          clip: "beside",
          overflow: "beside",
          wrap: "beside",
          wrapped: "under"
        }),
        // Every earlier choice reads as the arrows within groups, the default
        // since 2026-10-02; no arrows is now `none`.
        timelineDependencyArrows: Object.freeze({
          activities: "grouped",
          all: "grouped",
          groups: "grouped",
          off: "grouped"
        })
      });
      var currentViewValue = (field, value) => RENAMED_VIEW_VALUES[field][value] ?? value;
      var PROGRESS_VALUES = /* @__PURE__ */ new Set([0, 25, 50, 75, 100]);
      var PROGRESS_FILTER = Object.freeze({
        id: PROGRESS_AXIS,
        options: Object.freeze([...PROGRESS_VALUES].map((value) => ({ id: String(value) })))
      });
      var STATUS_VALUES = dependenciesModule.STATUS_VALUES;
      var STATUS_FILTER = Object.freeze({
        id: STATUS_AXIS,
        options: Object.freeze(STATUS_VALUES.map((value) => ({ id: value })))
      });
      var MAX_VIEWS = 99;
      function createViewHelpers(deps) {
        const {
          COLOR_PATTERN,
          ENUM_VALUES,
          invalid,
          isRecord,
          requireRecord,
          requireArray,
          stringValue,
          booleanValue,
          isClock,
          scaleValue,
          ensureDateRange,
          normalizeFilters,
          contextFrom,
          ownerValue,
          makeIdRegistry,
          uuid
        } = deps;
        function normalizeDimensionReference(value, validIds, path) {
          if (value === void 0) return "";
          if (value === "") return "";
          if (typeof value !== "string" || !validIds.has(value))
            invalid(path, "must reference a manifest dimension or be empty");
          return value;
        }
        function normalizeAxisReference(value, validIds, path, board = false) {
          if (board && value === PROGRESS_AXIS) return value;
          if (board === true && value === STATUS_AXIS) return value;
          if (value === ASSIGNEE_AXIS) return value;
          if (value === void 0 || value === "") return "";
          if (typeof value !== "string" || !validIds.has(value))
            invalid(
              path,
              `must reference a manifest dimension, be "${ASSIGNEE_AXIS}"${board ? `, "${PROGRESS_AXIS}"` : ""}${board === true ? `, "${STATUS_AXIS}"` : ""} or be empty`
            );
          return value;
        }
        function normalizeColorOverrides(value, optionIds, path) {
          if (value === void 0 || value === null) return {};
          if (!isRecord(value)) invalid(path, "expected an object");
          const result = {};
          for (const [optionId, color] of Object.entries(value)) {
            if (Object.keys(result).length >= 100) break;
            if (!optionIds.has(optionId)) continue;
            if (!COLOR_PATTERN.test(color)) continue;
            result[optionId] = color;
          }
          return result;
        }
        function normalizeColumns(value, fallback, validKeys, _path) {
          if (value === void 0) return fallback.slice();
          if (!Array.isArray(value)) return fallback.slice();
          const seen = /* @__PURE__ */ new Set();
          const columns = [];
          for (const key of value) {
            if (typeof key !== "string" || !validKeys.has(key) || seen.has(key)) continue;
            seen.add(key);
            columns.push(key);
          }
          return columns;
        }
        const LIST_COLUMN_KEYS = Object.freeze([
          "title",
          "duration",
          "start",
          "end",
          "dependsOn",
          "description",
          "progress",
          "status",
          "estimatedCostMinor",
          ...TRACKING_LIST_COLUMNS
        ]);
        const RUN_SHEET_COLUMNS = Object.freeze([
          "progress",
          "title",
          "status",
          "start",
          "baselineStart",
          "currentStartVariance",
          "end",
          "baselineFinish"
        ]);
        const isListView = (view) => view === "list" || view === "run";
        function normalizeViews(value, contextInput, registry = makeIdRegistry()) {
          const context = contextFrom(contextInput);
          const views = requireArray(value, "sharedViews", MAX_VIEWS);
          const dimensions = context.dimensionIds || /* @__PURE__ */ new Set();
          const optionIds = context.optionIds || /* @__PURE__ */ new Set();
          const year = Number.isInteger(context.year) ? context.year : (/* @__PURE__ */ new Date()).getFullYear();
          const defaultStart = `${year}-01-01`;
          const defaultEnd = `${year}-12-31`;
          const columnKeys = /* @__PURE__ */ new Set([...LIST_COLUMN_KEYS, ...dimensions]);
          return views.map((view, index) => {
            const path = `sharedViews[${index}]`;
            const source = requireRecord(view, path);
            const id = registry.add(source.id, `${path}.id`);
            const projectId = ownerValue(source.projectId, context, `${path}.projectId`);
            const name = stringValue(source.name, `${path}.name`, 100, true);
            const mode = source.view === void 0 ? "grid" : source.view;
            if (!VIEWS.has(mode))
              invalid(
                `${path}.view`,
                "must be grid, timeline, list, flow, dashboard, wheel, agenda, calendar, run, or todo"
              );
            const rowAxis = normalizeAxisReference(source.row, dimensions, `${path}.row`, true);
            const col = normalizeAxisReference(source.col, dimensions, `${path}.col`, true);
            const row = rowAxis === col ? "" : rowAxis;
            const color = source.color === FOLLOW_UP_COLOR ? FOLLOW_UP_COLOR : normalizeAxisReference(source.color, dimensions, `${path}.color`, "color");
            const flowGroup = normalizeDimensionReference(
              source.flowGroup,
              dimensions,
              `${path}.flowGroup`
            );
            const group = normalizeAxisReference(source.group, dimensions, `${path}.group`);
            const timelineSummarizeBy = normalizeDimensionReference(
              source.timelineSummarizeBy,
              dimensions,
              `${path}.timelineSummarizeBy`
            );
            const resolution = source.resolution === void 0 ? "month" : source.resolution;
            if (!RESOLUTIONS.has(resolution)) invalid(`${path}.resolution`, "has an unsupported value");
            const timelineScaleRows = source.timelineScaleRows === void 0 ? 2 : source.timelineScaleRows;
            if (![1, 2, 3].includes(timelineScaleRows))
              invalid(`${path}.timelineScaleRows`, "must be 1, 2, or 3");
            const textMode = source.textMode === void 0 ? "beside" : currentViewValue("textMode", source.textMode);
            if (!TEXT_MODES.has(textMode)) invalid(`${path}.textMode`, "has an unsupported value");
            const timelineActivityRows = source.timelineActivityRows === void 0 ? "single" : source.timelineActivityRows;
            if (!ACTIVITY_ROW_MODES.has(timelineActivityRows))
              invalid(`${path}.timelineActivityRows`, "has an unsupported value");
            const timelineMilestoneMode = source.timelineMilestoneMode === void 0 ? "label" : currentViewValue("timelineMilestoneMode", source.timelineMilestoneMode);
            if (!MILESTONE_MODES.has(timelineMilestoneMode))
              invalid(`${path}.timelineMilestoneMode`, "has an unsupported value");
            const timelineWeekDays = source.timelineWeekDays === void 0 ? "work" : source.timelineWeekDays;
            if (!WEEK_DAY_MODES.has(timelineWeekDays))
              invalid(`${path}.timelineWeekDays`, "has an unsupported value");
            const timelineDependencyArrows = source.timelineDependencyArrows === void 0 ? "grouped" : currentViewValue("timelineDependencyArrows", source.timelineDependencyArrows);
            if (!DEPENDENCY_ARROW_MODES.has(timelineDependencyArrows))
              invalid(`${path}.timelineDependencyArrows`, "has an unsupported value");
            const presentationStyle = [void 0, "airy"].includes(source.presentationStyle) ? "standard" : source.presentationStyle;
            if (!ENUM_VALUES["view.presentationStyle"].includes(presentationStyle))
              invalid(`${path}.presentationStyle`, "has an unsupported value");
            const flowDirection = source.flowDirection === void 0 ? "auto" : source.flowDirection;
            if (!FLOW_DIRECTIONS.has(flowDirection))
              invalid(`${path}.flowDirection`, "has an unsupported value");
            const flowArrows = source.flowArrows === void 0 ? "curved" : source.flowArrows;
            const flowShapes = source.flowShapes === void 0 ? "capsules" : source.flowShapes;
            const wheelTitles = source.wheelTitles === void 0 ? "inside" : source.wheelTitles;
            for (const [field, value2] of [
              ["flowArrows", flowArrows],
              ["flowShapes", flowShapes],
              ["wheelTitles", wheelTitles]
            ])
              if (!ENUM_VALUES[`view.${field}`].includes(value2))
                invalid(`${path}.${field}`, "has an unsupported value");
            const timelineStart = source.timelineStart === void 0 ? defaultStart : source.timelineStart;
            const timelineEnd = source.timelineEnd === void 0 ? defaultEnd : source.timelineEnd;
            ensureDateRange(timelineStart, timelineEnd, path);
            const frame = {};
            if (source.timelineFrameStart !== void 0 || source.timelineFrameEnd !== void 0) {
              if (source.timelineFrameStart === void 0 || source.timelineFrameEnd === void 0)
                invalid(path, "a timeline frame needs timelineFrameStart and timelineFrameEnd");
              const frameStart = scaleValue(source.timelineFrameStart, `${path}.timelineFrameStart`);
              const frameEnd = scaleValue(source.timelineFrameEnd, `${path}.timelineFrameEnd`);
              if (isClock(frameStart) !== isClock(frameEnd))
                invalid(path, "a timeline frame must be two dates or two local times");
              if (frameStart > frameEnd) invalid(path, "a timeline frame must not end before it starts");
              Object.assign(frame, { timelineFrameStart: frameStart, timelineFrameEnd: frameEnd });
            }
            const listFallback = ["title", "start", "end", ...dimensions];
            const listSort = source.listSort === void 0 ? "" : source.listSort;
            if (typeof listSort !== "string") invalid(`${path}.listSort`, "expected a column key");
            const listCostGroup = source.listCostGroup ?? "";
            if (typeof listCostGroup !== "string")
              invalid(`${path}.listCostGroup`, "expected a dimension key");
            return {
              id,
              projectId,
              name,
              view: mode,
              row,
              col,
              color,
              presentationStyle,
              colorOverrides: normalizeColorOverrides(
                source.colorOverrides,
                optionIds,
                `${path}.colorOverrides`
              ),
              group,
              resolution,
              timelineScaleRows,
              timelineShowWeeks: booleanValue(
                source.timelineShowWeeks,
                `${path}.timelineShowWeeks`,
                true
              ),
              timelineShowQuarters: booleanValue(
                source.timelineShowQuarters,
                `${path}.timelineShowQuarters`,
                true
              ),
              timelineWeekNumbers: booleanValue(
                source.timelineWeekNumbers,
                `${path}.timelineWeekNumbers`,
                true
              ),
              timelineShowToday: booleanValue(
                source.timelineShowToday,
                `${path}.timelineShowToday`,
                false
              ),
              timelineShowPeriodNames: booleanValue(
                source.timelineShowPeriodNames,
                `${path}.timelineShowPeriodNames`,
                false
              ),
              ...booleanValue(source.timelineShowBaseline, `${path}.timelineShowBaseline`, false) ? { timelineShowBaseline: true } : {},
              textMode,
              filters: normalizeFilters(source.filters, context, `${path}.filters`),
              query: source.query === void 0 ? "" : stringValue(source.query, `${path}.query`, 200, false),
              hideEmptyRows: booleanValue(source.hideEmptyRows, `${path}.hideEmptyRows`, true),
              hideEmptyColumns: booleanValue(source.hideEmptyColumns, `${path}.hideEmptyColumns`, true),
              hideEmptyTimelineGroups: booleanValue(
                source.hideEmptyTimelineGroups,
                `${path}.hideEmptyTimelineGroups`,
                true
              ),
              hideUnconnectedActivities: booleanValue(
                source.hideUnconnectedActivities,
                `${path}.hideUnconnectedActivities`,
                false
              ),
              flowGroupMilestones: booleanValue(
                source.flowGroupMilestones,
                `${path}.flowGroupMilestones`,
                false
              ),
              hideEmptyFlowGroups: booleanValue(
                source.hideEmptyFlowGroups,
                `${path}.hideEmptyFlowGroups`,
                false
              ),
              flowHideDates: booleanValue(source.flowHideDates, `${path}.flowHideDates`, false),
              ...booleanValue(source.flowThroughLinks, `${path}.flowThroughLinks`, true) ? {} : { flowThroughLinks: false },
              showAssignee: booleanValue(source.showAssignee, `${path}.showAssignee`, true),
              showRefs: booleanValue(source.showRefs, `${path}.showRefs`, false),
              ...booleanValue(source.showCostSummary, `${path}.showCostSummary`, false) ? { showCostSummary: true } : {},
              timelineActivityRows,
              timelineMilestoneMode,
              timelineMilestonesBesideWork: booleanValue(
                source.timelineMilestonesBesideWork,
                `${path}.timelineMilestonesBesideWork`,
                false
              ),
              timelineSummarizeBy,
              timelineWeekDays,
              timelineDependencyArrows,
              flowDirection,
              flowArrows,
              flowShapes,
              wheelTitles,
              flowGroup,
              timelineStart,
              timelineEnd,
              ...frame,
              listColumns: normalizeColumns(
                source.listColumns,
                listFallback,
                columnKeys,
                `${path}.listColumns`
              ),
              listColumnOrder: normalizeColumns(
                source.listColumnOrder,
                listFallback,
                columnKeys,
                `${path}.listColumnOrder`
              ),
              listCostGroup: dimensions.has(listCostGroup) || listCostGroup === ASSIGNEE_AXIS ? listCostGroup : "",
              listSort: columnKeys.has(listSort) ? listSort : "",
              listSortDescending: booleanValue(
                source.listSortDescending,
                `${path}.listSortDescending`,
                false
              ),
              // A Run sheet always has its own columns, sorted by Start.
              ...mode === "run" ? {
                listColumns: RUN_SHEET_COLUMNS.slice(),
                listColumnOrder: RUN_SHEET_COLUMNS.slice(),
                listSort: "start",
                listSortDescending: false
              } : {}
            };
          });
        }
        function classicView(manifest, name, range = null) {
          const { dimensions, year } = manifest;
          const group = dimensions[0]?.id || "";
          const columns = ["title", "start", "end", ...dimensions.map((dimension) => dimension.id)];
          return {
            id: uuid(),
            ...manifest.projectId ? { projectId: manifest.projectId } : {},
            name,
            view: "timeline",
            row: "",
            col: "",
            color: "",
            colorOverrides: {},
            group,
            resolution: "month",
            timelineShowToday: true,
            textMode: "hide",
            filters: {},
            query: "",
            hideEmptyRows: false,
            hideEmptyColumns: false,
            hideEmptyTimelineGroups: true,
            hideUnconnectedActivities: false,
            flowGroupMilestones: false,
            hideEmptyFlowGroups: false,
            flowHideDates: false,
            timelineActivityRows: "single-label",
            timelineMilestoneMode: "flag",
            timelineMilestonesBesideWork: true,
            showRefs: true,
            timelineSummarizeBy: group,
            timelineWeekDays: "work",
            timelineDependencyArrows: "grouped",
            flowDirection: "auto",
            flowArrows: "curved",
            flowShapes: "capsules",
            wheelTitles: "inside",
            flowGroup: "",
            timelineStart: range?.start || `${year}-01-01`,
            timelineEnd: range?.end || `${year}-12-31`,
            listColumns: columns.slice(),
            listColumnOrder: columns.slice()
          };
        }
        function overviewView(manifest, name, colorBy = manifest.dimensions[0]?.id || "") {
          const { dimensions, year } = manifest;
          const columns = ["title", "start", "end", ...dimensions.map((dimension) => dimension.id)];
          return {
            id: uuid(),
            ...manifest.projectId ? { projectId: manifest.projectId } : {},
            name,
            view: "grid",
            row: dimensions[0]?.id || "",
            col: "progress",
            color: colorBy,
            colorOverrides: {},
            group: dimensions[0]?.id || "",
            resolution: "month",
            textMode: "beside",
            filters: {},
            query: "",
            hideEmptyRows: false,
            hideEmptyColumns: false,
            hideEmptyTimelineGroups: true,
            hideUnconnectedActivities: false,
            flowGroupMilestones: false,
            hideEmptyFlowGroups: false,
            flowHideDates: false,
            timelineActivityRows: "single",
            timelineMilestoneMode: "label",
            timelineWeekDays: "work",
            timelineDependencyArrows: "grouped",
            flowDirection: "auto",
            flowArrows: "curved",
            flowShapes: "capsules",
            wheelTitles: "inside",
            flowGroup: "",
            timelineStart: `${year}-01-01`,
            timelineEnd: `${year}-12-31`,
            listColumns: columns.slice(),
            listColumnOrder: columns.slice()
          };
        }
        return {
          LIST_COLUMN_KEYS,
          RUN_SHEET_COLUMNS,
          isListView,
          normalizeDimensionReference,
          normalizeAxisReference,
          normalizeColorOverrides,
          normalizeColumns,
          normalizeViews,
          classicView,
          overviewView
        };
      }
      module.exports = {
        VIEWS,
        RESOLUTIONS,
        TEXT_MODES,
        ACTIVITY_ROW_MODES,
        MILESTONE_MODES,
        WEEK_DAY_MODES,
        DEPENDENCY_ARROW_MODES,
        FLOW_DIRECTIONS,
        ASSIGNEE_AXIS,
        PROGRESS_AXIS,
        STATUS_AXIS,
        FOLLOW_UP_COLOR,
        RENAMED_VIEW_VALUES,
        currentViewValue,
        PROGRESS_VALUES,
        PROGRESS_FILTER,
        STATUS_VALUES,
        STATUS_FILTER,
        MAX_VIEWS,
        createViewHelpers
      };
    }
  });

  // src/model/project-codecs.js
  var require_project_codecs = __commonJS({
    "src/model/project-codecs.js"(exports, module) {
      "use strict";
      function createCodecs(deps) {
        const { invalid, requireRecord, parseJsonInput, normalizeProject } = deps;
        function encodeFile(project) {
          return { format: "tidigar-project", project: normalizeProject(project) };
        }
        function decodeFile(value) {
          const source = requireRecord(parseJsonInput(value, "file"), "file");
          if (source.format !== "tidigar-project") invalid("file.format", "must be tidigar-project");
          return normalizeProject(source.project);
        }
        function encodeBackup(projects) {
          if (!Array.isArray(projects)) invalid("projects", "expected an array");
          return {
            format: "tidigar-backup",
            projects: projects.map((project) => normalizeProject(project))
          };
        }
        function decodeBackup(value) {
          const source = requireRecord(parseJsonInput(value, "backup"), "backup");
          if (source.format !== "tidigar-backup") invalid("backup.format", "must be tidigar-backup");
          if (!Array.isArray(source.projects)) invalid("backup.projects", "expected an array");
          return source.projects.map((project) => normalizeProject(project));
        }
        function stringify(value, space = 2) {
          return JSON.stringify(value, null, space);
        }
        function parse(value) {
          if (typeof value !== "string") return value;
          try {
            return JSON.parse(value);
          } catch (_error) {
            invalid("JSON", "invalid JSON");
          }
        }
        const OMIT = Symbol("omit");
        const UNSAFE_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
        function sanitizeJson(value, seen, path, inArray) {
          if (value === null) return null;
          switch (typeof value) {
            case "string":
            case "boolean":
              return value;
            case "number":
              return Number.isFinite(value) ? value : null;
            case "undefined":
            case "function":
            case "symbol":
            case "bigint":
              return inArray ? null : OMIT;
            case "object":
              break;
            default:
              return inArray ? null : OMIT;
          }
          if (seen.has(value)) invalid(path, "contains a circular reference");
          seen.add(value);
          let result;
          if (Array.isArray(value)) {
            result = value.map((entry, index) => {
              const sanitized = sanitizeJson(entry, seen, `${path}[${index}]`, true);
              return sanitized === OMIT ? null : sanitized;
            });
          } else if (value instanceof Date) {
            result = Number.isFinite(value.getTime()) ? value.toISOString() : null;
          } else {
            result = {};
            for (const [key, entry] of Object.entries(value)) {
              if (UNSAFE_KEYS.has(key)) continue;
              const sanitized = sanitizeJson(entry, seen, `${path}.${key}`, false);
              if (sanitized !== OMIT) result[key] = sanitized;
            }
          }
          seen.delete(value);
          return result;
        }
        function serializeViewState(value) {
          const sanitized = sanitizeJson(value, /* @__PURE__ */ new Set(), "viewState", false);
          return JSON.stringify(sanitized === OMIT ? null : sanitized);
        }
        function deserializeViewState(value) {
          const parsed = parseJsonInput(value, "viewState");
          const sanitized = sanitizeJson(parsed, /* @__PURE__ */ new Set(), "viewState", false);
          return sanitized === OMIT ? null : sanitized;
        }
        return {
          encodeFile,
          decodeFile,
          encodeBackup,
          decodeBackup,
          stringify,
          parse,
          serializeViewState,
          deserializeViewState
        };
      }
      module.exports = { createCodecs };
    }
  });

  // src/model/project.js
  var require_project = __commonJS({
    "src/model/project.js"(exports, module) {
      "use strict";
      var calendar = require_project_calendar();
      var baselineModule = require_project_baseline();
      var dependenciesModule = require_project_dependencies();
      var filtersModule = require_project_filters();
      var viewsModule = require_project_views();
      var codecsModule = require_project_codecs();
      var {
        DAY,
        MINUTE,
        dateValue,
        timeScale,
        isClock,
        timeOf,
        timeAfter,
        scheduledFinish,
        recordCompletion,
        recordStart,
        startingAt,
        holdsLocalTimes,
        valueAt,
        scaleValue,
        zoneValue,
        nightValue,
        nightMinutes,
        ensureDateRange,
        utcTimestamp,
        workCalendar
      } = calendar;
      var UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      var COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
      var {
        VIEWS,
        RESOLUTIONS,
        TEXT_MODES,
        ACTIVITY_ROW_MODES,
        MILESTONE_MODES,
        WEEK_DAY_MODES,
        DEPENDENCY_ARROW_MODES,
        FLOW_DIRECTIONS,
        ASSIGNEE_AXIS,
        PROGRESS_AXIS,
        STATUS_AXIS,
        FOLLOW_UP_COLOR,
        RENAMED_VIEW_VALUES,
        PROGRESS_VALUES,
        PROGRESS_FILTER,
        STATUS_VALUES,
        STATUS_FILTER,
        MAX_VIEWS
      } = viewsModule;
      var SCHEDULES = /* @__PURE__ */ new Set(["calendar-days", "work-days"]);
      var COST_CURRENCIES = Object.freeze(["SEK", "EUR", "USD", "GBP", "NOK", "DKK"]);
      var MAX_ESTIMATED_COST = 99999999999;
      var validEstimatedCost = (value) => Number.isSafeInteger(value) && value >= 0 && value <= MAX_ESTIMATED_COST;
      var ENUM_VALUES = Object.freeze({
        "item.type": Object.freeze(["activity", "milestone", "period"]),
        "item.progress": Object.freeze([...PROGRESS_VALUES]),
        "manifest.schedule": Object.freeze([...SCHEDULES]),
        "view.view": Object.freeze([...VIEWS]),
        "view.resolution": Object.freeze([...RESOLUTIONS]),
        "view.timelineScaleRows": Object.freeze([1, 2, 3]),
        "view.textMode": Object.freeze([...TEXT_MODES]),
        "view.presentationStyle": Object.freeze(["standard", "minimal", "contrast", "terminal"]),
        "view.timelineActivityRows": Object.freeze([...ACTIVITY_ROW_MODES]),
        "view.timelineMilestoneMode": Object.freeze([...MILESTONE_MODES]),
        "view.timelineWeekDays": Object.freeze([...WEEK_DAY_MODES]),
        "view.timelineDependencyArrows": Object.freeze([...DEPENDENCY_ARROW_MODES]),
        "view.flowDirection": Object.freeze([...FLOW_DIRECTIONS]),
        "view.flowArrows": Object.freeze(["curved", "right-angle"]),
        "view.flowShapes": Object.freeze(["capsules", "flowchart"]),
        "view.wheelTitles": Object.freeze(["inside", "callout"])
      });
      var MAX_DIMENSIONS = 20;
      var MAX_OPTIONS = 100;
      var MAX_ITEMS = 1e4;
      var FORMAT_VERSION = 2;
      var MAX_REF_LENGTH = 32;
      var MAX_RESOURCES = 50;
      var MAX_RESOURCE_NAME = 200;
      var MAX_RESOURCE_ID = 100;
      var RESOURCE_KINDS = Object.freeze(["person", "item"]);
      var REF_PREFIX_PATTERN = /^[A-Z][A-Z0-9]{0,9}$/;
      function invalid(path, message) {
        throw new TypeError(`Invalid ${path}${message ? `: ${message}` : ""}`);
      }
      function isRecord(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
      }
      function hasOwn(value, key) {
        return Object.prototype.hasOwnProperty.call(value, key);
      }
      function requireRecord(value, path) {
        if (!isRecord(value)) invalid(path, "expected an object");
        return value;
      }
      function requireArray(value, path, max) {
        if (!Array.isArray(value)) invalid(path, "expected an array");
        if (max !== void 0 && value.length > max) invalid(path, `at most ${max} entries`);
        return value;
      }
      function stringValue(value, path, maxLength, nonEmpty) {
        if (typeof value !== "string") invalid(path, "expected text");
        if (value.length > maxLength) invalid(path, `at most ${maxLength} characters`);
        if (nonEmpty && !value.trim()) invalid(path, "must not be empty");
        return value;
      }
      function uuidValue(value, path) {
        if (typeof value !== "string" || !UUID_PATTERN.test(value)) invalid(path, "expected a UUID");
        return value;
      }
      function colorValue(value, path) {
        if (typeof value !== "string" || !COLOR_PATTERN.test(value))
          invalid(path, "expected a six digit hexadecimal color");
        return value;
      }
      var RECORD_KINDS = Object.freeze(["activity", "milestone", "period"]);
      var kindOf = (record) => record?.type || "activity";
      function recordCollection(kind) {
        if (!RECORD_KINDS.includes(kind)) throw new TypeError(`Unknown record kind ${kind}`);
        return "items";
      }
      var recordCache = /* @__PURE__ */ new WeakMap();
      function records(project, kind) {
        recordCollection(kind);
        const list = project?.items;
        if (!Array.isArray(list)) return [];
        let cached = recordCache.get(list);
        if (!cached || cached.length !== list.length || cached.first !== list[0]) {
          cached = { length: list.length, first: list[0], kinds: /* @__PURE__ */ new Map() };
          recordCache.set(list, cached);
        }
        if (!cached.kinds.has(kind)) {
          const found = list.filter((record) => kindOf(record) === kind);
          cached.kinds.set(kind, found.length && found.length === list.length ? list : found);
        }
        return cached.kinds.get(kind);
      }
      function setRecords(project, kind, list) {
        recordCollection(kind);
        const next = (Array.isArray(list) ? list : []).map((record) => {
          if (kind !== "activity" && record && typeof record === "object" && !record.type)
            record.type = kind;
          return record;
        });
        const items = [];
        let index = 0;
        for (const record of Array.isArray(project.items) ? project.items : []) {
          if (kindOf(record) !== kind) items.push(record);
          else if (index < next.length) items.push(next[index++]);
        }
        items.push(...next.slice(index));
        project.items = items;
      }
      function findRecord(project, kind, id) {
        return records(project, kind).find((record) => record.id === id);
      }
      function recordKind(project, id) {
        const record = Array.isArray(project?.items) ? project.items.find((item) => item.id === id) : void 0;
        return record ? kindOf(record) : "";
      }
      function commandKind(project, command) {
        if (command?.collection !== "items") return "";
        if (command.record) return kindOf(command.record);
        return recordKind(project, command.id) || "activity";
      }
      function makeIdRegistry() {
        const ids = /* @__PURE__ */ new Set();
        return {
          add(value, path) {
            const id = uuidValue(value, path);
            if (ids.has(id)) invalid(path, "duplicate ID");
            ids.add(id);
            return id;
          },
          has(value) {
            return ids.has(value);
          }
        };
      }
      function randomUuidFromBytes(bytes) {
        if (!bytes || bytes.length < 16) throw new Error("Secure random bytes are unavailable");
        bytes[6] = bytes[6] & 15 | 64;
        bytes[8] = bytes[8] & 63 | 128;
        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
          16,
          20
        )}-${hex.slice(20)}`;
      }
      function uuid() {
        const webCrypto = globalThis.crypto;
        if (webCrypto && typeof webCrypto.randomUUID === "function") {
          const value = webCrypto.randomUUID();
          if (typeof value === "string" && UUID_PATTERN.test(value)) return value;
          throw new Error("crypto.randomUUID() returned an invalid UUID");
        }
        if (webCrypto && typeof webCrypto.getRandomValues === "function") {
          const bytes = new Uint8Array(16);
          webCrypto.getRandomValues(bytes);
          return randomUuidFromBytes(bytes);
        }
        if (typeof __require === "function") {
          try {
            const nodeCrypto = __require("node:crypto");
            if (typeof nodeCrypto.randomUUID === "function") {
              const value = nodeCrypto.randomUUID();
              if (typeof value === "string" && UUID_PATTERN.test(value)) return value;
            }
            if (typeof nodeCrypto.randomBytes === "function")
              return randomUuidFromBytes(nodeCrypto.randomBytes(16));
          } catch (_error) {
          }
        }
        throw new Error("No cryptographically secure UUID source is available");
      }
      function parseJsonInput(value, path) {
        if (typeof value !== "string") return value;
        try {
          return JSON.parse(value);
        } catch (_error) {
          invalid(path, "invalid JSON");
        }
      }
      function contextFrom(value) {
        if (value === void 0 || value === null) return {};
        if (typeof value === "string") return { projectId: uuidValue(value, "projectId") };
        if (!isRecord(value)) invalid("context", "expected a project, manifest, or project ID");
        const source = isRecord(value.manifest) ? value.manifest : value;
        const context = {};
        if (hasOwn(source, "projectId")) context.projectId = uuidValue(source.projectId, "projectId");
        if (Array.isArray(source.dimensions)) {
          context.dimensions = source.dimensions;
          context.dimensionIds = new Set(source.dimensions.map((dimension) => dimension.id));
          context.optionIds = new Set(
            source.dimensions.flatMap(
              (dimension) => Array.isArray(dimension.options) ? dimension.options.map((option) => option.id) : []
            )
          );
          context.optionByDimension = new Map(
            source.dimensions.map((dimension) => [
              dimension.id,
              new Set(
                Array.isArray(dimension.options) ? dimension.options.map((option) => option.id) : []
              )
            ])
          );
        }
        if (Number.isInteger(source.year)) context.year = source.year;
        return context;
      }
      function ownerValue(value, context, path) {
        const owner = uuidValue(value, path);
        if (context.projectId !== void 0 && owner !== context.projectId)
          invalid(path, "must match manifest.projectId");
        return owner;
      }
      function normalizeDimensions(value, registry, path = "manifest.dimensions") {
        const dimensions = requireArray(value, path, MAX_DIMENSIONS);
        return dimensions.map((dimension, dimensionIndex) => {
          const dimensionPath = `${path}[${dimensionIndex}]`;
          const source = requireRecord(dimension, dimensionPath);
          const id = registry.add(source.id, `${dimensionPath}.id`);
          const name = stringValue(source.name, `${dimensionPath}.name`, 100, false);
          const options = requireArray(source.options, `${dimensionPath}.options`, MAX_OPTIONS).map(
            (option, optionIndex) => {
              const optionPath = `${dimensionPath}.options[${optionIndex}]`;
              const optionSource = requireRecord(option, optionPath);
              return {
                id: registry.add(optionSource.id, `${optionPath}.id`),
                name: stringValue(optionSource.name, `${optionPath}.name`, 100, false),
                color: colorValue(optionSource.color, `${optionPath}.color`)
              };
            }
          );
          return { id, name, options };
        });
      }
      var {
        MAX_BASELINES,
        MAX_BASELINE_NAME,
        SCHEDULE_TRACKING_COLUMNS,
        COST_TRACKING_COLUMNS,
        TRACKING_LIST_COLUMNS,
        SCREEN_TRACKING_COLUMNS,
        timelineTracking,
        followUpStatus,
        compareBaseline,
        compareBaselineGroups,
        derivedBaselineId,
        defaultBaselineName,
        baselineEntries,
        baselineCollection,
        latestBaseline,
        normalizeBaseline,
        captureBaseline,
        compareContracts,
        hasPlanCosts,
        hasTrackingList,
        screenTrackingFields,
        stripTracking
      } = baselineModule.createFactory({
        calendar,
        kindOf,
        validEstimatedCost,
        invalid,
        requireRecord,
        requireArray,
        stringValue,
        uuidValue,
        makeIdRegistry,
        refValue,
        COST_CURRENCIES,
        PROGRESS_VALUES,
        MAX_ITEMS,
        MAX_DIMENSIONS
      });
      var {
        normalizeDependencies,
        normalizeStartAfter,
        startThreshold,
        workStatus,
        completionBlockers,
        completionDecision,
        validateItemDependencies,
        dateConflicts
      } = dependenciesModule.createFactory({
        calendar,
        invalid,
        requireRecord,
        requireArray,
        uuidValue
      });
      var { filterSelection, filterValue, pruneFilters, normalizeFilters, activityMatcher } = filtersModule.createFactory({
        invalid,
        isRecord,
        PROGRESS_AXIS,
        PROGRESS_FILTER,
        STATUS_AXIS,
        STATUS_FILTER,
        workStatus
      });
      function normalizeManifest(value, registry = makeIdRegistry()) {
        const source = requireRecord(value, "manifest");
        if (source.formatVersion !== FORMAT_VERSION)
          invalid("manifest.formatVersion", `must be ${FORMAT_VERSION}`);
        const timeZone = source.timeZone === void 0 ? void 0 : zoneValue(source.timeZone, "manifest.timeZone");
        const { costCurrency, costUnit } = source;
        if (costCurrency !== void 0 && !COST_CURRENCIES.includes(costCurrency))
          invalid("manifest.costCurrency", "expected a supported currency");
        if (costUnit !== void 0 && (costUnit !== "thousands" || !costCurrency))
          invalid("manifest.costUnit", "expected thousands and a cost currency");
        const nightHours = source.nightHours === void 0 ? void 0 : nightValue(source.nightHours);
        const projectId = uuidValue(source.projectId, "manifest.projectId");
        if (registry.has(projectId)) invalid("manifest.projectId", "duplicate ID");
        registry.add(projectId, "manifest.projectId");
        const name = stringValue(source.name, "manifest.name", 100, true);
        const description = stringValue(source.description, "manifest.description", 500, false);
        if (!Number.isInteger(source.year) || source.year < 1900 || source.year > 2200)
          invalid("manifest.year", "must be an integer from 1900 through 2200");
        const shareLinkCreatedAt = source.shareLinkCreatedAt;
        if (shareLinkCreatedAt !== void 0)
          utcTimestamp(shareLinkCreatedAt, "manifest.shareLinkCreatedAt");
        const baseline = source.baseline === void 0 ? void 0 : normalizeBaseline(source.baseline, projectId);
        if (baselineEntries(baseline).some(
          (entry) => (entry.items.some((item) => item.estimatedCostMinor !== void 0) || entry.contracts?.length) && entry.costCurrency !== costCurrency
        ))
          invalid("manifest.costCurrency", "must match the baseline budget currency");
        const dimensions = normalizeDimensions(source.dimensions, registry);
        const schedule = source.schedule === void 0 ? "calendar-days" : source.schedule;
        if (!SCHEDULES.has(schedule)) invalid("manifest.schedule", "must be calendar-days or work-days");
        const refPrefix = source.refPrefix === void 0 ? "" : source.refPrefix;
        if (typeof refPrefix !== "string" || refPrefix && !REF_PREFIX_PATTERN.test(refPrefix))
          invalid(
            "manifest.refPrefix",
            "must be up to 10 capital letters A to Z and digits, starting with a letter"
          );
        return {
          projectId,
          formatVersion: source.formatVersion,
          ...timeZone ? { timeZone } : {},
          name,
          description,
          dimensions,
          year: source.year,
          schedule,
          ...nightHours ? { nightHours } : {},
          ...costCurrency ? { costCurrency } : {},
          ...costUnit ? { costUnit } : {},
          ...source.bookingId === void 0 ? {} : { bookingId: stringValue(source.bookingId, "manifest.bookingId", 200, true) },
          ...baseline ? { baseline } : {},
          ...shareLinkCreatedAt === void 0 ? {} : { shareLinkCreatedAt },
          // Only a project with reference keys carries its prefix.
          ...refPrefix ? { refPrefix } : {}
        };
      }
      function resourceKey(resource) {
        return `${resource.kind}:${resource.id ? `id:${resource.id}` : `name:${resource.name}`}`;
      }
      function validResources(value) {
        try {
          return Array.isArray(value) && (resourcesValue(value, "resources") || []).length === value.length;
        } catch {
          return false;
        }
      }
      var CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
      var ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
      function validIsoDay(value) {
        if (typeof value !== "string" || !ISO_DAY_PATTERN.test(value)) return false;
        const [y, m, d] = value.split("-").map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
      }
      function resourceUseValue(value, path) {
        if (value === void 0) return null;
        const source = requireRecord(value, path);
        const mode = source.mode;
        if (mode !== "relative" && mode !== "fixed") {
          invalid(`${path}.mode`, "must be relative or fixed");
        }
        const allowed = mode === "relative" ? ["mode", "offsetDays", "days", "startTime", "endTime"] : ["mode", "start", "end", "startTime", "endTime", "timeZone"];
        for (const key of Object.keys(source)) {
          if (!allowed.includes(key)) invalid(`${path}.${key}`, "is not a resource use field");
        }
        const hasStartTime = source.startTime !== void 0;
        const hasEndTime = source.endTime !== void 0;
        if (hasStartTime !== hasEndTime) {
          invalid(path, "must include both startTime and endTime or omit both");
        }
        if (hasStartTime) {
          if (typeof source.startTime !== "string" || !CLOCK_TIME_PATTERN.test(source.startTime))
            invalid(`${path}.startTime`, "must be HH:MM");
          if (typeof source.endTime !== "string" || !CLOCK_TIME_PATTERN.test(source.endTime))
            invalid(`${path}.endTime`, "must be HH:MM");
        }
        if (mode === "relative") {
          if (!Number.isSafeInteger(source.offsetDays) || source.offsetDays < 0 || source.offsetDays > 3650)
            invalid(`${path}.offsetDays`, "must be an integer from 0 to 3650");
          if (!Number.isSafeInteger(source.days) || source.days < 1 || source.days > 3650)
            invalid(`${path}.days`, "must be an integer from 1 to 3650");
          if (hasStartTime && source.days === 1 && source.endTime <= source.startTime) {
            invalid(`${path}.endTime`, "must be after startTime on a single day");
          }
          return {
            mode: "relative",
            offsetDays: source.offsetDays,
            days: source.days,
            ...hasStartTime ? { startTime: source.startTime, endTime: source.endTime } : {}
          };
        }
        if (!validIsoDay(source.start)) invalid(`${path}.start`, "must be YYYY-MM-DD");
        const end = source.end === void 0 ? source.start : source.end;
        if (!validIsoDay(end)) invalid(`${path}.end`, "must be YYYY-MM-DD");
        if (end < source.start) invalid(`${path}.end`, "must be on or after start");
        if (hasStartTime && end === source.start && source.endTime <= source.startTime) {
          invalid(`${path}.endTime`, "must be after startTime on a single day");
        }
        let timeZone;
        if (source.timeZone !== void 0) {
          if (typeof source.timeZone !== "string" || !source.timeZone.trim() || source.timeZone.length > 80)
            invalid(`${path}.timeZone`, "must be a valid IANA time zone");
          try {
            new Intl.DateTimeFormat("en", { timeZone: source.timeZone.trim() });
          } catch {
            invalid(`${path}.timeZone`, "must be a valid IANA time zone");
          }
          timeZone = source.timeZone.trim();
        }
        return {
          mode: "fixed",
          start: source.start,
          ...end !== source.start ? { end } : {},
          ...hasStartTime ? { startTime: source.startTime, endTime: source.endTime } : {},
          ...timeZone ? { timeZone } : {}
        };
      }
      function resourcesValue(value, path) {
        if (value === void 0) return null;
        const list = requireArray(value, path, MAX_RESOURCES);
        const seen = /* @__PURE__ */ new Set();
        const result = list.map((entry, index) => {
          const where = `${path}[${index}]`;
          const source = requireRecord(entry, where);
          for (const key2 of Object.keys(source))
            if (!["kind", "id", "name", "use"].includes(key2))
              invalid(`${where}.${key2}`, "is not a resource field");
          if (!RESOURCE_KINDS.includes(source.kind)) invalid(`${where}.kind`, "must be person or item");
          const name = stringValue(source.name, `${where}.name`, MAX_RESOURCE_NAME, true);
          const id = source.id === void 0 ? "" : stringValue(
            source.id,
            `${where}.id`,
            typeof source.id === "string" && source.id.startsWith("booking:[") ? 4096 : MAX_RESOURCE_ID,
            true
          );
          const use = resourceUseValue(source.use, `${where}.use`);
          const resource = {
            kind: source.kind,
            ...id ? { id } : {},
            name,
            ...use ? { use } : {}
          };
          const key = resourceKey(resource);
          if (seen.has(key)) invalid(where, "duplicate resource");
          seen.add(key);
          return resource;
        });
        return result.length ? result : null;
      }
      function normalizeValues(value, context, path) {
        if (value === void 0 || value === null) return {};
        if (!isRecord(value)) invalid(path, "expected an object");
        const values = {};
        if (context.optionByDimension) {
          for (const [dimensionId, optionIds] of context.optionByDimension) {
            if (!hasOwn(value, dimensionId)) continue;
            const optionId = value[dimensionId];
            if (optionId === "") {
              values[dimensionId] = "";
              continue;
            }
            if (typeof optionId !== "string" || !optionIds.has(optionId))
              invalid(`${path}.${dimensionId}`, "must reference an option in its dimension or be empty");
            values[dimensionId] = optionId;
          }
          return values;
        }
        for (const [dimensionId, optionId] of Object.entries(value)) {
          if (!UUID_PATTERN.test(dimensionId)) continue;
          if (optionId !== "" && (typeof optionId !== "string" || !UUID_PATTERN.test(optionId)))
            invalid(`${path}.${dimensionId}`, "must be an option UUID or empty");
          values[dimensionId] = optionId;
        }
        return values;
      }
      function convertRecord(record, type) {
        const from = kindOf(record);
        if (from === type || !RECORD_KINDS.includes(type) || record.source || from === "period" && type !== "activity" || type === "period" && record.start === void 0)
          throw new TypeError(`Cannot convert a ${from} to a ${type}`);
        const own = {
          id: record.id,
          projectId: record.projectId,
          title: record.title,
          description: record.description || "",
          values: { ...record.values || {} },
          ...record.ref ? { ref: record.ref } : {}
        };
        if (type === "period")
          return {
            ...own,
            type: "period",
            start: record.start.slice(0, 10),
            end: (from === "milestone" ? record.start : record.end).slice(0, 10)
          };
        const common = {
          ...own,
          dependsOn: [...record.dependsOn || []],
          ...record.assignee ? { assignee: record.assignee } : {},
          ...record.resources?.length ? {
            resources: record.resources.map((resource) => ({
              ...resource,
              ...resource.use ? { use: { ...resource.use } } : {}
            }))
          } : {}
        };
        if (from === "period") return { ...common, progress: 0, start: record.start, end: record.end };
        if (type === "milestone")
          return {
            ...common,
            type: "milestone",
            progress: record.progress === 100 ? 100 : 0,
            ...record.end === void 0 ? {} : { start: valueAt(timeAfter(record.end), record.end) }
          };
        const unit = isClock(record.start) ? 60 * MINUTE : DAY;
        const end = record.start === void 0 ? void 0 : timeOf(record.start) - timeScale(record.start).unit;
        return {
          ...common,
          progress: record.progress || 0,
          ...end === void 0 ? {} : {
            start: valueAt(end + timeScale(record.start).unit - unit, record.start),
            end: valueAt(end, record.start)
          }
        };
      }
      var SOURCE_PATH_LIKE = /[\\/]|^[a-zA-Z]:/;
      function sourceValue(value, path, ownProjectId, { crossFile = false } = {}) {
        if (value === void 0) return null;
        const source = requireRecord(value, path);
        const projectId = uuidValue(source.projectId, `${path}.projectId`);
        if (projectId === ownProjectId) invalid(`${path}.projectId`, "must name another plan");
        const id = uuidValue(source.id, `${path}.id`);
        const result = { projectId, id };
        if (!crossFile) {
          for (const key of ["workspaceId", "workspaceName", "documentName", "sourceRevision"]) {
            if (source[key] !== void 0) invalid(`${path}.${key}`, "not supported on periods");
          }
          return result;
        }
        if (source.workspaceId === void 0) {
          for (const key of ["workspaceName", "documentName", "sourceRevision"]) {
            if (source[key] !== void 0) invalid(`${path}.${key}`, "requires workspaceId");
          }
          return result;
        }
        const workspaceId = stringValue(source.workspaceId, `${path}.workspaceId`, 180, true);
        if (SOURCE_PATH_LIKE.test(workspaceId))
          invalid(`${path}.workspaceId`, "must be a non-path identifier");
        result.workspaceId = workspaceId;
        if (source.workspaceName !== void 0) {
          const workspaceName = stringValue(source.workspaceName, `${path}.workspaceName`, 120, false);
          if (workspaceName) result.workspaceName = workspaceName;
        }
        if (source.documentName !== void 0) {
          const documentName = stringValue(source.documentName, `${path}.documentName`, 200, false);
          if (documentName) result.documentName = documentName;
        }
        if (source.sourceRevision !== void 0) {
          if (!Number.isSafeInteger(source.sourceRevision) || source.sourceRevision < 0)
            invalid(`${path}.sourceRevision`, "must be a non-negative integer");
          result.sourceRevision = source.sourceRevision;
        }
        return result;
      }
      var FOREIGN_FIELDS = Object.freeze({
        activity: Object.freeze(["fixed", "source"]),
        milestone: Object.freeze(["end", "startAfter", "estimatedCostMinor"]),
        period: Object.freeze([
          "progress",
          "startAfter",
          "assignee",
          "resources",
          "fixed",
          "estimatedCostMinor"
        ])
      });
      function normalizeActivity(source, path, base) {
        const progress = source.progress === void 0 ? 0 : source.progress;
        if (!PROGRESS_VALUES.has(progress))
          invalid(`${path}.progress`, "must be one of 0, 25, 50, 75, or 100");
        const dated = source.start !== void 0 || source.end !== void 0;
        const start = dated ? scaleValue(source.start, `${path}.start`) : void 0;
        const end = dated ? scaleValue(source.end, `${path}.end`) : void 0;
        if (isClock(start) !== isClock(end))
          invalid(path, "start and end must both be dates or both local times");
        if (start > end) invalid(path, "start must not be after end");
        if (isClock(start) && source.startAfter !== void 0)
          invalid(`${path}.startAfter`, "only day records overlap");
        const startAfter = normalizeStartAfter(source.startAfter, base.dependsOn, `${path}.startAfter`);
        const { estimatedCostMinor } = source;
        if (estimatedCostMinor !== void 0 && !validEstimatedCost(estimatedCostMinor))
          invalid(`${path}.estimatedCostMinor`, "expected a non-negative amount in minor units");
        const assignee = assigneeValue(source.assignee, `${path}.assignee`);
        const resources = resourcesValue(source.resources, `${path}.resources`);
        const record = {
          id: base.id,
          projectId: base.projectId,
          title: base.title,
          description: base.description,
          progress,
          ...estimatedCostMinor === void 0 ? {} : { estimatedCostMinor },
          ...dated ? { start, end } : {},
          values: base.values,
          dependsOn: base.dependsOn
        };
        if (Object.keys(startAfter).length) record.startAfter = startAfter;
        if (base.ref) record.ref = base.ref;
        if (assignee) record.assignee = assignee;
        if (resources) record.resources = resources;
        return record;
      }
      function normalizeMilestone(source, path, base) {
        const progress = source.progress === void 0 ? 0 : source.progress;
        if (progress !== 0 && progress !== 100) invalid(`${path}.progress`, "must be 0 or 100");
        const start = source.start === void 0 ? void 0 : scaleValue(source.start, `${path}.start`);
        const fixed = booleanValue(source.fixed, `${path}.fixed`, false);
        if (fixed && start === void 0) invalid(`${path}.start`, "a fixed milestone needs a date");
        const origin = sourceValue(source.source, `${path}.source`, base.projectId, { crossFile: true });
        if (origin && !fixed) invalid(`${path}.source`, "needs a fixed milestone");
        const assignee = assigneeValue(source.assignee, `${path}.assignee`);
        const resources = resourcesValue(source.resources, `${path}.resources`);
        return {
          id: base.id,
          projectId: base.projectId,
          type: "milestone",
          title: base.title,
          description: base.description,
          progress,
          ...start === void 0 ? {} : { start },
          values: base.values,
          dependsOn: base.dependsOn,
          ...fixed ? { fixed } : {},
          ...base.ref ? { ref: base.ref } : {},
          ...origin ? { source: origin } : {},
          ...assignee ? { assignee } : {},
          ...resources ? { resources } : {}
        };
      }
      function normalizePeriod(source, path, base) {
        if (base.dependsOn.length) invalid(`${path}.dependsOn`, "a period depends on nothing");
        const start = dateValue(source.start, `${path}.start`);
        const end = dateValue(source.end, `${path}.end`);
        if (start > end) invalid(path, "start must not be after end");
        const origin = sourceValue(source.source, `${path}.source`, base.projectId);
        return {
          id: base.id,
          projectId: base.projectId,
          type: "period",
          title: base.title,
          description: base.description,
          start,
          end,
          values: base.values,
          ...base.ref ? { ref: base.ref } : {},
          ...origin ? { source: origin } : {}
        };
      }
      function normalizeItems(value, contextInput, registry = makeIdRegistry(), deferDependencies = false) {
        const context = contextFrom(contextInput);
        const items = requireArray(value, "items", MAX_ITEMS).map((item, index) => {
          const path = `items[${index}]`;
          const source = requireRecord(item, path);
          const type = source.type === void 0 ? "activity" : source.type;
          if (!RECORD_KINDS.includes(type))
            invalid(`${path}.type`, "must be activity, milestone or period");
          for (const field of FOREIGN_FIELDS[type])
            if (source[field] !== void 0) invalid(`${path}.${field}`, `a ${type} has no ${field}`);
          const id = registry.add(source.id, `${path}.id`);
          const base = {
            id,
            projectId: ownerValue(source.projectId, context, `${path}.projectId`),
            // A milestone or a period is always named; an activity draft may not be yet.
            title: stringValue(source.title, `${path}.title`, 180, type !== "activity"),
            description: source.description === void 0 && type !== "activity" ? "" : stringValue(source.description, `${path}.description`, 12e3, false),
            values: normalizeValues(source.values, context, `${path}.values`),
            dependsOn: normalizeDependencies(source.dependsOn, `${path}.dependsOn`),
            ref: refValue(source.ref, `${path}.ref`)
          };
          if (base.dependsOn.includes(id))
            invalid(`${path}.dependsOn`, "a record does not wait for itself");
          if (type === "milestone") return normalizeMilestone(source, path, base);
          if (type === "period") return normalizePeriod(source, path, base);
          return normalizeActivity(source, path, base);
        });
        if (!deferDependencies) validateItemDependencies(items, "items");
        return items;
      }
      function refValue(value, path) {
        return value === void 0 ? "" : stringValue(value, path, MAX_REF_LENGTH, false);
      }
      function validAssignee(value) {
        return Number.isSafeInteger(value) && value > 0;
      }
      function assigneeValue(value, path) {
        if (value === void 0) return 0;
        if (!validAssignee(value)) invalid(path, "must be a positive integer");
        return value;
      }
      function withoutAssignees(value) {
        const project = normalizeProject(value);
        for (const item of project.items) delete item.assignee;
        return project;
      }
      function withoutPlanLinks(value) {
        const project = normalizeProject(value);
        delete project.manifest.bookingId;
        for (const item of project.items) {
          delete item.source;
          if (item.resources)
            item.resources = item.resources.map(({ kind, name, use }) => ({
              kind,
              name,
              ...use ? { use: { ...use } } : {}
            }));
        }
        const { baseline } = project.manifest;
        if (baseline) for (const entry of [baseline, ...baseline.earlier ?? []]) delete entry.contracts;
        return project;
      }
      function refPrefixFromName(name) {
        const fold = (text) => String(text ?? "").normalize("NFKD").replace(new RegExp("\\p{M}", "gu"), "").replace(/[ßẞ]/g, "SS").replace(/[ÆæǼǽ]/g, "AE").replace(/[Œœ]/g, "OE").replace(/[Øø]/g, "O").replace(/[Łł]/g, "L").replace(/[ĐđÐð]/g, "D").replace(/[Þþ]/g, "TH").replace(/ı/g, "I").toUpperCase().replace(/[^A-Z]/g, "");
        const words = String(name ?? "").split(/\s+/).map(fold).filter(Boolean);
        const prefix = words.length === 2 || words.length === 3 ? words.map((word) => word[0]).join("") : fold(name).slice(0, 2);
        return REF_PREFIX_PATTERN.test(prefix) ? prefix : "";
      }
      function nextRef(project, prefix = project?.manifest?.refPrefix || "") {
        if (!prefix) return "";
        const pattern = new RegExp(`^${prefix}-(\\d{1,9})$`, "i");
        let highest = 0;
        for (const record of project.items || []) {
          const match = pattern.exec(String(record.ref || "").trim());
          if (match) highest = Math.max(highest, Number(match[1]));
        }
        return `${prefix}-${highest + 1}`;
      }
      function duplicateRefs(project) {
        const owners = /* @__PURE__ */ new Map();
        for (const record of project?.items || []) {
          const key = String(record.ref || "").trim().toUpperCase();
          if (!key) continue;
          owners.set(key, [...owners.get(key) || [], record.id]);
        }
        return new Set([...owners.values()].filter((ids) => ids.length > 1).flat());
      }
      function booleanValue(value, path, fallback) {
        if (value === void 0) return fallback;
        if (typeof value !== "boolean") invalid(path, "expected a boolean");
        return value;
      }
      function upgradeProject(source) {
        if (source.manifest?.formatVersion !== 1) return source;
        const { milestones, periodIndicators, ...rest } = source;
        const list = (value) => Array.isArray(value) ? value : [];
        return {
          ...rest,
          manifest: { ...source.manifest, formatVersion: FORMAT_VERSION },
          items: [
            ...list(source.items),
            ...list(milestones).map(({ date, ...milestone }) => ({
              ...milestone,
              type: "milestone",
              start: date
            })),
            ...list(periodIndicators).map(({ color, vacation, ...period }) => ({
              ...period,
              type: "period"
            }))
          ]
        };
      }
      function normalizeProject(value) {
        const source = upgradeProject(requireRecord(value, "project"));
        const registry = makeIdRegistry();
        const manifest = normalizeManifest(source.manifest, registry);
        const items = normalizeItems(source.items, manifest, registry);
        if (!manifest.costCurrency && items.some((item) => item.estimatedCostMinor !== void 0))
          invalid("manifest.costCurrency", "required when an activity has a cost");
        const sharedViews = normalizeViews(source.sharedViews, manifest, registry);
        if (manifest.baseline) {
          const liveIds = new Set(items.map((item) => item.id));
          if (baselineEntries(manifest.baseline).some(
            (entry) => entry.items.some(({ id }) => registry.has(id) && !liveIds.has(id))
          ))
            invalid("manifest.baseline.items", "a historical work ID cannot name other project metadata");
        }
        return { manifest, items, sharedViews };
      }
      function copyAsNewProject(value, options) {
        const source = normalizeProject(value);
        const settings = requireRecord(options, "options");
        const projectId = uuidValue(settings.projectId, "options.projectId");
        if (projectId === source.manifest.projectId)
          invalid("options.projectId", "must differ from the source");
        const name = stringValue(settings.name, "options.name", 100, true);
        const own = (records2) => records2.map((record) => ({ ...record, projectId }));
        return normalizeProject({
          manifest: { ...source.manifest, projectId, name },
          items: own(source.items),
          sharedViews: own(source.sharedViews)
        });
      }
      function duplicateProject(value, options) {
        const source = normalizeProject(value);
        const settings = requireRecord(options, "options");
        const projectId = uuidValue(settings.projectId, "options.projectId");
        if (projectId === source.manifest.projectId)
          invalid("options.projectId", "must differ from the source");
        const name = stringValue(settings.name, "options.name", 100, true);
        const startsOn = dateValue(settings.startsOn, "options.startsOn");
        const dayOf = (text) => Date.parse(`${text.slice(0, 10)}T00:00:00Z`) / DAY;
        const own = source.items.filter((record) => !record.source);
        const first = own.filter((record) => kindOf(record) !== "period" && record.start !== void 0).map((record) => record.start).sort()[0];
        const days = first === void 0 ? 0 : dayOf(startsOn) - dayOf(first);
        const move = (text) => new Date((dayOf(text) + days) * DAY).toISOString().slice(0, 10) + text.slice(10);
        const year = source.manifest.year;
        const newYear = first === void 0 ? year : year + Number(move(first).slice(0, 4)) - Number(first.slice(0, 4));
        const ids = new Map(source.items.map((record) => [record.id, uuid()]));
        const items = source.items.map((record) => {
          const copy = { ...record, id: ids.get(record.id), projectId };
          if (record.dependsOn) copy.dependsOn = record.dependsOn.map((id) => ids.get(id));
          if (record.startAfter)
            copy.startAfter = Object.fromEntries(
              Object.entries(record.startAfter).map(([id, share]) => [ids.get(id), share])
            );
          if (record.source) return copy;
          if (copy.progress !== void 0) copy.progress = 0;
          if (copy.start !== void 0) copy.start = move(copy.start);
          if (copy.end !== void 0) copy.end = move(copy.end);
          return copy;
        });
        const sharedViews = source.sharedViews.map((view) => {
          const whole = view.timelineStart === `${year}-01-01` && view.timelineEnd === `${year}-12-31`;
          const copy = {
            ...view,
            id: uuid(),
            projectId,
            ...whole ? { timelineStart: `${newYear}-01-01`, timelineEnd: `${newYear}-12-31` } : { timelineStart: move(view.timelineStart), timelineEnd: move(view.timelineEnd) }
          };
          if (view.timelineFrameStart !== void 0)
            Object.assign(copy, {
              timelineFrameStart: move(view.timelineFrameStart),
              timelineFrameEnd: move(view.timelineFrameEnd)
            });
          return copy;
        });
        const manifest = { ...source.manifest, projectId, name, year: newYear };
        delete manifest.baseline;
        delete manifest.shareLinkCreatedAt;
        return normalizeProject({ manifest, items, sharedViews });
      }
      function firstDay(value) {
        const own = normalizeProject(value).items.filter((record) => !record.source);
        return own.filter((record) => kindOf(record) !== "period" && record.start !== void 0).map((record) => record.start.slice(0, 10)).sort()[0] || "";
      }
      function nextRoundStart(day, period) {
        const date = dateValue(day, "day");
        const [y, m, d] = date.split("-").map(Number);
        if (period === "day" || period === "week") {
          const moved = Date.parse(`${date}T00:00:00Z`) + (period === "day" ? 1 : 7) * DAY;
          return new Date(moved).toISOString().slice(0, 10);
        }
        if (period !== "month" && period !== "year")
          invalid("period", "must be day, week, month or year");
        const months = y * 12 + (m - 1) + (period === "month" ? 1 : 12);
        const year = Math.floor(months / 12);
        const month = months % 12 + 1;
        const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const pad = (n, size) => String(n).padStart(size, "0");
        return `${pad(year, 4)}-${pad(month, 2)}-${pad(Math.min(d, last), 2)}`;
      }
      function serializeProject(project) {
        return JSON.stringify(normalizeProject(project));
      }
      function deserializeProject(value) {
        return normalizeProject(parseJsonInput(value, "project"));
      }
      function serializeManifest(manifest) {
        return JSON.stringify(normalizeManifest(manifest));
      }
      function deserializeManifest(value) {
        return normalizeManifest(parseJsonInput(value, "manifest"));
      }
      function sectionArguments(value, contextInput, sectionName) {
        if (contextInput === void 0 && isRecord(value) && Array.isArray(value[sectionName]))
          return { section: value[sectionName], context: value };
        return { section: value, context: contextInput };
      }
      function serializeItems(items, contextInput) {
        const args = sectionArguments(items, contextInput, "items");
        return JSON.stringify(normalizeItems(args.section, args.context));
      }
      function deserializeItems(value, contextInput) {
        const parsed = parseJsonInput(value, "items");
        const args = sectionArguments(parsed, contextInput, "items");
        return normalizeItems(args.section, args.context);
      }
      function serializeViews(views, contextInput) {
        const args = sectionArguments(views, contextInput, "sharedViews");
        return JSON.stringify(normalizeViews(args.section, args.context));
      }
      function deserializeViews(value, contextInput) {
        const parsed = parseJsonInput(value, "sharedViews");
        const args = sectionArguments(parsed, contextInput, "sharedViews");
        return normalizeViews(args.section, args.context);
      }
      var {
        LIST_COLUMN_KEYS,
        RUN_SHEET_COLUMNS,
        isListView,
        normalizeViews,
        classicView,
        overviewView
      } = viewsModule.createViewHelpers({
        COLOR_PATTERN,
        ENUM_VALUES,
        invalid,
        isRecord,
        requireRecord,
        requireArray,
        stringValue,
        booleanValue,
        isClock,
        scaleValue,
        ensureDateRange,
        normalizeFilters,
        contextFrom,
        ownerValue,
        makeIdRegistry,
        uuid
      });
      var {
        encodeFile,
        decodeFile,
        encodeBackup,
        decodeBackup,
        stringify,
        parse,
        serializeViewState,
        deserializeViewState
      } = codecsModule.createCodecs({
        FOLLOW_UP_COLOR,
        invalid,
        hasOwn,
        requireRecord,
        parseJsonInput,
        makeIdRegistry,
        normalizeDimensions,
        normalizeProject,
        withoutPlanLinks,
        stripTracking,
        serializeManifest,
        deserializeManifest,
        serializeViews,
        deserializeViews
      });
      module.exports = {
        uuid,
        classicView,
        overviewView,
        maxViews: MAX_VIEWS,
        costCurrencies: COST_CURRENCIES,
        validEstimatedCost,
        captureBaseline,
        compareContracts,
        baselineEntries,
        baselineCollection,
        latestBaseline,
        derivedBaselineId,
        defaultBaselineName,
        maxBaselines: MAX_BASELINES,
        maxBaselineName: MAX_BASELINE_NAME,
        hasPlanCosts,
        assigneeAxis: ASSIGNEE_AXIS,
        validAssignee,
        withoutAssignees,
        withoutPlanLinks,
        resourceKey,
        validResources,
        resourceKinds: RESOURCE_KINDS,
        maxResources: MAX_RESOURCES,
        progressAxis: PROGRESS_AXIS,
        progressFilter: PROGRESS_FILTER,
        statusAxis: STATUS_AXIS,
        statusFilter: STATUS_FILTER,
        statusValues: STATUS_VALUES,
        followUpColor: FOLLOW_UP_COLOR,
        enumValues: ENUM_VALUES,
        renamedViewValues: RENAMED_VIEW_VALUES,
        formatVersion: FORMAT_VERSION,
        workCalendar,
        recordKinds: RECORD_KINDS,
        kindOf,
        dateConflicts,
        convertRecord,
        recordCollection,
        records,
        setRecords,
        findRecord,
        recordKind,
        commandKind,
        startThreshold,
        workStatus,
        completionBlockers,
        completionDecision,
        recordCompletion,
        recordStart,
        timeScale,
        isClock,
        holdsLocalTimes,
        nightMinutes,
        timeOf,
        timeAfter,
        followUpStatus,
        compareBaseline,
        compareBaselineGroups,
        scheduledFinish,
        timelineTracking,
        listColumnKeys: LIST_COLUMN_KEYS,
        runSheetColumns: RUN_SHEET_COLUMNS,
        isListView,
        hasTrackingList,
        trackingListColumns: TRACKING_LIST_COLUMNS,
        screenTrackingColumns: SCREEN_TRACKING_COLUMNS,
        screenTrackingFields,
        scheduleTrackingColumns: SCHEDULE_TRACKING_COLUMNS,
        costTrackingColumns: COST_TRACKING_COLUMNS,
        startingAt,
        valueAt,
        maxRefLength: MAX_REF_LENGTH,
        refPrefixFromName,
        nextRef,
        duplicateRefs,
        normalizeProject,
        copyAsNewProject,
        duplicateProject,
        firstDay,
        nextRoundStart,
        activityMatcher,
        filterSelection,
        filterValue,
        pruneFilters,
        normalizeManifest,
        normalizeItems,
        normalizeViews,
        serializeProject,
        deserializeProject,
        serializeManifest,
        deserializeManifest,
        serializeItems,
        deserializeItems,
        serializeViews,
        deserializeViews,
        stripTracking,
        encodeFile,
        decodeFile,
        encodeBackup,
        decodeBackup,
        serializeViewState,
        deserializeViewState,
        stringify,
        parse
      };
    }
  });

  // src/model/project-repair.js
  var require_project_repair = __commonJS({
    "src/model/project-repair.js"(exports, module) {
      "use strict";
      var VIEW_DIMENSIONS = ["row", "col", "color", "flowGroup", "group", "listCostGroup"];
      var isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
      var list = (value) => Array.isArray(value) ? value.filter(isRecord) : [];
      function createFactory({ model }) {
        const parse = (value) => typeof value === "string" ? model.timeOf(value) : Number.NaN;
        const after = (value) => typeof value === "string" ? model.timeAfter(value) : Number.NaN;
        const last = (value) => model.timeScale(value).max;
        function repairProject(value, { datesOnly = false } = {}) {
          const source = JSON.parse(JSON.stringify(value));
          if (!isRecord(source)) return { project: model.normalizeProject(source), repairs: [] };
          const changed = /* @__PURE__ */ new Map();
          const mark = (collection, id, field) => {
            const key = `${collection}:${id}`;
            if (!changed.has(key)) changed.set(key, { collection, id, fields: [] });
            const entry = changed.get(key);
            if (!entry.fields.includes(field)) entry.fields.push(field);
          };
          const manifest = isRecord(source.manifest) ? source.manifest : {};
          const options = new Map(
            list(manifest.dimensions).map((dimension) => [
              dimension.id,
              new Set(list(dimension.options).map((option) => option.id))
            ])
          );
          const items = list(source.items);
          const byId = new Map(items.map((item) => [item.id, item]));
          const isPoint = (record) => record?.type === "milestone";
          if (!datesOnly) {
            for (const item of items) {
              if (!isRecord(item.values)) continue;
              for (const [dimensionId, optionId] of Object.entries(item.values)) {
                const known = options.get(dimensionId);
                if (!known || optionId === "" || known.has(optionId)) continue;
                delete item.values[dimensionId];
                mark("items", item.id, "values");
              }
            }
            for (const view of list(source.sharedViews))
              for (const field of VIEW_DIMENSIONS)
                if (typeof view[field] === "string" && view[field] && !options.has(view[field]) && !(view[field] === "assignee" && ["row", "col", "group", "color", "listCostGroup"].includes(field)) && !(view[field] === "progress" && ["row", "col", "color"].includes(field)) && !(field === "color" && view.color === "follow-up-status")) {
                  view[field] = "";
                  mark("sharedViews", view.id, field);
                }
            for (const item of items) {
              if (isPoint(item) && item.fixed !== true && item.source !== void 0) {
                delete item.source;
                mark("items", item.id, "source");
              }
              if (!Array.isArray(item.dependsOn)) continue;
              const kept = item.type === "period" ? [] : item.dependsOn.filter((id) => id !== item.id && byId.has(id));
              if (kept.length === item.dependsOn.length) continue;
              item.dependsOn = kept;
              mark("items", item.id, "dependsOn");
            }
          }
          const order = [];
          const state = /* @__PURE__ */ new Map();
          const visit = (item) => {
            state.set(item.id, "visiting");
            if (Array.isArray(item.dependsOn))
              for (const id of [...item.dependsOn]) {
                const parent = byId.get(id);
                if (!parent || state.get(id) === "done") continue;
                if (state.get(id) === "visiting") {
                  if (datesOnly) continue;
                  item.dependsOn = item.dependsOn.filter((dependency) => dependency !== id);
                  mark("items", item.id, "dependsOn");
                } else visit(parent);
              }
            state.set(item.id, "done");
            order.push(item);
          };
          for (const item of items) if (!state.has(item.id)) visit(item);
          if (!datesOnly) {
            for (const item of items) {
              if (!item.startAfter || typeof item.startAfter !== "object") continue;
              const dependsOn = Array.isArray(item.dependsOn) ? item.dependsOn : [];
              const kept = Object.fromEntries(
                Object.entries(item.startAfter).filter(
                  ([id]) => dependsOn.includes(id) && item.start !== void 0 && !byId.get(id)?.type && byId.get(id)?.start !== void 0
                )
              );
              if (Object.keys(kept).length === Object.keys(item.startAfter).length) continue;
              if (Object.keys(kept).length) item.startAfter = kept;
              else delete item.startAfter;
              mark("items", item.id, "startAfter");
            }
          }
          const calendar = manifest.schedule === "work-days" ? model.workCalendar(items.filter((item) => item.type === "period")) : null;
          const earliest = (item, id) => {
            const parent = byId.get(id);
            if (isPoint(parent)) return model.startingAt(parse(parent.start), item.start);
            const percent = item.startAfter?.[id];
            if (percent === void 0) return model.startingAt(after(parent?.end), item.start);
            if (datesOnly) return parse(parent?.start);
            if (!Number.isFinite(parse(parent.start)) || !Number.isFinite(parse(parent.end))) return NaN;
            return model.startThreshold(parent, percent, calendar);
          };
          for (const item of order) {
            if (item.type === "period" || isPoint(item) && item.fixed === true) continue;
            const point = isPoint(item);
            const start = parse(item.start);
            const end = point ? start : parse(item.end);
            const parents = Array.isArray(item.dependsOn) ? item.dependsOn.filter((id) => byId.get(id)?.start !== void 0).map((id) => earliest(item, id)) : [];
            if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || !parents.every(Number.isFinite))
              continue;
            const minimum = Math.max(...parents, start);
            if (minimum === start) continue;
            if (point) {
              if (minimum > last(item.start)) continue;
              item.start = model.valueAt(minimum, item.start);
              mark("items", item.id, "start");
              continue;
            }
            let nextStart = minimum;
            let nextEnd = end + (minimum - start);
            if (calendar && !model.isClock(item.start)) {
              nextStart = calendar.firstWorkDay(minimum);
              nextEnd = calendar.lastWorkDay(nextStart, calendar.durationOf(start, end));
            }
            if (nextEnd > last(item.end)) continue;
            item.start = model.valueAt(nextStart, item.start);
            item.end = model.valueAt(nextEnd, item.end);
            mark("items", item.id, "start");
          }
          return { project: model.normalizeProject(source), repairs: [...changed.values()] };
        }
        return Object.freeze({ repairProject });
      }
      module.exports = Object.freeze({ createFactory });
    }
  });

  // src/model/share-link-tidy.js
  var require_share_link_tidy = __commonJS({
    "src/model/share-link-tidy.js"(exports, module) {
      "use strict";
      var DAY = 864e5;
      var PROGRESS = [0, 25, 50, 75, 100];
      var PALETTE = ["4f7cff", "20a37a", "e0a100", "d94f70", "8a5cf6", "1aa3c7", "f07a2a", "6b7280"];
      var NAMED_COLORS = {
        black: "000000",
        white: "ffffff",
        gray: "808080",
        grey: "808080",
        red: "e5484d",
        orange: "f07a2a",
        yellow: "e0a100",
        green: "20a37a",
        teal: "12a594",
        cyan: "1aa3c7",
        blue: "4f7cff",
        indigo: "5b5bd6",
        purple: "8a5cf6",
        violet: "8a5cf6",
        pink: "d94f70",
        brown: "9a6b4f"
      };
      var DIMENSION_FIELDS = [
        "row",
        "col",
        "color",
        "group",
        "flowGroup",
        "timelineSummarizeBy",
        "listCostGroup"
      ];
      var VIEW_NAMES = new Map(
        Object.entries({
          timeline: [
            "timeline",
            "gantt",
            "tidslinje",
            "zeitleiste",
            "zeitachse",
            "chronologie",
            "frise",
            "cronolog\xEDa",
            "l\xEDnea de tiempo",
            "linea temporale",
            "cronologia",
            "tijdlijn",
            "aikajana",
            "o\u015B czasu",
            "linha do tempo",
            "tidslinjen",
            "roadmap"
          ],
          grid: [
            "grid",
            "board",
            "kanban",
            "tavla",
            "rutn\xE4t",
            "tavle",
            "rutenett",
            "tafel",
            "raster",
            "tableau",
            "tablero",
            "quadro",
            "taulu",
            "tablica",
            "bord"
          ],
          list: [
            "list",
            "table",
            "lista",
            "tabell",
            "liste",
            "tabelle",
            "tableau liste",
            "lijst",
            "luettelo",
            "elenco",
            "tabla"
          ],
          flow: [
            "flow",
            "flowchart",
            "fl\xF6de",
            "flyt",
            "fluss",
            "flux",
            "flujo",
            "flusso",
            "stroom",
            "kulku",
            "przep\u0142yw",
            "fluxo",
            "network",
            "graph"
          ],
          dashboard: ["dashboard", "kpi", "kpis", "\xF6versikt", "n\xF8kkeltal", "nyckeltal", "kennzahlen"],
          wheel: ["wheel", "year-wheel", "circle", "\xE5rshjul", "hjul", "jahresrad", "vuosikello"],
          agenda: ["agenda", "schedule", "programme", "program", "tagesordnung"],
          calendar: ["calendar", "week", "day", "kalender", "vecka", "woche", "calendrier"],
          run: ["run", "run-sheet", "runsheet", "runbook", "k\xF6rschema", "ablaufplan"],
          todo: ["todo", "to-do", "todos", "checklist", "tasks", "att-g\xF6ra", "aufgaben"]
        }).flatMap(([view, names]) => names.map((name) => [name, view]))
      );
      var isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
      var show = (value) => {
        const text = JSON.stringify(value);
        return text === void 0 ? String(value) : text.length > 40 ? `${text.slice(0, 40)}\u2026` : text;
      };
      var sameText = (left, right) => typeof left === "string" && typeof right === "string" && left.trim().toLocaleLowerCase("en") === right.trim().toLocaleLowerCase("en");
      function createFactory({ model, repairProject }) {
        function tidyPayload(input) {
          const corrections = [];
          if (!isRecord(input)) throw Error("The share link holds no roadmap object.");
          const payload = JSON.parse(JSON.stringify(input));
          const note = (where, text) => corrections.push(`${where}: ${text}`);
          const failAt = (where, text) => {
            throw Error(`${where}: ${text}`);
          };
          const label = (key, index, title) => typeof title === "string" && title.trim() ? `${key}[${index}] ${show(title.length > 40 ? `${title.slice(0, 40)}\u2026` : title)}` : `${key}[${index}]`;
          const asList = (key, where) => {
            const value = payload[key];
            if (value === void 0 || value === null) {
              if (value === null) note(where, "null was read as an empty list");
              return [];
            }
            if (Array.isArray(value)) return value;
            failAt(where, `expected a list, found ${show(value)}`);
          };
          const isoDates = [];
          JSON.stringify(payload, (key, value) => {
            if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) isoDates.push(value);
            return value;
          });
          let year = payload.y;
          if (typeof year === "string" && /^\s*\d{4}(-|\s*$)/.test(year))
            year = Number(year.trim().slice(0, 4));
          if (!Number.isInteger(year) || year < 1900 || year > 2200) {
            const found = isoDates.map((date) => Number(date.slice(0, 4))).find((value) => value >= 1900 && value <= 2200);
            const fallback = found ?? (/* @__PURE__ */ new Date()).getUTCFullYear();
            note(
              "y",
              `${payload.y === void 0 ? "missing year" : `year ${show(payload.y)}`} became ${fallback}`
            );
            year = fallback;
          } else if (year !== payload.y) note("y", `year ${show(payload.y)} became ${year}`);
          payload.y = year;
          const base = Date.UTC(year, 0, 1) / DAY;
          const dayOf = (value, where, field) => {
            if (Number.isSafeInteger(value)) return value;
            if (typeof value === "number" && Number.isFinite(value)) {
              note(where, `${field} ${value} was rounded to ${Math.round(value)}`);
              return Math.round(value);
            }
            if (typeof value === "string") {
              const text = value.trim();
              if (/^-?\d+(\.\d+)?$/.test(text)) {
                note(where, `${field} ${show(value)} was read as the number ${Math.round(Number(text))}`);
                return Math.round(Number(text));
              }
              const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+Z?)?$/.exec(text);
              const time = match ? Date.UTC(+match[1], +match[2] - 1, +match[3]) : NaN;
              if (Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === `${match[1]}-${match[2]}-${match[3]}`) {
                const offset = time / DAY - base;
                note(where, `${field} ${show(value)} was read as day ${offset} from January 1, ${year}`);
                return offset;
              }
            }
            failAt(where, `${field} ${show(value)} is not a day offset from January 1 of y`);
          };
          const lengthOf = (start, value, where) => {
            if (value === void 0 || value === null) {
              note(where, "missing length became 0, a single day");
              return 0;
            }
            let length;
            if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value.trim()))
              length = dayOf(value, where, "end") - start;
            else length = dayOf(value, where, "length");
            if (length < 0) {
              note(where, `negative length ${length} became 0`);
              return 0;
            }
            return length;
          };
          const textOf = (value, where, field, max, fallback = "") => {
            let text = value;
            if (text === void 0 || text === null) text = "";
            else if (typeof text === "number" || typeof text === "boolean") {
              text = String(text);
              note(where, `${field} ${show(value)} was read as text`);
            } else if (typeof text !== "string") {
              note(where, `${field} ${show(value)} is not text and was left out`);
              text = "";
            }
            if (fallback && !text.trim()) {
              note(where, `empty ${field} became ${show(fallback)}`);
              return fallback;
            }
            if (text.length > max) {
              note(where, `${field} was shortened to ${max} characters`);
              return text.slice(0, max);
            }
            return text;
          };
          let colors = 0;
          const colorOf = (value, where, field = "color") => {
            const text = typeof value === "string" ? value.trim().toLowerCase() : "";
            let hex = text.replace(/^#/, "");
            if (/^[0-9a-f]{3}$/.test(hex)) hex = [...hex].map((digit) => digit + digit).join("");
            if (NAMED_COLORS[hex]) hex = NAMED_COLORS[hex];
            if (/^[0-9a-f]{6}$/.test(hex)) {
              if (typeof value === "string" && /^[0-9a-f]{6}$/i.test(value)) return value;
              note(where, `${field} ${show(value)} became ${show(hex)}`);
              return hex;
            }
            const fallback = PALETTE[colors++ % PALETTE.length];
            note(
              where,
              value === void 0 ? `missing ${field} became ${show(fallback)}` : `${field} ${show(value)} is not six hexadecimal digits; used ${show(fallback)}`
            );
            return fallback;
          };
          const flag = (value, where, field, fallback) => {
            if (value === void 0) return void 0;
            if (value === 0 || value === 1) return value;
            const read = value === true || value === "true" || value === "1" ? 1 : value === false || value === "false" || value === "0" ? 0 : fallback;
            note(where, `${field} ${show(value)} became ${read}`);
            return read;
          };
          const fromObject = (entry, fields) => isRecord(entry) ? fields.map((field) => entry[field]) : entry;
          const dimensions = asList("m", "m").map((rawEntry, index) => {
            let entry = rawEntry;
            if (isRecord(entry)) entry = [entry.name, entry.options];
            const where = label("m", index, Array.isArray(entry) ? entry[0] : void 0);
            if (!Array.isArray(entry)) failAt(where, `expected [name, options], found ${show(rawEntry)}`);
            const name = textOf(entry[0], where, "name", 100);
            const options = (Array.isArray(entry[1]) ? entry[1] : []).map((rawChoice, position) => {
              let choice = rawChoice;
              if (isRecord(choice)) choice = [choice.name, choice.color];
              if (typeof choice === "string") choice = [choice];
              const at = `${where} option ${position + 1}`;
              if (!Array.isArray(choice)) failAt(at, `expected [name, color], found ${show(rawChoice)}`);
              return [textOf(choice[0], at, "name", 100), colorOf(choice[1], at)];
            });
            if (entry[1] !== void 0 && !Array.isArray(entry[1]))
              note(where, `options ${show(entry[1])} are not a list and were left out`);
            return [name, options];
          });
          if (payload.m !== void 0) payload.m = dimensions;
          const optionOf = (dimension, value, where) => {
            if (value === void 0 || value === null || value === "") return 0;
            if (Number.isInteger(value) && value >= 0 && value <= dimension[1].length) return value;
            const position = dimension[1].findIndex(([name]) => sameText(name, String(value)));
            if (position >= 0) {
              if (value !== position + 1)
                note(
                  where,
                  `option ${show(value)} of ${show(dimension[0])} became its number ${position + 1}`
                );
              return position + 1;
            }
            if (typeof value === "string" && /^\d+$/.test(value.trim()))
              return optionOf(dimension, Number(value), where);
            note(where, `${show(dimension[0])} has no option ${show(value)}; it was left empty`);
            return 0;
          };
          const rawItems = asList("i", "i");
          const rawMilestones = asList("s", "s");
          const rawPeriods = asList("p", "p");
          const titleOf = (entry) => Array.isArray(entry) ? entry[0] : isRecord(entry) ? entry.title : void 0;
          const count = rawItems.length + rawMilestones.length + rawPeriods.length;
          const reference = (value, where) => {
            if (Number.isInteger(value) && value >= 0 && value < count) return value;
            if (typeof value === "string" && /^\d+$/.test(value.trim())) {
              const index = Number(value.trim());
              if (index < count) return index;
            }
            if (typeof value === "string") {
              const activity = rawItems.findIndex((entry) => sameText(titleOf(entry), value));
              if (activity >= 0) {
                note(where, `dependency ${show(value)} became activity index ${activity}`);
                return activity;
              }
              const others = [...rawMilestones, ...rawPeriods].findIndex(
                (entry) => sameText(titleOf(entry), value)
              );
              if (others >= 0) {
                note(where, `dependency ${show(value)} became index ${rawItems.length + others}`);
                return rawItems.length + others;
              }
            }
            note(where, `dependency ${show(value)} refers to nothing and was removed`);
            return null;
          };
          const valuesOf = (raw, where) => {
            let values = raw;
            if (values === void 0 || values === null) values = [];
            if (isRecord(values)) {
              const byDimension = values;
              values = dimensions.map((dimension, position) => {
                const key = Object.keys(byDimension).find(
                  (name) => name === String(position) || sameText(name, dimension[0])
                );
                return key === void 0 ? 0 : byDimension[key];
              });
              note(where, "values given by dimension became a list in dimension order");
            }
            if (!Array.isArray(values)) {
              note(where, `values ${show(values)} are not a list and were left out`);
              values = [];
            }
            if (values.length > dimensions.length) {
              note(
                where,
                `${values.length - dimensions.length} values beyond the dimensions were removed`
              );
              values = values.slice(0, dimensions.length);
            }
            return values.map((value, position) => optionOf(dimensions[position], value, where));
          };
          const predecessorsOf = (raw, index, where) => {
            let dependsOn = raw;
            if (dependsOn === void 0 || dependsOn === null) dependsOn = [];
            if (!Array.isArray(dependsOn)) dependsOn = [dependsOn];
            return dependsOn.map((value) => {
              const predecessor = reference(value, where);
              if (predecessor === null) return null;
              if (predecessor === index) {
                note(where, "a dependency on itself was removed");
                return null;
              }
              return predecessor;
            });
          };
          const shareOf = (value, where) => {
            if (value === void 0 || value === null) return 100;
            let share = typeof value === "string" ? Number(value.replace("%", "").trim()) : value;
            if (typeof share === "number" && share > 0 && share < 1) share *= 100;
            if (typeof share !== "number" || !Number.isFinite(share)) {
              note(where, `start-after share ${show(value)} became 100`);
              return 100;
            }
            const nearest = PROGRESS.reduce(
              (best, step) => Math.abs(step - share) < Math.abs(best - share) ? step : best
            );
            if (nearest !== value) note(where, `start-after share ${show(value)} became ${nearest}`);
            return nearest;
          };
          payload.i = rawItems.map((rawEntry, index) => {
            const entry = fromObject(rawEntry, [
              "title",
              "start",
              "length",
              "description",
              "progress",
              "values",
              "dependsOn",
              "startAfter",
              "ref",
              "estimatedCostMinor",
              "resources"
            ]);
            const where = `activity ${label("i", index, titleOf(rawEntry))}`;
            if (!Array.isArray(entry))
              failAt(where, `expected an activity tuple, found ${show(rawEntry)}`);
            if (isRecord(rawEntry)) {
              note(where, "an activity object became a tuple");
              if (rawEntry.end !== void 0 && rawEntry.length === void 0) entry[2] = rawEntry.end;
            }
            const title = textOf(entry[0], where, "title", 180);
            const undated = entry[1] === null && entry[2] === null;
            const start = undated ? null : dayOf(entry[1], where, "start");
            const length = undated ? null : lengthOf(start, entry[2], where);
            const description = textOf(entry[3], where, "description", 12e3);
            let progress = entry[4] === void 0 || entry[4] === null ? 0 : entry[4];
            if (!PROGRESS.includes(progress)) {
              let value = typeof progress === "string" ? Number(progress.replace("%", "").trim()) : progress;
              if (typeof value === "number" && value > 0 && value < 1) value *= 100;
              if (typeof value !== "number" || !Number.isFinite(value)) value = 0;
              value = Math.min(100, Math.max(0, value));
              const nearest = PROGRESS.reduce(
                (best, step) => Math.abs(step - value) < Math.abs(best - value) ? step : best
              );
              note(where, `progress ${show(progress)} became ${nearest}`);
              progress = nearest;
            }
            const values = valuesOf(entry[5], where);
            const dependsOn = predecessorsOf(entry[6], index, where);
            let parts = entry[7];
            if (parts === void 0 || parts === null) parts = [];
            if (!Array.isArray(parts)) parts = [parts];
            if (parts.length > dependsOn.length) {
              note(where, "start-after shares beyond its dependencies were removed");
              parts = parts.slice(0, dependsOn.length);
            }
            const kept = [];
            const keptParts = [];
            dependsOn.forEach((predecessor, position) => {
              if (predecessor === null) return;
              if (kept.includes(predecessor)) {
                note(where, `a repeated dependency on ${predecessor} was removed`);
                return;
              }
              let share = shareOf(parts[position], where);
              if (predecessor >= rawItems.length && share !== 100) {
                note(where, "a milestone or a period always has start-after share 100");
                share = 100;
              }
              kept.push(predecessor);
              keptParts.push(share);
            });
            while (keptParts.length && keptParts[keptParts.length - 1] === 100) keptParts.pop();
            const ref = textOf(entry[8], where, "key", 32);
            const resources = Array.isArray(entry[10]) && entry[10].length ? entry[10] : null;
            return [
              title,
              start,
              length,
              description,
              progress,
              values,
              kept,
              keptParts,
              ref,
              ...entry[9] == null && !resources ? [] : [entry[9] ?? null],
              ...resources ? [resources] : []
            ];
          });
          payload.s = rawMilestones.map((rawEntry, position) => {
            const index = rawItems.length + position;
            const entry = fromObject(rawEntry, [
              "title",
              "date",
              "dependsOn",
              "fixed",
              "ref",
              "description",
              "progress",
              "values",
              "resources"
            ]);
            const where = `milestone ${label("s", position, titleOf(rawEntry))}`;
            if (!Array.isArray(entry))
              failAt(where, `expected a milestone tuple, found ${show(rawEntry)}`);
            if (isRecord(rawEntry)) note(where, "a milestone object became a tuple");
            const title = textOf(entry[0], where, "title", 180, "Milestone");
            const date = entry[1] === null ? null : dayOf(entry[1], where, "date");
            const fixed = flag(entry[3], where, "fixed", 0) ?? 0;
            const kept = [];
            for (const predecessor of predecessorsOf(entry[2], index, where)) {
              if (predecessor === null) continue;
              if (kept.includes(predecessor))
                note(where, `a repeated dependency on ${predecessor} was removed`);
              else kept.push(predecessor);
            }
            const progress = entry[6] === void 0 || entry[6] === null ? 0 : entry[6];
            const done = progress === 100 || progress === "100%" || progress === true ? 100 : 0;
            if (done !== progress) note(where, `progress ${show(progress)} became ${done}`);
            return [
              title,
              date,
              kept,
              fixed,
              textOf(entry[4], where, "key", 32),
              textOf(entry[5], where, "description", 12e3),
              done,
              valuesOf(entry[7], where),
              ...Array.isArray(entry[8]) && entry[8].length ? [entry[8]] : []
            ];
          });
          payload.p = rawPeriods.map((rawEntry, index) => {
            const entry = fromObject(rawEntry, [
              "title",
              "start",
              "length",
              "color",
              "vacation",
              "ref",
              "description",
              "values"
            ]);
            const where = `period ${label("p", index, titleOf(rawEntry))}`;
            if (!Array.isArray(entry)) failAt(where, `expected a period tuple, found ${show(rawEntry)}`);
            if (isRecord(rawEntry)) {
              note(where, "a period object became a tuple");
              if (rawEntry.end !== void 0 && rawEntry.length === void 0) entry[2] = rawEntry.end;
            }
            const title = textOf(entry[0], where, "title", 180, "Period");
            const start = dayOf(entry[1], where, "start");
            return [
              title,
              start,
              lengthOf(start, entry[2], where),
              "9aa7b5",
              1,
              textOf(entry[5], where, "key", 32),
              textOf(entry[6], where, "description", 12e3),
              valuesOf(entry[7], where)
            ];
          });
          for (const key of ["i", "s", "p"]) if (!payload[key].length) delete payload[key];
          payload.n = textOf(payload.n, "n", "name", 100, "Roadmap");
          if (payload.d !== void 0) payload.d = textOf(payload.d, "d", "description", 500);
          if (payload.w !== void 0 && payload.w !== 1) {
            const read = flag(payload.w, "w", "work days", 0);
            if (read === 1) payload.w = 1;
            else delete payload.w;
          }
          if (payload.r !== void 0) {
            const prefix = typeof payload.r === "string" ? payload.r.trim().toUpperCase() : "";
            if (/^[A-Z][A-Z0-9]{0,9}$/.test(prefix)) {
              if (prefix !== payload.r) note("r", `key prefix ${show(payload.r)} became ${show(prefix)}`);
              payload.r = prefix;
            } else {
              note(
                "r",
                `key prefix ${show(payload.r)} is not up to 10 capital letters and digits; it was left out`
              );
              delete payload.r;
            }
          }
          if (payload.c !== void 0) {
            const time = typeof payload.c === "string" ? Date.parse(payload.c) : NaN;
            const instant = Number.isFinite(time) && !(/^\d{4}-\d{2}-\d{2}/.test(payload.c) && new Date(time).toISOString().slice(0, 10) !== payload.c.slice(0, 10)) ? new Date(time).toISOString().replace(/\.\d{3}Z$/, "Z") : "";
            if (!instant) {
              note("c", `creation time ${show(payload.c)} is not a date and time; it was left out`);
              delete payload.c;
            } else if (instant !== payload.c) {
              note("c", `creation time ${show(payload.c)} became ${instant}`);
              payload.c = instant;
            }
          }
          const readView = (view, where) => {
            for (const field of DIMENSION_FIELDS) {
              const value = view[field];
              if (value === void 0 || value === "" || Number.isInteger(value) || value === "progress" && ["row", "col", "color"].includes(field) || field === "color" && value === "follow-up-status")
                continue;
              const index = dimensions.findIndex(([name]) => sameText(name, String(value)));
              const read = index >= 0 ? index : /^\d+$/.test(String(value).trim()) ? Number(value) : "";
              note(where, `${field} ${show(value)} became ${show(read)}`);
              view[field] = read;
            }
            for (const field of DIMENSION_FIELDS)
              if (Number.isInteger(view[field]) && (view[field] < 0 || view[field] >= dimensions.length)) {
                note(where, `${field} ${view[field]} names no dimension and was cleared`);
                view[field] = "";
              }
            if (typeof view.view === "string" && ![
              "grid",
              "timeline",
              "list",
              "flow",
              "dashboard",
              "wheel",
              "agenda",
              "calendar",
              "run",
              "todo"
            ].includes(view.view)) {
              const mode = VIEW_NAMES.get(view.view.trim().toLocaleLowerCase("en"));
              note(
                where,
                mode ? `view ${show(view.view)} became ${show(mode)}` : `view ${show(view.view)} is unknown and was left out`
              );
              if (mode) view.view = mode;
              else delete view.view;
            }
            if (isRecord(view.filters))
              for (const [key, choice] of Object.entries(view.filters)) {
                if (key === "progress") continue;
                const index = /^\d+$/.test(key) ? Number(key) : dimensions.findIndex(([name]) => sameText(name, key));
                delete view.filters[key];
                if (!dimensions[index]) {
                  note(where, `filter ${show(key)} names no dimension and was removed`);
                  continue;
                }
                if (String(index) !== key) note(where, `filter ${show(key)} became dimension ${index}`);
                view.filters[index] = Array.isArray(choice) ? choice.map(
                  (entry) => Number.isInteger(entry) && entry < 0 && -entry <= dimensions[index][1].length ? entry : optionOf(dimensions[index], entry, where)
                ).filter(Boolean) : optionOf(dimensions[index], choice, where);
                if (Array.isArray(choice) && !view.filters[index].length) view.filters[index] = 0;
              }
            for (const field of ["timelineStart", "timelineEnd"])
              if (Number.isInteger(view[field])) {
                const date = new Date((base + view[field]) * DAY).toISOString().slice(0, 10);
                note(where, `${field} ${view[field]} became ${show(date)}`);
                view[field] = date;
              }
            return view;
          };
          if (payload.v !== void 0) {
            const views = asList("v", "v");
            payload.v = views.map((view, index) => {
              const where = `view ${label("v", index, isRecord(view) ? view.name : void 0)}`;
              if (!isRecord(view)) {
                note(where, `${show(view)} is not a view object and was removed`);
                return null;
              }
              view.name = textOf(view.name, where, "name", 100, `View ${index + 1}`);
              return readView(view, where);
            }).filter(Boolean);
            if (!payload.v.length) delete payload.v;
          }
          if (payload.o !== void 0) {
            if (isRecord(payload.o)) readView(payload.o, "initial view o");
            else {
              note("initial view o", `${show(payload.o)} is not a view object and was left out`);
              delete payload.o;
            }
          }
          return { payload, corrections };
        }
        function tidyViews(raw, names) {
          const corrections = [];
          raw.sharedViews = raw.sharedViews.filter((view, index) => {
            const where = names(index);
            const fixed = tidyView(view, raw.manifest, where, corrections);
            if (!fixed) corrections.push(`${where}: the view could not be read and was removed`);
            return fixed;
          });
          return corrections;
        }
        function tidyView(view, manifest, where, corrections) {
          for (let attempt = 0; attempt < 40; attempt += 1) {
            try {
              model.normalizeViews([view], manifest);
              return true;
            } catch (error) {
              const message = String(error.message);
              const field = /^Invalid sharedViews\[0\]\.(\w+)/.exec(message)?.[1];
              if (/timelineFrame|timeline frame/.test(message)) {
                corrections.push(`${where}: a timeline frame that could not be read was left out`);
                delete view.timelineFrameStart;
                delete view.timelineFrameEnd;
              } else if (field && field !== "id" && field !== "projectId" && field in view) {
                corrections.push(
                  `${where}: ${field} ${show(view[field])} was left out (${message.replace(/^Invalid [^:]*: /, "")})`
                );
                delete view[field];
              } else if (/start must not be after end/.test(message) && ("timelineStart" in view || "timelineEnd" in view)) {
                corrections.push(`${where}: a timeline range that ends before it starts was left out`);
                delete view.timelineStart;
                delete view.timelineEnd;
              } else return false;
            }
          }
          return false;
        }
        function repair(raw, names) {
          const corrections = tidyViews(raw, (index) => names.get(raw.sharedViews[index].id));
          const { project, repairs } = repairProject(raw);
          return {
            project,
            repairs,
            corrections: [
              ...corrections,
              ...repairs.flatMap(
                ({ id, fields }) => fields.map(
                  (field) => `${names.get(id) ?? id}: ${REPAIRED[field] ?? `${field} was cleared`}`
                )
              )
            ]
          };
        }
        return Object.freeze({ tidyPayload, tidyView, repair });
      }
      var REPAIRED = {
        start: "its dates were moved later to follow what it depends on",
        date: "its date was moved later to follow what it depends on",
        dependsOn: "a dependency that pointed at nothing or closed a cycle was removed",
        startAfter: "a start-after share without its dependency was removed",
        values: "a value for an option that does not exist was removed"
      };
      module.exports = Object.freeze({ createFactory });
    }
  });

  // src/model/readable-link.js
  var require_readable_link = __commonJS({
    "src/model/readable-link.js"(exports, module) {
      "use strict";
      var VERSION = "1";
      var DAY = 864e5;
      var COLORS = ["4f7cff", "16a34a", "f59e0b", "8a52c1", "0891b2", "dc5f5f", "64748b", "db2777"];
      var PERIOD_COLOR = "9aa7b5";
      var VIEWS = {
        timeline: "timeline",
        board: "grid",
        grid: "grid",
        list: "list",
        flow: "flow",
        dashboard: "dashboard",
        wheel: "wheel",
        agenda: "agenda",
        calendar: "calendar",
        run: "run",
        todo: "todo"
      };
      var VIEW_AXES = {
        rows: "row",
        columns: "col",
        color: "color",
        group: "group",
        sum: "timelineSummarizeBy",
        "cost-group": "listCostGroup"
      };
      var VIEW_AXIS_ALIASES = { summarize: "timelineSummarizeBy" };
      var KINDS = { a: "activity", s: "milestone", p: "period" };
      var LAYOUTS = { classic: "single-label", compact: "compact" };
      var STYLES = ["minimal", "contrast", "terminal"];
      var DATE_PATTERN = /^(?:\d{4}-)?\d{2}-\d{2}$/;
      var isReadable = (fragment) => /^#?t=/.test(String(fragment ?? ""));
      var same = (left, right) => left.trim().toLocaleLowerCase("en") === right.trim().toLocaleLowerCase("en");
      function text(value) {
        const spaced = value.replace(/_/g, " ");
        try {
          return decodeURIComponent(spaced);
        } catch {
          return spaced;
        }
      }
      function read(fragment) {
        const corrections = [];
        const note = (where, message) => corrections.push(`${where}: ${message}`);
        const failures = [];
        const failAt = (where, message) => {
          failures.push(`${where}: ${message}`);
          return null;
        };
        const records = String(fragment).replace(/^#/, "").split(";");
        const head = records.shift();
        const tracking = head === "t=2";
        if (head !== `t=${VERSION}` && !tracking)
          throw Error(`t: expected t=${VERSION}, found ${JSON.stringify(head)}`);
        const fields = /* @__PURE__ */ new Map();
        const lists = {
          a: /* @__PURE__ */ new Map(),
          s: /* @__PURE__ */ new Map(),
          p: /* @__PURE__ */ new Map(),
          m: /* @__PURE__ */ new Map(),
          ...tracking ? { b: /* @__PURE__ */ new Map() } : {}
        };
        let ended = false;
        let last = "t";
        for (const [position, record] of records.entries()) {
          if (record === "") continue;
          if (record === "e" || record === "end") {
            ended = true;
            if (position !== records.length - 1) note("e", "records after the end mark were read too");
            continue;
          }
          const match = /^([a-z])(\d*)(?:=(.*))?$/s.exec(record);
          if (!match) {
            note(JSON.stringify(record.slice(0, 30)), "not a record and was ignored");
            continue;
          }
          const [, letter, number, value = ""] = match;
          const key = letter + number;
          last = key;
          if (lists[letter] && number) {
            if (lists[letter].has(Number(number))) note(key, "appears twice; the second was ignored");
            else lists[letter].set(Number(number), value);
          } else if (["n", "d", "y", "w", "r", "v", "c", "k", "u"].includes(key) || tracking && key === "b") {
            if (fields.has(key)) note(key, "appears twice; the second was ignored");
            else fields.set(key, value);
          } else note(key, "is not a record Tidigar knows and was ignored");
        }
        if (!ended) note("e", `the link has no end mark; it may have been cut after ${last}`);
        const ordered = (map, letter) => [...map].sort(([left], [right]) => left - right).map(([number, value]) => ({ key: `${letter}${number}`, value }));
        const activities = ordered(lists.a, "a");
        const milestones = ordered(lists.s, "s");
        const periods = ordered(lists.p, "p");
        const dimensions = ordered(lists.m, "m");
        const payload = {};
        if (!fields.has("n")) note("n", 'the link has no name; it was called "Roadmap"');
        payload.n = fields.has("n") ? text(fields.get("n")) : "Roadmap";
        if (fields.has("d")) payload.d = text(fields.get("d"));
        if (fields.has("w")) {
          payload.w = 1;
          if (fields.get("w")) note("w", "is a flag and takes no value");
        }
        if (fields.has("k")) payload.k = text(fields.get("k"));
        if (fields.has("u")) payload.u = text(fields.get("u"));
        if (fields.has("r")) payload.r = text(fields.get("r"));
        let year = Number(fields.get("y"));
        if (!Number.isInteger(year) || year < 1900 || year > 2200) {
          const found = /(?:^|[,;=])((?:19|20|21|22)\d\d)-\d\d-\d\d/.exec(records.join(";"))?.[1];
          const fallback = found ? Number(found) : (/* @__PURE__ */ new Date()).getUTCFullYear();
          note(
            "y",
            fields.has("y") ? `${JSON.stringify(fields.get("y"))} is not a year from 1900 to 2200; used ${fallback}` : `the link has no year; used ${fallback}`
          );
          year = fallback;
        }
        payload.y = year;
        const base = Date.UTC(year, 0, 1) / DAY;
        const dayOf = (value, where, field2) => {
          const match = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(value.trim());
          const full = match && [match[1] ? Number(match[1]) : year, Number(match[2]), Number(match[3])];
          const time = full ? Date.UTC(full[0], full[1] - 1, full[2]) : NaN;
          if (!Number.isFinite(time) || new Date(time).getUTCMonth() !== full[1] - 1 || new Date(time).getUTCDate() !== full[2])
            return failAt(
              where,
              `${field2} ${JSON.stringify(value)} is not a date as MM-DD or YYYY-MM-DD`
            );
          return time / DAY - base;
        };
        const daysOf = (value, where) => {
          const days = Number(String(value).trim().replace(/d$/i, ""));
          if (!Number.isInteger(days) || days < 1)
            return failAt(
              where,
              `days ${JSON.stringify(value)} is not a whole number of days, 1 or more`
            );
          return days;
        };
        payload.m = dimensions.map(({ key, value }) => {
          const colon = value.indexOf(":");
          if (colon < 0) {
            failAt(key, "expected Name:Option+Option");
            return [text(value), []];
          }
          const options = value.slice(colon + 1).split("+").map(text).filter((name2) => name2.trim());
          return [
            text(value.slice(0, colon)),
            options.map((name2, index) => [name2, COLORS[index % COLORS.length]])
          ];
        });
        if (!payload.m.length) delete payload.m;
        const dimensionList = payload.m || [];
        const valuesOf = (list, where) => {
          const values = dimensionList.map(() => 0);
          for (const [slot, raw] of list.split("+").entries()) {
            if (!raw.trim()) continue;
            const colon = raw.indexOf(":");
            const named = colon < 0 ? null : text(raw.slice(0, colon));
            const option = text(colon < 0 ? raw : raw.slice(colon + 1));
            const name2 = text(raw);
            const matches = [];
            dimensionList.forEach(([dimension, options], index2) => {
              if (named !== null && !same(dimension, named)) return;
              const position = options.findIndex(([choice]) => same(choice, option));
              if (position >= 0) matches.push([index2, position + 1]);
            });
            if (!matches.length) {
              note(where, `no dimension has the option ${JSON.stringify(name2)}; it was left empty`);
              continue;
            }
            const positional = named === null && matches.find(([index2]) => index2 === slot);
            if (matches.length > 1 && !positional)
              note(
                where,
                `${JSON.stringify(option)} is an option of several dimensions; the first was used`
              );
            const [index, number] = positional || matches[0];
            if (values[index] && values[index] !== number)
              note(
                where,
                `two options of ${JSON.stringify(dimensionList[index][0])}; the first was kept`
              );
            else values[index] = number;
          }
          while (values.length && values[values.length - 1] === 0) values.pop();
          return values;
        };
        const recordIndex = new Map(
          [...activities, ...milestones, ...periods].map(({ key }, index) => [key, index])
        );
        if (tracking) {
          const time = (value) => value === "-" ? null : value;
          const amount = (value, where) => value === "-" ? null : /^\d+$/.test(value) ? Number(value) : failAt(where, "expected an amount in minor units");
          const reference = (value, where, historical) => {
            if (recordIndex.has(value)) return recordIndex.get(value);
            if (historical && /^[0-9a-f-]{36}$/i.test(value)) return value;
            return failAt(where, "unknown record " + value);
          };
          if (fields.has("b")) {
            const header = fields.get("b").split(",");
            if (header.length !== 2) failAt("b", "expected capture time and currency");
            payload.b = [
              header[0],
              time(header[1]),
              ordered(lists.b, "b").map(({ key, value }) => {
                const fields2 = value.split(",");
                if (fields2.length < 5 || fields2.length > 7)
                  return failAt(key, "expected ID, kind, start, end, budget and optional title and ref");
                const [id, kind, start, end, budget, title = "-", ref = "-"] = fields2;
                if (!["activity", "milestone"].includes(kind))
                  return failAt(key, "unknown baseline record kind");
                return [
                  reference(id, key, true),
                  kind === "activity" ? null : kind,
                  time(start),
                  time(end),
                  amount(budget, key),
                  ...fields2.length > 5 ? [title === "-" ? null : text(title)] : [],
                  ...fields2.length > 6 ? [ref === "-" ? null : text(ref)] : []
                ];
              })
            ];
          } else if (lists.b.size) failAt("b", "the baseline rows need a capture record");
          if (!payload.b) failAt("t", "version 2 needs baseline data");
        }
        const dependenciesOf = (list, where) => {
          const indices = [];
          const shares = [];
          for (const part of list.split("+")) {
            const [key, share] = part.trim().split(":");
            if (!key) continue;
            const index = recordIndex.get(key);
            if (index === void 0) {
              note(where, `the dependency ${key} names no record; it was removed`);
              continue;
            }
            indices.push(index);
            shares.push(share === void 0 ? 100 : Number(String(share).replace("%", "")));
          }
          while (shares.length && shares[shares.length - 1] === 100) shares.pop();
          return [indices, shares];
        };
        payload.p = periods.map(({ key, value }) => {
          const [title = "", start = "", span = "", ...rest] = value.split(",");
          for (const field2 of rest)
            if (field2) note(key, `${JSON.stringify(field2)} is not a period field and was ignored`);
          const first = dayOf(start, key, "start") ?? 0;
          let length = 0;
          if (DATE_PATTERN.test(span.trim())) {
            const end = dayOf(span, key, "end");
            if (end !== null && end < first)
              failAt(key, `end ${JSON.stringify(span)} is before start ${JSON.stringify(start)}`);
            else if (end !== null) length = end - first;
          } else length = (daysOf(span, key) ?? 1) - 1;
          return [text(title), first, length, PERIOD_COLOR, 1];
        });
        const vacations = payload.p.map(([, start, length]) => [start, start + length]);
        const lengthOf = (first, days) => {
          if (!payload.w) return days - 1;
          const working = (offset) => {
            const weekday = new Date((base + offset) * DAY).getUTCDay();
            return weekday !== 0 && weekday !== 6 && !vacations.some(([from, to]) => offset >= from && offset <= to);
          };
          let day = first;
          while (!working(day) && day - first < 400) day += 1;
          for (let count = 1; count < days && day - first < 4e3; ) {
            day += 1;
            if (working(day)) count += 1;
          }
          return day - first;
        };
        const resourcesOf = (list, where) => list.split("+").filter((raw) => raw.trim()).flatMap((raw) => {
          const colon = raw.indexOf(":");
          const kind = colon < 0 ? "" : raw.slice(0, colon).trim().toLowerCase();
          if (!["person", "item"].includes(kind) || !text(raw.slice(colon + 1)).trim()) {
            note(where, `${JSON.stringify(raw)} is not person:name or item:name and was ignored`);
            return [];
          }
          return [[kind === "item" ? 1 : 0, text(raw.slice(colon + 1))]];
        });
        payload.i = activities.map(({ key, value }) => {
          const [title = "", start = "", span = "", ...rest] = value.split(",");
          const where = key;
          let values = [];
          let dependencies = [[], []];
          let progress = 0;
          let description = "";
          let cost = null;
          let resources = [];
          for (const field2 of rest) {
            if (!field2) continue;
            if (field2.startsWith("d=")) description = text(field2.slice(2));
            else if (field2.startsWith("r=")) resources = resourcesOf(field2.slice(2), where);
            else if (field2.startsWith("c=") || field2.startsWith("cost=")) {
              const amount = field2.startsWith("c=") ? field2.slice(2) : field2.slice(5);
              if (!/^\d+$/.test(amount)) failAt(where, "cost must be an integer in minor units");
              else cost = Number(amount);
            } else if (field2.startsWith("a=") || field2.startsWith("after="))
              dependencies = dependenciesOf(
                field2.startsWith("a=") ? field2.slice(2) : field2.slice(6),
                where
              );
            else if (/^\d+p$/.test(field2)) progress = Number(field2.slice(0, -1));
            else if (/^\d+(%|%25)$/.test(field2)) progress = Number(field2.replace(/%.*/, ""));
            else values = valuesOf(field2, where);
          }
          const undated = start === "-" && span === "-";
          const first = undated ? null : dayOf(start, where, "start");
          let length = null;
          if (!undated) {
            if (DATE_PATTERN.test(span.trim())) {
              const end = dayOf(span, where, "end");
              if (end !== null && first !== null && end < first)
                failAt(where, `end ${JSON.stringify(span)} is before start ${JSON.stringify(start)}`);
              else length = end === null || first === null ? 0 : end - first;
            } else length = lengthOf(first ?? 0, daysOf(span, where) ?? 1);
          }
          return [
            text(title),
            undated ? null : first ?? 0,
            length,
            description,
            progress,
            values,
            dependencies[0],
            dependencies[1],
            ...cost === null && !resources.length ? [] : ["", cost],
            ...resources.length ? [resources] : []
          ];
        });
        payload.s = milestones.map(({ key, value }) => {
          const [title = "", date = "", ...rest] = value.split(",");
          let dependsOn = [];
          let fixed = 0;
          let resources = [];
          for (const field2 of rest) {
            if (field2 === "f" || field2 === "fixed") fixed = 1;
            else if (field2.startsWith("r=")) resources = resourcesOf(field2.slice(2), key);
            else if (field2.startsWith("a=") || field2.startsWith("after="))
              [dependsOn] = dependenciesOf(field2.startsWith("a=") ? field2.slice(2) : field2.slice(6), key);
            else if (field2)
              note(key, `${JSON.stringify(field2)} is not a milestone field and was ignored`);
          }
          return [
            text(title),
            date === "-" ? null : dayOf(date, key, "date") ?? 0,
            dependsOn,
            fixed,
            ...resources.length ? ["", "", 0, [], resources] : []
          ];
        });
        for (const key of ["i", "s", "p"]) if (!payload[key].length) delete payload[key];
        let classic = !fields.has("v");
        if (fields.has("v")) {
          const [mode, ...settings] = fields.get("v").split(",");
          const view = {};
          const word = mode.trim().toLowerCase();
          if (VIEWS[word]) view.view = VIEWS[word];
          else if (LAYOUTS[word] || word === "airy" || STYLES.includes(word)) settings.unshift(word);
          else note("v", `${JSON.stringify(mode)} is not timeline, board, list or flow`);
          for (const setting of settings) {
            const plain = setting.trim().toLowerCase();
            if (tracking && payload.b && plain === "baseline") {
              view.timelineShowBaseline = true;
              continue;
            }
            if (plain === "costs") {
              view.showCostSummary = true;
              continue;
            }
            if (LAYOUTS[plain]) {
              view.view ??= "timeline";
              view.timelineActivityRows = LAYOUTS[plain];
              classic = plain === "classic";
              continue;
            }
            if (plain === "airy") continue;
            if (STYLES.includes(plain)) {
              view.presentationStyle = plain;
              continue;
            }
            const [axis, name2 = ""] = setting.split(":");
            if (axis === "start" || axis === "end") {
              const offset = dayOf(name2, "v", axis);
              if (offset !== null)
                view[axis === "start" ? "timelineStart" : "timelineEnd"] = new Date((base + offset) * DAY).toISOString().slice(0, 10);
              continue;
            }
            const field2 = VIEW_AXES[axis] ?? VIEW_AXIS_ALIASES[axis];
            const index = dimensionList.findIndex(([dimension]) => same(dimension, text(name2)));
            if (!field2)
              note(
                "v",
                `${JSON.stringify(axis)} is not classic, compact, costs, a style, rows, columns, color, group, sum, cost-group, start or end`
              );
            else if (field2 === "color" && (name2 === "follow-up-status" || name2 === "@follow-up-status"))
              view[field2] = "follow-up-status";
            else if (field2 === "color" && (name2 === "progress" || name2 === "@progress") || ["row", "col"].includes(field2) && name2 === "progress")
              view[field2] = "progress";
            else if (index < 0)
              note("v", `${axis}: no dimension is called ${JSON.stringify(text(name2))}`);
            else view[field2] = index;
          }
          payload.o = view;
        }
        if (fields.has("c")) {
          const promised = fields.get("c").split(".").map(Number);
          [activities, milestones, periods].forEach((list, index) => {
            const expected = promised[index] ?? 0;
            if (Number.isInteger(expected) && expected !== list.length)
              note(
                "c",
                `expects ${expected} ${KINDS["asp"[index]]} records; the link has ${list.length}${expected > list.length ? ", so some are missing" : ""}`
              );
          });
        } else note("c", "the link has no counts, so a missing record could not be detected");
        for (const [list, letter] of [
          [activities, "a"],
          [milestones, "s"],
          [periods, "p"]
        ]) {
          const missing = [];
          const highest = list.length ? Number(list[list.length - 1].key.slice(1)) : 0;
          for (let number = 1; number < highest; number += 1)
            if (!lists[letter].has(number)) missing.push(`${letter}${number}`);
          if (missing.length) note(missing.join(", "), "missing from the link");
        }
        if (failures.length)
          throw Error(
            [failures.join("; "), corrections.length ? `Also: ${corrections.join("; ")}` : ""].filter(Boolean).join(". ")
          );
        return {
          payload,
          classic,
          corrections,
          keys: {
            items: activities.map(({ key }) => key),
            milestones: milestones.map(({ key }) => key),
            periods: periods.map(({ key }) => key)
          }
        };
      }
      var ESCAPED = new Set("%~;/,+_&#\"<>`(){}[]|\\^*!'?@$");
      var field = (value, also = "") => [...String(value)].map(
        (character) => character === " " ? "_" : ESCAPED.has(character) || also.includes(character) || character.codePointAt(0) > 127 || /[\s\x00-\x1f\x7f]/.test(character) ? encodeURIComponent(character).replace(
          /^[^%]$/,
          `%${character.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`
        ) : character
      ).join("");
      var name = (value) => field(value, ":=");
      var resourcesField = (resources) => `r=${resources.map(([kind, label]) => `${kind === 1 ? "item" : "person"}:${name(label)}`).join("+")}`;
      function write(payload) {
        const year = payload.y;
        const base = Date.UTC(year, 0, 1) / DAY;
        const date = (offset) => {
          const iso = new Date((base + offset) * DAY).toISOString().slice(0, 10);
          return iso.startsWith(`${year}-`) ? iso.slice(5) : iso;
        };
        const dimensions = payload.m || [];
        const items = payload.i || [];
        const milestones = payload.s || [];
        const periods = payload.p || [];
        const vacations = periods.map(([, start, length]) => [start, start + length]);
        const working = (offset) => {
          const weekday = new Date((base + offset) * DAY).getUTCDay();
          return weekday !== 0 && weekday !== 6 && !vacations.some(([from, to]) => offset >= from && offset <= to);
        };
        const daysOf = (start, length) => {
          if (payload.w !== 1) return length + 1;
          let count = 0;
          for (let day = start; day <= start + length; day += 1) if (working(day)) count += 1;
          return Math.max(1, count);
        };
        const shared = (option, index) => dimensions.some(
          ([, options], other) => other !== index && options.some(([choice]) => choice === option)
        );
        const keyOf = (index) => index < items.length ? `a${index + 1}` : index < items.length + milestones.length ? `s${index - items.length + 1}` : `p${index - items.length - milestones.length + 1}`;
        const tracking = payload.b !== void 0;
        const records = [tracking ? "t=2" : "t=1", `n=${field(payload.n)}`];
        if (payload.d) records.push(`d=${field(payload.d)}`);
        records.push(`y=${year}`);
        if (payload.w === 1) records.push("w");
        if (payload.k) records.push(`k=${field(payload.k)}`);
        if (payload.u) records.push(`u=${field(payload.u)}`);
        if (payload.r) records.push(`r=${field(payload.r)}`);
        dimensions.forEach(
          ([dimension, options], index) => records.push(
            `m${index + 1}=${name(dimension)}:${options.map(([option]) => name(option)).join("+")}`
          )
        );
        items.forEach(
          ([
            title,
            start,
            length,
            description = "",
            progress = 0,
            values = [],
            dependsOn = [],
            parts = [],
            ,
            cost,
            resources = []
          ], index) => {
            const fields = start === null && length === null ? [field(title), "-", "-"] : [field(title), date(start), daysOf(start, length)];
            const options = values.map((choice, position) => {
              if (!choice) return "";
              const option = dimensions[position][1][choice - 1][0];
              return shared(option, position) || /^\d+p$/.test(option) ? `${name(dimensions[position][0])}:${name(option)}` : name(option);
            }).filter(Boolean);
            if (options.length) fields.push(options.join("+"));
            if (dependsOn.length)
              fields.push(
                `a=${dependsOn.map(
                  (predecessor, position) => (parts[position] ?? 100) === 100 ? keyOf(predecessor) : `${keyOf(predecessor)}:${parts[position]}`
                ).join("+")}`
              );
            if (progress) fields.push(`${progress}p`);
            if (cost != null) fields.push(`c=${cost}`);
            if (resources.length) fields.push(resourcesField(resources));
            if (description) fields.push(`d=${field(description)}`);
            records.push(`a${index + 1}=${fields.join(",")}`);
          }
        );
        milestones.forEach(([title, day, dependsOn = [], fixed = 0, , , , , resources = []], index) => {
          const fields = [field(title), day === null ? "-" : date(day)];
          if (fixed === 1) fields.push("f");
          if (resources.length) fields.push(resourcesField(resources));
          if (dependsOn.length) fields.push(`a=${dependsOn.map(keyOf).join("+")}`);
          records.push(`s${index + 1}=${fields.join(",")}`);
        });
        periods.forEach(
          ([title, start, length], index) => records.push(`p${index + 1}=${field(title)},${date(start)},${length + 1}`)
        );
        if (payload.b) {
          const [capturedAt, currency, baseline] = payload.b;
          records.push(`b=${capturedAt},${currency ?? "-"}`);
          for (const [index, [id, type, start, end, cost, title, ref]] of baseline.entries()) {
            const target = typeof id === "number" ? keyOf(id) : id;
            const row = [target, type ?? "activity", start ?? "-", end ?? "-", cost ?? "-"];
            const label = (value) => value === "-" ? "%2D" : field(value);
            if (title != null || ref != null) row.push(title == null ? "-" : label(title));
            if (ref != null) row.push(label(ref));
            records.push(`b${index + 1}=${row.join(",")}`);
          }
        }
        if (payload.o) {
          const view = payload.o;
          const mode = {
            grid: "board",
            timeline: "timeline",
            list: "list",
            flow: "flow",
            dashboard: "dashboard",
            wheel: "wheel",
            agenda: "agenda",
            calendar: "calendar",
            run: "run",
            todo: "todo"
          }[view.view ?? "grid"];
          const settings = [mode];
          if (view.showCostSummary) settings.push("costs");
          const layout = Object.keys(LAYOUTS).find((word) => LAYOUTS[word] === view.timelineActivityRows);
          if (layout) settings.push(layout);
          if (payload.b && view.timelineShowBaseline) settings.push("baseline");
          if (STYLES.includes(view.presentationStyle)) settings.push(view.presentationStyle);
          for (const [axis, key] of Object.entries(VIEW_AXES)) {
            if (key === "color" && view[key] === "follow-up-status")
              settings.push("color:follow-up-status");
            else if (view[key] === "progress") settings.push(`${axis}:progress`);
            else if (Number.isInteger(view[key])) {
              const dimension = name(dimensions[view[key]][0]);
              const needsEscape = dimension === "progress" && (key === "color" || key === "row" || key === "col") || dimension === "follow-up-status" && key === "color";
              settings.push(
                `${axis}:${needsEscape ? `%${dimension.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}${dimension.slice(1)}` : dimension}`
              );
            }
          }
          const offset = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY - base;
          if (view.timelineStart) settings.push(`start:${date(offset(view.timelineStart))}`);
          if (view.timelineEnd) settings.push(`end:${date(offset(view.timelineEnd))}`);
          records.push(`v=${settings.join(",")}`);
        }
        records.push(`c=${items.length}.${milestones.length}.${periods.length}`, "e");
        return records.join(";");
      }
      function inKeys(message, keys) {
        return String(message).replace(
          /\b(?:activity|milestone|period) ([isp])\[(\d+)\]/g,
          (whole, list, index) => {
            const key = { i: keys.items, s: keys.milestones, p: keys.periods }[list][Number(index)];
            return key ?? whole;
          }
        );
      }
      module.exports = Object.freeze({ read, write, inKeys, isReadable, VERSION });
    }
  });

  // src/model/share-link.js
  var require_share_link = __commonJS({
    "src/model/share-link.js"(exports, module) {
      "use strict";
      var VERSION = 1;
      var TRACKING_VERSION = 2;
      var hasTracking = (payload) => payload?.b !== void 0;
      var PERIOD_COLOR = "9aa7b5";
      var MAX_FRAGMENT_LENGTH = 1900;
      var MAX_INFLATED_BYTES = 262144;
      var LENIENT_FRAGMENT_LENGTH = 32768;
      var DAY = 864e5;
      var MINUTE = 6e4;
      var OMITTED_VIEW_FIELDS = /* @__PURE__ */ new Set([
        "id",
        "projectId",
        "name",
        "showAssignee",
        "timelineCollapsedSummaries"
      ]);
      var DIMENSION_FIELDS = /* @__PURE__ */ new Set([
        "row",
        "col",
        "color",
        "group",
        "flowGroup",
        "timelineSummarizeBy",
        "listCostGroup"
      ]);
      var COLUMN_FIELDS = /* @__PURE__ */ new Set(["listColumns", "listColumnOrder"]);
      var ShareLinkError = class extends Error {
        constructor(code, message, details = {}) {
          super(message);
          this.name = "ShareLinkError";
          this.code = code;
          Object.assign(this, details);
        }
      };
      function fail(code, message, details) {
        throw new ShareLinkError(code, message, details);
      }
      function dayNumber(date) {
        return Date.parse(`${date}T00:00:00Z`) / DAY;
      }
      function trimTail(values, defaults) {
        const result = values.slice();
        while (result.length && defaults[result.length - 1] !== null && JSON.stringify(result[result.length - 1]) === JSON.stringify(defaults[result.length - 1]))
          result.pop();
        return result;
      }
      function trimZeros(values) {
        const result = values.slice();
        while (result.length && result[result.length - 1] === 0) result.pop();
        return result;
      }
      var BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      var CRC_TABLE = new Uint32Array(256).map((_, index) => {
        let value = index;
        for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 3988292384 ^ value >>> 1 : value >>> 1;
        return value;
      });
      var crcStep = (state, code) => CRC_TABLE[(state ^ code) & 255] ^ state >>> 8;
      function checksumOf(data) {
        let state = 4294967295;
        for (let index = 0; index < data.length; index += 1)
          state = crcStep(state, data.charCodeAt(index));
        return checkText(~state >>> 0);
      }
      function checkText(value) {
        const [a, b, c, d] = [value >>> 24, value >>> 16 & 255, value >>> 8 & 255, value & 255];
        return [
          a >> 2,
          (a & 3) << 4 | b >> 4,
          (b & 15) << 2 | c >> 6,
          c & 63,
          d >> 2,
          (d & 3) << 4
        ].map((index) => BASE64URL[index]).join("");
      }
      function restorations(data, checksum) {
        const length = data.length;
        const prefix = new Uint32Array(length + 1);
        prefix[0] = 4294967295;
        for (let index = 0; index < length; index += 1)
          prefix[index + 1] = crcStep(prefix[index], data.charCodeAt(index));
        const zeros = new Uint32Array((length + 2) * 32);
        for (let bit = 0; bit < 32; bit += 1) zeros[bit] = 1 << bit >>> 0;
        for (let count = 1; count <= length + 1; count += 1)
          for (let bit = 0; bit < 32; bit += 1)
            zeros[count * 32 + bit] = crcStep(zeros[(count - 1) * 32 + bit], 0);
        const carry = (count, state) => {
          let result = 0;
          for (let bit = 0; bit < 32; bit += 1)
            if (state >>> bit & 1) result ^= zeros[count * 32 + bit];
          return result >>> 0;
        };
        const rest = new Uint32Array(length + 1);
        for (let index = length - 1; index >= 0; index -= 1)
          rest[index] = (carry(length - index - 1, crcStep(0, data.charCodeAt(index))) ^ rest[index + 1]) >>> 0;
        const finish = (state, from) => checkText(~(carry(length - from, state) ^ rest[from]) >>> 0);
        const found = /* @__PURE__ */ new Map();
        const keep = (text, edit) => {
          if (!found.has(text)) found.set(text, edit);
        };
        for (let index = 0; index <= length; index += 1) {
          for (const character of BASE64URL) {
            const code = character.charCodeAt(0);
            if (finish(crcStep(prefix[index], code), index) === checksum)
              keep(
                data.slice(0, index) + character + data.slice(index),
                `a lost character was restored at position ${index + 1}`
              );
            if (index < length && character !== data[index] && finish(crcStep(prefix[index], code), index + 1) === checksum)
              keep(
                data.slice(0, index) + character + data.slice(index + 1),
                `a changed character was restored at position ${index + 1}`
              );
          }
          if (index < length && finish(prefix[index], index + 1) === checksum)
            keep(
              data.slice(0, index) + data.slice(index + 1),
              `an added character was removed at position ${index + 1}`
            );
        }
        return [...found].map(([text, edit]) => ({ data: text, edit }));
      }
      var sealed = (data, version = VERSION) => `s=${version}.${data}.${checksumOf(data)}`;
      var hasClockValues = (payload) => [
        ...Array.isArray(payload?.i) ? payload.i : [],
        ...Array.isArray(payload?.s) ? payload.s : []
      ].some((entry) => Array.isArray(entry) && Array.isArray(entry[1]));
      function toBase64Url(bytes) {
        let binary = "";
        for (let index = 0; index < bytes.length; index += 32768)
          binary += String.fromCharCode(...bytes.subarray(index, index + 32768));
        return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      }
      async function readAll(stream, limit) {
        const reader = stream.getReader();
        const chunks = [];
        let size = 0;
        for (; ; ) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > limit) {
            await reader.cancel();
            fail("invalid", "The share link expands beyond its size limit.");
          }
          chunks.push(value);
        }
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.length;
        }
        return bytes;
      }
      function base64UrlBytes(text) {
        const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        const values = new Map([...alphabet].map((character, index) => [character, index]));
        const bytes = [];
        let buffer = 0, bits = 0;
        for (const character of text) {
          buffer = buffer << 6 | values.get(character);
          bits += 6;
          if (bits >= 8) {
            bits -= 8;
            bytes.push(buffer >> bits & 255);
          }
        }
        return Uint8Array.from(bytes);
      }
      function inflateRaw(input, limit) {
        const output = [];
        let position = 0, bit = 0;
        const read = (count) => {
          let value = 0;
          for (let index = 0; index < count; index += 1) {
            if (position >= input.length) fail("corrupt", "The share link is damaged.");
            value |= (input[position] >> bit & 1) << index;
            if (++bit === 8) {
              bit = 0;
              position += 1;
            }
          }
          return value;
        };
        const table = (lengths) => {
          const counts = new Array(16).fill(0), offsets = new Array(16).fill(0), symbols = [];
          for (const length of lengths) counts[length] += 1;
          counts[0] = 0;
          for (let length = 1; length < 16; length += 1)
            offsets[length] = offsets[length - 1] + counts[length - 1];
          lengths.forEach((length, symbol) => {
            if (length) symbols[offsets[length]++] = symbol;
          });
          return { counts, symbols };
        };
        const decode = ({ counts, symbols }) => {
          let code = 0, first = 0, index = 0;
          for (let length = 1; length < 16; length += 1) {
            code |= read(1);
            const count = counts[length];
            if (code - count < first) return symbols[index + (code - first)];
            index += count;
            first = first + count << 1;
            code <<= 1;
          }
          fail("corrupt", "The share link is damaged.");
        };
        const lengthBase = [
          3,
          4,
          5,
          6,
          7,
          8,
          9,
          10,
          11,
          13,
          15,
          17,
          19,
          23,
          27,
          31,
          35,
          43,
          51,
          59,
          67,
          83,
          99,
          115,
          131,
          163,
          195,
          227,
          258
        ];
        const lengthExtra = [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          1,
          1,
          1,
          1,
          2,
          2,
          2,
          2,
          3,
          3,
          3,
          3,
          4,
          4,
          4,
          4,
          5,
          5,
          5,
          5,
          0
        ];
        const distanceBase = [
          1,
          2,
          3,
          4,
          5,
          7,
          9,
          13,
          17,
          25,
          33,
          49,
          65,
          97,
          129,
          193,
          257,
          385,
          513,
          769,
          1025,
          1537,
          2049,
          3073,
          4097,
          6145,
          8193,
          12289,
          16385,
          24577
        ];
        const distanceExtra = [
          0,
          0,
          0,
          0,
          1,
          1,
          2,
          2,
          3,
          3,
          4,
          4,
          5,
          5,
          6,
          6,
          7,
          7,
          8,
          8,
          9,
          9,
          10,
          10,
          11,
          11,
          12,
          12,
          13,
          13
        ];
        const push = (byte) => {
          if (output.length >= limit) fail("invalid", "The share link expands beyond its size limit.");
          output.push(byte);
        };
        let last = 0;
        while (!last) {
          last = read(1);
          const type = read(2);
          if (type === 0) {
            if (bit) {
              bit = 0;
              position += 1;
            }
            const length = input[position] | input[position + 1] << 8;
            position += 4;
            if (position + length > input.length) fail("corrupt", "The share link is damaged.");
            for (let index = 0; index < length; index += 1) push(input[position + index]);
            position += length;
            continue;
          }
          if (type === 3) fail("corrupt", "The share link is damaged.");
          let literals, distances;
          if (type === 1) {
            literals = table([
              ...new Array(144).fill(8),
              ...new Array(112).fill(9),
              ...new Array(24).fill(7),
              ...new Array(8).fill(8)
            ]);
            distances = table(new Array(30).fill(5));
          } else {
            const literalCount = read(5) + 257, distanceCount = read(5) + 1, codeCount = read(4) + 4;
            const order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
            const codeLengths = new Array(19).fill(0);
            for (let index = 0; index < codeCount; index += 1) codeLengths[order[index]] = read(3);
            const codes = table(codeLengths);
            const lengths = [];
            while (lengths.length < literalCount + distanceCount) {
              const symbol = decode(codes);
              if (symbol < 16) lengths.push(symbol);
              else if (symbol === 16) {
                if (!lengths.length) fail("corrupt", "The share link is damaged.");
                const previous = lengths[lengths.length - 1];
                for (let repeat = 3 + read(2); repeat > 0; repeat -= 1) lengths.push(previous);
              } else
                for (let repeat = symbol === 17 ? 3 + read(3) : 11 + read(7); repeat > 0; repeat -= 1)
                  lengths.push(0);
            }
            literals = table(lengths.slice(0, literalCount));
            distances = table(lengths.slice(literalCount, literalCount + distanceCount));
          }
          for (; ; ) {
            const symbol = decode(literals);
            if (symbol < 256) push(symbol);
            else if (symbol === 256) break;
            else {
              const lengthIndex = symbol - 257;
              if (lengthIndex >= lengthBase.length) fail("corrupt", "The share link is damaged.");
              const length = lengthBase[lengthIndex] + read(lengthExtra[lengthIndex]);
              const distanceIndex = decode(distances);
              if (distanceIndex >= distanceBase.length) fail("corrupt", "The share link is damaged.");
              const distance = distanceBase[distanceIndex] + read(distanceExtra[distanceIndex]);
              if (distance > output.length) fail("corrupt", "The share link is damaged.");
              for (let index = 0; index < length; index += 1) push(output[output.length - distance]);
            }
          }
        }
        return output;
      }
      function utf8Text(bytes) {
        let text = "";
        for (let index = 0; index < bytes.length; ) {
          const byte = bytes[index++];
          let code;
          if (byte < 128) code = byte;
          else if (byte >= 194 && byte < 224) code = (byte & 31) << 6 | bytes[index++] & 63;
          else if (byte >= 224 && byte < 240)
            code = (byte & 15) << 12 | (bytes[index++] & 63) << 6 | bytes[index++] & 63;
          else if (byte >= 240 && byte < 245)
            code = (byte & 7) << 18 | (bytes[index++] & 63) << 12 | (bytes[index++] & 63) << 6 | bytes[index++] & 63;
          else fail("corrupt", "The share link is damaged.");
          if (code === void 0 || Number.isNaN(code)) fail("corrupt", "The share link is damaged.");
          text += String.fromCodePoint(code);
        }
        return text;
      }
      function transform(bytes, stream) {
        return new ReadableStream({
          start(controller) {
            controller.enqueue(bytes);
            controller.close();
          }
        }).pipeThrough(stream);
      }
      function createFactory({ model, repairDates = null, lenient = null, readable = null }) {
        const listColumnKeys = new Set(model.listColumnKeys);
        const progressSteps = model.progressFilter.options.map((step) => step.id);
        const statusSteps = model.statusFilter.options.map((step) => step.id);
        const builtInColorOrAxis = (key, value) => value === model.progressAxis || ["row", "col"].includes(key) && value === model.statusAxis || key === "color" && value === model.followUpColor;
        function pack(projectInput, initialView) {
          const project = model.normalizeProject(projectInput);
          const { manifest } = project;
          const base = dayNumber(`${manifest.year}-01-01`);
          const day = (date) => dayNumber(date) - base;
          const at = (value) => model.isClock(value) ? [day(value.slice(0, 10)), Number(value.slice(11, 13)) * 60 + Number(value.slice(14))] : day(value);
          const length = (item) => (model.timeOf(item.end) - model.timeOf(item.start)) / model.timeScale(item.start).unit;
          const dimensionIndex = /* @__PURE__ */ new Map();
          const optionIndex = /* @__PURE__ */ new Map();
          manifest.dimensions.forEach((dimension, index) => {
            dimensionIndex.set(dimension.id, index);
            dimension.options.forEach(
              (option2, position) => optionIndex.set(option2.id, [index, position])
            );
          });
          const activities = model.records(project, "activity");
          const milestones = model.records(project, "milestone");
          const periods = model.records(project, "period");
          const itemIndex = new Map(
            [...activities, ...milestones, ...periods].map((record, index) => [record.id, index])
          );
          const dependencies = (ids) => ids.map((id) => itemIndex.get(id));
          const defaults = model.normalizeViews(
            [{ id: model.uuid(), projectId: manifest.projectId, name: "-" }],
            project
          )[0];
          const option = (id) => id ? optionIndex.get(id)[1] + 1 : 0;
          const resourceTuples = (resources) => (resources ?? []).map(({ kind, name }) => [kind === "item" ? 1 : 0, name]);
          function packView(view) {
            const packed = {};
            for (const [key, stored] of Object.entries(view)) {
              if (OMITTED_VIEW_FIELDS.has(key)) continue;
              const value = DIMENSION_FIELDS.has(key) && stored === model.assigneeAxis ? "" : stored;
              if (JSON.stringify(value) === JSON.stringify(defaults[key])) continue;
              if (DIMENSION_FIELDS.has(key))
                packed[key] = builtInColorOrAxis(key, value) ? value : value ? dimensionIndex.get(value) : "";
              else if (COLUMN_FIELDS.has(key))
                packed[key] = value.map(
                  (column) => dimensionIndex.has(column) ? dimensionIndex.get(column) : column
                );
              else if (key === "listSort")
                packed[key] = dimensionIndex.has(value) ? dimensionIndex.get(value) : value;
              else if (key === "filters")
                packed[key] = Object.fromEntries(
                  Object.entries(value).map(([id, choice]) => {
                    const stored2 = model.filterValue(model.filterSelection(choice) || {}), progress = id === model.progressAxis, status = id === model.statusAxis, number = (value2) => progress ? progressSteps.indexOf(value2) + 1 : status ? statusSteps.indexOf(value2) + 1 : option(value2);
                    return [
                      progress || status ? id : dimensionIndex.get(id),
                      typeof stored2 === "string" ? number(stored2) : stored2.values.map((value2) => stored2.exclude ? -number(value2) : number(value2))
                    ];
                  })
                );
              else if (key === "colorOverrides")
                packed[key] = Object.fromEntries(
                  Object.entries(value).map(([id, color]) => [
                    optionIndex.get(id).join("."),
                    color.slice(1)
                  ])
                );
              else packed[key] = value;
            }
            return packed;
          }
          const payload = { n: manifest.name, y: manifest.year };
          if (manifest.costCurrency) payload.k = manifest.costCurrency;
          if (manifest.costUnit) payload.u = manifest.costUnit;
          if (manifest.description) payload.d = manifest.description;
          if (manifest.schedule === "work-days") payload.w = 1;
          if (manifest.timeZone) payload.z = manifest.timeZone;
          if (manifest.nightHours) payload.h = manifest.nightHours;
          if (manifest.refPrefix) payload.r = manifest.refPrefix;
          if (manifest.dimensions.length)
            payload.m = manifest.dimensions.map((dimension) => [
              dimension.name,
              dimension.options.map((choice) => [choice.name, choice.color.slice(1)])
            ]);
          if (activities.length)
            payload.i = activities.map(
              (item) => trimTail(
                [
                  item.title,
                  item.start === void 0 ? null : at(item.start),
                  item.start === void 0 ? null : length(item),
                  item.description,
                  item.progress,
                  trimZeros(manifest.dimensions.map((dimension) => option(item.values[dimension.id]))),
                  dependencies(item.dependsOn),
                  trimTail(
                    item.dependsOn.map((id) => item.startAfter?.[id] ?? 100),
                    item.dependsOn.map(() => 100)
                  ),
                  item.ref ?? "",
                  item.estimatedCostMinor,
                  resourceTuples(item.resources)
                ],
                [null, null, null, "", 0, [], [], [], "", void 0, []]
              )
            );
          if (milestones.length)
            payload.s = milestones.map(
              (milestone) => trimTail(
                [
                  milestone.title,
                  milestone.start === void 0 ? null : at(milestone.start),
                  dependencies(milestone.dependsOn),
                  milestone.fixed ? 1 : 0,
                  milestone.ref ?? "",
                  milestone.description,
                  milestone.progress,
                  trimZeros(
                    manifest.dimensions.map((dimension) => option(milestone.values[dimension.id]))
                  ),
                  resourceTuples(milestone.resources)
                ],
                [null, null, [], 0, "", "", 0, [], []]
              )
            );
          if (periods.length)
            payload.p = periods.map(
              (period) => trimTail(
                [
                  period.title,
                  day(period.start),
                  day(period.end) - day(period.start),
                  PERIOD_COLOR,
                  1,
                  period.ref ?? "",
                  period.description,
                  trimZeros(manifest.dimensions.map((dimension) => option(period.values[dimension.id])))
                ],
                [null, null, null, null, 1, "", "", []]
              )
            );
          const indices = new Map(
            [...activities, ...milestones, ...periods].map(({ id }, index) => [id, index])
          );
          if (manifest.baseline) {
            const { capturedAt, costCurrency, items } = manifest.baseline;
            payload.b = [
              capturedAt,
              costCurrency ?? null,
              items.map(({ id, type, start, end, estimatedCostMinor, title, ref }) => [
                indices.get(id) ?? id,
                type ?? null,
                start ?? null,
                end ?? null,
                estimatedCostMinor ?? null,
                ...ref ? [title ?? null, ref] : title ? [title] : []
              ])
            ];
          }
          if (project.sharedViews.length)
            payload.v = project.sharedViews.map((view) => ({ name: view.name, ...packView(view) }));
          if (initialView) {
            const [view] = model.normalizeViews(
              [{ ...initialView, id: model.uuid(), projectId: manifest.projectId, name: "-" }],
              project
            );
            payload.o = packView(view);
          }
          return payload;
        }
        function positionNames(raw) {
          const label = (key, index, title) => typeof title === "string" && title ? `${key}[${index}] ${JSON.stringify(title.length > 40 ? `${title.slice(0, 40)}\u2026` : title)}` : `${key}[${index}]`;
          const names = /* @__PURE__ */ new Map([[raw.manifest.projectId, "the roadmap"]]);
          const keys = { activity: "i", milestone: "s", period: "p" };
          for (const kind of model.recordKinds)
            model.records(raw, kind).forEach(
              (record, index) => names.set(record.id, `${kind} ${label(keys[kind], index, record.title)}`)
            );
          raw.sharedViews.forEach(
            (record, index) => names.set(record.id, `view ${label("v", index, record.name)}`)
          );
          raw.manifest.dimensions.forEach((dimension, index) => {
            names.set(dimension.id, `dimension ${label("m", index, dimension.name)}`);
            dimension.options.forEach(
              (choice, position) => names.set(choice.id, `option ${position + 1} of dimension m[${index}]`)
            );
          });
          return names;
        }
        function inPositions(raw, validate, initialView = false) {
          try {
            return validate();
          } catch (error) {
            if (error instanceof ShareLinkError) throw error;
            const names = positionNames(raw);
            const message = String(error.message).replace(/\b(items|sharedViews)\[(\d+)\]/g, (text, field, index) => {
              if (initialView && field === "sharedViews") return "initial view o";
              const record = raw[field][Number(index)];
              return record ? names.get(record.id) : text;
            }).replace(/\b(?:items|sharedViews)\.([0-9a-f-]{36})/gi, "$1").replace(
              /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
              (id) => names.has(id) ? names.get(id) : id
            );
            throw new Error(message);
          }
        }
        function unpack(input, { like = null } = {}) {
          let payload = input;
          const corrections = [];
          const clock = hasClockValues(input);
          if (lenient && !clock && !hasTracking(input)) {
            const tidied = lenient.tidyPayload(input);
            payload = tidied.payload;
            corrections.push(...tidied.corrections);
          }
          if (!payload || typeof payload !== "object" || Array.isArray(payload))
            fail("invalid", "The share link holds no project.");
          const list = (value) => {
            if (value === void 0) return [];
            if (!Array.isArray(value)) fail("invalid", "The share link has a malformed list.");
            return value;
          };
          const integer = (value, limit = 2e5) => {
            if (!Number.isSafeInteger(value) || Math.abs(value) > limit)
              fail("invalid", "The share link has a malformed number.");
            return value;
          };
          const at = (values, index) => {
            if (!Number.isInteger(index) || index < 0 || index >= values.length)
              fail("invalid", "The share link refers to a missing entry.");
            return values[index];
          };
          const year = integer(payload.y);
          const base = dayNumber(`${String(year).padStart(4, "0")}-01-01`);
          if (!Number.isFinite(base)) fail("invalid", "The share link has an invalid year.");
          const date = (offset) => new Date((base + integer(offset)) * DAY).toISOString().slice(0, 10);
          const moment = (value) => {
            if (!Array.isArray(value)) return (base + integer(value)) * DAY;
            if (value.length !== 2 || !Number.isInteger(value[1]) || value[1] < 0 || value[1] > 1439)
              fail("invalid", "The share link has a malformed time.");
            return (base + integer(value[0])) * DAY + value[1] * MINUTE;
          };
          const time = (value) => new Date(moment(value)).toISOString().slice(0, Array.isArray(value) ? 16 : 10);
          const until = (start, length) => {
            const clockStart = Array.isArray(start), unit = clockStart ? MINUTE : DAY;
            return new Date(moment(start) + integer(length, clockStart ? 2e5 * 1440 : 2e5) * unit).toISOString().slice(0, clockStart ? 16 : 10);
          };
          const color = (value) => `#${value}`;
          const id = (record) => record?.id ?? model.uuid();
          const projectId = like?.manifest.projectId ?? model.uuid();
          const own = (record, earlier2) => ({ id: id(earlier2), projectId, ...record });
          const dimensions = list(payload.m).map((entry, index) => {
            const [name, options] = list(entry);
            const earlier2 = like?.manifest.dimensions[index];
            return {
              id: id(earlier2),
              name,
              options: list(options).map((choice, position) => {
                const [optionName, optionColor] = list(choice);
                return {
                  id: id(earlier2?.options[position]),
                  name: optionName,
                  color: color(optionColor)
                };
              })
            };
          });
          const option = (dimension, choice) => integer(choice) === 0 ? "" : at(dimension.options, choice - 1).id;
          const packedItems = list(payload.i).map(list);
          const earlier = (kind, index) => like && model.records(like, kind)[index];
          const itemIds = packedItems.map((_, index) => id(earlier("activity", index)));
          const milestoneIds = list(payload.s).map((_, index) => id(earlier("milestone", index)));
          const periodIds = list(payload.p).map((_, index) => id(earlier("period", index)));
          const predecessors = [...itemIds, ...milestoneIds, ...periodIds];
          const dependencies = (value) => list(value).map((index) => at(predecessors, index));
          const valuesOf = (value) => {
            const choices = list(value);
            if (choices.length > dimensions.length)
              fail("invalid", "The share link refers to a missing entry.");
            return Object.fromEntries(
              choices.map((choice, position) => [
                dimensions[position].id,
                option(dimensions[position], choice)
              ]).filter(([, id2]) => id2)
            );
          };
          const resourcesOf = (value) => {
            const tuples = list(value);
            return tuples.length ? {
              resources: tuples.map((tuple) => {
                if (!Array.isArray(tuple) || ![0, 1].includes(tuple[0]) || typeof tuple[1] !== "string")
                  fail("invalid", "The share link has an invalid resource.");
                return { kind: tuple[0] === 1 ? "item" : "person", name: tuple[1] };
              })
            } : {};
          };
          const objectValue = (value) => {
            if (!value || typeof value !== "object" || Array.isArray(value))
              fail("invalid", "The share link has a malformed view.");
            return value;
          };
          function unpackView(packed) {
            objectValue(packed);
            const view2 = {};
            for (const [key, value] of Object.entries(packed)) {
              if (DIMENSION_FIELDS.has(key))
                view2[key] = builtInColorOrAxis(key, value) ? value : value === "" ? "" : at(dimensions, value).id;
              else if (COLUMN_FIELDS.has(key))
                view2[key] = list(value).map(
                  (column) => typeof column === "number" ? at(dimensions, column).id : column
                );
              else if (key === "listSort")
                view2[key] = typeof value === "number" ? at(dimensions, value).id : value;
              else if (key === "filters")
                view2[key] = Object.fromEntries(
                  Object.entries(objectValue(value)).map(([index, choice]) => {
                    const dimension = index === model.progressAxis ? model.progressFilter : index === model.statusAxis ? model.statusFilter : at(dimensions, Number(index));
                    if (!Array.isArray(choice)) return [dimension.id, option(dimension, choice)];
                    const exclude = choice.length > 0 && integer(choice[0]) < 0;
                    if (!choice.length || choice.some((number) => integer(number) < 0 !== exclude))
                      fail("invalid", "The share link has a malformed view.");
                    return [
                      dimension.id,
                      model.filterValue({
                        values: choice.map((number) => at(dimension.options, Math.abs(number) - 1).id),
                        exclude
                      })
                    ];
                  })
                );
              else if (key === "colorOverrides")
                view2[key] = Object.fromEntries(
                  Object.entries(objectValue(value)).map(([position, overrideColor]) => {
                    const [index, choice] = position.split(".").map(Number);
                    return [at(at(dimensions, index).options, choice).id, color(overrideColor)];
                  })
                );
              else if (!OMITTED_VIEW_FIELDS.has(key)) view2[key] = value;
            }
            return view2;
          }
          const raw = {
            manifest: {
              projectId,
              formatVersion: model.formatVersion,
              ...payload.u === void 0 ? {} : { costUnit: payload.u },
              ...payload.k === void 0 ? {} : { costCurrency: payload.k },
              ...payload.z === void 0 ? {} : { timeZone: payload.z },
              ...payload.h === void 0 ? {} : { nightHours: payload.h },
              ...payload.c === void 0 ? {} : { shareLinkCreatedAt: payload.c },
              name: payload.n,
              description: payload.d ?? "",
              dimensions,
              year,
              schedule: payload.w === void 0 ? "calendar-days" : payload.w === 1 ? "work-days" : "",
              ...payload.r === void 0 ? {} : { refPrefix: payload.r }
            },
            items: [
              ...packedItems.map((entry, index) => {
                const [
                  title,
                  start,
                  length,
                  description = "",
                  progress = 0,
                  values,
                  dependsOn,
                  parts,
                  ref = "",
                  cost = null,
                  resources
                ] = entry;
                const choices = list(values);
                const predecessorIds = list(dependsOn).map((position) => at(predecessors, position));
                const shares = list(parts);
                if (shares.length > predecessorIds.length)
                  fail("invalid", "The share link refers to a missing entry.");
                const startAfter = Object.fromEntries(
                  shares.map((share, position) => [predecessorIds[position], share]).filter(([, share]) => share !== 100)
                );
                if (choices.length > dimensions.length)
                  fail("invalid", "The share link refers to a missing entry.");
                return {
                  id: itemIds[index],
                  projectId,
                  title,
                  description,
                  progress,
                  ...cost === null ? {} : { estimatedCostMinor: cost },
                  ...resourcesOf(resources),
                  ...start === null && length === null ? {} : { start: time(start), end: until(start, length) },
                  values: Object.fromEntries(
                    choices.map((choice, position) => [
                      dimensions[position].id,
                      option(dimensions[position], choice)
                    ]).filter(([, id2]) => id2)
                  ),
                  dependsOn: predecessorIds,
                  ...Object.keys(startAfter).length ? { startAfter } : {},
                  ...ref === "" ? {} : { ref }
                };
              }),
              ...list(payload.s).map((entry, index) => {
                const [
                  title,
                  day,
                  dependsOn,
                  fixed = 0,
                  ref = "",
                  description = "",
                  progress = 0,
                  values,
                  resources
                ] = list(entry);
                if (fixed !== 0 && fixed !== 1)
                  fail("invalid", "The share link has an invalid milestone.");
                return {
                  id: milestoneIds[index],
                  projectId,
                  type: "milestone",
                  title,
                  description,
                  progress,
                  ...day === null || day === void 0 ? {} : { start: time(day) },
                  ...resourcesOf(resources),
                  values: valuesOf(values),
                  dependsOn: dependencies(dependsOn),
                  ...fixed === 1 ? { fixed: true } : {},
                  ...ref === "" ? {} : { ref }
                };
              }),
              ...list(payload.p).map((entry, index) => {
                const [title, start, length, , off = 1, ref = "", description = "", values] = list(entry);
                if (off !== 0 && off !== 1) fail("invalid", "The share link has an invalid period.");
                return {
                  id: periodIds[index],
                  projectId,
                  type: "period",
                  title,
                  description,
                  start: date(start),
                  end: date(integer(start) + integer(length)),
                  values: valuesOf(values),
                  ...ref === "" ? {} : { ref }
                };
              })
            ],
            sharedViews: list(payload.v).map(
              (packed, index) => own({ ...unpackView(packed), name: packed.name }, like?.sharedViews[index])
            )
          };
          const entries = (value, size) => {
            if (!Array.isArray(value) || value.length !== size)
              fail("invalid", "The share link has malformed tracking data.");
            return value;
          };
          if (payload.b !== void 0) {
            const [capturedAt, costCurrency, rows] = entries(payload.b, 3);
            raw.manifest.baseline = {
              capturedAt,
              ...costCurrency === null ? {} : { costCurrency },
              items: list(rows).map((entry) => {
                if (!Array.isArray(entry) || entry.length < 5 || entry.length > 7)
                  fail("invalid", "The share link has malformed tracking data.");
                const [target, type, start, end, estimatedCostMinor, title = null, ref = null] = entry;
                return {
                  id: typeof target === "string" ? target : at(raw.items, target).id,
                  ...type === null ? {} : { type },
                  ...start === null ? {} : { start },
                  ...end === null ? {} : { end },
                  ...estimatedCostMinor === null ? {} : { estimatedCostMinor },
                  ...title === null ? {} : { title },
                  ...ref === null ? {} : { ref }
                };
              })
            };
          }
          let repairs = [];
          const project = inPositions(raw, () => {
            try {
              return model.normalizeProject(raw);
            } catch (error) {
              if (clock) throw error;
              if (lenient) {
                const repaired2 = lenient.repair(raw, positionNames(raw));
                repairs = repaired2.repairs;
                corrections.push(...repaired2.corrections);
                return repaired2.project;
              }
              if (!repairDates) throw error;
              const repaired = repairDates(raw);
              repairs = repaired.repairs;
              return repaired.project;
            }
          });
          let view = null;
          if (payload.o !== void 0) {
            const initial = own({ ...unpackView(payload.o), name: "-" });
            if (lenient && !lenient.tidyView(initial, project.manifest, "initial view o", corrections))
              corrections.push("initial view o: the view could not be read and was left out");
            else {
              const [normalized] = inPositions(raw, () => model.normalizeViews([initial], project), true);
              view = Object.fromEntries(
                Object.entries(normalized).filter(([key]) => !OMITTED_VIEW_FIELDS.has(key))
              );
            }
          }
          return {
            project,
            view,
            ...repairs.length ? { repairs } : {},
            ...corrections.length ? { corrections } : {}
          };
        }
        function reduce(projectInput, initialView = null, options = {}) {
          const source = model.normalizeProject(projectInput);
          const project = JSON.parse(JSON.stringify(source));
          let view = initialView ? JSON.parse(JSON.stringify(initialView)) : null;
          if (options.visibleItemIds) {
            const kept = /* @__PURE__ */ new Set([
              ...options.visibleItemIds,
              ...project.items.filter((item) => item.type).map((item) => item.id)
            ]);
            project.items = project.items.filter((item) => kept.has(item.id));
            if (project.manifest.baseline)
              project.manifest.baseline.items = project.manifest.baseline.items.filter(
                (row) => kept.has(row.id)
              );
            for (const record of project.items) {
              if (!record.dependsOn) continue;
              record.dependsOn = record.dependsOn.filter((id) => kept.has(id));
              if (!record.startAfter) continue;
              for (const id of Object.keys(record.startAfter))
                if (!kept.has(id)) delete record.startAfter[id];
              if (!Object.keys(record.startAfter).length) delete record.startAfter;
            }
          }
          if (options.withoutDescriptions) {
            project.manifest.description = "";
            for (const item of project.items) item.description = "";
          }
          if (options.withoutSavedViews) project.sharedViews = [];
          if (options.withoutUnusedDimensions) {
            const used = new Set(project.items.flatMap((item) => Object.values(item.values || {})));
            const dimensions = project.manifest.dimensions.map((dimension) => ({
              ...dimension,
              options: dimension.options.filter((choice) => used.has(choice.id))
            })).filter((dimension) => dimension.options.length);
            const dimensionIds = new Set(dimensions.map((dimension) => dimension.id));
            const optionIds = new Set(
              dimensions.flatMap((dimension) => dimension.options.map((choice) => choice.id))
            );
            project.manifest.dimensions = dimensions;
            for (const item of project.items.filter((record) => record.values))
              item.values = Object.fromEntries(
                Object.entries(item.values).filter(([id, choice]) => dimensionIds.has(id) && choice)
              );
            const prune = (record) => {
              if (!record) return record;
              for (const key of DIMENSION_FIELDS)
                if (record[key] && !builtInColorOrAxis(key, record[key]) && !dimensionIds.has(record[key]))
                  record[key] = "";
              for (const key of COLUMN_FIELDS)
                if (Array.isArray(record[key]))
                  record[key] = record[key].filter(
                    (column) => listColumnKeys.has(column) || dimensionIds.has(column)
                  );
              if (record.listSort && !listColumnKeys.has(record.listSort) && !dimensionIds.has(record.listSort))
                record.listSort = "";
              if (record.filters)
                record.filters = model.pruneFilters(record.filters, project.manifest.dimensions);
              if (record.colorOverrides)
                record.colorOverrides = Object.fromEntries(
                  Object.entries(record.colorOverrides).filter(([id]) => optionIds.has(id))
                );
              return record;
            };
            project.sharedViews.forEach(prune);
            view = prune(view);
          }
          if (options.withoutTracking) model.stripTracking(project, [...project.sharedViews, view]);
          return { project: model.normalizeProject(project), view };
        }
        function screenSnapshot(projectInput, viewId, { locale, tracking = [] } = {}) {
          const source = model.normalizeProject(projectInput);
          const chosen = source.sharedViews.find((view2) => view2.id === viewId);
          if (!chosen) return null;
          const shown = model.activityMatcher(chosen, source.manifest.dimensions, locale, {
            project: source
          });
          const { project } = reduce(source, null, {
            visibleItemIds: model.records(source, "activity").filter(shown).map((item) => item.id),
            withoutDescriptions: true
          });
          const view = { ...chosen, filters: {}, query: "" };
          const used = new Set([...DIMENSION_FIELDS].map((key) => view[key]).filter(Boolean));
          const list = view.view === "list" || view.view === "run";
          if (list) for (const column of view.listColumns) used.add(column);
          if (list && view.listSort) used.add(view.listSort);
          project.manifest.dimensions = project.manifest.dimensions.filter(
            (dimension) => used.has(dimension.id)
          );
          for (const item of project.items.filter((record) => record.values))
            item.values = Object.fromEntries(Object.entries(item.values).filter(([id]) => used.has(id)));
          const known = new Set(project.manifest.dimensions.map((dimension) => dimension.id));
          const allowed = new Set(
            project.manifest.baseline ? model.screenTrackingFields(view).filter((key) => tracking.includes(key)) : []
          );
          const trackList = list && allowed.size > 0 && project.manifest.baseline;
          const columns = model.screenTrackingColumns;
          const publicColumn = (key) => Object.hasOwn(columns, key) ? trackList && view.listColumns.includes(key) && columns[key].every((field) => allowed.has(field)) : listColumnKeys.has(key) || known.has(key);
          for (const key of COLUMN_FIELDS) view[key] = view[key].filter(publicColumn);
          if (!publicColumn(view.listSort)) view.listSort = "";
          delete project.manifest.shareLinkCreatedAt;
          if (!allowed.size) model.stripTracking(project, [view]);
          else {
            if (!allowed.has("baselineDates")) delete view.timelineShowBaseline;
            const hiddenMilestones = new Set(
              view.view === "timeline" && view.timelineMilestoneMode === "hide" ? project.items.filter((item) => item.type === "milestone").map((item) => item.id) : []
            );
            const snapshot2 = project.manifest.baseline;
            if (snapshot2) {
              if (!allowed.has("baselineDates") && !allowed.has("baselineCost") && !trackList)
                delete project.manifest.baseline;
              else {
                delete snapshot2.earlier;
                delete snapshot2.contracts;
                delete snapshot2.id;
                delete snapshot2.name;
                if (!allowed.has("baselineCost")) delete snapshot2.costCurrency;
                snapshot2.items = snapshot2.items.filter(({ id }) => !hiddenMilestones.has(id));
                for (const row of snapshot2.items) {
                  delete row.title;
                  delete row.ref;
                  delete row.progress;
                  delete row.values;
                  if (!allowed.has("baselineDates")) {
                    delete row.start;
                    delete row.end;
                  }
                  if (!allowed.has("baselineCost")) delete row.estimatedCostMinor;
                }
              }
            }
          }
          if (!view.showRefs) {
            delete project.manifest.refPrefix;
            for (const record of project.items) delete record.ref;
          }
          project.sharedViews = [view];
          const snapshot = model.normalizeProject(project);
          return { project: snapshot, view: snapshot.sharedViews[0] };
        }
        async function encode(project, initialView = null, { createdAt = (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z") } = {}) {
          const payload = pack(project, initialView);
          if (createdAt !== null) {
            model.normalizeManifest({ ...project.manifest, shareLinkCreatedAt: createdAt });
            payload.c = createdAt;
          }
          const json = JSON.stringify(payload);
          const bytes = await readAll(
            transform(new TextEncoder().encode(json), new CompressionStream("deflate-raw")),
            Infinity
          );
          const data = toBase64Url(bytes);
          const fragment = sealed(data, hasTracking(payload) ? TRACKING_VERSION : VERSION);
          if (fragment.length > MAX_FRAGMENT_LENGTH)
            fail("too-large", "The roadmap is too large for a share link.", {
              length: fragment.length,
              limit: MAX_FRAGMENT_LENGTH
            });
          return fragment;
        }
        function readFragment(fragment) {
          let text = typeof fragment === "string" ? fragment.replace(/^#/, "") : "";
          const corrections = [];
          if (lenient && /%[0-9a-f]{2}/i.test(text))
            try {
              text = decodeURIComponent(text);
              corrections.push("link: the link was percent-encoded");
            } catch {
            }
          const match = /^s=(\d+)\.(.*)$/s.exec(text);
          if (!match) fail("not-share-link", "This is not a share link.");
          const version = Number(match[1]);
          if (![VERSION, TRACKING_VERSION].map(String).includes(match[1]))
            fail("unsupported-version", "This share link needs a newer version of Tidigar.");
          const limit = lenient ? LENIENT_FRAGMENT_LENGTH : MAX_FRAGMENT_LENGTH;
          if (text.length > limit)
            fail("too-large", "The share link is too long.", { length: text.length, limit });
          if (text.length > MAX_FRAGMENT_LENGTH)
            corrections.push(
              `link: the fragment has ${text.length} characters, more than the ${MAX_FRAGMENT_LENGTH} a share link may have; apps and chats may cut it`
            );
          const dot = match[2].lastIndexOf(".");
          let data = dot < 0 ? match[2] : match[2].slice(0, dot);
          const checksum = dot < 0 ? "" : match[2].slice(dot + 1);
          if (lenient) {
            const url = data.replace(/\s+/g, "").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
            if (url !== data) corrections.push("link: the data was read as base64url without padding");
            data = url;
          }
          if (!/^[A-Za-z0-9_-]+$/.test(data))
            fail(
              "corrupt",
              lenient ? "The share link is damaged: its data holds characters outside base64url." : "The share link is damaged."
            );
          if (checksum === checksumOf(data)) return { data, corrections, version };
          if (!lenient)
            fail("corrupt", "The share link is damaged: its data does not match its checksum.");
          if (!/^[A-Za-z0-9_-]{6}$/.test(checksum)) {
            corrections.push(
              checksum ? `link: the checksum ${JSON.stringify(checksum)} is damaged; the data could not be checked` : "link: the link has no checksum, so damage on the way could not be detected"
            );
            return { data, corrections, version };
          }
          const restored = restorations(data, checksum);
          if (restored.length === 1) {
            corrections.push(`link: the link was damaged on the way; ${restored[0].edit}`);
            return { data: restored[0].data, corrections, version };
          }
          fail(
            "corrupt",
            `The share link was damaged on the way: its data does not match its checksum, and ${restored.length ? "several different" : "no"} single changed, lost or added characters explain it.`
          );
        }
        function readings(bytes) {
          const list = [[bytes, ""]];
          if (!lenient) return list;
          if (bytes.length > 6 && (bytes[0] & 15) === 8 && (bytes[0] << 8 | bytes[1]) % 31 === 0)
            list.push([
              bytes.subarray(2, -4),
              "the data has a zlib header; share links use raw DEFLATE without one"
            ]);
          if (bytes.length > 18 && bytes[0] === 31 && bytes[1] === 139 && bytes[3] === 0)
            list.push([bytes.subarray(10, -8), "the data is gzip; share links use raw DEFLATE"]);
          list.push([null, "the data was not compressed; share links compress it with raw DEFLATE"]);
          return list;
        }
        function uncompressed(bytes) {
          const text = utf8Text(bytes);
          if (!/^\s*\{/.test(text)) fail("corrupt", "The share link is damaged.");
          return text;
        }
        function readPayload(text, corrections, options, version) {
          let payload;
          try {
            payload = JSON.parse(text);
          } catch (error) {
            fail("invalid", `The share link holds no valid JSON. ${error.message}`);
          }
          if (hasTracking(payload) !== (version === TRACKING_VERSION))
            fail("invalid", "The share link version does not match its tracking data.");
          let result;
          try {
            result = unpack(payload, options);
          } catch (error) {
            if (error instanceof ShareLinkError) throw error;
            fail("invalid", `The share link holds an invalid roadmap. ${error.message}`);
          }
          const all = [...corrections, ...result.corrections ?? []];
          return all.length ? { ...result, corrections: all } : result;
        }
        function readReadable(fragment, options) {
          const text = String(fragment).replace(/^#/, "");
          const lengthNotes = [];
          if (text.length > LENIENT_FRAGMENT_LENGTH)
            fail("too-large", "The share link is too long.", {
              length: text.length,
              limit: LENIENT_FRAGMENT_LENGTH
            });
          if (text.length > MAX_FRAGMENT_LENGTH)
            lengthNotes.push(
              `link: the fragment has ${text.length} characters, more than the ${MAX_FRAGMENT_LENGTH} a share link may have; apps and chats may cut it`
            );
          let read;
          try {
            read = readable.read(text);
          } catch (error) {
            fail("invalid", `The readable link cannot be read. ${error.message}`);
          }
          let result;
          try {
            result = unpack(read.payload, options);
          } catch (error) {
            if (error instanceof ShareLinkError) throw error;
            fail(
              "invalid",
              `The share link holds an invalid roadmap. ${readable.inKeys(error.message, read.keys)}`
            );
          }
          const { corrections: tidied = [], ...rest } = result;
          const opened = { ...rest, readable: { classic: read.classic } };
          const corrections = [
            ...lengthNotes,
            ...read.corrections,
            ...tidied.map((line) => readable.inKeys(line, read.keys))
          ];
          return corrections.length ? { ...opened, corrections } : opened;
        }
        async function decode(fragment, options) {
          if (lenient && readable?.isReadable(fragment)) return readReadable(fragment, options);
          const { data, corrections, version } = readFragment(fragment);
          const bytes = base64UrlBytes(data);
          for (const [input, note] of readings(bytes)) {
            let text;
            try {
              text = input ? new TextDecoder("utf-8", { fatal: true }).decode(
                await readAll(
                  transform(input, new DecompressionStream("deflate-raw")),
                  MAX_INFLATED_BYTES
                )
              ) : uncompressed(bytes);
            } catch (error) {
              if (error instanceof ShareLinkError && error.code !== "corrupt") throw error;
              continue;
            }
            return readPayload(
              text,
              note ? [...corrections, `link: ${note}`] : corrections,
              options,
              version
            );
          }
          fail("corrupt", "The share link is damaged.");
        }
        function decodeSync(fragment, options) {
          if (lenient && readable?.isReadable(fragment)) return readReadable(fragment, options);
          const { data, corrections, version } = readFragment(fragment);
          const bytes = base64UrlBytes(data);
          for (const [input, note] of readings(bytes)) {
            let text;
            try {
              text = input ? utf8Text(inflateRaw(input, MAX_INFLATED_BYTES)) : uncompressed(bytes);
            } catch (error) {
              if (error instanceof ShareLinkError && error.code !== "corrupt") throw error;
              continue;
            }
            return readPayload(
              text,
              note ? [...corrections, `link: ${note}`] : corrections,
              options,
              version
            );
          }
          fail("corrupt", "The share link is damaged.");
        }
        return { encode, decode, decodeSync, pack, unpack, reduce, screenSnapshot };
      }
      var OPENER_URL = "https://open.tidigar.com/s";
      var SPEC_URL = "https://tidigar.com/docs/share-links.html";
      var EMBED_URL = "https://embed.tidigar.com/";
      var escapeHTML = (value) => String(value).replace(
        /[&<>"']/g,
        (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]
      );
      function embedCode(fragment, { title, linkText, theme = null, href = `${OPENER_URL}#${fragment}`, embedURL = EMBED_URL }) {
        const name = theme === "dark" || theme === "light" ? ` name="tidigar-theme-${theme}"` : "";
        return `<iframe src="${escapeHTML(`${embedURL}#${fragment}`)}"${name} title="${escapeHTML(title)}" width="100%" height="480" style="border:0;max-width:100%" loading="lazy"></iframe>
<p><a href="${escapeHTML(href)}">${escapeHTML(linkText)}</a></p>
<script async src="${escapeHTML(embedURL)}embed.js"><${"/"}script>`;
      }
      function report(fragment, { error = null, corrections = [] }) {
        const text = String(fragment).replace(/^#/, "");
        const lines = [
          error ? "Tidigar could not open this share link." : `Tidigar opened this share link after ${corrections.length} corrections.`,
          `Link: #${text.length > 60 ? `${text.slice(0, 60)}\u2026` : text} (${text.length} characters)`
        ];
        if (error) lines.push(`Problem (${error.code}): ${error.message}`);
        if (corrections.length) lines.push("Corrections:", ...corrections.map((line) => `- ${line}`));
        lines.push(`Format: ${SPEC_URL}`);
        return lines.join("\n");
      }
      module.exports = {
        createFactory,
        report,
        embedCode,
        ShareLinkError,
        VERSION,
        MAX_FRAGMENT_LENGTH,
        MAX_INFLATED_BYTES,
        OPENER_URL,
        SPEC_URL,
        sealed,
        EMBED_URL
      };
    }
  });

  // src/web/agents/plan.js
  var require_plan = __commonJS({
    "src/web/agents/plan.js"(exports, module) {
      (function installTidigarPlan(root, factory) {
        const api = factory();
        if (typeof module === "object" && module && module.exports) module.exports = api;
        if (root) root.tidigarPlan = api;
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createTidigarPlan() {
        "use strict";
        const DAY = 864e5;
        const SCHEMA = "https://tidigar.com/agents/schema/plan-v1.json";
        const COLORS = ["4f7cff", "16a34a", "f59e0b", "8a52c1", "0891b2", "dc5f5f", "64748b", "db2777"];
        const PERIOD_COLOR = "9aa7b5";
        const VIEW_TYPES = [
          "timeline",
          "grid",
          "list",
          "flow",
          "dashboard",
          "wheel",
          "agenda",
          "calendar",
          "run",
          "todo",
          "resources"
        ];
        const VIEW_FIELDS = {
          type: "view",
          groupBy: "group",
          colorBy: "color",
          rows: "row",
          columns: "col",
          start: "timelineStart",
          end: "timelineEnd",
          layout: "timelineActivityRows",
          style: "presentationStyle"
        };
        const LAYOUTS = { classic: "single-label", compact: "compact" };
        const STYLES = ["standard", "minimal", "contrast", "terminal"];
        const DIMENSION_VIEW_KEYS = /* @__PURE__ */ new Set(["groupBy", "colorBy", "rows", "columns"]);
        const KEYS = {
          plan: [
            "$schema",
            "version",
            "name",
            "description",
            "costCurrency",
            "costUnit",
            "workDays",
            "dimensions",
            "activities",
            "milestones",
            "periods",
            "view"
          ],
          activity: [
            "key",
            "title",
            "start",
            "end",
            "description",
            "estimatedCostMinor",
            "progress",
            "values",
            "dependsOn",
            "startAfter"
          ],
          milestone: ["key", "title", "start", "values", "dependsOn", "fixed"],
          period: ["key", "title", "start", "end", "values"],
          option: ["name", "color"],
          view: Object.keys(VIEW_FIELDS)
        };
        class PlanError extends Error {
          constructor(message) {
            super(message);
            this.name = "PlanError";
          }
        }
        const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
        const dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / DAY;
        const isoDate = (day) => new Date(day * DAY).toISOString().slice(0, 10);
        function toPayload(plan) {
          const fail = (path, message) => {
            throw new PlanError(`Invalid ${path}: ${message}`);
          };
          const record = (value, path, kind) => {
            if (!isRecord(value)) fail(path, "expected an object");
            for (const key of Object.keys(value))
              if (!KEYS[kind].includes(key))
                fail(
                  `${path}.${key}`,
                  `unknown field; use ${KEYS[kind].join(", ")}${kind === "activity" ? '. Dimension options go in values, such as "values": { "Team": "Design" }' : ""}`
                );
            return value;
          };
          const list = (value, path) => {
            if (value === void 0) return [];
            if (!Array.isArray(value)) fail(path, "expected an array");
            return value;
          };
          const text = (value, path, fallback) => {
            if (value === void 0 && fallback !== void 0) return fallback;
            if (typeof value !== "string") fail(path, "expected text");
            return value;
          };
          const date = (value, path) => {
            if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || isoDate(dayNumber(value)) !== value)
              fail(path, "expected a date as YYYY-MM-DD");
            return dayNumber(value);
          };
          const color = (value, path) => {
            if (typeof value !== "string" || !/^#?[0-9a-f]{6}$/i.test(value))
              fail(path, "expected a color as #rrggbb");
            return value.replace("#", "").toLowerCase();
          };
          const named = (path, title) => typeof title === "string" && title ? `${path} ${JSON.stringify(title)}` : path;
          record(plan, "plan", "plan");
          if (plan.version !== void 0 && plan.version !== 1) fail("version", "must be 1");
          const name = text(plan.name, "name");
          const { costCurrency, costUnit } = plan;
          if (costCurrency !== void 0 && !["SEK", "EUR", "USD", "GBP", "NOK", "DKK"].includes(costCurrency))
            fail("costCurrency", "expected a supported currency");
          if (costUnit !== void 0 && (costUnit !== "thousands" || !costCurrency))
            fail("costUnit", "expected thousands and a cost currency");
          const dimensions = [];
          const dimensionNamed = (dimensionName, path) => {
            let dimension = dimensions.find((candidate) => candidate.name === dimensionName);
            if (!dimension) {
              if (!dimensionName.trim()) fail(path, "a dimension needs a name");
              dimension = { name: dimensionName, options: [] };
              dimensions.push(dimension);
            }
            return dimension;
          };
          const addOption = (dimension, optionName, optionColor, path) => {
            if (dimension.options.some((option) => option.name === optionName))
              fail(path, `${JSON.stringify(optionName)} is listed twice`);
            dimension.options.push({
              name: optionName,
              color: optionColor ?? COLORS[dimension.options.length % COLORS.length]
            });
          };
          if (plan.dimensions !== void 0) {
            if (!isRecord(plan.dimensions)) fail("dimensions", "expected an object of name \u2192 options");
            for (const [dimensionName, options] of Object.entries(plan.dimensions)) {
              const path = `dimensions.${JSON.stringify(dimensionName)}`;
              const dimension = dimensionNamed(dimensionName, path);
              list(options, path).forEach((option, index) => {
                const optionPath = `${path}[${index}]`;
                if (typeof option === "string") return addOption(dimension, option, null, optionPath);
                record(option, optionPath, "option");
                addOption(
                  dimension,
                  text(option.name, `${optionPath}.name`),
                  option.color === void 0 ? null : color(option.color, `${optionPath}.color`),
                  optionPath
                );
              });
            }
          }
          const activities = list(plan.activities, "activities").map(
            (activity, index) => record(activity, named(`activities[${index}]`, activity?.title), "activity")
          );
          const kinds = [
            ["activities", activities],
            ["milestones", list(plan.milestones, "milestones")],
            ["periods", list(plan.periods, "periods")]
          ];
          const total = kinds.reduce((sum, [, records]) => sum + records.length, 0);
          const titles = kinds.map(([kind, records], position) => {
            const offset = kinds.slice(0, position).reduce((sum, [, before]) => sum + before.length, 0);
            const found = /* @__PURE__ */ new Map();
            records.forEach((entry, index) => {
              if (typeof entry?.title !== "string") return;
              found.set(entry.title, found.has(entry.title) ? -1 : offset + index);
            });
            return [kind, found];
          });
          const keys = /* @__PURE__ */ new Map();
          kinds.forEach(([kind, records], position) => {
            const offset = kinds.slice(0, position).reduce((sum, [, before]) => sum + before.length, 0);
            records.forEach((entry, index) => {
              if (entry?.key === void 0) return;
              const at = `${kind}[${index}].key`;
              if (typeof entry.key !== "string" || !/\S/.test(entry.key) || entry.key.length > 100)
                fail(at, "expected text of 1\u2013100 characters");
              if (keys.has(entry.key)) fail(at, `${JSON.stringify(entry.key)} is used twice`);
              keys.set(entry.key, offset + index);
            });
          });
          const dependencies = (value, path) => list(value, path).map((reference, position) => {
            const at = `${path}[${position}]`;
            if (Number.isInteger(reference)) {
              if (reference < 0 || reference >= total) fail(at, `there is no record ${reference}`);
              return reference;
            }
            if (typeof reference !== "string") fail(at, "expected a key, a title or an index");
            if (keys.has(reference)) return keys.get(reference);
            const [kind, found] = titles.find(([, named2]) => named2.has(reference)) || [];
            if (!kind)
              fail(
                at,
                `no activity, milestone or period has the key or title ${JSON.stringify(reference)}`
              );
            if (found.get(reference) < 0)
              fail(at, `several ${kind} are titled ${JSON.stringify(reference)}; use an index`);
            return found.get(reference);
          });
          const valuesOf = (record2, path) => {
            const values = [];
            if (record2.values !== void 0) {
              if (!isRecord(record2.values)) fail(`${path}.values`, "expected dimension \u2192 option");
              for (const [dimensionName, optionName] of Object.entries(record2.values)) {
                const at = `${path}.values.${JSON.stringify(dimensionName)}`;
                const dimension = dimensionNamed(dimensionName, at);
                if (optionName === null || optionName === "") continue;
                text(optionName, at);
                let position = dimension.options.findIndex((option) => option.name === optionName);
                if (position < 0) {
                  addOption(dimension, optionName, null, at);
                  position = dimension.options.length - 1;
                }
                values[dimensions.indexOf(dimension)] = position + 1;
              }
            }
            return Array.from(values, (value) => value ?? 0);
          };
          const packedValues = (values) => {
            const packed = values.slice();
            while (packed.length && packed.at(-1) === 0) packed.pop();
            return packed;
          };
          const dated = [];
          const items = activities.map((activity, index) => {
            const path = named(`activities[${index}]`, activity.title);
            const start = date(activity.start, `${path}.start`);
            const end = activity.end === void 0 ? start : date(activity.end, `${path}.end`);
            if (end < start) fail(`${path}.end`, "must not be before start");
            dated.push(start, end);
            const values = valuesOf(activity, path);
            const dependsOn = dependencies(activity.dependsOn, `${path}.dependsOn`);
            const startAfter = list(activity.startAfter, `${path}.startAfter`).slice();
            if (startAfter.length > dependsOn.length)
              fail(`${path}.startAfter`, "must not have more entries than dependsOn");
            startAfter.forEach((share, position) => {
              if (![0, 25, 50, 75, 100].includes(share))
                fail(`${path}.startAfter[${position}]`, "must be one of 0, 25, 50, 75, or 100");
              if (share !== 100 && dependsOn[position] >= activities.length)
                fail(`${path}.startAfter[${position}]`, "a milestone or a period requires 100");
            });
            while (startAfter.at(-1) === 100) startAfter.pop();
            const { estimatedCostMinor } = activity;
            if (estimatedCostMinor !== void 0) {
              if (!Number.isSafeInteger(estimatedCostMinor) || estimatedCostMinor < 0 || estimatedCostMinor > 99999999999)
                fail(`${path}.estimatedCostMinor`, "expected a non-negative amount in minor units");
              if (costCurrency === void 0)
                fail("costCurrency", "required when an activity has an estimated cost");
            }
            return {
              title: text(activity.title, `${path}.title`, ""),
              start,
              length: end - start,
              description: text(activity.description, `${path}.description`, ""),
              progress: activity.progress ?? 0,
              estimatedCostMinor,
              values,
              dependsOn,
              startAfter
            };
          });
          const milestones = list(plan.milestones, "milestones").map((milestone, index) => {
            const path = named(`milestones[${index}]`, milestone?.title);
            record(milestone, path, "milestone");
            const day = date(milestone.start, `${path}.start`);
            dated.push(day);
            if (milestone.fixed !== void 0 && typeof milestone.fixed !== "boolean")
              fail(`${path}.fixed`, "expected true or false");
            return {
              title: text(milestone.title, `${path}.title`),
              day,
              values: valuesOf(milestone, path),
              dependsOn: dependencies(milestone.dependsOn, `${path}.dependsOn`),
              fixed: milestone.fixed === true
            };
          });
          const periods = list(plan.periods, "periods").map((period, index) => {
            const path = named(`periods[${index}]`, period?.title);
            record(period, path, "period");
            const start = date(period.start, `${path}.start`);
            const end = period.end === void 0 ? start : date(period.end, `${path}.end`);
            if (end < start) fail(`${path}.end`, "must not be before start");
            dated.push(start, end);
            return {
              title: text(period.title, `${path}.title`),
              start,
              length: end - start,
              values: valuesOf(period, path)
            };
          });
          if (plan.workDays !== void 0 && typeof plan.workDays !== "boolean")
            fail("workDays", "expected true or false");
          const first = dated.length ? Math.min(...dated) : null;
          const last = dated.length ? Math.max(...dated) : null;
          const year = Number((first === null ? (/* @__PURE__ */ new Date()).toISOString() : isoDate(first)).slice(0, 4));
          const base = dayNumber(`${String(year).padStart(4, "0")}-01-01`);
          const trim = (values, defaults) => {
            while (values.length && JSON.stringify(values.at(-1)) === JSON.stringify(defaults[values.length - 1]))
              values.pop();
            return values;
          };
          const payload = { n: name, y: year };
          if (plan.description !== void 0) payload.d = text(plan.description, "description");
          if (costCurrency !== void 0) payload.k = costCurrency;
          if (costUnit !== void 0) payload.u = costUnit;
          if (plan.workDays) payload.w = 1;
          if (dimensions.length)
            payload.m = dimensions.map((dimension) => [
              dimension.name,
              dimension.options.map((option) => [option.name, option.color])
            ]);
          if (items.length)
            payload.i = items.map(
              (item) => trim(
                [
                  item.title,
                  item.start - base,
                  item.length,
                  item.description,
                  item.progress,
                  packedValues(item.values),
                  item.dependsOn,
                  item.startAfter,
                  "",
                  item.estimatedCostMinor
                ],
                [null, null, null, "", 0, [], [], [], "", void 0]
              )
            );
          if (milestones.length)
            payload.s = milestones.map(
              (milestone) => trim(
                [
                  milestone.title,
                  milestone.day - base,
                  milestone.dependsOn,
                  milestone.fixed ? 1 : 0,
                  "",
                  "",
                  0,
                  packedValues(milestone.values)
                ],
                [null, null, [], 0, "", "", 0, []]
              )
            );
          if (periods.length)
            payload.p = periods.map(
              (period) => trim(
                // The fourth and fifth places are not read: every period is time
                // off, colored by its values.
                [
                  period.title,
                  period.start - base,
                  period.length,
                  PERIOD_COLOR,
                  1,
                  "",
                  "",
                  packedValues(period.values)
                ],
                [null, null, null, null, 1, "", "", []]
              )
            );
          const view = plan.view === void 0 ? {} : record(plan.view, "view", "view");
          const dimensionIndex = (value, path) => {
            if (value === null || value === "") return "";
            text(value, path);
            const index = dimensions.findIndex((dimension) => dimension.name === value);
            if (index < 0) fail(path, `there is no dimension ${JSON.stringify(value)}`);
            return index;
          };
          const o = {};
          for (const [key, field] of Object.entries(VIEW_FIELDS)) {
            if (view[key] === void 0) continue;
            const path = `view.${key}`;
            if (key === "colorBy" && view[key] === "@follow-up-status") o[field] = "follow-up-status";
            else if (DIMENSION_VIEW_KEYS.has(key))
              o[field] = key !== "groupBy" && view[key] === "@progress" ? "progress" : dimensionIndex(view[key], path);
            else if (key === "type") {
              if (!VIEW_TYPES.includes(view.type)) fail(path, `must be ${VIEW_TYPES.join(", ")}`);
              o.view = view.type;
            } else if (key === "layout") {
              if (!LAYOUTS[view.layout]) fail(path, "must be classic or compact");
              o[field] = LAYOUTS[view.layout];
            } else if (key === "style") {
              if (!STYLES.includes(view.style)) fail(path, `must be ${STYLES.join(", ")}`);
              o[field] = view.style;
            } else o[field] = isoDate(date(view[key], path));
          }
          o.view ??= "timeline";
          if (dimensions.length) {
            if (o.view === "grid") {
              o.row ??= 0;
              if (dimensions.length > 1) o.col ??= 1;
            }
            o.color ??= 0;
            if (o.view === "timeline") o.group ??= 0;
          }
          if (first !== null) {
            o.timelineStart ??= isoDate(first);
            o.timelineEnd ??= isoDate(last);
            if (o.timelineEnd < o.timelineStart) fail("view.end", "must not be before view.start");
          }
          payload.o = o;
          return payload;
        }
        function fromPayload(payload) {
          if (payload.b !== void 0)
            throw new PlanError(
              "Plan JSON v1 cannot represent a baseline. Open the link in Tidigar to keep its tracking data."
            );
          const base = dayNumber(`${String(payload.y).padStart(4, "0")}-01-01`);
          const day = (offset) => isoDate(base + offset);
          const dimensions = (payload.m || []).map(([name, options]) => ({ name, options }));
          const items = payload.i || [];
          const valuesOf = (values) => {
            const chosen = values.map((choice, index) => [dimensions[index], choice]).filter(([, choice]) => choice > 0);
            return chosen.length ? Object.fromEntries(
              chosen.map(([dimension, choice]) => [dimension.name, dimension.options[choice - 1][0]])
            ) : null;
          };
          const records = [...items, ...payload.s || [], ...payload.p || []];
          const kindAt = (index) => index < items.length ? 0 : index < items.length + (payload.s || []).length ? 1 : 2;
          const reference = (index) => {
            const title = records[index][0] ?? "";
            return title && records.every(
              (entry, position) => position === index || (entry[0] ?? "") !== title || kindAt(position) > kindAt(index)
            ) ? title : index;
          };
          const plan = { $schema: SCHEMA, version: 1, name: payload.n };
          if (payload.d) plan.description = payload.d;
          if (payload.k) plan.costCurrency = payload.k;
          if (payload.u) plan.costUnit = payload.u;
          if (payload.w === 1) plan.workDays = true;
          if (dimensions.length)
            plan.dimensions = Object.fromEntries(
              dimensions.map(({ name, options }) => [
                name,
                options.map(
                  ([option, color], position) => color === COLORS[position % COLORS.length] ? option : { name: option, color: `#${color}` }
                )
              ])
            );
          if (items.length)
            plan.activities = items.map(
              ([
                title = "",
                start,
                length,
                description = "",
                progress = 0,
                values = [],
                dependsOn = [],
                startAfter = [],
                ,
                amount
              ]) => {
                const activity = { title, start: day(start), end: day(start + length) };
                if (description) activity.description = description;
                if (amount != null) activity.estimatedCostMinor = amount;
                if (progress) activity.progress = progress;
                const chosen = valuesOf(values);
                if (chosen) activity.values = chosen;
                if (dependsOn.length) activity.dependsOn = dependsOn.map(reference);
                if (startAfter.length) activity.startAfter = startAfter.slice();
                return activity;
              }
            );
          if (payload.s?.length)
            plan.milestones = payload.s.map(
              ([title, start, dependsOn = [], fixed = 0, , , , values = []]) => {
                const milestone = { title, start: day(start) };
                const chosen = valuesOf(values);
                if (chosen) milestone.values = chosen;
                if (dependsOn.length) milestone.dependsOn = dependsOn.map(reference);
                if (fixed === 1) milestone.fixed = true;
                return milestone;
              }
            );
          if (payload.p?.length)
            plan.periods = payload.p.map(([title, start, length, , , , , values = []]) => {
              const period = { title, start: day(start), end: day(start + length) };
              const chosen = valuesOf(values);
              if (chosen) period.values = chosen;
              return period;
            });
          const lost = payload.v?.length ? ["saved views"] : [];
          if (payload.o) {
            const view = {};
            for (const [key, field] of Object.entries(VIEW_FIELDS)) {
              const value = payload.o[field];
              if (value === void 0) continue;
              if (field === "color" && value === "follow-up-status") view[key] = "@follow-up-status";
              else if (DIMENSION_VIEW_KEYS.has(key))
                view[key] = value === "progress" ? "@progress" : value === "" ? null : dimensions[value].name;
              else if (key === "layout") {
                const layout = Object.keys(LAYOUTS).find((name) => LAYOUTS[name] === value);
                if (layout) view.layout = layout;
              } else if (key === "style") {
                if (value !== "standard") view.style = value;
              } else view[key] = value;
            }
            view.type ??= "grid";
            plan.view = view;
            const carried = /* @__PURE__ */ new Set([...Object.values(VIEW_FIELDS), "resolution"]);
            const other = Object.keys(payload.o).filter((field) => !carried.has(field));
            if (other.length) lost.push(`view settings ${other.join(", ")}`);
          }
          return { plan, lost };
        }
        function isPlan(value) {
          return isRecord(value) && !("n" in value) && ("name" in value || "activities" in value);
        }
        function inPlanTerms(error) {
          error.message = error.message.replace(/\bactivity i\[/g, "activities[").replace(/\bmilestone s\[/g, "milestones[").replace(/\bperiod p\[/g, "periods[").replace(/\binitial view o\b/g, "view").replace(/\bmanifest\./g, "");
          return error;
        }
        function describe(project, labels = { i: "activities", s: "milestones", p: "periods", v: "views" }) {
          const kinds = (type) => project.items.filter((item) => (item.type || "activity") === type);
          const items = kinds("activity");
          const milestones = kinds("milestone");
          const periods = kinds("period");
          const position = /* @__PURE__ */ new Map();
          items.forEach((item, index) => position.set(item.id, `${labels.i}[${index}]`));
          milestones.forEach((point, index) => position.set(point.id, `${labels.s}[${index}]`));
          periods.forEach((period, index) => position.set(period.id, `${labels.p}[${index}]`));
          const after = (record) => record.dependsOn.length ? ` \xB7 after ${record.dependsOn.map((id) => position.get(id) + (record.startAfter?.[id] === void 0 ? "" : ` (${record.startAfter[id]}%)`)).join(", ")}` : "";
          const values = (item) => project.manifest.dimensions.map((dimension) => {
            const choice = dimension.options.find(
              (option) => option.id === item.values[dimension.id]
            );
            return choice ? ` \xB7 ${dimension.name}: ${choice.name}` : "";
          }).join("");
          const { manifest, sharedViews } = project;
          return [
            `${manifest.name} (${manifest.year}${manifest.schedule === "work-days" ? ", work days" : ""})`,
            ...items.map(
              (item, index) => `${labels.i}[${index}] ${item.title || "(untitled)"}: ${item.start} \u2013 ${item.end}${item.progress ? ` \xB7 ${item.progress}% done` : ""}${values(item)}${after(item)}`
            ),
            ...milestones.map(
              (milestone, index) => `${labels.s}[${index}] ${milestone.title}: ${milestone.start ?? "undated"}${milestone.fixed ? " \xB7 fixed" : ""}${values(milestone)}${after(milestone)}`
            ),
            ...periods.map(
              (period, index) => `${labels.p}[${index}] ${period.title}: ${period.start} \u2013 ${period.end}${values(period)}`
            ),
            ...sharedViews.map((view, index) => `${labels.v}[${index}] view ${view.name}: ${view.view}`)
          ].join("\n");
        }
        return Object.freeze({
          SCHEMA,
          COLORS,
          PlanError,
          toPayload,
          fromPayload,
          isPlan,
          inPlanTerms,
          describe
        });
      });
    }
  });

  // <stdin>
  globalThis.tidigarModel = require_project();
  globalThis.tidigarProjectRepair = require_project_repair();
  globalThis.tidigarShareLinkTidy = require_share_link_tidy();
  globalThis.tidigarReadableLink = require_readable_link();
  globalThis.tidigarShareLink = require_share_link();
  globalThis.tidigarPlan = require_plan();
})();
})(scope);

const model = scope.tidigarModel;
const shareLink = scope.tidigarShareLink;
const readable = scope.tidigarReadableLink;
const planFormat = scope.tidigarPlan;
// Building validates strictly; reading is as lenient as Tidigar.
const codec = shareLink.createFactory({ model });
const reader = shareLink.createFactory({
  model,
  readable,
  lenient: scope.tidigarShareLinkTidy.createFactory({
    model,
    repairProject: (project) =>
      scope.tidigarProjectRepair.createFactory({ model }).repairProject(project),
  }),
});

export const OPENER_URL = shareLink.OPENER_URL;
export const MAX_FRAGMENT_LENGTH = shareLink.MAX_FRAGMENT_LENGTH;
export const PLAN_SCHEMA = planFormat.SCHEMA;

// A summary and an error name records by their place in the plan's lists.
const PLAN_LABELS = { i: 'activities', s: 'milestones', p: 'periods', v: 'views' };

const { inPlanTerms, describe } = planFormat;

// Ignore extra parameters in the fragment.
function fragmentOf(link) {
  const text = String(link).trim();
  const hash = text.indexOf('#');
  return (hash < 0 ? text : text.slice(hash + 1)).split('&')[0];
}

const OPENER_PATHS = {
  share: OPENER_URL,
  tree: OPENER_URL.replace(/\/s$/, '/t'),
  drive: OPENER_URL.replace(/\/s$/, '/d'),
};

/**
 * Validate a plan and build its link. Returns `{ url, fragment, length,
 * limit, summary }`, where `length` is the fragment's length against
 * `limit`, `MAX_FRAGMENT_LENGTH`. Pass `{ mode: 'tree' | 'drive' }` for
 * Christmas tree or Drive links. Throws an error whose message names the
 * broken rule and the record, such as `activities[2] "Build"`.
 */
export function createLink(plan, { mode = 'share' } = {}) {
  if (typeof plan === 'string') plan = JSON.parse(plan);
  if (!planFormat.isPlan(plan)) throw new Error('Give a plan: see tidigar.com/llms.txt.');
  const baseUrl = OPENER_PATHS[mode] ?? OPENER_URL;
  let project, view;
  try {
    ({ project, view } = codec.unpack(planFormat.toPayload(plan)));
  } catch (error) {
    throw inPlanTerms(error);
  }
  const fragment = readable.write(codec.pack(project, view));
  if (fragment.length > MAX_FRAGMENT_LENGTH)
    throw new Error(
      `The roadmap is too large for a link. It needs ${fragment.length} of ${MAX_FRAGMENT_LENGTH} characters; shorten titles, drop descriptions and merge small activities.`,
    );
  return {
    url: `${baseUrl}#${fragment}`,
    fragment,
    length: fragment.length,
    limit: MAX_FRAGMENT_LENGTH,
    summary: describe(project, PLAN_LABELS),
  };
}

/**
 * Read a readable Tidigar link (`#t=1;…;e`), or its fragment, into `{ plan,
 * summary, corrections }`: the roadmap as a plan to edit and build again,
 * and what Tidigar would correct when opening it.
 */
export function readLink(link) {
  const fragment = fragmentOf(link);
  if (!readable.isReadable(fragment)) throw new Error('Give a readable Tidigar link, #t=1;…;e.');
  const { project, view, corrections = [] } = reader.decodeSync(fragment);
  const { plan } = planFormat.fromPayload(codec.pack(project, view));
  return { plan, summary: describe(project, PLAN_LABELS), corrections };
}

/** HTML that shows a link's roadmap in a page, with the plain link below it. */
export function embedCode(link, title = 'Roadmap') {
  return shareLink.embedCode(fragmentOf(link), { title, linkText: `Open ${title} in Tidigar` });
}

async function main(args) {
  const { readFile } = await import('node:fs/promises');
  const flags = new Set(args.filter((arg) => arg.startsWith('--')));
  const [input] = args.filter((arg) => !arg.startsWith('--'));
  if (flags.has('--validate')) {
    if (!input) throw new Error('Give the link to validate.');
    const length = fragmentOf(input).length;
    if (length > MAX_FRAGMENT_LENGTH)
      throw new Error(`The link needs ${length} of ${MAX_FRAGMENT_LENGTH} characters.`);
    const { plan, summary, corrections } = readLink(input);
    console.log(summary);
    console.log(
      `\nRecords: ${plan.activities?.length || 0} activities, ${plan.milestones?.length || 0} milestones, ${plan.periods?.length || 0} periods.`,
    );
    console.log(`Fragment: ${length} of ${MAX_FRAGMENT_LENGTH} characters.`);
    for (const line of corrections) console.error(`Correction needed: ${line}`);
    if (corrections.length) process.exitCode = 1;
    else console.log('Valid: opens without corrections.');
    return;
  }
  if (flags.has('--read')) {
    if (!input) throw new Error('Give the link to read.');
    const { plan, summary, corrections } = readLink(input);
    // The plan alone goes to standard output, so it can be saved and edited.
    console.log(JSON.stringify(plan, null, 2));
    console.error(summary);
    for (const line of corrections) console.error(`Corrected: ${line}`);
    return;
  }
  if (!input)
    throw new Error('Give a plan file, or - for standard input. See tidigar.com/llms.txt.');
  let text = '';
  if (input === '-') for await (const chunk of process.stdin) text += chunk;
  else text = await readFile(input, 'utf8');
  const plan = JSON.parse(text);
  const mode = flags.has('--tree') ? 'tree' : flags.has('--drive') ? 'drive' : 'share';
  const link = createLink(plan, { mode });
  console.log(link.url);
  console.log(`\n${link.summary}`);
  console.log(`\nFragment: ${link.length} of ${link.limit} characters.`);
  if (flags.has('--embed')) console.log(`\n${embedCode(link.url, plan.name)}`);
}

async function isMain() {
  if (import.meta.main !== undefined) return import.meta.main;
  const script = globalThis.process?.argv?.[1];
  if (!script) return false;
  const { pathToFileURL } = await import('node:url');
  const { realpath } = await import('node:fs/promises');
  return import.meta.url === pathToFileURL(await realpath(script)).href;
}

if (await isMain())
  await main(globalThis.process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    globalThis.process.exitCode = 1;
  });
