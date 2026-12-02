/* =========================================================
   SPRUCE — Ecuador landed cost calculator
   纯前端，无依赖。税率集中在 RATES，改一处全站生效。
   ========================================================= */
(function () {
  var root = document.querySelector('[data-calc]');
  if (!root) return;

  var RATES = {
    advalorem: 0.10,      // 从价关税（示意，按现行税则以税号为准）
    specificPerKg: 5.50,  // 从量关税 USD / 净重公斤（示意）
    fodinfa: 0.005,       // FODINFA 0.5% on CIF
    iva: 0.15,            // IVA 15% on (CIF + duty + FODINFA)
    isd: 0.05,            // ISD 5% on remittance
    mail: 'seymour@nbspruce.com'
  };

  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var T = {
    en: {
      qty: 'Quantity (pieces)', fob: 'Unit FOB price', weight: 'Net weight per piece',
      freight: 'Freight & insurance per piece', product: 'Product line',
      goods: 'Goods (CIF)', duty: 'Duty — ad valorem', specific: 'Duty — specific (per kg)',
      fodinfa: 'FODINFA 0.5%', iva: 'IVA 15%', isd: 'ISD 5%',
      sum: 'Landed, taxed, before local handling',
      perPiece: 'per piece landed', total: 'Order total',
      taxShare: 'tax & levies share', ofLanded: 'of landed cost',
      cta1: 'Send these figures to Seymour', cta2: 'Copy breakdown',
      copied: 'Breakdown copied to clipboard.',
      copyFail: 'Copy failed — select the estimate text and copy it manually.',
      copyTitle: 'SPRUCE — landed cost estimate', copyProduct: 'Product', copyQty: 'Qty', copyCif: 'CIF/pc', copyDuty: 'duty', copyLanded: 'Landed/pc', copyTotal: 'total',
      note: 'Indicative model. Duty rates are illustrative — confirm the current schedule for your subheading before costing a container. ISD is modelled on the CIF value of the remittance.'
    },
    es: {
      qty: 'Cantidad (piezas)', fob: 'Precio FOB unitario', weight: 'Peso neto por pieza',
      freight: 'Flete y seguro por pieza', product: 'Línea de producto',
      goods: 'Mercancía (CIF)', duty: 'Arancel — ad valorem', specific: 'Arancel — específico (por kg)',
      fodinfa: 'FODINFA 0,5%', iva: 'IVA 15%', isd: 'ISD 5%',
      sum: 'Costo aterrizado, antes de gastos locales',
      perPiece: 'por pieza aterrizada', total: 'Total del pedido',
      taxShare: 'impuestos y tasas', ofLanded: 'del costo aterrizado',
      cta1: 'Enviar estas cifras a Seymour', cta2: 'Copiar desglose',
      copied: 'Desglose copiado al portapapeles.',
      copyFail: 'No se pudo copiar. Seleccione el texto y cópielo manualmente.',
      copyTitle: 'SPRUCE — estimación de costo aterrizado', copyProduct: 'Producto', copyQty: 'Cant.', copyCif: 'CIF/pz', copyDuty: 'arancel', copyLanded: 'Aterrizado/pz', copyTotal: 'total',
      note: 'Modelo indicativo. Las tasas son ilustrativas: confirme el arancel vigente para su subpartida antes de costear un contenedor. El ISD se modela sobre el valor CIF de la remesa.'
    },
    zh: {
      qty: '数量（件）', fob: '单件 FOB 价', weight: '单件净重',
      freight: '单件运费与保险', product: '产品线',
      goods: '货值（CIF）', duty: '关税 — 从价部分', specific: '关税 — 从量部分（每公斤）',
      fodinfa: 'FODINFA 0.5%', iva: '增值税 IVA 15%', isd: '付汇税 ISD 5%',
      sum: '到岸完税合计（未含本地费用）',
      perPiece: '单件到岸成本', total: '整单合计',
      taxShare: '税费占比', ofLanded: '占到岸成本',
      cta1: '把这组参数发给 Seymour', cta2: '复制明细',
      copied: '明细已复制到剪贴板。',
      copyFail: '复制失败，请手动选中明细复制。',
      copyTitle: 'SPRUCE — 到岸成本测算', copyProduct: '产品', copyQty: '数量', copyCif: 'CIF/件', copyDuty: '关税', copyLanded: '到岸/件', copyTotal: '合计',
      note: '示意模型。税率为参考值，具体子目请以现行税则确认后再核价。ISD 按汇出款项的 CIF 值示意。'
    }
  }[lang] || null;
  if (!T) T = {};

  var el = {
    qty: root.querySelector('[name=qty]'),
    fob: root.querySelector('[name=fob]'),
    weight: root.querySelector('[name=weight]'),
    freight: root.querySelector('[name=freight]'),
    product: root.querySelector('[name=product]'),
    out: {
      qty: root.querySelector('[data-v=qty]'),
      fob: root.querySelector('[data-v=fob]'),
      weight: root.querySelector('[data-v=weight]'),
      freight: root.querySelector('[data-v=freight]')
    },
    stack: {
      goods: root.querySelector('[data-s=goods]'),
      duty: root.querySelector('[data-s=duty]'),
      spec: root.querySelector('[data-s=spec]'),
      other: root.querySelector('[data-s=other]')
    },
    flash: root.querySelector('[data-flash]')
  };

  function setOut(key, value) {
    root.querySelectorAll('[data-o=' + key + ']').forEach(function (n) {
      n.textContent = value;
    });
  }

  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var loc = lang === 'es' ? 'es-EC' : (lang === 'zh' ? 'zh-CN' : 'en-US');
  var nf = new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function paint(r) {
    if (!r) return;
    var p = (r.value - r.min) / (r.max - r.min) * 100;
    r.style.setProperty('--p', p.toFixed(1) + '%');
  }

  function calc() {
    var qty = +el.qty.value;
    var fob = +el.fob.value;
    var w = +el.weight.value;
    var fr = +el.freight.value;

    var cifU = fob + fr;
    var adval = cifU * RATES.advalorem;
    var spec = w * RATES.specificPerKg;
    var fod = cifU * RATES.fodinfa;
    var iva = (cifU + adval + spec + fod) * RATES.iva;
    var isd = cifU * RATES.isd;
    var landedU = cifU + adval + spec + fod + iva + isd;
    var total = landedU * qty;
    var taxPart = adval + spec + fod + iva + isd;
    var share = landedU > 0 ? taxPart / landedU : 0;

    ['qty', 'fob', 'weight', 'freight'].forEach(function (k) { paint(el[k]); });

    el.out.qty.textContent = qty.toLocaleString('en-US');
    el.out.fob.textContent = '$' + nf.format(fob);
    el.out.weight.textContent = w.toFixed(2) + ' kg';
    el.out.freight.textContent = '$' + nf.format(fr);

    setOut('goods', '$' + nf.format(cifU));
    setOut('duty', '$' + nf.format(adval));
    setOut('specific', '$' + nf.format(spec));
    setOut('fodinfa', '$' + nf.format(fod));
    setOut('iva', '$' + nf.format(iva));
    setOut('isd', '$' + nf.format(isd));
    setOut('sum', '$' + nf.format(landedU));
    setOut('per', '$' + nf.format(landedU));
    setOut('total', '$' + nf.format(total));
    setOut('share', Math.round(share * 100) + '%');

    var g = cifU, d = adval, s = spec, o = fod + iva + isd;
    var t = g + d + s + o;
    el.stack.goods.style.width = (g / t * 100) + '%';
    el.stack.duty.style.width = (d / t * 100) + '%';
    el.stack.spec.style.width = (s / t * 100) + '%';
    el.stack.other.style.width = (o / t * 100) + '%';

    return { qty: qty, fob: fob, w: w, fr: fr, cifU: cifU, adval: adval, spec: spec,
             fod: fod, iva: iva, isd: isd, landedU: landedU, total: total,
             product: el.product ? el.product.value : '' };
  }

  function matchPreset() {
    var hit = null;
    root.querySelectorAll('.presets button').forEach(function (b) {
      var frOk = b.dataset.fr === undefined ||
                 Math.abs(+b.dataset.fr - +el.freight.value) < 0.005;
      var pOk = !b.dataset.p || !el.product || el.product.value === b.dataset.p;
      if (+b.dataset.qty === +el.qty.value && +b.dataset.fob === +el.fob.value &&
          Math.abs(+b.dataset.w - +el.weight.value) < 1e-6 && frOk && pOk) hit = b;
    });
    root.querySelectorAll('.presets button').forEach(function (b) {
      b.classList.toggle('on', b === hit);
    });
  }

  function preset(btn) {
    el.qty.value = btn.dataset.qty;
    el.fob.value = btn.dataset.fob;
    el.weight.value = btn.dataset.w;
    if (el.freight && btn.dataset.fr !== undefined) el.freight.value = btn.dataset.fr;
    if (el.product && btn.dataset.p) el.product.value = btn.dataset.p;
    calc();
    matchPreset();
  }

  root.querySelectorAll('.presets button').forEach(function (b) {
    b.addEventListener('click', function () { preset(b); });
  });
  ['qty', 'fob', 'weight', 'freight', 'product'].forEach(function (k) {
    if (el[k]) {
      el[k].addEventListener('input', function () { calc(); matchPreset(); });
      el[k].addEventListener('change', function () { calc(); matchPreset(); });
    }
  });

  /* 生成询盘 */
  root.querySelector('[data-act=send]').addEventListener('click', function () {
    var r = calc();
    var sub = (lang === 'es' ? 'Costo aterrizado — ' : lang === 'zh' ? '到岸成本 — ' : 'Landed cost estimate — ')
      + (r.product || 'apparel') + ' — ' + r.qty + (lang === 'zh' ? ' 件' : ' pcs');
    var body = (lang === 'es' ? [
      'Por favor, cotice esto con precisión. Datos de su calculadora:',
      '',
      'Línea: ' + (r.product || '-'),
      'Cantidad: ' + r.qty + ' pzas',
      'FOB unitario: USD ' + nf.format(r.fob),
      'Peso neto por pieza: ' + r.w.toFixed(2) + ' kg',
      'Flete y seguro por pieza: USD ' + nf.format(r.fr),
      '',
      'Resultado (base CIF, por pieza):',
      'Mercancía CIF: USD ' + nf.format(r.cifU),
      'Arancel ad valorem: USD ' + nf.format(r.adval),
      'Arancel específico: USD ' + nf.format(r.spec),
      'FODINFA: USD ' + nf.format(r.fod),
      'IVA: USD ' + nf.format(r.iva),
      'ISD: USD ' + nf.format(r.isd),
      'Costo aterrizado por pieza: USD ' + nf.format(r.landedU),
      'Total del pedido: USD ' + nf.format(r.total),
      '',
      '— enviado desde nbspruce.com / calculadora'
    ] : lang === 'zh' ? [
      '请按这组参数正式核价。数据来自贵站计算器：',
      '',
      '产品线：' + (r.product || '-'),
      '数量：' + r.qty + ' 件',
      '单件 FOB：USD ' + nf.format(r.fob),
      '单件净重：' + r.w.toFixed(2) + ' kg',
      '单件运保费：USD ' + nf.format(r.fr),
      '',
      '计算结果（CIF 基准，单件）：',
      'CIF 货值：USD ' + nf.format(r.cifU),
      '从价关税：USD ' + nf.format(r.adval),
      '从量关税：USD ' + nf.format(r.spec),
      'FODINFA：USD ' + nf.format(r.fod),
      '增值税：USD ' + nf.format(r.iva),
      '付汇税：USD ' + nf.format(r.isd),
      '单件到岸成本：USD ' + nf.format(r.landedU),
      '整单到岸总额：USD ' + nf.format(r.total),
      '',
      '— 来自 nbspruce.com 计算器'
    ] : [
      'Please cost this properly. Figures from your calculator:',
      '',
      'Product line: ' + (r.product || '-'),
      'Quantity: ' + r.qty + ' pcs',
      'Unit FOB: USD ' + nf.format(r.fob),
      'Net weight per piece: ' + r.w.toFixed(2) + ' kg',
      'Freight & insurance per piece: USD ' + nf.format(r.fr),
      '',
      'Calculator output (CIF basis, per piece):',
      'Goods CIF: USD ' + nf.format(r.cifU),
      'Ad valorem duty: USD ' + nf.format(r.adval),
      'Specific duty: USD ' + nf.format(r.spec),
      'FODINFA: USD ' + nf.format(r.fod),
      'IVA: USD ' + nf.format(r.iva),
      'ISD: USD ' + nf.format(r.isd),
      'Landed per piece: USD ' + nf.format(r.landedU),
      'Order total landed: USD ' + nf.format(r.total),
      '',
      '— sent from nbspruce.com / calculator'
    ]).join('\n');
    window.location.href = 'mailto:' + RATES.mail +
      '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body);
  });

  /* 复制明细 */
  root.querySelector('[data-act=copy]').addEventListener('click', function () {
    var r = calc();
    var txt = 'SPRUCE — landed cost estimate\n' +
      'Product: ' + (r.product || '-') + '\n' +
      'Qty: ' + r.qty + ' pcs | FOB USD ' + nf.format(r.fob) + ' | ' + r.w.toFixed(2) + ' kg/pc\n' +
      'CIF/pc: USD ' + nf.format(r.cifU) + ' | duty ' + nf.format(r.adval + r.spec) +
      ' | FODINFA ' + nf.format(r.fod) + ' | IVA ' + nf.format(r.iva) + ' | ISD ' + nf.format(r.isd) + '\n' +
      'Landed/pc: USD ' + nf.format(r.landedU) + ' | total USD ' + nf.format(r.total);
    var done = function () {
      if (el.flash) { el.flash.textContent = T.copied || 'Copied.'; setTimeout(function () { el.flash.textContent = ''; }, 2400); }
    };
    var fail = function () {
      if (el.flash) { el.flash.textContent = T.copyFail || 'Copy failed.'; setTimeout(function () { el.flash.textContent = ''; }, 3200); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, fail);
    } else {
      var ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); done();
    }
  });

  var live = document.querySelector('[data-live]');
  function syncLive() {
    if (!live) return;
    var r = root.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    live.classList.toggle('on', r.top < vh * 0.85 && r.bottom > vh * 0.15);
  }
  if (live) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { syncLive(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', syncLive);
    syncLive();
  }

  calc();
  matchPreset();
})();
