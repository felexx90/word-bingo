# Word Bingo

Make bingo cards with your own words, call them at random and check the winners. It runs entirely in the browser: no account, no server, and it works offline.

**[Play it online](https://word-bingo.felexx90.workers.dev)**

The interface is in English by default, with Spanish and French available from the header.

## Features

- **Cards:** 3×3, 4×4 or 5×5 boards, an optional free square, and up to 200 cards per game.
- **Word suggestions:** shows how many words to use for your number of cards, and the chance of a tie with your current list.
- **Printing:** 1, 2 or 4 cards per page, several designs, and PNG download for each card.
- **Caller:** random draw without repeats, auto-draw, read aloud and a projector mode.
- **Validator:** checks a card by its code, for lines, four corners, X, frame, full card or a custom pattern.

Games are saved in the browser you are using. To move one to another device, use **Save** and **Load** to export and import it as a JSON file.

## Development

You need [Node.js](https://nodejs.org) 20 or later. You only need to install dependencies to deploy.

```bash
npm test        # run the tests
npm run build   # create dist/index.html and word-bingo.html
```

Both files have the same content, with everything included in a single file. Open `word-bingo.html` with a double click, or send it to someone who needs to play offline.

| Path | Contents |
| --- | --- |
| `src/template.html` | Page structure |
| `src/styles.css` | Styles, including print layouts |
| `src/i18n.js` | English, Spanish and French text |
| `src/bingo-engine.js` | Card generation, draw, validation and tie probability |
| `src/app.js` | Interface logic |
| `test/engine.test.js` | Tests |

## Deployment

Every push to `main` runs the tests and, if they pass, publishes the site to Cloudflare Workers with [GitHub Actions](.github/workflows/deploy.yml). Pull requests only run the tests.

To deploy your own copy, add two repository secrets: `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN` with the **Workers Scripts: Edit** permission. The Worker takes its name from the repository folder.

You can also publish from your computer with `npm install` and `npm run deploy`. Since `dist/` is a static site, any other static host works too.

## How the word suggestion works

Each card is an independent random selection from the word list, so the chance that two or more cards win on the same call can be calculated exactly. The app suggests the smallest list, rounded up to a multiple of 5, that keeps ties at or below 15% for a line and 25% for a full card.

## License

[MIT](LICENSE)
