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
  position:fixed;left:0;right:0;bottom:0;z-index:20;
  display:flex;flex-direction:column;
  padding:0 10px calc(9px + env(safe-area-inset-bottom));
  background:rgba(255,255,255,.98);
  border-top:1px solid #ddd;
}
.math-keyboard-dock{
  position:relative;display:block;flex:none;width:100%;height:0;min-height:0;
  overflow:hidden;background:#f3f4f6;border-bottom:1px solid transparent;
  padding:0;transition:height .12s ease;
}
.math-keyboard-dock.show{border-bottom-color:#e5e7eb}
.math-keyboard-dock math-virtual-keyboard{
  position:absolute!important;left:0!important;right:0!important;bottom:0!important;top:auto!important;
  width:min(760px,100%)!important;margin:0 auto!important;z-index:1!important;
}
body{--keyboard-zindex:99999;--keycap-height:30px;--keycap-gap:3px;}
.hybrid-input{
  box-sizing:border-box;flex:1 1 auto;width:100%;min-width:0;min-height:48px;
  max-height:160px;overflow-y:auto;padding:11px 13px;border:1px solid #d1d5db;
  border-radius:12px;background:#fff;color:#111827;font-size:16px;line-height:1.6;
  white-space:pre-wrap;overflow-wrap:anywhere;outline:none;
}
.hybrid-input:focus{border-color:#2563eb;box-shadow:0 0 0 2px rgba(37,99,235,.12)}
.hybrid-input:empty:before{content:attr(data-placeholder);color:#9ca3af;pointer-events:none}
.hybrid-input math-field.inline-math{
  display:inline-block;min-width:1.5em;max-width:100%;margin:0 2px;padding:0 2px;
  border:1px solid #bfdbfe;border-radius:5px;background:#eff6ff;color:#111827;
  vertical-align:middle;font-size:1.12em;--selection-background-color:#bfdbfe;
}
.math-insert-button{flex:0 0 auto;align-self:flex-end;min-height:42px;padding:0 12px;
  border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;color:#1e293b;font-weight:600}
math-virtual-keyboard{z-index:99999}
@media(max-width:600px){.hybrid-input{min-height:48px;font-size:16px}.math-insert-button{padding:0 10px}}
.composer-inner{

  width:min(760px,100%);

  margin:auto;

  display:flex;

  gap:8px;

  align-items:flex-end;

}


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

  <div id="mathKeyboardDock" class="math-keyboard-dock" aria-label="数式仮想キーボード"></div>

  <div class="composer-inner">

    <div
      id="input"
      class="hybrid-input"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      aria-label="質問入力欄"
      data-placeholder="質問を入力… 数式は「数式」から挿入"
    ></div>
    <button id="mathInsertButton" class="math-insert-button" type="button" aria-label="数式を挿入">数式</button>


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

const mathInsertButton=document.getElementById("mathInsertButton");
let mathLiveReady=false;

if(config.subject==="math"){
  const mathLiveScript=document.createElement("script");
  mathLiveScript.src="https://cdn.jsdelivr.net/npm/mathlive@0.111.4";
  mathLiveScript.async=true;
  mathLiveScript.onload=async()=>{
    try{
      await customElements.whenDefined("math-field");
      mathLiveReady=true;
      if(window.mathVirtualKeyboard){
        const dock=document.getElementById("mathKeyboardDock");
        window.mathVirtualKeyboard.layouts=["numeric","symbols","greek"];
        window.mathVirtualKeyboard.container=dock;
        const syncKeyboardLayout=()=>{
          const visible=window.mathVirtualKeyboard.visible;
          const height=visible?Math.ceil(window.mathVirtualKeyboard.boundingRect.height):0;
          dock.classList.toggle("show",visible);
          dock.style.height=height+"px";
          const composer=document.querySelector(".composer");
          if(composer) body.style.paddingBottom=(composer.getBoundingClientRect().height+24)+"px";
        };
        window.mathVirtualKeyboard.addEventListener("geometrychange",syncKeyboardLayout);
        window.addEventListener("resize",syncKeyboardLayout);
        window.mathVirtualKeyboard.addEventListener("virtual-keyboard-toggle",syncKeyboardLayout);
      }
      mathInsertButton.disabled=false;
    }catch(error){
      console.error("MathLive initialization error:",error);
      mathInsertButton.disabled=true;
    }
  };
  mathLiveScript.onerror=()=>{mathInsertButton.disabled=true;};
  mathInsertButton.disabled=true;
  document.head.appendChild(mathLiveScript);

  mathInsertButton.addEventListener("click",()=>{
    if(!mathLiveReady)return;
    input.focus();
    const selection=window.getSelection();
    let range=null;
    if(selection&&selection.rangeCount&&input.contains(selection.anchorNode)){
      range=selection.getRangeAt(0).cloneRange();
    }else{
      range=document.createRange();
      range.selectNodeContents(input);
      range.collapse(false);
    }
    const field=document.createElement("math-field");
    field.className="inline-math";
    field.setAttribute("virtual-keyboard-mode","manual");
    field.mathVirtualKeyboardPolicy="manual";
    field.setAttribute("smart-mode","");
    field.setAttribute("aria-label","数式");
    field.setAttribute("placeholder","数式");
    range.deleteContents();
    range.insertNode(field);
    const spacer=document.createTextNode("\u00a0");
    field.after(spacer);
    const nextRange=document.createRange();
    nextRange.setStartAfter(spacer);
    nextRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(nextRange);
    field.focus();
    if(window.mathVirtualKeyboard){
      const dock=document.getElementById("mathKeyboardDock");
      dock.classList.add("show");
      dock.style.height="min(34vh, 250px)";
      window.mathVirtualKeyboard.show();
      requestAnimationFrame(()=>{
        requestAnimationFrame(()=>{
          const height=Math.ceil(window.mathVirtualKeyboard.boundingRect.height);
          if(height>0)dock.style.height=height+"px";
          const composer=document.querySelector(".composer");
          if(composer)body.style.paddingBottom=(composer.getBoundingClientRect().height+24)+"px";
        });
      });
    }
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


input.addEventListener("keydown",event=>{
  if(event.key==="Enter"&&!event.shiftKey){
    event.preventDefault();
    sendMessage();
  }
});


/* =========================================================
   SEND MESSAGE
========================================================= */

async function sendMessage(){

  if(waiting){
    return;
  }


  const extractHybridContent=()=>{
    let output="";
    for(const node of input.childNodes){
      if(node.nodeType===Node.TEXT_NODE){output+=node.textContent;}
      else if(node.nodeType===Node.ELEMENT_NODE&&node.matches("math-field.inline-math")){
        const latex=node.getValue("latex").trim();
        if(latex)output+="\\("+latex+"\\)";
      }else if(node.nodeName==="BR"){output+="\n";}
      else if(node.nodeType===Node.ELEMENT_NODE){output+=node.innerText||"";}
    }
    return output.trim();
  };
  let text=extractHybridContent();
  const draftSnapshot=[...input.childNodes].map(node=>{
    const copy=node.cloneNode(true);
    if(node.nodeType===Node.ELEMENT_NODE&&node.matches("math-field.inline-math")){
      copy.setAttribute("data-latex-snapshot",node.getValue("latex"));
    }
    return copy;
  });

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

  input.replaceChildren();
  if(window.mathVirtualKeyboard)window.mathVirtualKeyboard.hide();
  document.getElementById("mathKeyboardDock").classList.remove("show");
  document.getElementById("mathKeyboardDock").style.height="0px";
  body.style.paddingBottom="170px";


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

    input.replaceChildren();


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
    input.replaceChildren(...draftSnapshot);
    if(window.mathVirtualKeyboard)window.mathVirtualKeyboard.hide();
    document.getElementById("mathKeyboardDock").classList.remove("show");
    document.getElementById("mathKeyboardDock").style.height="0px";
    body.style.paddingBottom="170px";
    input.querySelectorAll("math-field.inline-math[data-latex-snapshot]").forEach(field=>{
      field.setValue(field.getAttribute("data-latex-snapshot"));
      field.removeAttribute("data-latex-snapshot");
    });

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
