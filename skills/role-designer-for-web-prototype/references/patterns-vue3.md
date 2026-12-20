# Vue 3 global build + Composition API：寫法與樣板

本檔為使用 **Vue 3（global build，無 build step）** 模式的專屬指南：CDN 設定、硬規則、對應樣板。

> 設計理念（工作流程、設計原則、placeholder 哲學、變體探索、避開 AI 味）見主檔 [SKILL.md](../SKILL.md) —— 本檔只講「怎麼寫 Vue 3 程式碼」。

## 目錄

1. [CDN 版本鎖定](#cdn-版本鎖定)
2. [四條不可妥協的硬規則](#四條不可妥協的硬規則)
3. [元件註冊](#元件註冊)
4. [其他注意事項](#其他注意事項)
5. [樣板：裝置模擬外框](#樣板裝置模擬外框)
6. [樣板：Tweaks 面板](#樣板tweaks-面板)
7. [樣板：動畫時間軸 composable](#樣板動畫時間軸-composable)
8. [樣板：設計畫布](#樣板設計畫布)
9. [樣板：Dark Mode composable](#樣板dark-mode-composable)

---

## CDN 版本鎖定

使用**精確版本**的 `vue.global.js`（含 template compiler 的開發版）：

```html
<script src="https://unpkg.com/vue@3.5.13/dist/vue.global.js"></script>
```

⚠️ **版本選擇的關鍵差異**：

| 檔案 | 是否含 compiler | 是否開發版 | 用途 |
|---|---|---|---|
| `vue.global.js` ✅ | 含 | 開發版 | **設計原型首選** |
| `vue.global.prod.js` | 含 | 生產版 | 正式上線（缺 warning，不利除錯） |
| `vue.runtime.global.js` | **不含** | 開發版 | **不要用** —— 會編不了 template |
| `vue.esm-browser.js` | 含 | 開發版 | 走 ES modules `<script type="module">` 時用 |

**掛載範例**：

```html
<div id="app"></div>
<script>
  const { createApp, ref, computed, onMounted } = Vue;
  
  const App = {
    setup() {
      const message = ref('Hello Vue 3');
      return { message };
    },
    template: `<div>{{ message }}</div>`
  };
  
  createApp(App).mount('#app');
</script>
```

---

## 四條不可妥協的硬規則

### 1. 不能用 `<script setup>`

`<script setup>` 是 **compile-time 語法糖**，必須搭配 build tool（Vite／Webpack）。在 CDN + 無 build step 模式下**絕對無法使用** —— 改用 `setup()` option：

```js
// ❌ 錯誤（CDN 模式下會噴錯）
<script setup>
import { ref } from 'vue';
const count = ref(0);
</script>

// ✅ 正確：Composition API 透過 setup() option
const Counter = {
  setup() {
    const count = Vue.ref(0);
    return { count };
  },
  template: `<button @click="count++">{{ count }}</button>`
};
```

### 2. in-DOM template 的元件名要用 kebab-case

瀏覽器 HTML parser 會把所有標籤自動轉小寫，所以**在 in-DOM template（又稱頁內模板：以掛載點內既有之 HTML 作為模板者，不含 x-template）中引用元件必須用 kebab-case**；`template` 字串與 x-template 由 Vue 編譯器解析、不經 HTML parser，PascalCase 亦可解析（實測見下）。本技能之樣板一律寫 kebab-case，與頁內模板同一寫法、不混用：

```js
const PhoneFrame = { /* ... */ };

// ✅ template 字串中用 kebab-case
createApp({
  components: { PhoneFrame },
  template: `<phone-frame>content</phone-frame>`
}).mount('#app');

// template 字串中用 PascalCase 亦可解析（不經 HTML parser），樣板仍寫 kebab-case
// template: `<PhoneFrame>content</PhoneFrame>`

// ❌ 寫在頁面 HTML 內（掛載點之內）之頁內模板中用 PascalCase 會失效：標籤被轉成 <phoneframe>，Vue 找不到元件
// <div id="app"><PhoneFrame>content</PhoneFrame></div>
// ✅ 頁內模板改寫成 kebab-case
// <div id="app"><phone-frame>content</phone-frame></div>
```

> 實測（Chromium 159.0.8154.6 headless shell；Vue 3.5.13 與 3.5.46）：`template` 字串與 x-template 中，`<PhoneFrame>` 與 `<phone-frame>` 皆解析為已註冊之元件，`:myProp` 傳入 `props: ['myProp']` 得值；頁內模板中 `<PhoneFrame>` 變成未知標籤 `<phoneframe>`（Vue 警告 `Failed to resolve component: phoneframe`）、`:myProp` 變成屬性 `myprop`（prop 為空），`<phone-frame>` 與 `:my-prop` 則正常。

> **元件名避免相鄰大寫字母**：Vue 的 PascalCase→kebab-case 轉換規則是在「每個大寫字母前」插連字號（`/\B([A-Z])/g`），所以 `IPhoneFrame` 會變成 `<i-phone-frame>`（而非 `<iphone-frame>`），易踩雷；命名時避開相鄰大寫（用 `PhoneFrame` 而非 `IPhoneFrame`），kebab 標籤才直觀。

> **屬性綁定亦被轉小寫**：頁內模板（掛載點內之 HTML）先由瀏覽器 HTML parser 解析，`:viewBox`、`:preserveAspectRatio` 等駝峰之綁定屬性被轉成小寫（`:viewbox`），Vue 因而對 SVG 設下名為 `viewbox` 之屬性，SVG 不認、靜默失效（Vue 不警告、瀏覽器不報錯；典型錯誤形狀：長條圖之內容寬度超過 `svg` 之 `width`，`viewBox` 失效而不縮放，超出部分被切掉，畫面上看不出缺了什麼）。不帶 `:` 之靜態屬性不受影響。SVG 之駝峰屬性不可以駝峰名（如 `:viewBox`）在頁內模板綁定，三擇一：值固定者，改成不帶 `:` 之固定值；改用 `<script type="text/x-template">` 或 `template` 字串（由 Vue 編譯器解析，不經 HTML parser）；或以 `.camel` 修飾詞寫成 `:view-box.camel="…"`。實測（Chromium 159.0.8154.6 headless shell；Vue 3.5.13 與 3.5.46）：頁內模板之 `:viewBox` 使 `getAttribute('viewBox')` 為 `null`、`svg.viewBox.baseVal.width` 為 0；固定值、`.camel`、x-template、`template` 字串之 `svg.viewBox.baseVal.width` 皆為預期之 480。

> 如果走 `.vue` SFC（`vue3-sfc-loader`），則可以用 PascalCase —— 但 SFC 非本文件主場景；交使用者直接開啟者不用（依推論 `.vue` 檔在 `file://` 下載不進來，見主檔〈檔案管理〉）。

### 3. 跨 `<script>` 區塊共用元件必須掛到 `window`

行內 `<script type="module">` 區塊各自獨立，頂層宣告彼此看不到。一般 `<script>`（行內或 `src`）之間則共用同一個全域詞法範圍：兩處頂層同名的 `const`／`let`（含 `const { ref } = Vue` 這類解構）會使後執行的整段不執行（`Identifier … has already been declared`），故拆出的每個檔用 IIFE 包住。子檔以一般 `<script src="phone-frame.js"></script>` 載入（不要加 `type="module"`：加了在 `file://` 下載入不了，見主檔〈檔案管理〉）。兩種情形跨檔共用都掛到 `window`：

```js
// phone-frame.js：整檔包在 IIFE，結尾匯出
(function () {
  const PhoneFrame = { /* ... */ };
  window.PhoneFrame = PhoneFrame;
})();

// 在主檔
createApp({
  components: { PhoneFrame: window.PhoneFrame },
  template: `<phone-frame>...</phone-frame>`
}).mount('#app');
```

或一次註冊為全域元件：

```js
const app = createApp(RootComponent);
app.component('phone-frame', window.PhoneFrame);
app.component('tweaks-panel', window.TweaksPanel);
app.mount('#app');
```

### 4. 不要使用 `scrollIntoView`

在 iframe 嵌入的預覽環境中，`element.scrollIntoView()` 會干擾外層捲動。改用 `element.scrollTop = ...` 或 `window.scrollTo({...})`。

---

## 元件註冊

**兩種註冊方式，依情境選用**：

```js
// 全域註冊：整個 app 都能用（適合 TweaksPanel、ThemeProvider 這類貫穿元件）
const app = createApp(Root);
app.component('tweaks-panel', TweaksPanel);
app.mount('#app');

// 區域註冊：只在父元件內可用（適合只在特定頁面用的元件）
const Page = {
  components: { PhoneFrame },
  template: `<phone-frame>...</phone-frame>`
};
```

> **避免過度全域註冊**：全域元件無法 tree-shake，原型階段還好，但若專案會長期迭代，區域註冊較乾淨。

---

## 其他注意事項

- **`data` 一律用 function**：Vue3（含根元件）的 `data` **都必須是 function 回傳 object**——Vue3 已移除 object 形式，傳 object 會觸發警告且不生效；元件更須如此以避免多實例共用狀態。若用 Composition API 的 `setup()` 則無此問題。
- **template 字串可以用 ES template literal**：`template: \`<div>\${foo}</div>\`` —— 但**不要用 JS 字串插值做動態內容**，改用 Vue 的 `{{ }}` 與 `v-bind`，否則失去反應性。
- **避免命名衝突**：不要用 `styles` 當變數／屬性名（同 SKILL.md 主檔通用規則）。

---

## 樣板：裝置模擬外框

### iPhone 外框

```js
const PhoneFrame = {
  props: { title: { type: String, default: 'App' } },
  setup() {
    const containerStyle = {
      width: '390px',
      height: '844px',
      borderRadius: '48px',
      border: '12px solid #1a1a1a',
      overflow: 'hidden',
      position: 'relative',
      boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
      background: '#fff'
    };
    const statusBarStyle = {
      height: '54px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
      fontSize: '14px',
      fontWeight: 600
    };
    const notchStyle = {
      width: '126px',
      height: '34px',
      background: '#1a1a1a',
      borderRadius: '20px',
      position: 'absolute',
      left: '50%',
      transform: 'translateX(-50%)',
      top: '8px'
    };
    const contentStyle = { height: 'calc(100% - 54px)', overflow: 'auto' };
    const homeIndicatorStyle = {
      position: 'absolute',
      bottom: '8px',
      left: '50%',
      transform: 'translateX(-50%)',
      width: '134px',
      height: '5px',
      background: '#1a1a1a',
      borderRadius: '3px'
    };
    return { containerStyle, statusBarStyle, notchStyle, contentStyle, homeIndicatorStyle };
  },
  template: `
    <div :style="containerStyle">
      <div :style="statusBarStyle">
        <span>9:41</span>
        <div :style="notchStyle"></div>
        <span>⚡ 📶</span>
      </div>
      <div :style="contentStyle">
        <slot></slot>
      </div>
      <div :style="homeIndicatorStyle"></div>
    </div>
  `
};

window.PhoneFrame = PhoneFrame;
```

### 瀏覽器視窗外框

```js
const BrowserFrame = {
  props: {
    url: { type: String, default: 'https://example.com' },
    title: { type: String, default: 'Page' }
  },
  setup() {
    const wrapStyle = {
      borderRadius: '12px',
      overflow: 'hidden',
      boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
      border: '1px solid #e5e5e5'
    };
    const titleBarStyle = {
      background: '#f5f5f5',
      padding: '12px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      borderBottom: '1px solid #e5e5e5'
    };
    const dotsWrapStyle = { display: 'flex', gap: '8px' };
    const dotStyle = (color) => ({
      width: '12px', height: '12px', borderRadius: '50%', background: color
    });
    const urlBarStyle = {
      flex: 1,
      background: '#fff',
      borderRadius: '6px',
      padding: '6px 12px',
      fontSize: '13px',
      color: '#666',
      border: '1px solid #e0e0e0'
    };
    const contentStyle = { background: '#fff' };
    return { wrapStyle, titleBarStyle, dotsWrapStyle, dotStyle, urlBarStyle, contentStyle };
  },
  template: `
    <div :style="wrapStyle">
      <div :style="titleBarStyle">
        <div :style="dotsWrapStyle">
          <div :style="dotStyle('#ff5f57')"></div>
          <div :style="dotStyle('#febc2e')"></div>
          <div :style="dotStyle('#28c840')"></div>
        </div>
        <div :style="urlBarStyle">{{ url }}</div>
      </div>
      <div :style="contentStyle">
        <slot></slot>
      </div>
    </div>
  `
};

window.BrowserFrame = BrowserFrame;
```

---

## 樣板：Tweaks 面板

使用 `v-model:config` 實現雙向綁定：

```js
const TweaksPanel = {
  props: {
    config: { type: Object, required: true },
    visible: { type: Boolean, default: true }
  },
  emits: ['update:config'],
  setup(props, { emit }) {
    const panelStyle = {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      width: '280px',
      background: 'rgba(24, 24, 27, 0.95)',
      backdropFilter: 'blur(12px)',
      borderRadius: '12px',
      padding: '16px',
      color: '#fff',
      fontSize: '13px',
      zIndex: 9999,
      boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
      border: '1px solid rgba(255,255,255,0.1)'
    };
    const titleStyle = { fontWeight: 600, marginBottom: '12px', fontSize: '14px' };
    const itemStyle = { marginBottom: '12px' };
    const labelStyle = { display: 'block', marginBottom: '4px', opacity: 0.7 };
    const textInputStyle = {
      width: '100%',
      background: 'rgba(255,255,255,0.1)',
      border: '1px solid rgba(255,255,255,0.2)',
      borderRadius: '4px',
      padding: '4px 8px',
      color: '#fff'
    };

    const update = (key, value) => {
      emit('update:config', { ...props.config, [key]: value });
    };
    const typeOf = (v) => {
      if (typeof v === 'boolean') return 'boolean';
      if (typeof v === 'number') return 'number';
      if (typeof v === 'string' && v.startsWith('#')) return 'color';
      return 'text';
    };

    return { panelStyle, titleStyle, itemStyle, labelStyle, textInputStyle, update, typeOf };
  },
  template: `
    <div v-if="visible" :style="panelStyle">
      <div :style="titleStyle">Tweaks</div>
      <div v-for="(value, key) in config" :key="key" :style="itemStyle">
        <label :style="labelStyle">{{ key }}</label>
        <input v-if="typeOf(value) === 'boolean'" type="checkbox"
          :checked="value"
          @change="update(key, $event.target.checked)" />
        <input v-else-if="typeOf(value) === 'number'" type="range"
          min="0" max="100"
          :value="value"
          @input="update(key, Number($event.target.value))"
          style="width: 100%" />
        <input v-else-if="typeOf(value) === 'color'" type="color"
          :value="value"
          @input="update(key, $event.target.value)" />
        <input v-else type="text"
          :value="value"
          @input="update(key, $event.target.value)"
          :style="textInputStyle" />
      </div>
    </div>
  `
};

window.TweaksPanel = TweaksPanel;
```

使用方式：

```js
const App = {
  components: { TweaksPanel: window.TweaksPanel },
  setup() {
    const config = Vue.ref({
      primary: '#1d1f20',   // 預設值用 Step 3 宣告的色
      dark: false,
      scale: 50
    });
    return { config };
  },
  template: `
    <tweaks-panel v-model:config="config" />
  `
};
```

---

## 樣板：動畫時間軸 composable

```js
function useTime(duration = 5000) {
  const { ref, onMounted, onUnmounted, watch } = Vue;
  const time = ref(0);
  const playing = ref(true);
  let frameId = null;
  let startTime = null;

  const tick = (timestamp) => {
    if (!startTime) startTime = timestamp;
    const elapsed = (timestamp - startTime) % duration;
    time.value = elapsed / duration; // 0 到 1
    frameId = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frameId) return;
    startTime = null;
    frameId = requestAnimationFrame(tick);
  };
  const stop = () => {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = null;
  };

  onMounted(() => { if (playing.value) start(); });
  onUnmounted(stop);
  watch(playing, (v) => { v ? start() : stop(); });

  return { time, playing };
}

const Easing = {
  linear: t => t,
  easeInOut: t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  easeOut: t => 1 - Math.pow(1 - t, 3),
  easeIn: t => t * t * t,
  spring: t => 1 - Math.pow(Math.E, -6 * t) * Math.cos(8 * t)
};

const interpolate = (t, from, to, easing = Easing.easeInOut) => {
  const progress = easing(Math.max(0, Math.min(1, t)));
  return from + (to - from) * progress;
};

window.useTime = useTime;
window.Easing = Easing;
window.interpolate = interpolate;
```

使用範例（注意 `time` 是 ref，template 中自動解包，在 computed 中要用 `.value`）：

```js
const Demo = {
  setup() {
    const { time } = window.useTime(3000);
    const opacity = Vue.computed(() => window.interpolate(time.value, 0, 1));
    const x = Vue.computed(() => window.interpolate(time.value, -100, 0, window.Easing.spring));
    const boxStyle = Vue.computed(() => ({
      opacity: opacity.value,
      transform: `translateX(${x.value}px)`
    }));
    return { boxStyle };
  },
  template: `<div :style="boxStyle">Hello</div>`
};
```

---

## 樣板：設計畫布

```js
const DesignCanvas = {
  props: {
    options: { type: Array, required: true },
    columns: { type: Number, default: 3 }
  },
  setup(props) {
    const letterOf = (i) => String.fromCharCode(65 + i);
    const wrapStyle = Vue.computed(() => ({
      display: 'grid',
      gridTemplateColumns: `repeat(${props.columns}, 1fr)`,
      gap: '24px',
      padding: '40px',
      background: '#f8f9fa',
      minHeight: '100vh'
    }));
    const cardStyle = {
      background: '#fff',
      borderRadius: '12px',
      overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
    };
    const cardHeaderStyle = {
      padding: '12px 16px',
      borderBottom: '1px solid #eee',
      fontSize: '13px',
      fontWeight: 600,
      color: '#666'
    };
    const cardBodyStyle = { padding: '16px' };
    return { letterOf, wrapStyle, cardStyle, cardHeaderStyle, cardBodyStyle };
  },
  template: `
    <div :style="wrapStyle">
      <div v-for="(option, i) in options" :key="i" :style="cardStyle">
        <div :style="cardHeaderStyle">
          Option {{ letterOf(i) }}: {{ option.label }}
        </div>
        <div :style="cardBodyStyle">
          <component v-if="typeof option.content === 'object'" :is="option.content" />
          <template v-else>{{ option.content }}</template>
        </div>
      </div>
    </div>
  `
};

window.DesignCanvas = DesignCanvas;
```

---

## 樣板：Dark Mode composable

以 `provide` / `inject` + `prefers-color-scheme` 實作：

```js
const ThemeKey = Symbol('theme');

function provideTheme() {
  const { ref, computed, provide } = Vue;
  const dark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches);
  // 色值僅示範結構：實作時換成 Step 3 宣告的 token（取色程序見 patterns-advanced.md），不要照抄。
  // primary 預設近黑（暗色時反白）；強調色只放在資料與一個動作上。
  const theme = computed(() => dark.value ? {
    bg: '#0a0a0b',
    surface: '#18181b',
    border: '#27272a',
    text: '#fafafa',
    textMuted: '#a1a1aa',
    primary: '#ffffff',
    primaryInk: '#111111'
  } : {
    bg: '#ffffff',
    surface: '#f4f4f5',
    border: '#e4e4e7',
    text: '#18181b',
    textMuted: '#71717a',
    primary: '#1d1f20',
    primaryInk: '#ffffff'
  });
  const setDark = (v) => { dark.value = v; };
  const ctx = { theme, dark, setDark };
  provide(ThemeKey, ctx);
  return ctx;
}

function useTheme() {
  return Vue.inject(ThemeKey);
}

window.provideTheme = provideTheme;
window.useTheme = useTheme;
window.ThemeKey = ThemeKey;
```

使用方式：

```js
const App = {
  setup() {
    const { theme, dark, setDark } = window.provideTheme();
    const rootStyle = Vue.computed(() => ({
      background: theme.value.bg,
      color: theme.value.text,
      minHeight: '100vh'
    }));
    return { rootStyle, dark, setDark };
  },
  template: `
    <div :style="rootStyle">
      <button @click="setDark(!dark)">Toggle</button>
      <child-component />
    </div>
  `
};

// 子元件透過 useTheme() 讀取：
const ChildComponent = {
  setup() {
    const { theme } = window.useTheme();
    return { theme };
  },
  template: `<div :style="{ color: theme.primary }">themed</div>`
};
```
