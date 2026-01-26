# Product Requirements Document (PRD)

# Project: Papers.fr Bulk Scraper – Chrome Extension

## 1. Overview

### 1.1 Purpose

Build a **high-performance Chrome extension** that enables **fast, bulk scraping** of company data from the search results pages of **papers.fr**.

The extension injects a lightweight UI directly into the website, allowing the user to:

* Define how many result pages to scrape
* Select export format (CSV or JSON)
* Launch automated scraping across paginated results
* Automatically download structured data once scraping is complete

The tool is designed for **power users** (growth hackers, engineers, lead generation workflows) and prioritizes:

* Speed
* Reliability
* Simplicity
* Low UX friction


### 1.2 Scope

**In-scope:**

* Scraping search result pages
* Pagination automation
* Field extraction via CSS selectors
* CSV & JSON export
* UI injection inside papers.fr pages

**Out-of-scope (v1):**

* Backend storage
* User accounts
* Rate limiting
* Proxy support
* CAPTCHA solving
* Resume after crash
* Multi-site scraping


## 2. User Flow

### 2.1 Entry Point

User navigates to a **search results page** on `papers.fr`.

Once detected, the extension injects a UI panel into the page.


### 2.2 UI Interaction

Injected UI contains:

1. **Pages to scrape**

   * Number input
   * Default: `1`
   * Minimum: `1`
   * Maximum: ∞ (user-defined)

2. **Export format**

   * Select dropdown
   * Options:

     * CSV
     * JSON

3. **Start scraping button**


### 2.3 Execution Flow

1. User clicks **Start**
2. Scraper:

   * Scrapes all companies on current page
   * Extracts required fields
   * Stores them in memory
3. Scraper clicks **Next Page**
4. Waits for DOM to stabilize
5. Repeats until:

   * Page limit reached, OR
   * Pagination no longer exists
6. At completion:

   * Generates file
   * Auto-downloads CSV / JSON


## 3. Data Fields

Each scraped company must output:

| Field                 | Description                               |
| -- | -- |
| company_name          | Company name                              |
| juridistic_form       | Legal entity type                         |
| creation_date         | Company creation date                     |
| activity_type         | Primary business activity                 |
| naf_code              | NAF classification                        |
| location              | City                                      |
| postal_code           | Postal code                               |
| employees_range       | Number of employees range                 |
| capital               | Registered capital                        |
| last_year_revenue     | Last year revenue                         |
| net_result            | Net profit                                |
| net_margin            | Net margin                                |
| page_number           | Pagination index where company was found  |


## 4. Output Formats

### 4.1 JSON

```jsonc
[
  {
    "company_name": "Company Name",
    "juridistic_form": "Juridistic Form",
    "creation_date": "dd/mm/yyyy",
    "activity_type": "Activity Type",
    "naf_code": "NAF Code",
    "location": "City",
    "postal_code": "69600", // postal code (value is an example)
    "employees_range": [10, 50], // range of employees, in numbers (value is an example)
    "capital": 81881072.00, // in euros (value is an example)
    "last_year_revenue": 1740005.00, // in euros (value is an example)
    "net_result": 95193.00, // in euros (value is an example)
    "net_margin": 0.05, // in percentage (value is an example)
    "page_number": 1
  }
]
```


### 4.2 CSV

* Header row required
* UTF-8 encoding
* Comma delimiter


## 5. Error Handling Strategy

None

## 6. Pagination Handling

### 6.1 Strategy

* Simulate **click** on next page button
* Wait for:

  * URL change ("page" query parameter changes)
  * a timeout of 300ms


### 6.2 Selectors

```js
const SELECTORS = {
  paginationNextButton: "/* TODO */",
  resultRows: ".container-resultat"
}
```

## 7
Skipped

## 8. CSS Selector Injection Points

### 8.1 UI Injection Container

Put the UI panel under the `.informations` div (`.informations` div is the first child in the parentNode, put the UI panel as second child)


### 8.2 Company Fields Selectors

Assuming every selector is queried with `resultRows[index]`
To extract, assume textContent, otherwise explicitly mentionned below.

```js
const COMPANY_SELECTORS = {
  company_name: ".nom-entreprise .gros-nom",
  juridistic_form: ".fiche-entreprise .content:nth-child(1) .value",
  creation_date: ".fiche-entreprise .content:nth-child(1) .key:last-child", // you get "Depuis le 01/01/1968", so you need to extract the date from the string
  activity_type: ".fiche-entreprise .content:nth-child(2) .value",
  naf_code: ".fiche-entreprise .content:nth-child(2) .key:last-child", // you get "Code NAF : 52.24B" so you need to extract the code from the string
  location: ".fiche-entreprise .content:nth-child(3) .value",
  postal_code: ".fiche-entreprise .content:nth-child(3) .key:last-child", // you get "Code postal : 69600" so you need to extract the postal code from the string
  employees: ".fiche-entreprise .content:nth-child(4) .key:nth-child(1) .value", // you get "Entre 20 et 49 salariés" so you need to extract the two numbers from the string (-> [20, 49])
  capital: ".fiche-entreprise .content:nth-child(4) .key:nth-child(2) .value", // you get "300 000,00 €" so you need to remove the EUR symbol and parse this as a float (-> 300000.00)
  last_year_revenue: ".fiche-entreprise .content:nth-child(4) .key:nth-child(3) .value", // you get "300 000,00 €" so you need to remove the EUR symbol and parse this as a float (-> 300000.00)
  net_result: ".fiche-entreprise .content:nth-child(4) .key:nth-child(4) .value", // you get "300 000,00 €" so you need to remove the EUR symbol and parse this as a float (-> 300000.00)
  net_margin: ".fiche-entreprise .content:nth-child(4) .key:nth-child(5) .value" // you get "4 %" so you need to parse this as a percentage (-> 0.04)
}
```


## 9. UI Design Specification

### 9.1 Layout

Injected inline panel:

```
[ Pages:  [  1  ] ]   [ Format:  CSV | JSON ]   [ START ]
```

Minimal footprint. Zero styling complexity.


### 9.2 Behavior

* Disable button during scraping
* Button text switches:

  * `Start`
  * `Scraping...`
  * `Done`


## 10. Chrome Extension Architecture

### 10.1 Components

| Component      | Responsibility                           |
|-- |- |
| content_script | Inject UI, scrape DOM, handle pagination |
| manifest.json  | Chrome permissions + injection config    |


### 10.2 Execution Model

**Pure content script based scraping.**

No backend. No API. No background jobs.


## 11. Technical Architecture Overview

### 11.1 Stack

* JavaScript (ES2022+)
* Chrome Extension APIs
* Blob-based file generation


### 11.2 Memory Model

* In-memory array only
* No persistent storage
* Dump to file at end


### 11.3 Export Pipeline

```
Scraped Objects[]
   ↓
Serialize (JSON.stringify OR CSV stringify)
   ↓
Blob
   ↓
a[download].click()
```
