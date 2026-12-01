export const galleryStyles = `
.bx-gallery{min-width:0;font-family:var(--bx-font,inherit);color:#292118;}
.bx-gallery button{font:inherit;cursor:pointer;}.bx-gallery button:disabled{opacity:.45;cursor:default;}
.bx-gallery button:focus-visible,.bx-gallery [tabindex]:focus-visible{outline:3px solid #b87b24;outline-offset:3px;}
.bx-gallery-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;}
.bx-gallery-head h2{margin:0;font-size:21px;}.bx-gallery-head p{margin:5px 0 0;color:#79664f;font-size:14px;}
.bx-gallery-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.bx-gallery-icon,.bx-gallery-button{min-width:42px;min-height:42px;padding:9px 12px;border:1px solid #dfc9ac;border-radius:12px;background:#fffaf2;color:#80501d;display:inline-flex;align-items:center;justify-content:center;gap:8px;}
.bx-gallery-icon svg{width:20px;height:20px;}.bx-gallery-button.is-primary{background:#79501f;color:white;border-color:#79501f;}
.bx-gallery .bx-gallery-icon{box-sizing:border-box;width:40px;height:40px;min-width:40px;min-height:40px;flex:none;padding:0;border-radius:10px;}
.bx-gallery .bx-gallery-button{box-sizing:border-box;min-height:40px;padding:9px 14px;font-size:13px;line-height:20px;border-radius:10px;}
.bx-gallery .bx-gallery-icon svg{width:18px;height:18px;}.bx-gallery-item-footer .bx-gallery-controls{gap:6px;}
.bx-gallery-strip{overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;touch-action:pan-x pan-y pinch-zoom;padding:4px 0 10px;cursor:grab;}
.bx-gallery-strip::-webkit-scrollbar{display:none;}.bx-gallery-strip[data-dragging=true]{cursor:grabbing;user-select:none;}.bx-gallery-strip img{-webkit-user-drag:none;}
.bx-gallery-track,.bx-gallery-group{display:flex;gap:12px;width:max-content;}
.bx-gallery-photo{flex:0 0 auto;width:clamp(150px,20vw,220px);height:138px;padding:0;border:1px solid #dfc9ac;border-radius:14px;overflow:hidden;background:#f5ecdf;}
.bx-gallery-photo img{width:100%;height:100%;object-fit:cover;object-position:center;display:block;}
.bx-gallery-placeholder{display:flex;align-items:center;justify-content:center;height:100%;padding:12px;font-size:13px;color:#79664f;}
.bx-gallery-lightbox{border:1px solid #ffffff29;border-radius:18px;background:#191816;color:#fff;width:min(660px,54vw);max-width:94vw;padding:14px;box-shadow:0 24px 90px #0008;animation:bx-gallery-enter .18s ease-out;}
.bx-gallery-lightbox::backdrop,.bx-gallery-confirm::backdrop{background:#080808c9;backdrop-filter:blur(4px);}
.bx-gallery-lightbox.is-closing{animation:bx-gallery-exit .18s ease-in forwards;}
.bx-gallery-lightbox img{display:block;width:100%;max-height:62vh;object-fit:contain;animation:bx-gallery-enter .18s ease-out;}
.bx-gallery-lightbox header,.bx-gallery-lightbox footer{display:flex;align-items:center;justify-content:space-between;gap:12px;}
.bx-gallery-lightbox header{margin-bottom:12px;}.bx-gallery-lightbox footer{margin-top:12px;}
.bx-gallery-lightbox h3{margin:0;font-size:16px;}.bx-gallery-lightbox button{border-color:#ffffff38;background:#ffffff0d;color:#fff;}
.bx-gallery-lightbox .bx-gallery-counter{color:#d6cabc;font-size:13px;}
.bx-gallery-confirm{border:1px solid #dec6a5;border-radius:18px;background:#fffcf7;color:#292118;max-width:min(420px,90vw);padding:24px;}
.bx-gallery-confirm h3{margin:0 0 10px;}.bx-gallery-confirm p{line-height:1.55;color:#79664f;}
.bx-gallery-editor{max-width:1100px;}.bx-gallery-panel{border:1px solid #e6d6bf;border-radius:20px;background:#fffdf9;padding:24px;margin-top:20px;}
.bx-gallery-upload{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:120px;border:1px dashed #bd9563;border-radius:14px;background:#fcf5e8;text-align:center;padding:18px;}
.bx-gallery-upload input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;}.bx-gallery-upload:focus-within{outline:3px solid #b87b24;outline-offset:3px;}
.bx-gallery-upload small{color:#79664f;}.bx-gallery-queue{list-style:none;margin:16px 0;padding:0;display:grid;gap:10px;}
.bx-gallery-queue li{display:flex;align-items:center;gap:12px;padding:10px;border:1px solid #e6d6bf;border-radius:12px;}
.bx-gallery-queue img{width:58px;height:46px;object-fit:contain;background:#f5ecdf;border-radius:8px;}.bx-gallery-queue-info{flex:1;min-width:0;}
.bx-gallery-queue-info strong{font-size:14px;display:block;overflow-wrap:anywhere;}.bx-gallery-queue-info span{font-size:13px;color:#79664f;}
.bx-gallery-queue progress{display:block;width:min(100%,240px);height:5px;accent-color:#947037;margin-top:6px;}
.bx-gallery-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:16px;}
.bx-gallery-item{position:relative;min-width:0;border:1px solid #e6d6bf;background:#fffdf9;border-radius:14px;overflow:hidden;transition:border-color .15s ease,box-shadow .15s ease;}
.bx-gallery-item[data-dragging=true]{opacity:.4;cursor:grabbing;}
.bx-gallery-item[data-drop-target=true]{border-color:#a9742a;box-shadow:0 0 0 3px #c9994d55;}
.bx-gallery-item[data-drop-target=true]::after{content:'';position:absolute;inset:5px;border:2px dashed #d1a562;border-radius:10px;background:#62421c24;pointer-events:none;}
.bx-gallery-item[data-drop-target=true]::before{content:attr(data-drop-label);position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:1;white-space:nowrap;padding:7px 12px;border:1px solid #dcbb89;border-radius:8px;background:#fff9ee;color:#704716;font-size:12px;font-weight:600;box-shadow:0 3px 12px #35251433;pointer-events:none;}
.bx-gallery-item[draggable=true]{cursor:grab;}.bx-gallery-item img{display:block;width:100%;height:150px;object-fit:cover;object-position:center;background:#f5ecdf;}
.bx-gallery-item-footer{padding:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;}.bx-gallery-item-footer strong{font-size:13px;}
.bx-gallery-notice{font-size:14px;line-height:1.55;color:#79664f;}.bx-gallery-error{color:#a33e2c;}
@keyframes bx-gallery-enter{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
@keyframes bx-gallery-exit{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}
@media(max-width:750px){.bx-gallery-lightbox{width:92vw;}.bx-gallery-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.bx-gallery-panel{padding:18px;}.bx-gallery-head{align-items:flex-start;}.bx-gallery-item-footer{flex-wrap:wrap;}}
@media(prefers-reduced-motion:reduce){.bx-gallery-lightbox,.bx-gallery-lightbox.is-closing,.bx-gallery-lightbox img{animation:none;}.bx-gallery-item{transition:none;}}
.bx-gallery-head>span{flex-shrink:0;white-space:nowrap;}
@media(max-width:480px){.bx-gallery-head{flex-wrap:wrap;}.bx-gallery-head>div{flex:1 1 180px;}.bx-gallery-head>span{align-self:flex-start;}}
`;
