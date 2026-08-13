# Privacy Policy for Prediction Market Underlying

Effective date: August 13, 2026

Prediction Market Underlying adds public baseball statistics to supported Kalshi
market pages. It is designed to work without collecting personal data.

## Data collection

The extension does not collect, store, sell, or share personal information. It
does not use analytics, advertising, tracking pixels, or telemetry.

The extension does not access Kalshi account credentials, balances, positions,
orders, trading activity, cookies, or browsing history. It does not place
trades or modify account data.

## Data the extension processes

On supported Kalshi pages, the extension reads the current page URL and
publicly visible market, team, and player labels. This information is processed
locally in the browser only to identify the relevant statistic and place it in
the page. It is not sent to the developer or stored persistently.

## External requests

The extension requests public baseball data directly from:

- MLB Stats API (`statsapi.mlb.com`)
- Baseball-Reference (`www.baseball-reference.com`)

These requests contain only the baseball query needed to retrieve a public
statistic. They do not include Kalshi account information or trading activity.
Like ordinary website requests, they may expose technical connection data such
as an IP address and user agent to the data provider. Each provider processes
that data under its own privacy practices.

Responses are held briefly in the extension service worker's in-memory cache
to reduce network traffic. The extension does not use persistent browser
storage.

## Permissions

The extension runs only on `kalshi.com` pages and has host access only to the
two public data providers listed above. It requests no additional Chrome
permissions.

## Children

The extension is not directed to children and does not knowingly collect data
from anyone, including children.

## Changes

Material changes to this policy will be published in this repository with a
new effective date.

## Contact

Questions or privacy requests may be submitted through the project's GitHub
issue tracker:
<https://github.com/zschokkek/PMStatPlugin/issues>
