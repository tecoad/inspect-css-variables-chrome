<p align="center">
  <img src="icons/icon-128.png" alt="CSS Variables Inspector" width="128" height="128">
</p>

# CSS Variables Inspector

Chrome extension that lets you click any element on a page and instantly see the **CSS variable names** used for its color properties.

## Inspected Properties

- `color`
- `background-color`
- `border-color`
- `box-shadow`

Only variable **names** are shown (e.g. `--primary-color`), not their resolved values.

## How It Works

1. Click the extension icon in the toolbar
2. Click **Activate**
3. Click any element on the page
4. A floating overlay shows which CSS variables are assigned to each property
5. Click **Deactivate** or close the overlay when done

The extension reads raw CSS rule values from `document.styleSheets` (which preserve `var()` references), rather than `getComputedStyle()` (which returns resolved values).

## Install (Development)

1. Clone this repo
2. Open `chrome://extensions`
3. Enable **Developer mode** (toggle in top-right)
4. Click **Load unpacked** and select this folder
5. The extension icon appears in the toolbar

## Limitations

- Cross-origin stylesheets (CDN CSS without CORS) cannot be inspected
- Specificity is approximated (last matching rule wins)
- Shadow DOM styles are not inspected
