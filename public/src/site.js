// 不用 ES module：直接双击 index.html 也能打开（file:// 下浏览器不加载模块）
(() => {
const COURSES = window.COURSES

const TEXT = {
  zh: {
    navScreens:'截图', navCourses:'课程', navBeta:'加入内测',
    qrTitle:'用 iPhone 相机扫一扫', qrHint:'先装好 TestFlight，再打开链接',
    heroText:'A1 到 C2 共 360 课，放在一座 3D 大山上。\n读、听、练、说一课学完，得 3 滴水，把花浇开，种进森林。',
    heroBeta:'加入 TestFlight 内测', needs:'iPhone 和 iPad · 需要 iOS 26',
    screensTitle:'App 里的样子',
    shotForest:'在 3D 森林里走，一间木屋是一个单元', shotLesson:'课文逐句朗读，语块点开看用法', shotWord:'7298 个词，个个有图有声',
    shotGreenhouse:'学一课得 3 滴水，把花浇开', shotWidgets:'不打开也能看到花长到哪了',
    ctlTime:'时间', ctlSeason:'季节', ctlZone:'看', day:'白天', night:'夜里', wholeIsland:'全岛',
    seasonsTitle:'春夏秋冬，森林跟着变', seasonsText:'季节跟着日子走，也可以自己切换。', spring:'春', summer:'夏', autumn:'秋', winter:'冬',
    coursesTitle:'A1 到 C2，360 课',
    joinTitle:'加入内测', join1:'在 iPhone 或 iPad 上安装 TestFlight', join2:'扫右边的二维码，或点下面的按钮', join2Touch:'在这台设备上直接点下面的按钮', join3:'在 TestFlight 里点「接受」，再安装英语森林',
    moreApps:'更多 App', privacy:'隐私政策',
    lessons:n => `${n} 课`, units:n => `${n} 个单元`, unit:n => `第 ${n} 单元`,
    pageTitle:'EnglishForest · 英语森林',
  },
  en: {
    navScreens:'Screens', navCourses:'Lessons', navBeta:'Join the beta',
    qrTitle:'Scan with your iPhone camera', qrHint:'Install TestFlight first, then open the link',
    heroText:'360 lessons from A1 to C2 on a 3D mountain. Read, listen, practice and speak, earn 3 drops of water, and grow a flower for your forest.',
    heroBeta:'Join the TestFlight beta', needs:'iPhone and iPad · Requires iOS 26',
    screensTitle:'Inside the app',
    shotForest:'Walk a 3D forest. Each cabin is a unit', shotLesson:'Every sentence read aloud. Tap a chunk to see how it is used', shotWord:'7,298 words, each with a picture and audio',
    shotGreenhouse:'Each lesson earns 3 drops for your flower', shotWidgets:'See it grow without opening the app',
    ctlTime:'Time', ctlSeason:'Season', ctlZone:'View', day:'Day', night:'Night', wholeIsland:'All',
    seasonsTitle:'Four seasons, one forest', seasonsText:'The season follows the calendar, or you can pick one yourself.', spring:'Spring', summer:'Summer', autumn:'Autumn', winter:'Winter',
    coursesTitle:'A1 to C2, 360 lessons',
    joinTitle:'Join the beta', join1:'Install TestFlight on your iPhone or iPad', join2:'Scan the code on the right, or click the button below', join2Touch:'On this device, just tap the button below', join3:'Tap Accept in TestFlight, then install English Forest',
    moreApps:'More apps', privacy:'Privacy Policy',
    lessons:n => `${n} lessons`, units:n => `${n} units`, unit:n => `Unit ${n}`,
    pageTitle:'EnglishForest · English Forest',
  },
}

// 海拔和地带名跟 App 首页的等级条一致（CourseHomeParts.swift、Localizable.xcstrings）
const ZONES = {
  A1:{ zh:'山脚小镇', en:'Foothill Town', alt:{ zh:'800 米以下', en:'Below 800 m' } },
  A2:{ zh:'峡谷瀑布', en:'Canyon Falls', alt:{ zh:'800–1200 米', en:'800–1200 m' } },
  B1:{ zh:'松栎林', en:'Pine & Oak Woods', alt:{ zh:'1200–2200 米', en:'1200–2200 m' } },
  B2:{ zh:'红桦坪', en:'Red Birch Meadow', alt:{ zh:'2200–2800 米', en:'2200–2800 m' } },
  C1:{ zh:'冷杉石海', en:'Fir & Boulder Field', alt:{ zh:'2800–3400 米', en:'2800–3400 m' } },
  C2:{ zh:'拔仙台', en:'Baxian Summit', alt:{ zh:'3400 米以上', en:'Above 3400 m' } },
}

const page = document.querySelector('.page')
const levelBar = document.querySelector('.levels')
const panel = document.querySelector('.panel')
const count = level => level.units.reduce((sum, unit) => sum + unit.lessons.length, 0)
// 链接里带 ?lang=zh / ?lang=en 时按链接来，方便分别发给中文、英文的朋友
const asked = new URLSearchParams(location.search).get('lang')
let lang = TEXT[asked] ? asked : localStorage.getItem('lang') ?? (navigator.language.startsWith('zh') ? 'zh' : 'en')
let current = 'A1'

function renderLevels() {
  levelBar.innerHTML = COURSES.map(level => `<button role="tab" data-level="${level.level}" class="${level.level === current ? 'on' : ''}" aria-selected="${level.level === current}">
    <b>${level.level}</b><span>${ZONES[level.level][lang]}</span></button>`).join('')
}

function renderPanel() {
  const level = COURSES.find(item => item.level === current), zone = ZONES[current], t = TEXT[lang]
  const units = level.units.map(unit => `<div class="unit"><h3><small>${t.unit(unit.n)}</small>${lang === 'zh' ? `${unit.zh}<i>${unit.en}</i>` : unit.en}</h3>
    <ol>${unit.lessons.map(([n, title]) => `<li><span>${String(n).padStart(2, '0')}</span>${title}</li>`).join('')}</ol></div>`).join('')
  panel.innerHTML = `<p class="head"><b>${current} ${zone[lang]}</b>${zone.alt[lang]} · ${t.units(level.units.length)} · ${t.lessons(count(level))}</p><div class="units">${units}</div>`
}

function applyLanguage() {
  const t = TEXT[lang]
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'
  document.title = t.pageTitle
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t[node.dataset.t]
  for (const node of document.querySelectorAll('[data-img]')) node.src = `assets/img/${node.dataset.img}-${lang}.webp`
  for (const button of document.querySelectorAll('[data-lang]')) button.classList.toggle('on', button.dataset.lang === lang)
  renderLevels()
  renderPanel()
  island.dispatchEvent(new CustomEvent('island:set', { detail: { lang } }))
}

// 先淡出再换内容，等淡出的时长到了才动 DOM
function fadeSwap(node, change) {
  node.classList.add('swapping')
  setTimeout(() => { change(); requestAnimationFrame(() => node.classList.remove('swapping')) }, 180)
}

for (const button of document.querySelectorAll('[data-lang]')) {
  button.addEventListener('click', () => {
    if (button.dataset.lang === lang) return
    lang = button.dataset.lang
    localStorage.setItem('lang', lang)
    fadeSwap(page, applyLanguage)
  })
}

levelBar.addEventListener('click', event => {
  const button = event.target.closest('[data-level]')
  if (!button || button.dataset.level === current) return
  current = button.dataset.level
  renderLevels()
  fadeSwap(panel, renderPanel)
})

// 首屏 3D 岛的三组按钮：时间、季节、看哪一级。点名牌也算选了那一级
const island = document.getElementById('island')
function press(key, value) {
  for (const button of document.querySelectorAll(`.seg[data-key="${key}"] button`)) button.setAttribute('aria-pressed', String(button.dataset.v === value))
}
for (const seg of document.querySelectorAll('.seg')) {
  seg.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    press(seg.dataset.key, button.dataset.v)
    island.dispatchEvent(new CustomEvent('island:set', { detail: { [seg.dataset.key]: button.dataset.v } }))
  })
}
island.addEventListener('zone', event => {
  press('zone', event.detail)
  island.dispatchEvent(new CustomEvent('island:set', { detail: { zone: event.detail } }))
})
// 季节默认跟今天的日期走，和 App 一致；island.js 建好场景时读这个初值
const season = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][new Date().getMonth()]
press('season', season)
island.addEventListener('island:ready', event => { event.detail.season = season })

applyLanguage()
})()
