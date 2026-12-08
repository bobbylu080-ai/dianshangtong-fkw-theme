/*! 电商通开票 · 浅棕暖橙全站升级插件 (Fkw React v2 Visitor Only) */
(function () {
  try {
    if (/(^|\.)jz\.fkw\.com$/i.test(location.hostname)) return;
    if (/[?&]dst_raw=1\b/.test(location.search)) return;
    if (window.__DST_FKW_LOADED__) return;
    window.__DST_FKW_LOADED__ = true;

    document.documentElement.classList.add('dst-boot');
    setTimeout(function () {
      if (!document.getElementById('dst-app')) {
        document.documentElement.classList.remove('dst-boot');
      }
    }, 5000);

    var CSS = [
      'html.dst-boot #jzRoot #jzWebContainer{opacity:0!important;pointer-events:none!important}',
      'html.dst-ready #jz_web>:not(#dst-app):not(.s_aiAgent__wrap){display:none!important}',
      'html.dst-ready,html.dst-ready body{margin:0!important;padding:0!important;background:#fffdf9!important;overflow-x:hidden!important}',
      'html.dst-ready,html.dst-ready #jzRoot{--theme-color:#e0651a!important;--theme-color-rgb:224,101,26!important}',
      '#dst-app{--iv:#fffdf9;--sd:#f6efe6;--tn:#efe4d6;--es:#3d2618;--co:#2c1b11;--o7:#c4520e;--o6:#e0651a;--o1:#fceada;--o0:#fdf5ec;--i9:#261810;--i8:#442e20;--i6:#6b5344;--i5:#8c7262;--bd:#e5d7c8;--bs:#d4c0ac;--g7:#2f7d4c;--g0:#edf7f0;--y7:#b86b0a;--y0:#fdf3df;position:relative;z-index:2;width:100%;font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",-apple-system,sans-serif!important;font-size:15px!important;line-height:1.65!important;color:var(--i9);background:var(--iv);text-align:left;-webkit-font-smoothing:antialiased}',
      '#dst-app *,#dst-app *::before,#dst-app *::after{box-sizing:border-box}',
      '#dst-app a{color:inherit;text-decoration:none}',
      '#dst-app img{max-width:100%;display:block}',
      '#dst-app .w{width:100%;max-width:1200px;margin:0 auto;padding:0 24px}',
      '#dst-app .tn{font-variant-numeric:tabular-nums}',
      '#dst-app .kk{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--o6);margin:0 0 8px}',
      '#dst-app .h1{margin:0;font-size:44px;line-height:1.2;letter-spacing:-.02em;font-weight:700;color:var(--i9)}',
      '#dst-app .h2{margin:0;font-size:32px;line-height:1.28;letter-spacing:-.015em;font-weight:700;color:var(--i9)}',
      '#dst-app .h3{margin:0;font-size:18px;line-height:1.4;font-weight:700;color:var(--i9)}',
      '#dst-app .ld{margin:12px 0 0;font-size:15px;line-height:1.72;color:var(--i6)}',
      '#dst-app .ac{color:var(--o6)}',
      '#dst-app .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-family:inherit;font-size:14px;font-weight:600;border-radius:10px;padding:12px 22px;cursor:pointer;border:1px solid transparent;transition:all .18s ease}',
      '#dst-app .bp{background:var(--o6);color:#fff;box-shadow:0 6px 16px -6px rgba(224,101,26,.55)}',
      '#dst-app .bp:hover{background:var(--o7);transform:translateY(-1px)}',
      '#dst-app .bo{background:var(--iv);color:var(--i9);border-color:var(--bs)}',
      '#dst-app .bo:hover{background:var(--sd);border-color:var(--o6);color:var(--o7)}',
      '#dst-app .hd{position:sticky;top:0;z-index:50;background:rgba(255,253,249,.95);backdrop-filter:blur(12px);border-bottom:1px solid var(--bd)}',
      '#dst-app .hdi{height:68px;display:flex;align-items:center;justify-content:space-between;gap:16px}',
      '#dst-app .br{display:flex;align-items:center;gap:10px;flex-shrink:0}',
      '#dst-app .br img{height:36px;width:auto;object-fit:contain}',
      '#dst-app .bn{font-size:17px;font-weight:700;color:var(--i9);line-height:1.2}',
      '#dst-app .bs{font-size:11px;color:var(--i5);margin-top:2px}',
      '#dst-app .nv{display:flex;align-items:center;gap:28px;font-size:14px;font-weight:500;color:var(--i8)}',
      '#dst-app .nv a:hover,#dst-app .tl:hover{color:var(--o6)}',
      '#dst-app .ha{display:flex;align-items:center;gap:14px;flex-shrink:0}',
      '#dst-app .tl{font-size:13px;font-weight:600;color:var(--i8)}',
      '#dst-app .mb{display:none;background:transparent;border:1px solid var(--bd);border-radius:8px;padding:7px 9px;color:var(--i8);cursor:pointer}',
      '#dst-app .mn{display:none;border-top:1px solid var(--bd);background:var(--iv);padding:12px 24px 16px}',
      '#dst-app .mn.open{display:block}',
      '#dst-app .mn a{display:block;padding:9px 0;font-size:14px;font-weight:500;color:var(--i8);border-bottom:1px solid #f2e8dc}',
      '#dst-app .sec{padding:74px 0;border-bottom:1px solid var(--bd)}',
      '#dst-app .bi{background:var(--iv)}',
      '#dst-app .bsd{background:var(--sd)}',
      '#dst-app .bh{background:radial-gradient(56% 52% at 84% 16%,rgba(224,101,26,.11),transparent 70%),radial-gradient(48% 48% at 10% 88%,rgba(168,122,82,.11),transparent 72%),linear-gradient(180deg,#f7efe4 0%,#fbf6ee 52%,#fffdf9 100%);padding:54px 0 62px;border-bottom:1px solid var(--bd)}',
      '#dst-app .be{background:linear-gradient(135deg,#3a2316 0%,#4f301e 55%,#623b23 100%);color:#fffaf3;border-bottom:none}',
      '#dst-app .hg{display:grid;grid-template-columns:1.05fr .95fr;gap:44px;align-items:center}',
      '#dst-app .hds{margin:18px 0 0;font-size:16px;line-height:1.75;color:var(--i6)}',
      '#dst-app .hds strong{color:var(--i9);font-weight:700}',
      '#dst-app .pr{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:22px}',
      '#dst-app .pl{background:var(--iv);border:1px solid var(--bd);border-radius:10px;padding:9px 10px;font-size:13px;font-weight:600;color:var(--i8);display:flex;align-items:center;gap:6px;white-space:nowrap}',
      '#dst-app .pl span{color:var(--o6);font-weight:700;font-size:12px}',
      '#dst-app .cr{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}',
      '#dst-app .ti{display:flex;flex-wrap:wrap;gap:18px;margin-top:20px;font-size:13px;color:var(--i6)}',
      '#dst-app .cn{background:var(--iv);border:1px solid var(--bs);border-radius:16px;box-shadow:0 22px 48px -20px rgba(61,38,24,.22),0 4px 12px rgba(61,38,24,.06);overflow:hidden}',
      '#dst-app .cnh{background:var(--sd);padding:13px 16px;border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '#dst-app .cnt{font-size:13px;font-weight:700;color:var(--i9);display:flex;align-items:center;gap:8px}',
      '#dst-app .onl{background:var(--g0);color:var(--g7);border:1px solid #cce7d5;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:600}',
      '#dst-app .ctb{padding:10px 14px;border-bottom:1px solid #f0e6da;display:flex;gap:6px;overflow-x:auto;background:var(--iv)}',
      '#dst-app .dt{border:none;background:transparent;color:var(--i6);font-family:inherit;font-size:12px;font-weight:600;padding:6px 12px;border-radius:8px;cursor:pointer;white-space:nowrap}',
      '#dst-app .dt:hover{background:var(--sd);color:var(--i9)}',
      '#dst-app .dt.active{background:var(--o6);color:#fff}',
      '#dst-app .cnb{padding:14px;display:flex;flex-direction:column;gap:10px;min-height:256px}',
      '#dst-app .qr{background:#fbf7f1;border:1px solid #ece0d3;border-radius:10px;padding:11px 13px;display:flex;align-items:center;justify-content:space-between;gap:12px}',
      '#dst-app .ql{display:flex;align-items:center;gap:10px;min-width:0}',
      '#dst-app .pt{padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;flex-shrink:0}',
      '#dst-app .qo{font-size:13px;font-weight:700;color:var(--i9);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#dst-app .qe{font-size:12px;color:var(--i5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#dst-app .qrr{text-align:right;flex-shrink:0}',
      '#dst-app .st{display:inline-block;margin-top:3px;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:600}',
      '#dst-app .cnf{background:var(--sd);padding:10px 16px;border-top:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--i6)}',
      '#dst-app .mg{margin-top:46px;padding-top:30px;border-top:1px solid var(--bd);display:grid;grid-template-columns:repeat(4,1fr);gap:24px}',
      '#dst-app .mnm{font-size:32px;font-weight:700;color:var(--i9);line-height:1.15}',
      '#dst-app .mnm span{color:var(--o6)}',
      '#dst-app .ml{font-size:14px;font-weight:600;color:var(--i8);margin-top:6px}',
      '#dst-app .ms{font-size:12px;color:var(--i5);margin-top:2px}',
      '#dst-app .sh{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:34px;flex-wrap:wrap}',
      '#dst-app .shn{max-width:680px;margin-bottom:34px}',
      '#dst-app .pg{display:grid;grid-template-columns:repeat(10,1fr);gap:10px}',
      '#dst-app .pc{background:var(--sd);border:1px solid var(--bd);border-radius:12px;padding:13px 6px;text-align:center;transition:all .18s ease}',
      '#dst-app .pc:hover{background:var(--iv);border-color:var(--o6);transform:translateY(-2px)}',
      '#dst-app .pb{width:34px;height:34px;margin:0 auto;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}',
      '#dst-app .pn{font-size:13px;font-weight:600;color:var(--i9);margin-top:8px}',
      '#dst-app .pa{font-size:11px;color:var(--o6);margin-top:2px;font-weight:600}',
      '#dst-app .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}',
      '#dst-app .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}',
      '#dst-app .g5{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}',
      '#dst-app .cd{background:var(--iv);border:1px solid var(--bd);border-radius:14px;padding:24px;box-shadow:0 1px 3px rgba(61,38,24,.05),0 8px 22px -12px rgba(61,38,24,.09);display:flex;flex-direction:column;justify-content:space-between;transition:transform .2s ease,border-color .2s ease}',
      '#dst-app .cd:hover{transform:translateY(-2px);border-color:#d9a77e}',
      '#dst-app .cp{margin:10px 0 0;font-size:14px;line-height:1.68;color:var(--i6)}',
      '#dst-app .ptp{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}',
      '#dst-app .ptg{background:var(--o1);color:var(--o7);font-size:12px;font-weight:700;padding:3px 10px;border-radius:6px}',
      '#dst-app .ptg2{background:var(--y0);color:var(--y7)}',
      '#dst-app .icb{width:44px;height:44px;border-radius:11px;background:var(--o1);color:var(--o7);display:flex;align-items:center;justify-content:center;margin-bottom:16px}',
      '#dst-app .cf{margin-top:16px;padding-top:12px;border-top:1px solid #f0e6da;font-size:12px;font-weight:600;color:var(--o7)}',
      '#dst-app .acard{background:rgba(255,248,238,.06);border:1px solid rgba(255,224,194,.16);border-radius:14px;padding:20px}',
      '#dst-app .acard.hl{background:rgba(224,101,26,.22);border-color:rgba(240,124,43,.55)}',
      '#dst-app .scard{background:rgba(255,248,238,.07);border:1px solid rgba(255,224,194,.14);border-radius:12px;padding:18px}',
      '#dst-app .rb{background:var(--sd);border:1px solid var(--bd);border-radius:16px;padding:36px;margin-bottom:54px}',
      '#dst-app .rg{display:grid;grid-template-columns:.92fr 1.08fr;gap:32px;align-items:center}',
      '#dst-app .sg{margin-top:18px}',
      '#dst-app .sgh{display:flex;justify-content:space-between;font-size:14px;font-weight:600;margin-bottom:8px;color:var(--i8)}',
      '#dst-app input[type=range].rng{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:999px;background:#dfd0be;outline:none}',
      '#dst-app input[type=range].rng::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:20px;height:20px;border-radius:50%;background:var(--o6);border:3px solid #fffdf9;box-shadow:0 2px 8px rgba(196,82,14,.42);cursor:pointer}',
      '#dst-app .rc{background:var(--iv);border:1px solid var(--bd);border-radius:12px;padding:18px}',
      '#dst-app .rc.ro{border-color:#e9a374;background:var(--o0)}',
      '#dst-app .rc.rd{background:var(--es);border-color:var(--es);color:#fffdf9}',
      '#dst-app .tw{overflow-x:auto;border:1px solid var(--bd);border-radius:16px;background:var(--iv)}',
      '#dst-app .tb{width:100%;min-width:680px;border-collapse:collapse;text-align:left;font-size:14px}',
      '#dst-app .tb th{padding:16px 20px;background:var(--sd);border-bottom:1px solid var(--bd);font-size:13px;font-weight:700;color:var(--i8)}',
      '#dst-app .tb th.hl{background:var(--o1);color:var(--o7)}',
      '#dst-app .tb td{padding:14px 20px;border-bottom:1px solid #f2e8dc;color:var(--i6)}',
      '#dst-app .tb tr:last-child td{border-bottom:none}',
      '#dst-app .tb td:first-child{font-weight:700;color:var(--i9);width:170px}',
      '#dst-app .tb td.hl{background:var(--o0);color:var(--i9);font-weight:600}',
      '#dst-app .ch{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}',
      '#dst-app .cb{display:flex;align-items:center;gap:12px;min-width:0}',
      '#dst-app .clw{width:58px;height:40px;border-radius:8px;background:#fff;border:1px solid var(--bd);padding:4px 6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden}',
      '#dst-app .clw img{max-width:100%;max-height:100%;object-fit:contain}',
      '#dst-app .cc{background:var(--tn);color:var(--i8);font-size:11px;font-weight:600;padding:3px 9px;border-radius:6px;flex-shrink:0}',
      '#dst-app .ct{margin-top:16px;padding-top:12px;border-top:1px solid #f0e6da;display:flex;flex-wrap:wrap;gap:6px}',
      '#dst-app .ct span{background:var(--o0);border:1px solid #f5d8bd;color:var(--o7);font-size:11px;font-weight:600;padding:2px 8px;border-radius:5px}',
      '#dst-app .pil{background:var(--sd);border:1px solid var(--bd);border-radius:16px;padding:28px}',
      '#dst-app .cm{background:var(--iv);border:1px solid var(--bd);border-radius:12px;padding:16px 18px;display:flex;align-items:flex-start;gap:10px}',
      '#dst-app .dot{width:8px;height:8px;border-radius:50%;background:var(--o6);margin-top:7px;flex-shrink:0}',
      '#dst-app .fl{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:12px}',
      '#dst-app .fi{background:var(--iv);border:1px solid var(--bd);border-radius:12px;padding:18px 22px}',
      '#dst-app .fi summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none;font-size:15px;font-weight:700;color:var(--i9)}',
      '#dst-app .fi summary::-webkit-details-marker{display:none}',
      '#dst-app .fi p{margin:12px 0 0;font-size:14px;line-height:1.72;color:var(--i6)}',
      '#dst-app .cg{display:grid;grid-template-columns:.88fr 1.12fr;gap:32px;align-items:stretch}',
      '#dst-app .cl{border-radius:16px;background:linear-gradient(145deg,#3c2416 0%,#56341f 62%,#6d4125 100%);color:#fffdf9;padding:34px;display:flex;flex-direction:column;justify-content:space-between}',
      '#dst-app .ci{margin-top:26px;padding-top:20px;border-top:1px solid rgba(255,224,194,.18);display:flex;flex-direction:column;gap:14px}',
      '#dst-app .qrg{margin-top:26px;padding-top:20px;border-top:1px solid rgba(255,224,194,.18);display:grid;grid-template-columns:1fr 1fr;gap:14px}',
      '#dst-app .qrc{background:rgba(255,248,240,.1);border:1px solid rgba(255,224,194,.2);border-radius:12px;padding:14px;text-align:center}',
      '#dst-app .qrf{width:108px;height:108px;margin:0 auto;border-radius:8px;background:#fff;padding:6px;display:flex;align-items:center;justify-content:center;overflow:hidden}',
      '#dst-app .qrf img{width:100%;height:100%;object-fit:contain}',
      '#dst-app .crr{background:var(--iv);border:1px solid var(--bd);border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(61,38,24,.05),0 8px 22px -12px rgba(61,38,24,.09)}',
      '#dst-native-form-slot .jz_module,#dst-native-form-slot .module_wrap,#dst-native-form-slot .module_content,#dst-native-form-slot .m_online_form_content,#dst-native-form-slot .form_container{position:static!important;width:100%!important;max-width:100%!important;height:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:none!important;box-shadow:none!important;opacity:1!important}',
      '#dst-native-form-slot .form_item_wrap{margin-bottom:14px!important}',
      '#dst-native-form-slot .form_item_title,#dst-native-form-slot .item_title{font-size:13px!important;font-weight:700!important;color:#442e20!important;margin-bottom:6px!important}',
      '#dst-native-form-slot .input_style,#dst-native-form-slot .textarea_style,#dst-native-form-slot .select_input{width:100%!important;border:1px solid #d4c0ac!important;border-radius:9px!important;background:#fff!important;color:#261810!important;font-size:14px!important;padding:10px 12px!important}',
      '#dst-native-form-slot .input_style:focus,#dst-native-form-slot .textarea_style:focus{border-color:#e0651a!important;box-shadow:0 0 0 3px rgba(224,101,26,.14)!important;outline:none!important}',
      '#dst-native-form-slot .checkbox_style{display:flex!important;flex-wrap:wrap!important;gap:8px 14px!important}',
      '#dst-native-form-slot .checkbox_item{font-size:13px!important;color:#442e20!important}',
      '#dst-native-form-slot button.form_submit,#dst-native-form-slot .form_submit{width:100%!important;height:46px!important;border-radius:10px!important;background:#e0651a!important;border:1px solid #e0651a!important;color:#fff!important;font-size:15px!important;font-weight:700!important;cursor:pointer!important}',
      '#dst-native-form-slot button.form_submit:hover,#dst-native-form-slot .form_submit:hover{background:#c4520e!important;border-color:#c4520e!important}',
      '#dst-app .ft{background:var(--co);color:#d8c7b8;padding:48px 0 36px}',
      '#dst-app .fg{display:grid;grid-template-columns:1.4fr .8fr 1.1fr;gap:32px;padding-bottom:30px;border-bottom:1px solid rgba(255,226,198,.12)}',
      '#dst-app .ft ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;font-size:13px;color:#c2ae9d}',
      '#dst-app .ft ul a:hover{color:#f6b27e}',
      '#dst-app .fb{padding-top:22px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12px;color:#9e8876}',
      '#dst-app .fc{position:fixed;right:18px;bottom:92px;z-index:45;background:var(--o6);color:#fff;font-size:13px;font-weight:700;padding:10px 16px;border-radius:999px;box-shadow:0 10px 24px -6px rgba(196,82,14,.55)}',
      '#dst-app .fc:hover{background:var(--o7)}',
      '@media(max-width:1024px){#dst-app .h1{font-size:36px}#dst-app .hg,#dst-app .rg,#dst-app .cg{grid-template-columns:1fr}#dst-app .pg{grid-template-columns:repeat(5,1fr)}#dst-app .g4,#dst-app .g5,#dst-app .mg{grid-template-columns:repeat(2,1fr)}#dst-app .tl{display:none}}',
      '@media(max-width:768px){#dst-app .h1{font-size:30px}#dst-app .h2{font-size:24px}#dst-app .sec{padding:52px 0}#dst-app .nv{display:none}#dst-app .mb{display:inline-flex}#dst-app .pr,#dst-app .pg{grid-template-columns:repeat(2,1fr)}#dst-app .g3,#dst-app .g4,#dst-app .g5,#dst-app .fg{grid-template-columns:1fr}#dst-app .rb,#dst-app .cl,#dst-app .crr{padding:22px}}'
    ].join('');

    var st = document.createElement('style');
    st.id = 'dst-fkw-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);

    var CDN = 'https://34524489.s21i.faiusr.com/4/';
    var A = {
      logo: CDN + 'ABUIABAEGAAg4Yyx2AYotOqpJzCADzjDBQ.png',
      qr1: CDN + 'ABUIABAEGAAgmpCx2AYolffZiAYwnQQ4-QM.png',
      qr2: CDN + 'ABUIABAEGAAgpJCx2AYo1MqpQjCCAjiCAg.png',
      c: [
        CDN + 'ABUIABAEGAAgvPuw2AYo6OSVsAYwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAgwvuw2AYo4N7O3AYwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAgyPuw2AYojKix3QUwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAgzfuw2AYovZusgAQwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAg0-uw2AYo29TlxgIwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAg2fuw2AYooIG9xAcwwgM4yAE.png.webp'
      ]
    };
    var PLATS = [
      ['天猫', '猫', '#fde8e4', '#c93822'], ['淘宝', '淘', '#fceada', '#d95b16'],
      ['抖音电商', '抖', '#2f2017', '#fffdf9'], ['拼多多', '拼', '#fde6e8', '#c82841'],
      ['京东', '京', '#fbe5e2', '#b42b1c'], ['1688', '1688', '#fbe8d8', '#bf4f0e'],
      ['小红书', '红', '#fce4e6', '#cc2941'], ['视频号', '微', '#e9f5ec', '#2c7a48'],
      ['得物', '得', '#efe4d6', '#5c3d28'], ['淘工厂', '厂', '#fdf1d8', '#b06808']
    ];
    var PAINS = [
      ['01', '多主体切换难', 0, '多家公司多店铺，账号反复登录', '商家同时运营多家公司主体及十余家平台店铺，财务每天需在各平台与电子税务局间反复扫码验证、切号开票。'],
      ['02', '平台强考核', 1, '开票不及时，面临超时赔付与扣分', '平台对开票时效要求越来越严，大促爆单或节假日漏看申请，极易触发自动赔付、店铺体验分下滑甚至限流。'],
      ['03', '人效低下', 0, '客服登记+财务手开，复制粘贴易出错', '人工核对抬头、税号、商品名称与金额，开完还要逐单下载PDF再上传回平台后台，重复劳动占满工作时间。'],
      ['04', '涉税风险', 1, '退款售后不同步，红冲遗漏账目混乱', '已开票订单发生仅退款、退货退款或价保补差，若未及时翻找对应蓝票进行红冲重开，极易造成多缴税款与对账不平。'],
      ['05', '复杂票面', 0, '赠品、运费、组合装及国补单难拆分', '电商订单常见满减折扣、赠品分摊、组合套装、大额超限额及国补专项要求，人工计算拆分极易开错税率与金额。'],
      ['06', '报表归档难', 0, '分散在各平台，票税台账统计耗时', '月底结账报税时，需要从十几个店铺逐一导出订单和发票明细手工汇总核对，跨主体、跨店铺经营数据难以实时掌握。']
    ];
    var CAPS = [
      ['<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>', '多平台订单聚合归集', '官方接口直连天猫、淘宝、抖音、拼多多、京东、1688、小红书、得物、视频号、淘工厂，统一进入待开票队列。', '支持10大主流电商平台'],
      ['<path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/>', '多主体多公司智能路由', '一套系统绑定多家企业税号与多个店铺，订单按店铺自动路由至对应开票主体，登录一次全主体协同管理。', '多税号分权限在线协同'],
      ['<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>', '7×24h 规则自动开票', '支持确认收货自动开、付款即开、H5扫码自助开票及Excel批量导入开票；自动校验抬头与商品税收编码。', '秒级响应大促海量订单'],
      ['<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>', '开票完成自动上传回传', '发票开具成功后，系统按各平台规则自动上传至商家后台并推送买家邮箱与订单页，客服无需再手工上传。', '回传状态实时追踪可查'],
      ['<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>', '售后退款自动红冲重开', '自动监听全额退款、部分退款及换货场景，关联原蓝票自动触发红字确认单与红冲重开，搜订单号即查全链路。', '自动闭环防多缴税风险'],
      ['<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>', '数电票全支持与智能拆分', '全面适配无盘数电普票/数电专票及线下开票；超单张限额订单自动拆分，关联多笔订单支持一键合并开票。', '无需反复登录电子税局'],
      ['<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>', '国补与复杂订单规则引擎', '一键同步平台商品档案与组合装，精准处理国补订单、赠品分摊、运费及满减折扣；补差/价保/定制款自动拦截审核。', '商品税编一次匹配复用'],
      ['<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>', '赔付预警与票税多维报表', '内置开票时效超时预警、异常金额拦截及税局在线状态提醒；按公司、店铺或商品维度一键导出月/季/年度台账。', '防超时赔付·对账省时80%']
    ];
    var STEPS = [
      ['01', '授权接入店铺主体', '官方接口一键授权多平台店铺，绑定对应开票公司税号与角色权限。'],
      ['02', '订单自动同步归集', '全平台开票申请与时限自动汇总到一个统一队列，无需逐个后台巡检。'],
      ['03', '规则校验与税编匹配', '自动匹配商品简称、税率、套装拆分及国补备注，异常单自动标出拦截。'],
      ['04', '自动开具并回传平台', '自动完成数电票开具，结果即时上传至电商后台并同步买家邮箱下载。'],
      ['05', '售后红冲与台账复盘', '退款单自动进入红冲重开队列，月末按公司或店铺一键导出票税报表。']
    ];
    var COMP = [
      ['平台聚合管理', '10大主流电商平台统一归集在一个工作台', '需在各电商后台逐个登录、反复切换巡检'],
      ['多公司主体管理', '一套系统绑定多家公司税号，按店铺自动路由开具', '不同公司需分别登录电子税务局，扫码验证繁琐'],
      ['自动审核与开具', '7×24h 按预设规则秒级自动开具，无需手工复制', '人工逐单复制抬头金额，大促高峰积压严重'],
      ['发票上传回传', '出票后按平台规则自动上传，买家实时可下载', '开票后逐张下载PDF再手工上传，耗时且易传错'],
      ['售后退款红冲', '自动同步售后状态，一键红冲/作废/重开形成闭环', '人工翻找原订单与原蓝票，遗漏红冲导致多缴税'],
      ['复杂订单处理', '支持国补订单、超限额自动拆分、赠品/组合装税编匹配', '人工核对拆分与手工填备注，极易出现税率差错'],
      ['多人协同权限', '财务、客服、运营分角色同时在线，权责清晰可追溯', '主账号共用受限，跨部门靠表格/微信群传递信息'],
      ['超时赔付预警', '开票时效预警 + 税局在线提醒 + 异常金额拦截', '缺乏全局监控，发现遗漏时往往已产生平台赔付'],
      ['票税数据报表', '按公司/店铺维度一键导出月度、季度、年度汇总表', '月底从多平台导出零散表格，手工合并对账耗时数天']
    ];
    var CASES = [
      [0, '易之力', '企业采购高频开票', '五金工具', '五金类目B端企业采购占比高、专票与普票并行且SKU繁杂。接入电商通后，多平台订单自动匹配商品税编并秒级回传，财务月度对账效率提升3倍。', ['天猫', '京东', '拼多多', '抖音电商']],
      [1, 'Ulike', '大促爆单与国补场景', '美妆个护', '大促期间直播间与旗舰店并发订单极高，赠品与套餐组合多。通过规则引擎自动处理赠品分摊与高并发数电开票，实现大促期间零超时赔付。', ['天猫', '京东', '抖音电商']],
      [2, '养道商贸（臻牧）', '多税率与多店铺协同', '母婴食品', '涉及不同食品品类的税收分类编码与多店统一财务核算。上线后客服不再手工建表登记，订单开具与退款红冲全部由系统自动闭环。', ['天猫', '京东', '拼多多']],
      [3, '港田拖鞋', '批发零售多主体开票', '鞋类服饰', '兼具1688批发大单与淘宝/拼多多高频退换零售单。电商通一套系统统一承接多主体开票与高频退货自动红冲，彻底理顺服饰类目票账。', ['淘宝', '拼多多', '1688']],
      [4, '徕本 Helloleiboo', '多品牌多店铺集中管控', '汽车用品', '车品客单价及企业报销开票率高，对开票时效与抬头准确率要求严苛。通过自动开票与回传，财务从每日繁琐贴票中解放，按店导出报表一目了然。', ['天猫', '京东', '抖音电商']],
      [5, '车舞飞扬', '跨平台自动化提效', '汽车用品', '打通多平台店铺订单与电子税务局数电通道，实现订单审核、蓝票开具、自动回传及价保补差拦截全流程线上化，大幅降低客服协作沟通成本。', ['多平台聚合', '自动回传', '自动红冲']]
    ];
    var FAQS = [
      ['一套系统能同时管理多家公司主体和多个电商平台店铺吗？', '完全可以。电商通开票核心优势就是多主体多店铺聚合：您可以在同一账号下绑定多家公司税号及10大主流电商平台的任意数量店铺，按店铺预设对应开票主体，登录一家即可统一处理所有公司的开票、回传、红冲与报表导出，并支持给财务、客服、运营分配独立操作权限。'],
      ['退款订单、国补订单以及补差/价保等特殊订单怎么处理？', '已开票订单发生全额或部分退款时，系统会自动同步售后状态并转入红冲流程，支持自动或一键红冲重开；针对国补订单支持独立专项开票规则；针对补差、价保、赠品分摊及定制款订单，可配置自动备注或规则拦截，由财务集中审核后再开具。'],
      ['对接各电商平台和电子税务局安全吗？需要安装税控盘吗？', '系统采用各电商平台官方正规授权接口直连，零爬虫技术，全程加密传输，彻底杜绝店铺风控隐患；已全面适配国家无盘数电发票（普票/专票），无需采购和维护物理税控盘，也兼容线下批量导入开票场景。'],
      ['免费试用怎么开通？配置上线需要多长时间？', '在下方表单提交您的店铺平台与联系方式，或直接致电 17612154069，专属顾问将为您开通试用并拉建一对一售后对接群，全程协助完成平台授权与商品税编匹配，通常当天即可配置完成投入使用。']
    ];
    var DEMO = {
      auto: [['天猫', '#fde8e4', '#c93822', 'TM202612079812', '杭州优品商贸有限公司', '¥1,298.00', '已自动开票并回传', '#edf7f0', '#2f7d4c'], ['抖音', '#3d2618', '#fffdf9', 'DY202612075431', '上海星辰供应链有限公司', '¥459.00', '已自动开票并回传', '#edf7f0', '#2f7d4c'], ['京东', '#fbe5e2', '#b42b1c', 'JD202612073190', '杭州优品商贸有限公司', '¥2,860.00', '数电专票 · 自动出票中', '#fceada', '#c4520e'], ['拼多多', '#fde6e8', '#c82841', 'PDD202612071042', '深圳智选科技有限公司', '¥188.50', '已自动开票并回传', '#edf7f0', '#2f7d4c']],
      entity: [['主体A', '#fceada', '#c4520e', '杭州优品商贸（绑定4店）', '天猫旗舰店 / 京东自营 / 淘宝店', '今日 642 张', '电子税局在线', '#edf7f0', '#2f7d4c'], ['主体B', '#fceada', '#c4520e', '上海星辰供应链（绑定5店）', '抖音官旗 / 小红书 / 视频号', '今日 518 张', '电子税局在线', '#edf7f0', '#2f7d4c'], ['主体C', '#fceada', '#c4520e', '深圳智选科技（绑定3店）', '拼多多 / 1688 / 得物专营店', '今日 322 张', '电子税局在线', '#edf7f0', '#2f7d4c']],
      red: [['天猫', '#fde8e4', '#c93822', 'TM202612058821 · 全额退款', '自动关联蓝票 #263300019283', '-¥699.00', '已自动红冲完成', '#fdf3df', '#b86b0a'], ['抖音', '#3d2618', '#fffdf9', 'DY202612064109 · 价保补差', '自动红冲原票并按实付重开', '-¥50.00', '红冲+重开已回传', '#edf7f0', '#2f7d4c'], ['拼多多', '#fde6e8', '#c82841', 'PDD202612067732 · 部分退货', '系统同步售后金额，自动校验', '-¥129.00', '已自动红冲完成', '#fdf3df', '#b86b0a']],
      alert: [['时效', '#fdf3df', '#b86b0a', '天猫旗舰店 · 距最晚开票剩4h', '系统已优先调度至高速队列', '3 笔待处理', '已自动防赔付', '#fceada', '#c4520e'], ['异常', '#fde8e4', '#c93822', 'JD202612078841 · 税号位数异常', '自动拦截并通知客服核实抬头', '¥4,520.00', '待人工确认', '#fdf3df', '#b86b0a'], ['国补', '#efe4d6', '#5c3d28', 'TM202612076610 · 国补专项单', '自动按国补备注规则校验通过', '¥3,199.00', '合规校验通过', '#edf7f0', '#2f7d4c']]
    };

    function buildHTML() {
      var nav = '<a href="#dst-top">首页</a><a href="#dst-capabilities">产品能力</a><a href="#dst-workflow">开票流程</a><a href="#dst-cases">客户案例</a><a href="#dst-about">关于我们</a><a href="#dst-contact">联系我们</a>';
      return '<header class="hd"><div class="w hdi"><a href="#dst-top" class="br"><img src="' + A.logo + '" alt="电商通开票"/><div><div class="bn">电商通开票</div><div class="bs">多主体 · 多平台聚合开票SaaS</div></div></a><nav class="nv">' + nav + '</nav><div class="ha"><a href="tel:17612154069" class="tl tn">176-1215-4069</a><a href="#dst-contact" class="btn bp" style="padding:9px 16px;font-size:13px">免费预约演示</a><button id="dst-mb" type="button" class="mb" aria-label="展开导航">☰</button></div></div><div id="dst-mn" class="mn">' + nav + '</div></header>' +
        '<section id="dst-top" class="bh"><div class="w"><div class="hg"><div><div class="kk">E-COMMERCE AGGREGATED INVOICING SAAS · 数电票全自动合规通道</div><h1 class="h1">多公司多平台开票，<br/><span class="ac">一套系统全自动搞定</span></h1><p class="hds">专注服务多主体、多平台、多店铺电商商家。官方接口直连10大主流电商平台与电子税务局，实现<strong>订单自动归集、秒级自动开票、结果自动上传、售后自动红冲</strong>，告别人工逐单复制与超时赔付风险。</p><div class="pr"><div class="pl"><span>01</span>多主体聚合</div><div class="pl"><span>02</span>自动开票</div><div class="pl"><span>03</span>自动上传</div><div class="pl"><span>04</span>自动红冲</div></div><div class="cr"><a href="#dst-contact" class="btn bp">申请免费试用 →</a><a href="#dst-roi" class="btn bo">测算省人效率账本</a></div><div class="ti"><span>✓ 官方授权接口·零爬虫防封控</span><span>✓ 无盘数电票直连·当天配置可用</span><span>✓ 上市企业实力护航</span></div></div>' +
        '<div class="cn"><div class="cnh"><div class="cnt">电商通开票 · 多主体自动开票工作台 <span class="onl">税局在线</span></div><div class="tn" style="font-size:12px;color:#8c7262">已绑定 4 家主体 · 12 家店铺</div></div><div class="ctb"><button type="button" class="dt active" data-d="auto">自动开票与回传</button><button type="button" class="dt" data-d="entity">多主体路由</button><button type="button" class="dt" data-d="red">售后自动红冲</button><button type="button" class="dt" data-d="alert">赔付风险预警</button></div><div id="dst-db" class="cnb"></div><div class="cnf"><span>今日已自动开具并回传 <strong class="ac tn">1,482</strong> 张数电发票</span><span style="color:#2f7d4c;font-weight:700">超时赔付预警：0 笔</span></div></div></div>' +
        '<div class="mg"><div><div class="mnm tn">10<span>+</span></div><div class="ml">主流电商平台官方直连</div><div class="ms">天猫/淘宝/抖音/拼多多/京东等一站归集</div></div><div><div class="mnm tn">90<span>%</span></div><div class="ml">人工开票与回传耗时降幅</div><div class="ms">日均200单从6小时缩短至5分钟复核</div></div><div><div class="mnm tn">7×24<span style="font-size:20px">h</span></div><div class="ml">秒级自动开具与售后红冲</div><div class="ms">大促爆单不停机，彻底杜绝超时赔付</div></div><div><div class="mnm tn">1<span style="font-size:20px">天</span></div><div class="ml">专属实施陪跑上线可用</div><div class="ms">一对一售后对接群，商品税编快速匹配</div></div></div></div></section>' +
        '<section class="sec bi" style="padding:48px 0"><div class="w"><div class="sh" style="margin-bottom:24px"><div><div class="kk">MULTI-PLATFORM CONNECTIVITY</div><h2 class="h2" style="font-size:23px">官方授权直连 10 大电商平台，多店铺统一接入</h2></div><div style="font-size:13px;color:#8c7262">同步支持线下批量导入开票、H5买家自助开票及开放API对接主流ERP</div></div><div class="pg">' +
        PLATS.map(function (p) { return '<a href="#dst-contact" class="pc"><div class="pb" style="background:' + p[2] + ';color:' + p[3] + ';' + (p[1].length > 2 ? 'font-size:11px' : '') + '">' + p[1] + '</div><div class="pn">' + p[0] + '</div><div class="pa">点击试用</div></a>'; }).join('') +
        '</div></div></section>' +
        '<section class="sec bsd"><div class="w"><div class="shn"><div class="kk">PAIN POINTS &amp; CHALLENGES</div><h2 class="h2">多公司、多平台经营，开票为什么总成为财务瓶颈？</h2><p class="ld">店铺数量一增加，分散在各平台后台的开票申请、退款售后和主体切换，就会迅速拖垮财务与客服人效。</p></div><div class="g3">' +
        PAINS.map(function (p) { return '<div class="cd"><div><div class="ptp"><span class="ptg' + (p[2] ? ' ptg2' : '') + '">痛点 ' + p[0] + '</span><span style="font-size:12px;color:#8c7262">' + p[1] + '</span></div><h3 class="h3">' + p[3] + '</h3><p class="cp">' + p[4] + '</p></div></div>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-capabilities" class="sec bi"><div class="w"><div class="sh"><div style="max-width:680px"><div class="kk">PRODUCT CAPABILITIES</div><h2 class="h2">八大核心能力，覆盖电商开票全生命周期</h2><p class="ld">把财务与客服每天重复的操作全面交给系统，统一规范多主体、多平台、多票种与售后红冲业务流。</p></div><a href="#dst-contact" class="ac" style="font-size:14px;font-weight:700">获取详细功能清单 →</a></div><div class="g4">' +
        CAPS.map(function (c) { return '<div class="cd"><div><div class="icb"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">' + c[0] + '</svg></div><h3 class="h3">' + c[1] + '</h3><p class="cp">' + c[2] + '</p></div><div class="cf">' + c[3] + '</div></div>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-workflow" class="sec be"><div class="w"><div class="shn"><div class="kk" style="color:#f6b27e">END-TO-END WORKFLOW</div><h2 class="h2" style="color:#fffdf9">从订单同步到回传红冲，五步跑通全自动流水线</h2><p class="ld" style="color:#e0cfc0">打通「电商平台 → 电商通智能开票中台 → 国家电子税务局」全链路，让财务从繁琐执行转向异常管控与经营复盘。</p></div>' +
        '<div class="g3" style="margin-bottom:26px"><div class="acard"><div style="font-size:12px;font-weight:600;color:#f6b27e;margin-bottom:6px">上游 · 业务订单源</div><div style="font-size:16px;font-weight:700">10大电商平台 + 线下/ERP订单</div><p style="margin:8px 0 0;font-size:13px;color:#e4d4c5">实时拉取开票申请、订单明细、商品SKU、退款售后事件及平台最晚开票倒计时。</p></div><div class="acard hl"><div style="font-size:12px;font-weight:600;color:#ffd2aa;margin-bottom:6px">核心 · 电商通聚合开票中台</div><div style="font-size:16px;font-weight:700">主体路由 · 规则校验 · 智能拆分 · 预警中心</div><p style="margin:8px 0 0;font-size:13px;color:#fff1e4">自动匹配开票主体与税收编码，处理赠品/运费/国补规则，拦截异常单并调度自动开票与红冲。</p></div><div class="acard"><div style="font-size:12px;font-weight:600;color:#9ad7af;margin-bottom:6px">下游 · 电子税务局 &amp; 交付回传</div><div style="font-size:16px;font-weight:700">数电蓝票/红票开具 + 平台自动回传</div><p style="margin:8px 0 0;font-size:13px;color:#e4d4c5">直连电子税务局秒级出票，自动上传回电商后台并推送买家，同步归集至公司/店铺票税台账。</p></div></div>' +
        '<div class="g5">' + STEPS.map(function (s) { return '<div class="scard"><div class="tn" style="font-size:22px;font-weight:700;color:#f4a261">' + s[0] + '</div><div style="font-size:15px;font-weight:700;margin-top:10px">' + s[1] + '</div><p style="margin:6px 0 0;font-size:13px;color:#decbba">' + s[2] + '</p></div>'; }).join('') + '</div></div></section>' +
        '<section id="dst-roi" class="sec bi"><div class="w"><div class="rb"><div class="rg"><div><div class="kk">ROI EFFICIENCY CALCULATOR</div><h2 class="h2">算一笔账：上线电商通能省多少人力？</h2><p class="ld">拖动下方滑块输入您的实际经营规模，实时测算手工分平台开票与电商通全自动聚合开票的效率差。</p><div class="sg"><div class="sgh"><span>日均开票订单量</span><span id="dst-ov" class="ac tn">300 单/天</span></div><input id="dst-oi" type="range" min="50" max="2000" step="50" value="300" class="rng"/></div><div class="sg"><div class="sgh"><span>经营店铺 / 公司主体总数</span><span id="dst-sv" class="ac tn">8 家</span></div><input id="dst-si" type="range" min="2" max="50" step="1" value="8" class="rng"/></div></div>' +
        '<div class="g3"><div class="rc"><div style="font-size:12px;font-weight:600;color:#8c7262">传统手工开票+回传耗时</div><div id="dst-rm" class="tn" style="font-size:24px;font-weight:700;margin-top:8px">11.6 小时/天</div><div style="font-size:12px;color:#8c7262;margin-top:8px">含跨平台切号、手填抬头、下载上传与红冲翻找</div></div><div class="rc ro"><div style="font-size:12px;font-weight:600;color:#c4520e">使用电商通自动处理耗时</div><div id="dst-ra" class="tn" style="font-size:24px;font-weight:700;color:#c4520e;margin-top:8px">13 分钟/天</div><div style="font-size:12px;color:#2f7d4c;font-weight:600;margin-top:8px">仅需复核系统拦截的少量异常/特殊订单</div></div><div class="rc rd"><div style="font-size:12px;font-weight:600;color:#f6b27e">预计年度节省人力成本</div><div id="dst-rs" class="tn" style="font-size:24px;font-weight:700;margin-top:8px">¥14.3 万/年</div><div style="font-size:12px;color:#dccabc;margin-top:8px">效率提升 90%+，同时规避超时开票赔付损失</div></div></div></div></div>' +
        '<div class="shn" style="margin-bottom:26px"><div class="kk">COMPARISON</div><h2 class="h2">聚合开票 VS 传统分平台开票，逐项对比</h2><p class="ld">同样的开票合规动作，差距在于是否需要来回切号、售后退款能否自动红冲、以及多人多主体能否同时在线。</p></div>' +
        '<div class="tw"><table class="tb"><thead><tr><th>对比维度</th><th class="hl">电商通聚合开票（推荐）</th><th>传统分平台手工开票</th></tr></thead><tbody>' +
        COMP.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="hl">' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') +
        '</tbody></table></div></div></section>' +
        '<section id="dst-cases" class="sec bsd"><div class="w"><div class="sh"><div style="max-width:680px"><div class="kk">CUSTOMER CASES</div><h2 class="h2">不同行业的电商商家，同一套高效开票方式</h2><p class="ld">覆盖五金工具、美妆个护、母婴食品、鞋类服饰、汽车用品等高频开票与多平台经营类目。</p></div><div style="font-size:13px;font-weight:600;color:#6b5344">已沉淀 6 大代表性行业落地实践</div></div><div class="g3">' +
        CASES.map(function (c) { return '<div class="cd"><div><div class="ch"><div class="cb"><div class="clw"><img src="' + A.c[c[0]] + '" alt="' + c[1] + '"/></div><div><div class="h3" style="font-size:16px">' + c[1] + '</div><div style="font-size:12px;color:#8c7262">' + c[2] + '</div></div></div><span class="cc">' + c[3] + '</span></div><p class="cp">' + c[4] + '</p></div><div class="ct">' + c[5].map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div></div>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-about" class="sec bi"><div class="w"><div class="shn"><div class="kk">ABOUT &amp; TRUST SERVICE</div><h2 class="h2">上市企业实力护航，把电商开票做成看得见的流水线</h2><p class="ld">依托深厚的财税数字化积淀与一对一专属实施服务，确保每一家多主体电商企业买得放心、当天上线、长期稳定。</p></div>' +
        '<div class="g3" style="margin-bottom:24px"><div class="pil"><div class="tn ac" style="font-size:32px;font-weight:700;line-height:1">01</div><h3 class="h3" style="margin-top:16px">电子票证领域年度获奖品牌</h3><p class="cp">荣获 2022 年度电子票证领域评选奖项，深耕电商财税自动化与数电票合规通道，持续同步国家税务政策与平台规则升级。</p></div><div class="pil"><div class="tn ac" style="font-size:32px;font-weight:700;line-height:1">02</div><h3 class="h3" style="margin-top:16px">上市企业实力全权保障</h3><p class="cp">北京旋极信息技术股份有限公司全权扶持，银行级数据传输加密与官方授权接口直连，无爬虫风险，大促高并发稳定运行。</p></div><div class="pil"><div class="tn ac" style="font-size:32px;font-weight:700;line-height:1">03</div><h3 class="h3" style="margin-top:16px">专属售后对接群 · 当天可用</h3><p class="cp">每位客户配备专属一对一服务对接群，协助完成店铺授权、多主体绑定与商品税收编码匹配，实施培训当天配置上线可用。</p></div></div>' +
        '<div class="g4"><div class="cm"><span class="dot"></span><div><div style="font-size:14px;font-weight:700">实施培训当天配置可用</div><div style="font-size:12px;color:#8c7262;margin-top:2px">网页端免繁琐部署，快速跑通首单</div></div></div><div class="cm"><span class="dot"></span><div><div style="font-size:14px;font-weight:700">商品税编快速智能匹配</div><div style="font-size:12px;color:#8c7262;margin-top:2px">支持套装、赠品与多税率灵活配置</div></div></div><div class="cm"><span class="dot"></span><div><div style="font-size:14px;font-weight:700">专属售后问题即时响应</div><div style="font-size:12px;color:#8c7262;margin-top:2px">财务与技术顾问双轨支撑，问题有人接</div></div></div><div class="cm"><span class="dot"></span><div><div style="font-size:14px;font-weight:700">持续跟进国补与新平台</div><div style="font-size:12px;color:#8c7262;margin-top:2px">平台规则与数电接口迭代自动升级</div></div></div></div></div></section>' +
        '<section class="sec bsd"><div class="w"><div style="text-align:center;margin-bottom:34px"><div class="kk">FREQUENTLY ASKED QUESTIONS</div><h2 class="h2">常见问题解答</h2></div><div class="fl">' +
        FAQS.map(function (f, i) { return '<details' + (i === 0 ? ' open' : '') + ' class="fi"><summary><span>' + f[0] + '</span><span class="ac" style="font-size:16px;margin-left:12px">▾</span></summary><p>' + f[1] + '</p></details>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-contact" class="sec bi"><div class="w"><div class="cg"><div class="cl"><div><div class="kk" style="color:#f6b27e">BOOK A FREE DEMO</div><h2 class="h2" style="color:#fffdf9;font-size:28px">聊聊您的店铺结构，<br/>获取专属聚合开票方案</h2><p style="margin:12px 0 0;font-size:14px;color:#e4d3c3">提交后 15 分钟内（工作日）专属财税顾问回电，免费提供线上系统演示、多主体架构诊断及限时试用权益。</p><div class="ci"><div><div style="font-size:12px;color:#d6c1ae">专属咨询热线</div><div class="tn" style="font-size:17px;font-weight:700;margin-top:2px">176-1215-4069 &nbsp;/&nbsp; 186-1630-0080</div></div><div><div style="font-size:12px;color:#d6c1ae">顾问服务时间</div><div style="font-size:15px;font-weight:600;margin-top:2px">周一至周五 09:00 – 18:00</div></div></div></div>' +
        '<div class="qrg"><div class="qrc"><div class="qrf"><img src="' + A.qr1 + '" alt="扫码咨询"/></div><div style="font-size:13px;font-weight:700;margin-top:10px">扫码添加顾问微信</div><div style="font-size:11px;color:#d6c1ae;margin-top:2px">1对1解答 · 快速开通</div></div><div class="qrc"><div class="qrf"><img src="' + A.qr2 + '" alt="电商通公众号"/></div><div style="font-size:13px;font-weight:700;margin-top:10px">关注电商通公众号</div><div style="font-size:11px;color:#d6c1ae;margin-top:2px">获取数电票政策动态</div></div></div></div>' +
        '<div class="crr"><div style="margin-bottom:20px"><h3 class="h3" style="font-size:21px">申请免费试用 / 预约系统演示</h3><p style="margin:6px 0 0;font-size:13px;color:#8c7262">填写基础经营情况，顾问将提前按您的平台与主体结构准备演示环境。</p></div><div id="dst-native-form-slot"></div></div></div></div></section>' +
        '<footer class="ft"><div class="w"><div class="fg"><div><div style="font-size:17px;font-weight:700;color:#fffdf9">电商通开票</div><p style="margin:12px 0 0;font-size:13px;color:#bfa996;max-width:360px">专注服务多公司、多平台、多店铺电商商家的聚合开票SaaS系统。一套系统实现订单自动归集、数电自动开票、结果自动上传与售后自动红冲。</p></div><div><div style="font-size:13px;font-weight:700;color:#fffdf9;margin-bottom:12px">产品导航</div><ul><li><a href="#dst-capabilities">八大产品能力</a></li><li><a href="#dst-workflow">五步自动开票流程</a></li><li><a href="#dst-roi">ROI人效算账与方案对比</a></li><li><a href="#dst-cases">六大行业客户案例</a></li></ul></div><div><div style="font-size:13px;font-weight:700;color:#fffdf9;margin-bottom:12px">联系与服务保障</div><ul><li>咨询热线：<span class="tn" style="color:#fffdf9;font-weight:600">17612154069 / 18616300080</span></li><li>服务时间：周一至周五 09:00–18:00</li><li>安全合规：官方平台接口直连 · 无盘数电票通道</li></ul></div></div><div class="fb"><div>© 2026 电商通开票 · 电商聚合开票SaaS系统 版权所有</div><div>多主体 · 多平台 · 自动开票 · 自动上传 · 自动红冲</div></div></div></footer>' +
        '<a href="#dst-contact" class="fc">免费试用</a>';
    }

    function bind(app) {
      app.querySelectorAll('a[href^="#dst-"]').forEach(function (a) {
        a.addEventListener('click', function (e) {
          var el = app.querySelector(a.getAttribute('href'));
          if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        });
      });
      var mb = app.querySelector('#dst-mb'), mn = app.querySelector('#dst-mn');
      if (mb && mn) {
        mb.addEventListener('click', function () { mn.classList.toggle('open'); });
        mn.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { mn.classList.remove('open'); }); });
      }
      var db = app.querySelector('#dst-db');
      function draw(k) {
        db.innerHTML = (DEMO[k] || DEMO.auto).map(function (r) {
          return '<div class="qr"><div class="ql"><span class="pt" style="background:' + r[1] + ';color:' + r[2] + '">' + r[0] + '</span><div style="min-width:0"><div class="qo tn">' + r[3] + '</div><div class="qe">' + r[4] + '</div></div></div><div class="qrr"><div class="tn" style="font-size:13px;font-weight:700">' + r[5] + '</div><span class="st" style="background:' + r[7] + ';color:' + r[8] + '">' + r[6] + '</span></div></div>';
        }).join('');
      }
      draw('auto');
      app.querySelectorAll('.dt').forEach(function (b) {
        b.addEventListener('click', function () {
          app.querySelectorAll('.dt').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          draw(b.getAttribute('data-d'));
        });
      });
      var oi = app.querySelector('#dst-oi'), si = app.querySelector('#dst-si'), ov = app.querySelector('#dst-ov'), sv = app.querySelector('#dst-sv'), rm = app.querySelector('#dst-rm'), ra = app.querySelector('#dst-ra'), rs = app.querySelector('#dst-rs');
      function roi() {
        var o = +oi.value, s = +si.value;
        ov.textContent = o + ' 单/天'; sv.textContent = s + ' 家';
        var h = (o * 2.1 + s * 8) / 60, m = Math.max(5, Math.round(o * 0.03 + s * 0.5)), w = (Math.max(0.5, h - m / 60) * 300 * 42) / 10000;
        rm.textContent = h.toFixed(1) + ' 小时/天'; ra.textContent = m + ' 分钟/天'; rs.textContent = '¥' + w.toFixed(1) + ' 万/年';
      }
      if (oi && si) { oi.addEventListener('input', roi); si.addEventListener('input', roi); roi(); }
    }

    function attachForm(app) {
      var slot = app.querySelector('#dst-native-form-slot'), nf = document.querySelector('#jzWebContainer .m_online_form_content');
      if (!slot || !nf) return false;
      slot.innerHTML = ''; slot.appendChild(nf.closest('.jz_module') || nf); return true;
    }

    function fallbackForm(app) {
      var slot = app.querySelector('#dst-native-form-slot');
      if (!slot || slot.querySelector('.m_online_form_content')) return;
      slot.innerHTML = '<div style="background:#f6efe6;border:1px solid #e5d7c8;border-radius:12px;padding:24px"><div style="font-size:16px;font-weight:700;color:#261810">快速获取一对一试用与系统演示</div><p style="margin:8px 0 18px;font-size:14px;color:#6b5344;line-height:1.7">您可以前往首页填写在线预约表单，或直接扫码添加左侧顾问微信、拨打专属咨询热线，当天即可协助完成多主体店铺配置。</p><div style="display:flex;flex-wrap:wrap;gap:12px"><a href="/#dst-contact" class="btn bp">前往在线预约表单 →</a><a href="tel:17612154069" class="btn bo">立即致电 176-1215-4069</a></div></div>';
    }

    function mount() {
      if (document.getElementById('dst-app')) return true;
      var root = document.getElementById('jzRoot'), web = document.getElementById('jz_web');
      if (!root || !web || !root.classList.contains('jz_visitor_web')) return false;
      var app = document.createElement('div');
      app.id = 'dst-app';
      app.innerHTML = buildHTML();
      web.insertBefore(app, web.firstChild);
      document.documentElement.classList.remove('dst-boot');
      document.documentElement.classList.add('dst-ready');
      bind(app);
      if (!attachForm(app)) {
        var n = 0, t = setInterval(function () {
          if (attachForm(app) || ++n > 20) {
            clearInterval(t);
            if (!app.querySelector('.m_online_form_content')) fallbackForm(app);
          }
        }, 200);
      }
      var map = { '/h-col-103.html': '#dst-capabilities', '/h-col-104.html': '#dst-cases', '/h-col-101.html': '#dst-about', '/h-col-102.html': '#dst-contact' };
      var id = map[location.pathname] || (/^#dst-/.test(location.hash) ? location.hash : '');
      if (id) setTimeout(function () { var el = app.querySelector(id); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 150);
      return true;
    }

    function boot() {
      if (mount()) return;
      var ob = new MutationObserver(function () { if (mount()) ob.disconnect(); });
      ob.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { ob.disconnect(); }, 6000);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  } catch (e) {
    try { document.documentElement.classList.remove('dst-boot'); } catch (_) {}
  }
})();
