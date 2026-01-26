console.log("[Pappers.fr scraper] content.js loaded");

const main = () => {
  const UI_CONTAINER_SELECTOR = ".informations";
  const RESULT_ROW_SELECTOR = ".container-resultat";
  const NEXT_PAGE_SELECTOR = ".pagination.pagination-image-right"

  const COMPANY_SELECTORS = {
    company_name: ".nom-entreprise a",
    juridistic_form: ".fiche-entreprise .content:nth-child(1) .value",
    creation_date: ".fiche-entreprise .content:nth-child(1) .key:last-child",
    activity_type: ".fiche-entreprise .content:nth-child(2) .value",
    naf_code: ".fiche-entreprise .content:nth-child(2) .key:last-child",
    location: ".fiche-entreprise .content:nth-child(3) .value",
    postal_code: ".fiche-entreprise .content:nth-child(3) .key:nth-child(3)",
    employees_range: ".fiche-entreprise .content:nth-child(4) .key:nth-child(1) .value",
    capital: ".fiche-entreprise .content:nth-child(4) .key:nth-child(2) .value",
    last_year_revenue: ".fiche-entreprise .content:nth-child(4) .key:nth-child(3) .value",
    net_result: ".fiche-entreprise .content:nth-child(4) .key:nth-child(4) .value",
    net_margin: ".fiche-entreprise .content:nth-child(4) .key:nth-child(5) .value",
  };

  const UI_ID = "pappers-bulk-scraper";

  const parseText = (el) => (el ? el.textContent.trim() : "");

  const extractDate = (value) => {
    const match = value.match(/\b\d{2}\/\d{2}\/\d{4}\b/);
    return match ? match[0] : "";
  };

  const extractAfterColon = (value) => {
    const parts = value.split(":");
    return parts.length > 1 ? parts.slice(1).join(":").trim() : value.trim();
  };

  const extractCode = (value) => {
    const cleaned = extractAfterColon(value);
    const match = cleaned.match(/[0-9A-Z.]+/i);
    return match ? match[0] : "";
  };

  const extractPostalCode = (value) => {
    const cleaned = extractAfterColon(value);
    const match = cleaned.match(/\b\d{4,6}\b/);
    return match ? match[0] : "";
  };

  const extractEmployeesRange = (value) => {
    const numbers = value.match(/\d+/g) || [];
    if (numbers.length >= 2) {
      return [Number(numbers[0]), Number(numbers[1])];
    }
    if (numbers.length === 1) {
      const single = Number(numbers[0]);
      return [single, single];
    }
    return null;
  };

  const extractCurrency = (value) => {
    if (!value) return null;
    const cleaned = value.replace(/[\s\u202f\u00a0]/g, "").replace(/[^\d,.-]/g, "");
    if (!cleaned) return null;
    const normalized = cleaned.includes(",") && !cleaned.includes(".") ? cleaned.replace(",", ".") : cleaned;
    const parsed = Number.parseFloat(normalized);
    return Number.isNaN(parsed) ? null : parsed;
  };

  const extractPercentage = (value) => {
    if (!value) return null;
    const match = value.replace(/,/g, ".").match(/-?\d+(?:\.\d+)?/);
    if (!match) return null;
    const parsed = Number.parseFloat(match[0]);
    return Number.isNaN(parsed) ? null : parsed / 100;
  };

  const findNextButton = () => {
    const button = document.querySelector(NEXT_PAGE_SELECTOR);
    if (button) return button;
    return null;
  };

  const waitForUrlChange = (previousUrl, timeoutMs = 300) =>
    new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        if (location.href !== previousUrl) {
          resolve(true);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(tick, 50);
      };
      tick();
    });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const scrapeRow = (row, pageNumber) => {
    const getValue = (key) => parseText(row.querySelector(COMPANY_SELECTORS[key]));

    const creationRaw = getValue("creation_date");
    const nafRaw = getValue("naf_code");
    const postalRaw = getValue("postal_code");
    const employeesRaw = getValue("employees_range");
    const capitalRaw = getValue("capital");
    const revenueRaw = getValue("last_year_revenue");
    const netResultRaw = getValue("net_result");
    const netMarginRaw = getValue("net_margin");

    return {
      company_name: getValue("company_name"),
      juridistic_form: getValue("juridistic_form"),
      creation_date: extractDate(creationRaw),
      activity_type: getValue("activity_type"),
      naf_code: extractCode(nafRaw),
      location: getValue("location"),
      postal_code: extractPostalCode(postalRaw),
      employees_range: extractEmployeesRange(employeesRaw),
      capital: extractCurrency(capitalRaw),
      last_year_revenue: extractCurrency(revenueRaw),
      net_result: extractCurrency(netResultRaw),
      net_margin: extractPercentage(netMarginRaw),
      page_number: pageNumber,
    };
  };

  const scrapeCurrentPage = (pageNumber) => {
    const rows = Array.from(document.querySelectorAll(RESULT_ROW_SELECTOR));
    return rows.map((row) => scrapeRow(row, pageNumber));
  };

  const toCsv = (items) => {
    const headers = [
      "company_name",
      "juridistic_form",
      "creation_date",
      "activity_type",
      "naf_code",
      "location",
      "postal_code",
      "employees_range",
      "capital",
      "last_year_revenue",
      "net_result",
      "net_margin",
      "page_number",
    ];

    const escapeValue = (value) => {
      if (value === null || value === undefined) return "";
      const stringValue = String(value);
      if (stringValue.includes('"') || stringValue.includes(",") || stringValue.includes("\n")) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    };

    const serializeRow = (item) =>
      headers
        .map((header) => {
          const value = item[header];
          if (header === "employees_range") {
            if (Array.isArray(value)) return escapeValue(`${value[0]}-${value[1]}`);
            return "";
          }
          return escapeValue(value);
        })
        .join(",");

    return [headers.join(","), ...items.map(serializeRow)].join("\n");
  };

  const downloadFile = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const createUi = () => {
    if (document.getElementById(UI_ID)) return null;
    const container = document.querySelector(UI_CONTAINER_SELECTOR);
    if (!container) return null;

    const panel = document.createElement("div");
    panel.id = UI_ID;
    panel.style.display = "flex";
    panel.style.gap = "12px";
    panel.style.alignItems = "center";
    panel.style.padding = "8px 0";
    panel.style.fontSize = "13px";

    const pagesLabel = document.createElement("label");
    pagesLabel.textContent = "Pages:";

    const pagesInput = document.createElement("input");
    pagesInput.type = "number";
    pagesInput.min = "1";
    pagesInput.value = "1";
    pagesInput.style.width = "64px";
    pagesInput.style.padding = "2px 6px";

    const formatLabel = document.createElement("label");
    formatLabel.textContent = "Format:";

    const formatSelect = document.createElement("select");
    const csvOption = document.createElement("option");
    csvOption.value = "csv";
    csvOption.textContent = "CSV";
    const jsonOption = document.createElement("option");
    jsonOption.value = "json";
    jsonOption.textContent = "JSON";
    formatSelect.append(csvOption, jsonOption);

    const startButton = document.createElement("button");
    startButton.textContent = "Start scraping";
    startButton.style.padding = "4px 10px";

    panel.append(pagesLabel, pagesInput, formatLabel, formatSelect, startButton);

    const firstChild = container.firstElementChild;
    if (firstChild) {
      container.insertBefore(panel, firstChild.nextSibling);
    } else {
      container.appendChild(panel);
    }

    return { panel, pagesInput, formatSelect, startButton };
  };

  const runScraper = async ({ pagesToScrape, format, startButton }) => {
    const results = [];
    let currentPage = 1;
    let hasNext = true;

    while (currentPage <= pagesToScrape && hasNext) {
      await sleep(1000);
      results.push(...scrapeCurrentPage(currentPage));

      if (currentPage >= pagesToScrape) break;
      const nextButton = findNextButton();
      if (!nextButton) {
        hasNext = false;
        break;
      }

      const currentUrl = location.href;
      nextButton.click();
      await waitForUrlChange(currentUrl, 300);
      await sleep(300);

      currentPage += 1;
    }

    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    if (format === "json") {
      downloadFile(JSON.stringify(results, null, 2), `pappers-export-${timestamp}.json`, "application/json;charset=utf-8");
    } else {
      downloadFile(toCsv(results), `pappers-export-${timestamp}.csv`, "text/csv;charset=utf-8");
    }

    startButton.textContent = "Done";
    startButton.disabled = false;
  };

  const waitForElements = (selectors, timeoutMs = 8000) =>
    new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        const found = selectors.every((selector) => document.querySelector(selector));
        if (found) {
          resolve(true);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(tick, 200);
      };
      tick();
    });

  const initialize = async () => {
    const ready = await waitForElements([UI_CONTAINER_SELECTOR, RESULT_ROW_SELECTOR]);
    if (!ready) return;
    const ui = createUi();
    if (!ui) return;

    ui.startButton.addEventListener("click", async () => {
      const pagesValue = Math.max(1, Number.parseInt(ui.pagesInput.value || "1", 10));
      const format = ui.formatSelect.value;
      ui.startButton.disabled = true;
      ui.startButton.textContent = "Scraping...";
      await runScraper({ pagesToScrape: pagesValue, format, startButton: ui.startButton });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initialize(), { once: true });
  } else {
    initialize();
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => setTimeout(main, 100), { once: true });
} else {
  setTimeout(main, 100);
}
