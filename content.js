// CSS Variables Inspector - Content Script
if (!window.__cssVarInspectorLoaded) {
window.__cssVarInspectorLoaded = true;

(() => {

const TARGET_PROPS = ['color', 'background-color', 'border-color', 'box-shadow'];

const SHORTHAND_MAP = {
  'border-color': ['border-color', 'border', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'],
  'background-color': ['background-color', 'background'],
  'color': ['color'],
  'box-shadow': ['box-shadow']
};

function extractVarNames(rawValue) {
  if (!rawValue) return [];
  const varPattern = /var\(\s*(--[a-zA-Z0-9-_]+)/g;
  const names = [];
  let m;
  while ((m = varPattern.exec(rawValue)) !== null) {
    names.push(m[1]);
  }
  return names;
}

function walkRules(rules, element, matched) {
  for (const rule of rules) {
    if (rule instanceof CSSStyleRule) {
      try {
        if (element.matches(rule.selectorText)) {
          matched.push(rule);
        }
      } catch (e) {
        // Invalid selector, skip
      }
    } else if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) {
      walkRules(rule.cssRules, element, matched);
    }
  }
}

function collectMatchingRules(element) {
  const matched = [];

  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules || sheet.rules;
    } catch (e) {
      continue; // Cross-origin sheet
    }
    if (!rules) continue;

    walkRules(rules, element, matched);
  }

  return matched;
}

function getCSSVariablesForElement(element) {
  const results = {};
  const matchingRules = collectMatchingRules(element);

  for (const prop of TARGET_PROPS) {
    const propsToCheck = SHORTHAND_MAP[prop] || [prop];
    let found = false;

    // Check inline style first (highest priority)
    for (const p of propsToCheck) {
      const inlineVal = element.style.getPropertyValue(p);
      const vars = extractVarNames(inlineVal);
      if (vars.length > 0) {
        results[prop] = vars;
        found = true;
        break;
      }
    }
    if (found) continue;

    // Check stylesheet rules (last matching rule wins)
    for (let i = matchingRules.length - 1; i >= 0; i--) {
      const rule = matchingRules[i];
      for (const p of propsToCheck) {
        const rawVal = rule.style.getPropertyValue(p);
        const vars = extractVarNames(rawVal);
        if (vars.length > 0) {
          results[prop] = vars;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    if (!found) {
      results[prop] = [];
    }
  }

  return results;
}

// Overlay management
let overlayEl = null;

function removeOverlay() {
  if (overlayEl) {
    overlayEl.remove();
    overlayEl = null;
  }
}

function showOverlay(targetEl, results) {
  removeOverlay();

  const overlay = document.createElement('div');
  overlay.id = '__css-var-inspector-overlay__';

  const rect = targetEl.getBoundingClientRect();

  let top = rect.bottom + 8 + window.scrollY;
  let left = rect.left + window.scrollX;

  // If near bottom of viewport, show above element
  if (rect.bottom + 200 > window.innerHeight) {
    top = rect.top - 8 + window.scrollY;
    overlay.style.transform = 'translateY(-100%)';
  }

  overlay.style.position = 'absolute';
  overlay.style.top = `${top}px`;
  overlay.style.left = `${Math.max(8, left)}px`;
  overlay.style.zIndex = '2147483647';

  // Title: element tag + first class
  const title = document.createElement('div');
  title.className = '__css-var-inspector-title__';
  const tag = targetEl.tagName.toLowerCase();
  const cls = targetEl.className && typeof targetEl.className === 'string'
    ? '.' + targetEl.className.trim().split(/\s+/)[0]
    : '';
  title.textContent = `<${tag}${cls}>`;
  overlay.appendChild(title);

  // Results
  const computedStyle = getComputedStyle(targetEl);
  let hasAnyVar = false;
  for (const prop of TARGET_PROPS) {
    const vars = results[prop];
    if (vars && vars.length > 0) {
      hasAnyVar = true;
      const row = document.createElement('div');
      row.className = '__css-var-inspector-row__';

      const propSpan = document.createElement('span');
      propSpan.className = '__css-var-inspector-prop__';
      propSpan.textContent = prop + ': ';
      row.appendChild(propSpan);

      vars.forEach((varName, i) => {
        if (i > 0) row.appendChild(document.createTextNode(', '));

        const varSpan = document.createElement('span');
        varSpan.className = '__css-var-inspector-varname__';
        varSpan.textContent = varName;
        varSpan.addEventListener('click', (e) => {
          e.stopPropagation();
          const existing = varSpan.parentElement.querySelector('.__css-var-inspector-value__');
          if (existing) {
            existing.remove();
            return;
          }
          const resolved = computedStyle.getPropertyValue(varName).trim();
          const valueSpan = document.createElement('span');
          valueSpan.className = '__css-var-inspector-value__';
          valueSpan.textContent = ' → ' + (resolved || 'empty');
          valueSpan.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const copyText = `${varName}: ${resolved || 'empty'};`;
            navigator.clipboard.writeText(copyText).then(() => {
              valueSpan.classList.add('__css-var-inspector-copied__');
              const orig = valueSpan.textContent;
              valueSpan.textContent = ' ✓ copied';
              setTimeout(() => {
                valueSpan.textContent = orig;
                valueSpan.classList.remove('__css-var-inspector-copied__');
              }, 1000);
            });
          });
          varSpan.after(valueSpan);
        });
        row.appendChild(varSpan);
      });

      overlay.appendChild(row);
    }
  }

  if (!hasAnyVar) {
    const row = document.createElement('div');
    row.className = '__css-var-inspector-row__';
    row.innerHTML = '<span class="__css-var-inspector-none__">No CSS variables found</span>';
    overlay.appendChild(row);
  }

  // Copy as Tailwind button
  if (hasAnyVar) {
    const twMap = {
      'color': 'text',
      'background-color': 'bg',
      'border-color': 'border',
      'box-shadow': 'shadow'
    };

    const twBtn = document.createElement('button');
    twBtn.className = '__css-var-inspector-tw-btn__';
    twBtn.textContent = 'Copy as Tailwind';
    twBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const classes = [];
      for (const prop of TARGET_PROPS) {
        const vars = results[prop];
        if (vars && vars.length > 0) {
          const prefix = twMap[prop];
          const varClean = vars[0].replace(/^--/, '');
          classes.push(`${prefix}-${varClean}`);
        }
      }
      const twString = classes.join(' ');
      navigator.clipboard.writeText(twString).then(() => {
        const orig = twBtn.textContent;
        twBtn.textContent = '✓ Copied!';
        twBtn.classList.add('__css-var-inspector-copied__');
        setTimeout(() => {
          twBtn.textContent = orig;
          twBtn.classList.remove('__css-var-inspector-copied__');
        }, 1000);
      });
    });
    overlay.appendChild(twBtn);
  }

  // Close button
  const closeBtn = document.createElement('button');
  closeBtn.className = '__css-var-inspector-close__';
  closeBtn.textContent = '\u00d7';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    removeOverlay();
  });
  overlay.appendChild(closeBtn);

  document.body.appendChild(overlay);
  overlayEl = overlay;
}

// Highlight on hover
let lastHighlighted = null;

function handleMouseOver(event) {
  if (event.target.closest('#__css-var-inspector-overlay__')) return;

  if (lastHighlighted) {
    lastHighlighted.style.outline = lastHighlighted.__prevOutline || '';
    lastHighlighted.__prevOutline = undefined;
  }

  const el = event.target;
  el.__prevOutline = el.style.outline;
  el.style.outline = '2px solid #89b4fa';
  lastHighlighted = el;
}

function handleMouseOut(event) {
  if (lastHighlighted) {
    lastHighlighted.style.outline = lastHighlighted.__prevOutline || '';
    lastHighlighted.__prevOutline = undefined;
    lastHighlighted = null;
  }
}

// Click handler
function handleClick(event) {
  if (event.target.closest('#__css-var-inspector-overlay__')) return;

  event.preventDefault();
  event.stopPropagation();

  const target = event.target;
  const results = getCSSVariablesForElement(target);
  showOverlay(target, results);
}

// State
let isActive = false;

function activate() {
  if (isActive) return;
  isActive = true;
  document.addEventListener('click', handleClick, true);
  document.addEventListener('mouseover', handleMouseOver, true);
  document.addEventListener('mouseout', handleMouseOut, true);
  document.addEventListener('keydown', handleKeyDown, true);
  document.body.style.cursor = 'crosshair';
}

function deactivate() {
  if (!isActive) return;
  isActive = false;
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('mouseover', handleMouseOver, true);
  document.removeEventListener('mouseout', handleMouseOut, true);
  document.removeEventListener('keydown', handleKeyDown, true);
  document.body.style.cursor = '';
  removeOverlay();

  if (lastHighlighted) {
    lastHighlighted.style.outline = lastHighlighted.__prevOutline || '';
    lastHighlighted = null;
  }
}

// Esc to deactivate
function handleKeyDown(event) {
  if (event.key === 'Escape') {
    deactivate();
    chrome.runtime.sendMessage({ action: 'deactivated' });
  }
}

// Listen for messages from background
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'activate') {
    activate();
    sendResponse({ active: true });
  } else if (message.action === 'deactivate') {
    deactivate();
    sendResponse({ active: false });
  } else if (message.action === 'getState') {
    sendResponse({ active: isActive });
  }
  return true;
});

// Auto-activate on first injection
activate();

})();
}
