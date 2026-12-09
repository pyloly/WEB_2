
const FIRST_CURRENCIES = ['USD', 'KGS', 'EUR', 'RUB', 'KZT', 'CNY'];


const POPULAR_PAIRS = ['USD', 'EUR', 'RUB', 'KZT'];
const AUTO_UPDATE_TIME = 60 * 1000; 


const COIN_SYMBOLS = {
  USD: '$', KGS: 'C', EUR: '€', RUB: '₽', KZT: '₸', CNY: '¥',
  GBP: '£', JPY: '¥', TRY: '₺', INR: '₹', KRW: '₩', UAH: '₴',
  ILS: '₪', THB: '฿', VND: '₫', NGN: '₦', PHP: '₱'
};

const COIN_COLORS = {
  USD: ['#ffc15e', '#ff9a3d'],   
  KGS: ['#5ad4e6', '#26b5d6'],   
  EUR: ['#a78bfa', '#7c5cf0'],   
  RUB: ['#ff9ac6', '#f06aa8'],   
  KZT: ['#5ad4e6', '#33a8d9'],   
  CNY: ['#ffa08f', '#ff7a6b']    
};


const CUSTOM_NAMES = {
  KZT: 'Казахстанский тенге'
};


const OTHER_COLORS = [
  ['#ffb36b', '#ff8a4c'], ['#7fd6a0', '#3fb97c'], ['#8fb5ff', '#5c8cf0'],
  ['#d28cff', '#a85cf0'], ['#ff9ac6', '#f06aa8'], ['#6fd8d0', '#31b5ae']
];




let rates = null;           
let rateDate = '';          
let fromCode = 'USD';       
let toCode = 'KGS';         
let currencies = [];         
let menuOpenFor = null;      
let yesterdayRates = null;   
let yesterdayLoadedFor = ''; 
let swapTurns = 0;           



function byId(id) {
  return document.getElementById(id);
}

const card = byId('card');
const amountInput = byId('amount');
const resultBox = byId('result');
const rateText = byId('rateText');
const updatedText = byId('updatedText');
const errorCodeText = byId('errorCode');
const mainButton = byId('mainButton');
const swapButton = byId('swapButton');
const fromField = byId('fromField');
const toField = byId('toField');
const fromPill = byId('fromPill');
const toPill = byId('toPill');
const menu = byId('menu');
const menuList = byId('menuList');
const searchInput = byId('searchInput');
const pairsBox = byId('pairs');
const themeButton = byId('themeButton');


const currencyNames = new Intl.DisplayNames(['ru'], { type: 'currency', fallback: 'none' });

function getName(code) {
  if (CUSTOM_NAMES[code]) {
    return CUSTOM_NAMES[code];
  }
  try {
    const name = currencyNames.of(code);
    if (!name) {
      return null;
    }
    return name.charAt(0).toUpperCase() + name.slice(1); 
  } catch (problem) {
    return null;
  }
}


function getCoinColors(code) {
  if (COIN_COLORS[code]) {
    return COIN_COLORS[code];
  }
  const number = code.charCodeAt(0) + code.charCodeAt(1) + code.charCodeAt(2);
  return OTHER_COLORS[number % OTHER_COLORS.length];
}

function coinHtml(code) {
  const colors = getCoinColors(code);
  const symbol = COIN_SYMBOLS[code] || code.charAt(0);
  return '<span class="coin" style="background: linear-gradient(135deg, ' + colors[0] + ', ' + colors[1] + ')">' + symbol + '</span>';
}


function formatNumber(number) {
  const digits = number >= 1 ? 2 : 4;
  return number.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: digits
  });
}

function formatTime(date) {
  return date.toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function daysBefore(dateText, days) {
  const date = new Date(dateText + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function setState(name) {
  card.dataset.state = name;
  mainButton.disabled = (name === 'loading'); 
}



function addressesFor(version) {
  return [
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@' + version + '/v1/currencies/usd.min.json',
    'https://' + version + '.currency-api.pages.dev/v1/currencies/usd.min.json'
  ];
}

async function getJson(addresses) {
  let errorCode = 'NETWORK';

  for (const address of addresses) {
    try {
      const response = await fetch(address);
      if (response.ok) {
        return await response.json(); 
      }
      errorCode = response.status;      
    } catch (problem) {
      errorCode = 'NETWORK';          
    }
  }

  const error = new Error('Не удалось загрузить курсы');
  error.code = errorCode;
  throw error;
}


async function loadRates(withSpinner = true) {
  if (withSpinner) {
    setState('loading');
  }

  try {
    const answer = await getJson(addressesFor('latest'));

    rates = answer.usd;       
    rateDate = answer.date;   

    makeCurrencyList();
    updatedText.textContent = 'обновлено ' + formatTime(new Date());
    showResult();
    setState('ready');
    drawPairs();
    loadYesterday();        

  } catch (error) {
   
    if (withSpinner || rates === null) {
      errorCodeText.textContent = error.code || 'NETWORK';
      setState('error');
    }
  }
}


function rateBetween(table, from, to) {
  return table[to.toLowerCase()] / table[from.toLowerCase()];
}

function getRate(from, to) {
  return rateBetween(rates, from, to);
}


async function loadYesterday() {
  if (yesterdayLoadedFor === rateDate) {
    return; 
  }
  yesterdayLoadedFor = rateDate;

  yesterdayRates = await loadOneDay(daysBefore(rateDate, 1));  
  drawPairs();
}


async function loadOneDay(date) {
  try {
    const answer = await getJson(addressesFor(date));
    return answer.usd;
  } catch (problem) {
    return null;
  }
}



function readAmount() {
  const text = amountInput.value.replace(/\s/g, '').replace(',', '.');
  if (text === '') {
    return 0;
  }
  const number = Number(text);
  if (isNaN(number) || number < 0) {
    return null;
  }
  return number;
}

function showResult() {
  if (rates === null) {
    return; 
  }

  const amount = readAmount();
  const rate = getRate(fromCode, toCode);

  if (amount === null) {
    resultBox.textContent = '—';
  } else {
    resultBox.textContent = formatNumber(amount * rate);  
  }
  rateText.textContent = '1 ' + fromCode + ' = ' + formatNumber(rate) + ' ' + toCode;
}


function fillPill(side, code) {
  byId(side + 'Coin').innerHTML = coinHtml(code);
  byId(side + 'Code').textContent = code;
  byId(side + 'Name').textContent = getName(code) || '';
}

function fillPills() {
  fillPill('from', fromCode);
  fillPill('to', toCode);
}

function sortPlace(code) {
  const place = FIRST_CURRENCIES.indexOf(code);
  if (place === -1) {
    return 999; 
  }
  return place;
}


function makeCurrencyList() {

  const realCodes = Intl.supportedValuesOf('currency');

  currencies = [];
  for (const code of realCodes) {
    const rate = rates[code.toLowerCase()];
    const name = getName(code);
    if (rate > 0 && name) {
      currencies.push({ code: code, name: name });
    }
  }


  currencies.sort(function (a, b) {
    const difference = sortPlace(a.code) - sortPlace(b.code);
    if (difference !== 0) {
      return difference;
    }
    return a.code.localeCompare(b.code);
  });
}


function fillMenu(searchText) {
  const text = searchText.trim().toLowerCase();
  const chosen = (menuOpenFor === 'from') ? fromCode : toCode;
  const checkMark = '<svg class="check" width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  let html = '';
  for (const item of currencies) {
    const found = item.code.toLowerCase().includes(text) || item.name.toLowerCase().includes(text);
    if (!found) {
      continue; 
    }
    const isChosen = (item.code === chosen);
    html += '<button class="menu-item' + (isChosen ? ' active' : '') + '" type="button" role="option" data-code="' + item.code + '">'
          + coinHtml(item.code)
          + '<span class="item-text"><strong>' + item.code + '</strong><small>' + item.name + '</small></span>'
          + (isChosen ? checkMark : '')
          + '</button>';
  }

  if (html === '') {
    html = '<p class="menu-empty">Ничего не найдено</p>';
  }
  menuList.innerHTML = html;
}

function openMenu(side) {            
  if (currencies.length === 0) {
    return; 
  }
  menuOpenFor = side;
  const field = (side === 'from') ? fromField : toField;
  field.appendChild(menu);
  menu.hidden = false;
  searchInput.value = '';
  fillMenu('');
  searchInput.focus();
}

function closeMenu() {
  menu.hidden = true;
  menuOpenFor = null;
}

function toggleMenu(side) {
  if (menuOpenFor === side) {
    closeMenu();       
  } else {
    openMenu(side);
  }
}

function chooseCurrency(code) {
  if (menuOpenFor === 'from') {
    fromCode = code;
  } else {
    toCode = code;
  }
  closeMenu();
  fillPills();
  showResult();
}


function makePairCard(code) {
  let rateString = '—';
  let changeHtml = '';

  if (rates !== null) {
    const today = getRate(code, 'KGS');
    rateString = formatNumber(today);

    if (yesterdayRates !== null) {
      const yesterday = rateBetween(yesterdayRates, code, 'KGS');
      if (yesterday > 0) {
        const percent = (today - yesterday) / yesterday * 100;
        const goingUp = (percent >= 0);
        const sign = goingUp ? '+' : '−';
        const percentText = Math.abs(percent).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        changeHtml = '<span class="change ' + (goingUp ? 'up' : 'down') + '">' + sign + percentText + '%</span>';
      }
    }
  }

  return '<button class="pair-card" type="button" data-code="' + code + '">'
       +   '<div class="pair-top">'
       +     '<span class="coins">' + coinHtml(code) + coinHtml('KGS') + '</span>'
       +     '<span class="pair-name"><strong>' + code + ' / KGS</strong><small>' + (getName(code) || '') + '</small></span>'
       +     changeHtml
       +   '</div>'
       +   '<div class="pair-rate">' + rateString + '</div>'
       + '</button>';
}

function drawPairs() {
  let html = '';
  for (const code of POPULAR_PAIRS) {
    html += makePairCard(code);
  }
  pairsBox.innerHTML = html;
}


amountInput.addEventListener('input', function () {
  amountInput.value = amountInput.value.replace(/[^0-9.,\s]/g, ''); 
  showResult();
});

mainButton.addEventListener('click', function () {
  loadRates();
});

swapButton.addEventListener('click', function () {
  const oldFrom = fromCode;
  fromCode = toCode;
  toCode = oldFrom;
  fillPills();
  showResult();

  swapTurns = swapTurns + 1;
  swapButton.style.transform = 'rotate(' + (swapTurns * 180) + 'deg)';
});

fromPill.addEventListener('click', function () {
  toggleMenu('from');
});
toPill.addEventListener('click', function () {
  toggleMenu('to');
});

searchInput.addEventListener('input', function () {
  fillMenu(searchInput.value);
});

menuList.addEventListener('click', function (event) {
  const button = event.target.closest('.menu-item');
  if (button) {
    chooseCurrency(button.dataset.code);
  }
});

document.addEventListener('click', function (event) {
  if (menu.hidden) {
    return;
  }
  const clickedInsideMenu = menu.contains(event.target);
  const clickedPill = event.target.closest('.currency-pill');
  if (!clickedInsideMenu && !clickedPill) {
    closeMenu();
  }
});

document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    closeMenu();
  }
});

pairsBox.addEventListener('click', function (event) {
  const pairButton = event.target.closest('.pair-card');
  if (!pairButton) {
    return;
  }
  fromCode = pairButton.dataset.code;
  toCode = 'KGS';
  fillPills();
  showResult();
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
});


function setTheme(isDark) {
  document.body.classList.toggle('dark', isDark);
  try {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  } catch (problem) {

  }
}

themeButton.addEventListener('click', function () {
  setTheme(!document.body.classList.contains('dark'));
});




try {
  if (localStorage.getItem('theme') === 'dark') {
    setTheme(true);
  }
} catch (problem) {
  
}

fillPills();      
drawPairs();      
loadRates();    


setInterval(function () {
  loadRates(false);
}, AUTO_UPDATE_TIME);
