const config = window.AI_CONFIG;

if (!config) {
  throw new Error("AI_CONFIGが設定されていません。");
}


/* =========================================================
   MathJax設定
========================================================= */

window.MathJax = {

  tex: {

    inlineMath: [
      ["\\(", "\\)"],
      ["$", "$"]
    ],

    displayMath: [
      ["\\[", "\\]"],
      ["$$", "$$"]
    ]

  },

  options: {

    skipHtmlTags: [
      "script",
      "noscript",
      "style",
      "textarea",
      "pre",
      "code"
    ]

  },

  startup: {

    typeset: false

  }

};


let mathJaxReady = false;
let mathJaxLoading = null;


/* =========================================================
   MathJax読み込み
========================================================= */

function loadMathJax(){

  if(
    window.MathJax &&
    typeof window.MathJax.typesetPromise ===
      "function"
  ){

    mathJaxReady = true;

    return Promise.resolve();

  }


  if(mathJaxLoading){

    return mathJaxLoading;

  }


  mathJaxLoading =
    new Promise(
      (resolve,reject)=>{

        const script =
          document.createElement(
            "script"
          );

        script.src =
          "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js";

        script.async = true;


        script.onload = async ()=>{
          try {
            if (window.MathJax?.startup?.promise) await window.MathJax.startup.promise;
            if (typeof window.MathJax?.typesetPromise !== "function") throw new Error("MathJax初期化失敗");
            mathJaxReady = true;
            resolve();
          } catch(error) {
            mathJaxLoading = null;
            reject(error);
          }
        };


        script.onerror = ()=>{

          console.error(
            "MathJaxの読み込みに失敗しました。"
          );

          reject(
            new Error(
              "MathJaxの読み込みに失敗しました。"
            )
          );

        };


        document.head.appendChild(
          script
        );

      }
    );


  return mathJaxLoading;

}


/* =========================================================
   セッション状態
========================================================= */

let learningState =
  "hint";

let messages =
  [];

let answerIds =
  [];

let imageData =
  null;

let lastImageData =
  null;

let waiting =
  false;


/* =========================================================
   CHAT UI
========================================================= */

document
  .getElementById("app")
  .innerHTML = `

<style>

*{
  box-sizing:border-box;
  -webkit-tap-highlight-color:transparent;
}

html,
body{
  margin:0;
  padding:0;

  width:100%;
  height:100%;

  overflow:hidden;

  font-family:
    -apple-system,
    BlinkMacSystemFont,
    "Noto Sans JP",
    "Yu Gothic",
    sans-serif;

  background:#f7f7f8;
  color:#222;
}

button,
textarea{
  font:inherit;
}

button{
  cursor:pointer;
}


/* =========================================================
   CHAT
========================================================= */

.chat{

  width:100%;
  height:100dvh;

  display:flex;
  flex-direction:column;

  background:#f7f7f8;

}


/* =========================================================
   HEADER
========================================================= */

.header{

  height:64px;
  min-height:64px;

  flex:none;

  display:flex;
  align-items:center;

  padding:8px 12px;

  background:#fff;

  border-bottom:1px solid #e5e5e5;

  z-index:10;

}

.back{

  width:42px;
  height:42px;

  flex:none;

  border:0;

  background:transparent;

  font-size:24px;

}

.header-info{

  min-width:0;

  margin-left:5px;

}

.title{

  font-size:16px;

  font-weight:700;

}

.subtitle{

  margin-top:2px;

  font-size:12px;

  color:#777;

  white-space:nowrap;

  overflow:hidden;

  text-overflow:ellipsis;

}


/* =========================================================
   PHOTO
========================================================= */

.attach-area{

  flex:none;

  padding:11px;

  background:#fff;

  border-bottom:1px solid #e5e5e5;

}

.attach-inner{

  width:min(760px,100%);

  margin:auto;

}

.attach-buttons{

  display:flex;

  gap:8px;

}

.attach-button{

  flex:1;

  height:43px;

  border:1px solid #ddd;

  border-radius:11px;

  background:#fff;

  font-size:14px;

}

.attach-button:active{

  background:#f1f1f1;

}

.preview{

  display:none;

  margin-bottom:9px;

}

.preview.show{

  display:block;

}

.preview img{

  display:block;

  max-width:100%;

  max-height:180px;

  border-radius:12px;

  border:1px solid #ddd;

}

.remove{

  margin-top:6px;

  border:0;

  border-radius:8px;

  padding:7px 10px;

  background:#eee;

  font-size:12px;

}


/* =========================================================
   CHAT SCROLL
========================================================= */

.body{

  flex:1;

  min-height:0;

  height:0;

  overflow-y:scroll;

  overflow-x:hidden;

  padding:
    16px
    10px
    170px;

  -webkit-overflow-scrolling:touch;

  overscroll-behavior-y:contain;

  scroll-behavior:smooth;

}

.messages{

  width:min(760px,100%);

  margin:0 auto;

  display:flex;

  flex-direction:column;

}


/* =========================================================
   MESSAGE
========================================================= */

.message{

  display:flex;

  flex:none;

  margin:9px 0;

}

.message.user{

  justify-content:flex-end;

}

.message.ai{

  justify-content:flex-start;

}

.bubble{

  max-width:88%;

  padding:12px 15px;

  border-radius:17px;

  line-height:1.7;

  white-space:pre-wrap;

  word-break:break-word;

  font-size:15px;

  overflow-wrap:anywhere;

}

.user .bubble{

  background:#222;

  color:#fff;

  border-bottom-right-radius:5px;

}

.ai .bubble{

  background:#fff;

  color:#222;

  border:1px solid #e4e4e4;

  border-bottom-left-radius:5px;

}


/* =========================================================
   数式
========================================================= */

.ai .bubble mjx-container{

  max-width:100%;

}

.ai .bubble mjx-container[display="true"]{

  overflow-x:auto;

  overflow-y:hidden;

  max-width:100%;

  padding:4px 0;

}

.ai .bubble mjx-container{

  font-size:105%;

}


/* =========================================================
   THINKING
========================================================= */

.typing{

  height:42px;

  min-width:58px;

  display:flex;

  align-items:center;

  justify-content:center;

  gap:6px;

}

.dot{

  width:8px;

  height:8px;

  border-radius:50%;

  background:#777;

  animation:powa 1.1s infinite ease-in-out;

}

.dot:nth-child(2){

  animation-delay:.15s;

}

.dot:nth-child(3){

  animation-delay:.30s;

}

@keyframes powa{

  0%,
  70%,
  100%{

    transform:scale(.6);

    opacity:.35;

  }

  35%{

    transform:scale(1.5);

    opacity:1;

  }

}


/* =========================================================
   INPUT
========================================================= */

.composer{

  position:fixed;

  left:0;
  right:0;
  bottom:0;

  z-index:20;

  padding:
    9px
    10px
    calc(9px + env(safe-area-inset-bottom));

  background:rgba(255,255,255,.97);

  border-top:1px solid #ddd;

}

.composer-inner{

  width:min(760px,100%);

  margin:auto;

  display:flex;

  gap:8px;

  align-items:flex-end;

}


.math-tools{width:min(760px,100%);margin:0 auto 9px}
.math-toggle{display:flex;align-items:center;gap:8px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;padding:9px 13px;font-size:14px;font-weight:600;color:#1e293b}
.math-toggle:disabled{opacity:.55}
.math-panel{display:none;margin-top:8px;padding:12px;border:1px solid #cbd5e1;border-radius:13px;background:#f8fafc;box-shadow:0 2px 8px rgba(15,23,42,.06)}
.math-panel.open{display:block}
.math-field-label{display:block;margin:0 0 6px;color:#334155;font-size:12px;font-weight:600}
#mathField{display:block;box-sizing:border-box;width:100%;min-height:64px;padding:12px 14px;border:2px solid #94a3b8;border-radius:10px;background:#fff;color:#111827;font-size:25px;line-height:1.6;--selection-background-color:#bfdbfe;--contains-highlight-background-color:#eff6ff}
#mathField:focus-within{border-color:#2563eb;outline:2px solid rgba(37,99,235,.13)}
#mathField::part(container){min-height:38px}
.math-key-title{margin:11px 0 6px;color:#475569;font-size:12px;font-weight:700}
.math-key-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px;margin-top:8px}
.math-key{min-width:0;min-height:42px;padding:7px 5px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#1e293b;font-size:14px;font-weight:600;white-space:normal}
.math-key:active{background:#dbeafe;border-color:#60a5fa}
.math-key:disabled{opacity:.45}
.math-insert{margin-top:10px;padding:10px 15px;border:0;border-radius:9px;background:#2563eb;color:#fff;font-size:14px;font-weight:600}
.math-note{margin:7px 0 0;color:#64748b;font-size:12px;line-height:1.5}
@media(max-width:600px){.math-panel{padding:9px}.math-key-row{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.math-key{min-height:40px;font-size:13px}#mathField{min-height:60px;font-size:23px}}
.crop-hint{margin:-5px 0 10px;color:#666;font-size:12px;line-height:1.5}

#input{

  flex:1;

  min-height:47px;

  max-height:140px;

  resize:none;

  border:1px solid #ccc;

  border-radius:14px;

  padding:11px 13px;

  outline:none;

  background:#fff;

  color:#222;

  line-height:1.5;

}

#input:focus{

  border-color:#999;

}

#send{

  width:64px;

  height:47px;

  flex:none;

  border:0;

  border-radius:14px;

  background:#222;

  color:#fff;

  font-weight:600;

}

#send:disabled{

  opacity:.45;

}


/* =========================================================
   CROP
========================================================= */

#cropModal{

  display:none;

  position:fixed;

  inset:0;

  z-index:100;

  background:rgba(0,0,0,.75);

  align-items:center;

  justify-content:center;

  padding:14px;

}

#cropModal.show{

  display:flex;

}

.crop-box{

  width:min(720px,100%);

  background:#fff;

  border-radius:18px;

  padding:15px;

}

.crop-title{

  margin:0 0 12px;

  font-size:18px;

}

.crop-stage{

  height:min(65dvh,540px);

  background:#111;

  border-radius:12px;

  overflow:hidden;

  display:flex;

  align-items:center;

  justify-content:center;

}

#cropCanvas{

  max-width:100%;

  max-height:100%;

  touch-action:none;

}

.crop-buttons{

  display:flex;

  justify-content:flex-end;

  gap:8px;

  margin-top:12px;

}

.crop-buttons button{

  border:0;

  border-radius:10px;

  padding:11px 14px;

}

.crop-cancel{

  background:#eee;

}

.crop-use{

  background:#222;

  color:#fff;

}


/* =========================================================
   MOBILE
========================================================= */

@media(max-width:600px){

  .bubble{

    max-width:92%;

  }

  .body{

    padding-left:8px;

    padding-right:8px;

  }

}

</style>


<section class="chat">


<header class="header">

  <button
    class="back"
    id="back"
    type="button"
  >
    ←
  </button>


  <div class="header-info">

    <div class="title">
      AI学習チャット
    </div>

    <div class="subtitle">

      ${
        config.mode === "question"
          ? "質問"
          : "添削"
      }

      ・

      ${config.subjectName}

    </div>

  </div>

</header>


<!-- =====================================================
     PHOTO
===================================================== -->

<div class="attach-area">

  <div class="attach-inner">


    <div
      class="preview"
      id="preview"
    >

      <img
        id="previewImage"
        alt="添付画像"
      >


      <button
        class="remove"
        id="remove"
        type="button"
      >
        写真を外す
      </button>

    </div>


    <div class="attach-buttons">

      <button
        class="attach-button"
        id="camera"
        type="button"
      >
        写真を撮る
      </button>


      <button
        class="attach-button"
        id="select"
        type="button"
      >
        写真を選択
      </button>


      <input
        id="cameraInput"
        type="file"
        accept="image/*"
        capture="environment"
        hidden
      >


      <input
        id="fileInput"
        type="file"
        accept="image/*"
        hidden
      >

    </div>

  </div>

</div>


<!-- =====================================================
     CHAT
===================================================== -->

<div
  class="body"
  id="body"
>

  <div
    class="messages"
    id="messages"
  >

    <div class="message ai">

      <div class="bubble">
        問題や質問を送ってね。
      </div>

    </div>

  </div>

</div>


<!-- =====================================================
     INPUT
===================================================== -->

<div class="composer">

  <div class="math-tools" id="mathTools" style="display:none">
    <button class="math-toggle" id="mathToggle" type="button" aria-expanded="false">数式を入力する</button>
    <div class="math-panel" id="mathPanel">
      <label class="math-field-label" for="mathField">数式の入力・確認（数式はここに正しく表示されます）</label>
      <math-field id="mathField" virtual-keyboard-mode="manual" aria-label="数式入力欄" placeholder="ここに数式を入力"></math-field>
      <div class="math-key-row" id="mathKeys">
        <button class="math-key" type="button" data-latex="\\frac{#@}{#?}">分数</button>
        <button class="math-key" type="button" data-latex="\\sqrt{#@}">平方根 √</button>
        <button class="math-key" type="button" data-latex="^{#?}">x²</button>
        <button class="math-key" type="button" data-latex="_{#?}">x₁</button>
        <button class="math-key" type="button" data-latex="\\pi">π</button>
        <button class="math-key" type="button" data-latex="\\theta">θ</button>
        <button class="math-key" type="button" data-latex="\\times">×</button>
        <button class="math-key" type="button" data-latex="\\div">÷</button>
        <button class="math-key" type="button" data-latex="\\leq">≤</button>
        <button class="math-key" type="button" data-latex="\\geq">≥</button>
        <button class="math-key" type="button" data-latex="\\neq">≠</button>
        <button class="math-key" type="button" data-latex="\\left(#@\\right)">（ ）</button>
        <button class="math-key" type="button" data-latex="+">＋</button>
        <button class="math-key" type="button" data-latex="-">－</button>
        <button class="math-key" type="button" data-latex="=">＝</button>
        <button class="math-key" type="button" data-latex="0">0</button>
        <button class="math-key" type="button" data-latex="1">1</button>
        <button class="math-key" type="button" data-latex="2">2</button>
        <button class="math-key" type="button" data-latex="3">3</button>
        <button class="math-key" type="button" data-latex="4">4</button>
        <button class="math-key" type="button" data-latex="5">5</button>
        <button class="math-key" type="button" data-latex="6">6</button>
        <button class="math-key" type="button" data-latex="7">7</button>
        <button class="math-key" type="button" data-latex="8">8</button>
        <button class="math-key" type="button" data-latex="9">9</button>
        <button class="math-key" type="button" data-latex="x">x</button>
        <button class="math-key" type="button" data-latex="y">y</button>
        <button class="math-key" type="button" data-latex="\\infty">∞</button>
      </div>
      <button class="math-insert" id="mathInsert" type="button">数式を本文に追加</button>
      <p class="math-note">ボタンを押すと数式の形が入ります。英語の数式命令ではなく、分数・平方根などの形で表示されます。</p>
    </div>
  </div>

  <div class="composer-inner">

    <textarea
      id="input"
      rows="2"
      placeholder="質問を入力…"
    ></textarea>


    <button
      id="send"
      type="button"
    >
      送信
    </button>

  </div>

</div>


</section>


<!-- =====================================================
     CROP
===================================================== -->

<div
  id="cropModal"
>

  <div class="crop-box">

    <h2 class="crop-title">
      写真を切り取る
    </h2>
    <p class="crop-hint">枠の内側をドラッグすると移動、四隅の白い丸をドラッグするとサイズ変更できます。枠の外からドラッグすると範囲を新しく選び直せます。</p>


    <div class="crop-stage">

      <canvas
        id="cropCanvas"
      ></canvas>

    </div>


    <div class="crop-buttons">

      <button
        class="crop-cancel"
        id="cropCancel"
        type="button"
      >
        キャンセル
      </button>


      <button
        class="crop-use"
        id="cropUse"
        type="button"
      >
        この範囲を使う
      </button>

    </div>

  </div>

</div>
`;


/* =========================================================
   ELEMENTS
========================================================= */

const input =
  document.getElementById(
    "input"
  );

const send =
  document.getElementById(
    "send"
  );

const body =
  document.getElementById(
    "body"
  );

const messagesElement =
  document.getElementById(
    "messages"
  );

const preview =
  document.getElementById(
    "preview"
  );

const previewImage =
  document.getElementById(
    "previewImage"
  );

const cameraInput =
  document.getElementById(
    "cameraInput"
  );

const fileInput =
  document.getElementById(
    "fileInput"
  );

const cropModal =
  document.getElementById(
    "cropModal"
  );

const cropCanvas =
  document.getElementById(
    "cropCanvas"
  );

const mathTools = document.getElementById("mathTools");
const mathToggle = document.getElementById("mathToggle");
const mathPanel = document.getElementById("mathPanel");
const mathField = document.getElementById("mathField");

if(config.subject === "math"){
  mathTools.style.display = "block";
  mathToggle.disabled = true;
  document.getElementById("mathInsert").disabled = true;
  document.querySelectorAll("#mathKeys .math-key").forEach(button=>button.disabled=true);
  const mathLiveScript = document.createElement("script");
  mathLiveScript.src = "https://cdn.jsdelivr.net/npm/mathlive@0.111.4";
  mathLiveScript.async = true;
  mathLiveScript.onload = async () => {
    try {
      await customElements.whenDefined("math-field");
      if(typeof mathField.getValue!=="function" || typeof mathField.insert!=="function") throw new Error("math-field unavailable");
      mathToggle.disabled=false;
      document.getElementById("mathInsert").disabled=false;
      document.querySelectorAll("#mathKeys .math-key").forEach(button=>button.disabled=false);
      if(window.mathVirtualKeyboard) window.mathVirtualKeyboard.layouts=["numeric","symbols","greek"];
    } catch(error) {
      const note=document.querySelector(".math-note");
      if(note) note.textContent="数式入力を初期化できませんでした。ページを再読み込みしてください。";
      console.error(error);
    }
  };
  mathLiveScript.onerror = () => {
    const note = document.querySelector(".math-note");
    if(note) note.textContent = "数式入力を読み込めませんでした。ページを再読み込みしてください。";
  };
  document.head.appendChild(mathLiveScript);

  // 数学画面では入力パネルを最初から表示し、利用者が見失わないようにする。
  mathPanel.classList.add("open");
  mathToggle.setAttribute("aria-expanded","true");
  mathToggle.textContent="数式入力を閉じる";
  mathToggle.addEventListener("click",()=>{
    const open=mathPanel.classList.toggle("open");
    mathToggle.setAttribute("aria-expanded",String(open));
    mathToggle.textContent=open?"数式入力を閉じる":"数式を入力する";
    if(open) mathField.focus();
  });

  document.getElementById("mathKeys").addEventListener("click",event=>{
    const button = event.target.closest("[data-latex]");
    if(!button || typeof mathField.insert !== "function") return;
    mathField.focus();
    mathField.insert(button.dataset.latex);
  });

  document.getElementById("mathInsert").addEventListener("click",()=>{
    const latex = typeof mathField.getValue === "function" ? mathField.getValue("latex") : mathField.value;
    if(!latex) return;
    const token = "\\(" + latex + "\\)";
    input.value = [input.value.trim(),token].filter(Boolean).join(" ");
    mathField.setValue("");
    input.focus();
  });
}


/* =========================================================
   MathJax準備
========================================================= */

loadMathJax()
  .catch(
    error =>
      console.error(
        error
      )
  );


/* =========================================================
   強制スクロール
========================================================= */

function forceScrollBottom(){

  /*
   * 即時。
   */

  body.scrollTop =
    body.scrollHeight;


  /*
   * scrollTo。
   */

  body.scrollTo({

    top:
      body.scrollHeight,

    behavior:
      "smooth"

  });


  /*
   * レイアウト後。
   */

  requestAnimationFrame(
    () => {

      body.scrollTop =
        body.scrollHeight;

    }
  );


  /*
   * 高さ変更後。
   */

  setTimeout(
    () => {

      body.scrollTop =
        body.scrollHeight;

    },
    50
  );


  setTimeout(
    () => {

      body.scrollTop =
        body.scrollHeight;

    },
    150
  );


  setTimeout(
    () => {

      body.scrollTop =
        body.scrollHeight;

    },
    350
  );


  setTimeout(
    () => {

      body.scrollTop =
        body.scrollHeight;

    },
    700
  );

}


/* =========================================================
   MathJaxで数式を表示
========================================================= */

function normalizeMathOutput(source){
  let text=String(source ?? "");
  // AIが「sqrt(25)」と返した場合も、正しい平方根表示に変換する。
  text=text.replace(/\bsqrt\s*\(\s*([^()\n]+?)\s*\)/gi,(_,v)=>"\\(\\sqrt{" + v.trim() + "}\\)");
  text=text.replace(/√\s*([0-9]+(?:\.[0-9]+)?)/g,(_,v)=>"\\(\\sqrt{" + v + "}\\)");
  // デリミタなしの代表的なLaTeX式を数式として囲む。
  text=text.replace(/(^|[：:、。]\s*)(\\(?:sqrt|frac|dfrac|tfrac)\s*\{[^{}]+\}(?:\s*\{[^{}]+\})?)/gm,
    (_,p,f)=>p+"\\("+f+"\\)");
  return text;
}

async function typesetMessage(element){
  if(!element) return;
  try{
    await loadMathJax();
    await window.MathJax.typesetPromise([element]);
  }catch(error){
    console.error("MathJax typeset error:",error);
    element.textContent=element.textContent
      .replace(/\\(?:sqrt|frac|dfrac|tfrac|mathrm|text)\b/g,"数式")
      .replace(/\bsqrt\s*\(/gi,"平方根（")
      .replace(/\bfrac\b/gi,"分数");
    element.setAttribute("data-math-render-error","true");
  }
}

/* =========================================================
   MESSAGE
========================================================= */

function addMessage(
  text,
  type
){

  const row =
    document.createElement(
      "div"
    );

  row.className =
    "message " +
    type;


  const bubble =
    document.createElement(
      "div"
    );

  bubble.className =
    "bubble";


  /*
   * HTMLとして実行しない。
   *
   * 数式だけMathJaxが処理する。
   */

  bubble.textContent =
    normalizeMathOutput(text);


  row.appendChild(
    bubble
  );


  messagesElement.appendChild(
    row
  );


  forceScrollBottom();


  /*
   * MathJax変換。
   */

  typesetMessage(
    bubble
  )
  .then(
    () => {

      forceScrollBottom();

    }
  );


  return row;

}


function addAI(
  text
){

  return addMessage(
    text,
    "ai"
  );

}


function addUser(
  text
){

  return addMessage(
    text,
    "user"
  );

}


/* =========================================================
   THINKING
========================================================= */

function showThinking(){

  const row =
    document.createElement(
      "div"
    );

  row.className =
    "message ai";


  const bubble =
    document.createElement(
      "div"
    );

  bubble.className =
    "bubble typing";


  for(
    let i = 0;
    i < 3;
    i++
  ){

    const dot =
      document.createElement(
        "span"
      );


    dot.className =
      "dot";


    bubble.appendChild(
      dot
    );

  }


  row.appendChild(
    bubble
  );


  messagesElement.appendChild(
    row
  );


  forceScrollBottom();


  return row;

}


/* =========================================================
   BACK
========================================================= */

document
  .getElementById(
    "back"
  )
  .onclick = () => {

    location.href =
      config.mode === "question"
        ? "/question.html"
        : "/correction.html";

  };


/* =========================================================
   PHOTO
========================================================= */

document
  .getElementById(
    "camera"
  )
  .onclick = () => {

    cameraInput.click();

  };


document
  .getElementById(
    "select"
  )
  .onclick = () => {

    fileInput.click();

  };


cameraInput.onchange =
  event => {

    handleFile(
      event.target.files[0]
    );

  };


fileInput.onchange =
  event => {

    handleFile(
      event.target.files[0]
    );

  };


let cropImage =
  new Image();

let cropSource =
  null;

let cropRect =
  null;

let dragging =
  false;

let dragStart =
  null;


/* =========================================================
   FILE
========================================================= */

function handleFile(
  file
){

  if(!file){
    return;
  }


  if(
    !file.type.startsWith(
      "image/"
    )
  ){

    alert(
      "画像を選択してください。"
    );

    return;

  }


  const reader =
    new FileReader();


  reader.onload =
    () => {

      cropSource =
        reader.result;


      cropImage =
        new Image();


      cropImage.onload =
        () => {

          openCrop();

        };


      cropImage.src =
        cropSource;

    };


  reader.readAsDataURL(
    file
  );

}


/* =========================================================
   CROP
========================================================= */

function openCrop(){

  cropModal.classList.add(
    "show"
  );


  setupCrop();

}


function setupCrop(){

  const maxWidth =
    Math.min(
      window.innerWidth - 40,
      680
    );


  const maxHeight =
    Math.min(
      window.innerHeight * 0.62,
      520
    );


  const ratio =
    cropImage.naturalWidth /
    cropImage.naturalHeight;


  let width =
    maxWidth;


  let height =
    width / ratio;


  if(
    height > maxHeight
  ){

    height =
      maxHeight;


    width =
      height * ratio;

  }


  cropCanvas.width =
    Math.round(
      width
    );


  cropCanvas.height =
    Math.round(
      height
    );


  cropRect = {

    x:
      width * 0.08,

    y:
      height * 0.08,

    width:
      width * 0.84,

    height:
      height * 0.84

  };


  drawCrop();

}


/* =========================================================
   DRAW
========================================================= */

function drawCrop(){

  const ctx =
    cropCanvas.getContext(
      "2d"
    );


  const width =
    cropCanvas.width;


  const height =
    cropCanvas.height;


  ctx.clearRect(
    0,
    0,
    width,
    height
  );


  ctx.drawImage(
    cropImage,
    0,
    0,
    width,
    height
  );


  ctx.fillStyle =
    "rgba(0,0,0,.48)";


  ctx.beginPath();


  ctx.rect(
    0,
    0,
    width,
    height
  );


  ctx.rect(
    cropRect.x,
    cropRect.y,
    cropRect.width,
    cropRect.height
  );


  ctx.fill(
    "evenodd"
  );


  ctx.strokeStyle =
    "#fff";


  ctx.lineWidth =
    2;


  ctx.strokeRect(
    cropRect.x,
    cropRect.y,
    cropRect.width,
    cropRect.height
  );
  const handlePoints=[[cropRect.x,cropRect.y],[cropRect.x+cropRect.width,cropRect.y],
    [cropRect.x,cropRect.y+cropRect.height],[cropRect.x+cropRect.width,cropRect.y+cropRect.height]];
  ctx.fillStyle="#fff";ctx.strokeStyle="#2563eb";ctx.lineWidth=2;
  for(const [x,y] of handlePoints){ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke();}

}


/* =========================================================
   POINTER
========================================================= */

function pointerPosition(
  event
){

  const rect =
    cropCanvas.getBoundingClientRect();


  const scaleX =
    cropCanvas.width /
    rect.width;


  const scaleY =
    cropCanvas.height /
    rect.height;


  return {

    x:
      (
        event.clientX -
        rect.left
      ) *
      scaleX,

    y:
      (
        event.clientY -
        rect.top
      ) *
      scaleY

  };

}


let cropInteraction = null;

function cropHandleAt(point){
  const handles=[["nw",cropRect.x,cropRect.y],["ne",cropRect.x+cropRect.width,cropRect.y],
    ["sw",cropRect.x,cropRect.y+cropRect.height],["se",cropRect.x+cropRect.width,cropRect.y+cropRect.height]];
  for(const [name,x,y] of handles) if(Math.hypot(point.x-x,point.y-y)<=18) return name;
  return null;
}
function clampCropRect(rect){
  rect.x=Math.max(0,Math.min(cropCanvas.width-24,rect.x));
  rect.y=Math.max(0,Math.min(cropCanvas.height-24,rect.y));
  rect.width=Math.max(24,Math.min(cropCanvas.width-rect.x,rect.width));
  rect.height=Math.max(24,Math.min(cropCanvas.height-rect.y,rect.height));
  return rect;
}
cropCanvas.addEventListener("pointerdown",event=>{
  if(!cropRect) return;
  const point=pointerPosition(event), handle=cropHandleAt(point);
  const inside=point.x>=cropRect.x&&point.x<=cropRect.x+cropRect.width&&point.y>=cropRect.y&&point.y<=cropRect.y+cropRect.height;
  if(handle) cropInteraction={mode:"resize",handle,start:point,rect:{...cropRect}};
  else if(inside) cropInteraction={mode:"move",start:point,rect:{...cropRect}};
  else {cropInteraction={mode:"draw",start:point,rect:{...cropRect}};cropRect={x:point.x,y:point.y,width:24,height:24};}
  cropCanvas.setPointerCapture(event.pointerId);drawCrop();
});
cropCanvas.addEventListener("pointermove",event=>{
  if(!cropInteraction) return;
  const point=pointerPosition(event),dx=point.x-cropInteraction.start.x,dy=point.y-cropInteraction.start.y,base=cropInteraction.rect;
  if(cropInteraction.mode==="move"){
    cropRect={x:Math.max(0,Math.min(cropCanvas.width-base.width,base.x+dx)),y:Math.max(0,Math.min(cropCanvas.height-base.height,base.y+dy)),width:base.width,height:base.height};
  }else if(cropInteraction.mode==="draw"){
    const sx=cropInteraction.start.x,sy=cropInteraction.start.y;
    const ex=Math.max(0,Math.min(cropCanvas.width,point.x)),ey=Math.max(0,Math.min(cropCanvas.height,point.y));
    cropRect={x:Math.min(sx,ex),y:Math.min(sy,ey),width:Math.abs(ex-sx),height:Math.abs(ey-sy)};
  }else{
    let l=base.x,t=base.y,r=base.x+base.width,b=base.y+base.height;const h=cropInteraction.handle;
    if(h.includes("w"))l=Math.max(0,Math.min(r-24,base.x+dx));
    if(h.includes("e"))r=Math.max(l+24,Math.min(cropCanvas.width,base.x+base.width+dx));
    if(h.includes("n"))t=Math.max(0,Math.min(b-24,base.y+dy));
    if(h.includes("s"))b=Math.max(t+24,Math.min(cropCanvas.height,base.y+base.height+dy));
    cropRect={x:l,y:t,width:r-l,height:b-t};
  }
  cropRect=clampCropRect(cropRect);drawCrop();
});
function finishCropInteraction(){cropInteraction=null;}
cropCanvas.addEventListener("pointerup",finishCropInteraction);
cropCanvas.addEventListener("pointercancel",finishCropInteraction);


/* =========================================================
   CROP USE
========================================================= */

document
  .getElementById(
    "cropUse"
  )
  .onclick = () => {

    const output =
      document.createElement(
        "canvas"
      );


    const scaleX =
      cropImage.naturalWidth /
      cropCanvas.width;


    const scaleY =
      cropImage.naturalHeight /
      cropCanvas.height;


    const sourceWidth = cropRect.width * scaleX;
    const sourceHeight = cropRect.height * scaleY;
    const outputScale = Math.min(1, 1600 / sourceWidth, 1600 / sourceHeight);

    output.width = Math.max(1, Math.round(sourceWidth * outputScale));
    output.height = Math.max(1, Math.round(sourceHeight * outputScale));


    const ctx =
      output.getContext(
        "2d"
      );


    ctx.drawImage(

      cropImage,

      cropRect.x *
        scaleX,

      cropRect.y *
        scaleY,

      cropRect.width *
        scaleX,

      cropRect.height *
        scaleY,

      0,
      0,

      output.width,
      output.height

    );


    imageData =
      output.toDataURL(
        "image/jpeg",
        0.82
      );


    previewImage.src =
      imageData;


    preview.classList.add(
      "show"
    );


    cropModal.classList.remove(
      "show"
    );


    cropSource =
      null;


    /*
     * 写真を選択・切り取りしても、
     * 入力中の文章はそのまま。
     */

    input.focus();

  };


/* =========================================================
   CROP CANCEL
========================================================= */

document
  .getElementById(
    "cropCancel"
  )
  .onclick = () => {

    cropModal.classList.remove(
      "show"
    );


    cropSource =
      null;

  };


/* =========================================================
   REMOVE PHOTO
========================================================= */

document
  .getElementById(
    "remove"
  )
  .onclick = () => {

    clearPhoto();

  };


function clearPhoto(){

  imageData =
    null;


  previewImage
    .removeAttribute(
      "src"
    );


  preview
    .classList
    .remove(
      "show"
    );


  cameraInput.value =
    "";


  fileInput.value =
    "";

}


/* =========================================================
   SEND
========================================================= */

send.onclick =
  sendMessage;


input.addEventListener(
  "keydown",
  event => {

    if(
      event.key === "Enter" &&
      !event.shiftKey
    ){

      event.preventDefault();

      sendMessage();

    }

  }
);


/* =========================================================
   SEND MESSAGE
========================================================= */

async function sendMessage(){

  if(waiting){
    return;
  }


  let text = input.value.trim();
  let mathLatexToSend = "";
  if(config.subject === "math" && mathField && mathField.value){
    mathLatexToSend = typeof mathField.getValue === "function" ? mathField.getValue("latex") : mathField.value;
    if(mathLatexToSend) text = [text, "\\(" + mathLatexToSend + "\\)"].filter(Boolean).join("\n\n");
  }


  if(
    !text &&
    !imageData
  ){

    return;

  }


  /*
   * 生徒側表示。
   */

  let displayText =
    text;


  if(imageData){

    displayText =
      displayText

        ? displayText +
          "\n\n[写真を添付]"

        : "[写真を添付]";

  }


  /*
   * 生徒メッセージ。
   */

  addUser(
    displayText
  );


  /*
   * AIへ渡す履歴。
   */

  messages.push({

    role:
      "user",

    content:
      text ||
      "添付した写真を確認してください。"

  });

  // 送信履歴を直近20件に制限する。
  if (messages.length > 20) {
    messages = messages.slice(-20);
  }

  /*
   * 入力欄だけ空にする。
   */

  input.value =
    "";


  waiting =
    true;


  send.disabled =
    true;


  /*
   * 最新位置へ。
   */

  forceScrollBottom();


  /*
   * AI待機中。
   */

  const thinking =
    showThinking();


  const requestImageData =
    imageData || lastImageData;

  try{

    const response =
      await fetch(
        "/api/chat",
        {

          method:
            "POST",

          headers:{

            "Content-Type":
              "application/json"

          },

          body:
            JSON.stringify({

              mode:
                config.mode,

              subject:
                config.subject,

              learningState,

              messages,

              imageData:
                requestImageData

            })

        }
      );


    const data =
      await response.json();


    if(!response.ok){

      throw new Error(
        data.error ||
        "AIとの通信に失敗しました。"
      );

    }


    /*
     * ぽわぽわ削除。
     */

    thinking.remove();


    /*
     * AI回答。
     */

    addAI(
      data.answer
    );

    if(mathLatexToSend && typeof mathField.setValue === "function"){
      mathField.setValue("");
    }


    /*
     * 会話履歴。
     */

    messages.push({

      role:
        "assistant",

      content:
        data.answer

    });


    if (requestImageData) {
      lastImageData = requestImageData;
    }

    /*
     * 回答ID。
     */

    if(data.id){

      answerIds.push(
        data.id
      );

    }


    /*
     * 学習状態。
     */

    if(
      data.nextState
    ){

      learningState =
        data.nextState;

    }


    /*
     * MathJax変換後も
     * 画面を一番下へ。
     */

    forceScrollBottom();


    setTimeout(
      () => {

        forceScrollBottom();

      },
      150
    );


    setTimeout(
      () => {

        forceScrollBottom();

      },
      500
    );


    setTimeout(
      () => {

        forceScrollBottom();

      },
      900
    );


    /*
     * 送信済み画像を解除。
     */

    clearPhoto();

  }
  catch{

    thinking.remove();
    input.value = text;
    if(mathLatexToSend && typeof mathField.setValue === "function"){
      mathField.setValue(mathLatexToSend);
    }

    if (messages.length && messages[messages.length - 1].role === "user") {
      messages.pop();
    }

    addAI("送信できなかったよ。入力内容と写真は残してあるので、通信状況を確認してもう一度送ってね。");
    forceScrollBottom();

  }
  finally{

    waiting =
      false;


    send.disabled =
      false;


    input.focus();

  }

}


/* =========================================================
   PAGE HIDE
========================================================= */

window.addEventListener(
  "pagehide",
  () => {

    messages =
      [];

    answerIds =
      [];

    imageData =
      null;

    lastImageData =
      null;

  }
);
